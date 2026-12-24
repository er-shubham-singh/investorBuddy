const crypto = require("crypto");
const path = require("path");
const dotenv = require("dotenv");
const Payment = require("../models/Payment");
const Project = require("../models/Project");
const Coupon = require("../models/Coupon");
const { LISTING_PLANS, MIN_LISTING_PRICE_INR, getPlanById } = require("../config/plans");
const { createNotification } = require("../utils/notifications");
const { evaluateCoupon } = require("./coupon.controller");
const { logConversion } = require("../utils/monitoring");

function getRazorpayCreds() {
  dotenv.config({ path: path.resolve(__dirname, "../.env"), override: true });
  return {
    keyId: String(process.env.RAZORPAY_KEY_ID || "").trim(),
    keySecret: String(process.env.RAZORPAY_KEY_SECRET || "").trim(),
  };
}

function isOwnerOrAdmin(project, user) {
  if (!project || !user) return false;
  if (user.role === "admin") return true;
  return project.createdBy && String(project.createdBy) === String(user._id);
}

function resolvePlanAndAmount(planId, customAmountInr) {
  if (planId && planId !== "custom") {
    const plan = getPlanById(planId);
    if (!plan) {
      return { error: "Invalid listing plan selected." };
    }
    return { planId: plan.id, planName: plan.name, baseAmountInr: plan.amountInr };
  }
  const amountInr = Math.round(Number(customAmountInr || 0));
  if (!Number.isFinite(amountInr) || amountInr < MIN_LISTING_PRICE_INR) {
    return { error: `Minimum listing payment is ₹${MIN_LISTING_PRICE_INR.toLocaleString("en-IN")}.` };
  }
  const planName =
    amountInr >= 50000
      ? "Scale Pro (Custom)"
      : amountInr >= 25000
        ? "Growth Featured (Custom)"
        : "Starter Listing (Custom)";
  return { planId: "custom", planName, baseAmountInr: amountInr };
}

exports.getPlans = (req, res) => {
  const { keyId, keySecret } = getRazorpayCreds();
  res.json({
    success: true,
    data: {
      configured: Boolean(keyId && keySecret),
      testMode: keyId.startsWith("rzp_test_"),
      minAmountInr: MIN_LISTING_PRICE_INR,
      currency: "INR",
      plans: LISTING_PLANS,
    },
  });
};

exports.validateCoupon = async (req, res) => {
  const { code, planId, customAmountInr } = req.body || {};
  const resolved = resolvePlanAndAmount(planId, customAmountInr);
  if (resolved.error) {
    return res.status(400).json({ success: false, message: resolved.error });
  }

  const check = await evaluateCoupon(code, resolved.baseAmountInr);
  if (!check.valid) {
    return res.status(check.status || 400).json({ success: false, message: check.message });
  }

  res.json({
    success: true,
    message: check.isFree
      ? `Coupon "${check.code}" applied! 100% discount — ₹0 payable.`
      : `Coupon "${check.code}" applied! You save ₹${check.discountAmountInr.toLocaleString("en-IN")}.`,
    data: {
      code: check.code,
      description: check.coupon.description || "",
      discountType: check.discountType,
      discountValue: check.discountValue,
      originalAmountInr: check.originalAmountInr,
      discountAmountInr: check.discountAmountInr,
      finalAmountInr: check.finalAmountInr,
      isFree: check.isFree,
    },
  });
};

exports.createOrder = async (req, res) => {
  const { projectId, planId, customAmountInr, couponCode } = req.body || {};
  if (!projectId) {
    return res.status(400).json({ success: false, message: "Please select a project to pay for." });
  }

  const project = await Project.findById(projectId);
  if (!project) {
    return res.status(404).json({ success: false, message: "Project not found." });
  }
  if (!isOwnerOrAdmin(project, req.user)) {
    return res.status(403).json({ success: false, message: "Only the project owner can make listing payments for this project." });
  }
  if (project.paymentStatus === "paid") {
    return res.status(409).json({
      success: false,
      message: "Listing payment is already completed for this project.",
    });
  }

  const resolved = resolvePlanAndAmount(planId, customAmountInr);
  if (resolved.error) {
    return res.status(400).json({ success: false, message: resolved.error });
  }

  let appliedCoupon = null;
  let originalAmountInr = resolved.baseAmountInr;
  let discountAmountInr = 0;
  let finalAmountInr = resolved.baseAmountInr;

  if (couponCode && String(couponCode).trim()) {
    const check = await evaluateCoupon(couponCode, originalAmountInr);
    if (!check.valid) {
      return res.status(check.status || 400).json({ success: false, message: check.message });
    }
    appliedCoupon = check.coupon;
    discountAmountInr = check.discountAmountInr;
    finalAmountInr = check.finalAmountInr;
  }

  // 100% OFF COUPON FLOW — instant waiver, no Razorpay charge needed!
  if (finalAmountInr === 0 && appliedCoupon) {
    const now = new Date();
    const couponRef = `coupon_${String(project._id).slice(-8)}_${Date.now().toString().slice(-8)}`;

    const payment = await Payment.create({
      user: req.user._id,
      project: project._id,
      planId: resolved.planId,
      planName: resolved.planName,
      originalAmountInr,
      discountAmountInr,
      couponCode: appliedCoupon.code,
      paymentMethod: "coupon",
      amountInr: 0,
      amountPaise: 0,
      currency: "INR",
      razorpayOrderId: couponRef,
      razorpayPaymentId: couponRef,
      status: "paid",
      paidAt: now,
    });

    await Coupon.findByIdAndUpdate(appliedCoupon._id, { $inc: { usedCount: 1 } });
    logConversion("coupon_waived", { user: req.user, path: "/pricing", meta: { projectId: String(project._id), couponCode: appliedCoupon.code } });

    const projectUpdate = {
      paymentStatus: "paid",
      listingPlan: `${resolved.planName} (${appliedCoupon.code})`,
      listingAmountPaid: 0,
      paidAt: now,
      razorpayOrderId: couponRef,
      razorpayPaymentId: couponRef,
    };
    if (resolved.planId === "growth" || resolved.planId === "scale" || originalAmountInr >= 25000) {
      projectUpdate.isFeatured = true;
    }

    const updatedProject = await Project.findByIdAndUpdate(
      project._id,
      { $set: projectUpdate },
      { new: true },
    );

    await createNotification({
      user: req.user._id,
      type: "payment_success",
      audience: "user",
      title: `100% fee waived for ${updatedProject?.name || "your project"}`,
      message: `Coupon "${appliedCoupon.code}" applied to ${resolved.planName}. ₹${originalAmountInr.toLocaleString("en-IN")} waived — ₹0 paid!`,
      link: "/my-projects",
      project: project._id,
      meta: { couponCode: appliedCoupon.code, originalAmountInr, discountAmountInr, amountInr: 0 },
    });

    return res.status(200).json({
      success: true,
      message: `Coupon "${appliedCoupon.code}" applied! 100% waived — your listing is marked Paid.`,
      data: {
        freeCheckout: true,
        payment,
        project: updatedProject,
      },
    });
  }

  // Standard / partially discounted Razorpay checkout
  const { keyId, keySecret } = getRazorpayCreds();
  if (!keyId || !keySecret) {
    return res.status(503).json({
      success: false,
      message: "Razorpay keys are not configured on the server. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env.",
    });
  }

  if (finalAmountInr < 1) {
    return res.status(400).json({
      success: false,
      message: "Discounted Razorpay order amount must be either ₹0 (100% off) or at least ₹1.",
    });
  }

  const amountPaise = Math.round(finalAmountInr * 100);
  const receipt = `ib_${String(project._id).slice(-8)}_${Date.now().toString().slice(-8)}`;
  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

  const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${authHeader}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: "INR",
      receipt,
      notes: {
        projectId: String(project._id),
        projectName: project.name,
        planId: resolved.planId,
        couponCode: appliedCoupon ? appliedCoupon.code : "",
        userId: String(req.user._id),
      },
    }),
  });

  const orderData = await rzpRes.json().catch(() => ({}));
  if (!rzpRes.ok || !orderData.id) {
    const errMsg = orderData?.error?.description || orderData?.error?.reason || "Unable to create Razorpay order.";
    return res.status(rzpRes.status >= 400 ? rzpRes.status : 502).json({
      success: false,
      message: `Razorpay error: ${errMsg}`,
    });
  }

  const payment = await Payment.create({
    user: req.user._id,
    project: project._id,
    planId: resolved.planId,
    planName: resolved.planName,
    originalAmountInr,
    discountAmountInr,
    couponCode: appliedCoupon ? appliedCoupon.code : "",
    paymentMethod: "razorpay",
    amountInr: finalAmountInr,
    amountPaise,
    currency: "INR",
    razorpayOrderId: orderData.id,
    status: "created",
  });

  res.status(201).json({
    success: true,
    message: "Razorpay order created",
    data: {
      freeCheckout: false,
      paymentId: payment._id,
      orderId: orderData.id,
      amount: amountPaise,
      amountInr: finalAmountInr,
      originalAmountInr,
      discountAmountInr,
      couponCode: appliedCoupon ? appliedCoupon.code : "",
      currency: "INR",
      keyId,
      plan: { id: resolved.planId, name: resolved.planName, amountInr: finalAmountInr },
      project: { _id: project._id, name: project.name, slug: project.slug },
      prefill: {
        name: req.user.name || "",
        email: req.user.email || "",
        contact: req.user.phone || "",
      },
    },
  });
};

exports.verifyPayment = async (req, res) => {
  const { keySecret } = getRazorpayCreds();
  if (!keySecret) {
    return res.status(503).json({ success: false, message: "Razorpay secret is not configured." });
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ success: false, message: "Incomplete Razorpay payment verification details." });
  }

  const payment = await Payment.findOne({ razorpayOrderId: razorpay_order_id });
  if (!payment) {
    return res.status(404).json({ success: false, message: "Payment order not found." });
  }

  const isAllowedUser = req.user.role === "admin" || String(payment.user) === String(req.user._id);
  if (!isAllowedUser) {
    return res.status(403).json({ success: false, message: "You are not authorized to verify this payment." });
  }

  if (payment.status === "paid") {
    const project = await Project.findById(payment.project);
    return res.json({
      success: true,
      message: "Payment already verified.",
      data: { payment, project },
    });
  }

  const expectedSignature = crypto
    .createHmac("sha256", keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  const sigBuf = Buffer.from(String(razorpay_signature), "utf8");
  const expBuf = Buffer.from(expectedSignature, "utf8");
  const valid = sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);

  if (!valid) {
    payment.status = "failed";
    await payment.save();
    return res.status(400).json({ success: false, message: "Invalid Razorpay payment signature." });
  }

  const now = new Date();
  payment.razorpayPaymentId = razorpay_payment_id;
  payment.razorpaySignature = razorpay_signature;
  payment.status = "paid";
  payment.paidAt = now;
  await payment.save();
  logConversion("payment_completed", { user: req.user, path: "/pricing", meta: { projectId: String(payment.project), amountInr: payment.amountInr } });

  if (payment.couponCode) {
    await Coupon.findOneAndUpdate(
      { code: payment.couponCode },
      { $inc: { usedCount: 1 } },
    ).catch(() => {});
  }

  const originalVal = Number(payment.originalAmountInr || payment.amountInr || 0);
  const projectUpdate = {
    paymentStatus: "paid",
    listingPlan: payment.couponCode ? `${payment.planName} (${payment.couponCode})` : payment.planName,
    listingAmountPaid: payment.amountInr,
    paidAt: now,
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
  };
  if (payment.planId === "growth" || payment.planId === "scale" || originalVal >= 25000) {
    projectUpdate.isFeatured = true;
  }

  const project = await Project.findByIdAndUpdate(
    payment.project,
    { $set: projectUpdate },
    { new: true },
  );

  await createNotification({
    user: payment.user,
    type: "payment_success",
    audience: "user",
    title: `Payment confirmed for ${project?.name || "your project"}`,
    message: `₹${payment.amountInr.toLocaleString("en-IN")} received for ${payment.planName}${payment.couponCode ? ` with coupon ${payment.couponCode}` : ""} (Ref: ${razorpay_payment_id}).`,
    link: "/my-projects",
    project: payment.project,
    meta: { amountInr: payment.amountInr, couponCode: payment.couponCode, planName: payment.planName, razorpayPaymentId: razorpay_payment_id },
  });

  res.json({
    success: true,
    message: `Payment of ₹${payment.amountInr.toLocaleString("en-IN")} verified successfully!`,
    data: { payment, project },
  });
};

exports.listMine = async (req, res) => {
  const payments = await Payment.find({ user: req.user._id })
    .populate("project", "name slug status paymentStatus coverImage")
    .sort({ createdAt: -1 })
    .limit(50);
  res.json({ success: true, data: { payments } });
};

exports.adminList = async (req, res) => {
  const payments = await Payment.find()
    .populate("user", "name email phone")
    .populate("project", "name slug status stage paymentStatus")
    .sort({ createdAt: -1 })
    .limit(100);
  const totalRevenueInr = payments
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + Number(p.amountInr || 0), 0);
  res.json({
    success: true,
    data: {
      payments,
      summary: {
        totalCount: payments.length,
        paidCount: payments.filter((p) => p.status === "paid").length,
        totalRevenueInr,
      },
    },
  });
};
