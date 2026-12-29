const crypto = require("crypto");
const path = require("path");
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const User = require("../models/User");
const Investor = require("../models/Investor");
const Founder = require("../models/Founder");
const Cofounder = require("../models/Cofounder");
const Consultant = require("../models/Consultant");
const Project = require("../models/Project");
const Coupon = require("../models/Coupon");
const CreditTransaction = require("../models/CreditTransaction");
const DirectMessage = require("../models/DirectMessage");
const { evaluateCoupon } = require("./coupon.controller");
const {
  WELCOME_BONUS_CREDITS,
  PROFILE_VIEW_COSTS,
  CREDIT_COSTS,
  CREDIT_TIERS,
  CREDIT_PLANS,
  getCreditTierForRecipient,
  getViewUnlockCost,
  getPlanById,
  getRoleGroupForRole,
} = require("../config/credits");
const { createNotification } = require("../utils/notifications");
const { emitToUser } = require("../utils/realtime");
const { isZohoEmailConfigured, sendZohoEmail } = require("../utils/zohoEmail");

function getRazorpayCreds() {
  dotenv.config({ path: path.resolve(__dirname, "../.env"), override: true });
  return {
    keyId: String(process.env.RAZORPAY_KEY_ID || "").trim(),
    keySecret: String(process.env.RAZORPAY_KEY_SECRET || "").trim(),
  };
}

function buildThreadKey(senderId, recipientType, recipientRefId, recipientUserId = null) {
  if (recipientUserId) {
    return ["u", ...[String(senderId), String(recipientUserId)].sort()].join("_");
  }
  return `u_${String(senderId)}_${recipientType}_${String(recipientRefId)}`;
}

async function resolveRecipient(recipientType, recipientId) {
  const rawType = String(recipientType || "").trim().toLowerCase();
  const cleanType = ["user", "client", "admin"].includes(rawType)
    ? "user"
    : ["investor", "founder", "cofounder", "consultant"].includes(rawType)
      ? rawType
      : "";
  const cleanId = String(recipientId || "").trim();
  if (!cleanType || !cleanId || !mongoose.Types.ObjectId.isValid(cleanId)) return null;

  async function fallbackToUser(id) {
    const u = await User.findById(id).select("name email role isEmailVerified").lean();
    if (!u) return null;
    return {
      type: "user",
      refId: String(u._id),
      userId: u._id,
      canChat: Boolean(u.isEmailVerified),
      name: u.name || u.email?.split("@")[0] || "Member",
      email: u.email || "",
      ...getCreditTierForRecipient("user", u),
    };
  }

  if (cleanType === "investor") {
    let doc = await Investor.findById(cleanId)
      .populate("user", "email isEmailVerified")
      .select("name email user type dealsCompleted ticketSize")
      .lean();
    if (!doc) {
      doc = await Investor.findOne({ user: cleanId })
        .populate("user", "email isEmailVerified")
        .select("name email user type dealsCompleted ticketSize")
        .lean();
    }
    if (!doc) return fallbackToUser(cleanId);
    const linked = doc.user && typeof doc.user === "object" ? doc.user : null;
    return {
      type: "investor",
      refId: String(doc._id),
      userId: linked ? linked._id : null,
      canChat: Boolean(linked && linked.isEmailVerified),
      name: doc.name,
      email: doc.email || linked?.email || "",
      ...getCreditTierForRecipient("investor", doc),
    };
  }
  if (cleanType === "founder") {
    let doc = await Founder.findById(cleanId)
      .populate("user", "email isEmailVerified")
      .select("name email company isFeatured user")
      .lean();
    if (!doc) {
      doc = await Founder.findOne({ user: cleanId })
        .populate("user", "email isEmailVerified")
        .select("name email company isFeatured user")
        .lean();
    }
    if (!doc) return fallbackToUser(cleanId);
    const linked = doc.user && typeof doc.user === "object" ? doc.user : null;
    return {
      type: "founder",
      refId: String(doc._id),
      userId: linked ? linked._id : null,
      canChat: Boolean(linked && linked.isEmailVerified),
      name: doc.name,
      email: doc.email || linked?.email || "",
      ...getCreditTierForRecipient("founder", doc),
    };
  }
  if (cleanType === "cofounder") {
    let doc = await Cofounder.findById(cleanId)
      .populate("user", "email isEmailVerified")
      .select("name user availability skills")
      .lean();
    if (!doc) {
      doc = await Cofounder.findOne({ user: cleanId })
        .populate("user", "email isEmailVerified")
        .select("name user availability skills")
        .lean();
    }
    if (!doc) return fallbackToUser(cleanId);
    const linked = doc.user && typeof doc.user === "object" ? doc.user : null;
    return {
      type: "cofounder",
      refId: String(doc._id),
      userId: linked ? linked._id : null,
      canChat: Boolean(linked && linked.isEmailVerified),
      name: doc.name,
      email: linked?.email || "",
      ...getCreditTierForRecipient("cofounder", doc),
    };
  }
  if (cleanType === "consultant") {
    let doc = await Consultant.findById(cleanId)
      .populate("user", "email isEmailVerified")
      .select("name email user experienceYears hourlyRate feePerHour")
      .lean();
    if (!doc) {
      doc = await Consultant.findOne({ user: cleanId })
        .populate("user", "email isEmailVerified")
        .select("name email user experienceYears hourlyRate feePerHour")
        .lean();
    }
    if (!doc) return fallbackToUser(cleanId);
    const linked = doc.user && typeof doc.user === "object" ? doc.user : null;
    return {
      type: "consultant",
      refId: String(doc._id),
      userId: linked ? linked._id : null,
      canChat: Boolean(linked && linked.isEmailVerified),
      name: doc.name,
      email: doc.email || linked?.email || "",
      ...getCreditTierForRecipient("consultant", doc),
    };
  }
  return fallbackToUser(cleanId);
}

function emitWalletUpdate(user) {
  if (!user?._id) return;
  emitToUser(user._id, "credits_updated", {
    creditBalance: Number(user.creditBalance || 0),
    projectCredits: Number(user.projectCredits || 0),
    activePlanId: user.activePlanId || "",
    activePlanName: user.activePlanName || "",
  });
}

exports.getPlans = async (req, res) => {
  const { keyId } = getRazorpayCreds();
  res.json({
    success: true,
    data: {
      plansByRole: CREDIT_PLANS,
      costs: CREDIT_COSTS,
      profileViewCosts: PROFILE_VIEW_COSTS,
      welcomeBonusCredits: WELCOME_BONUS_CREDITS,
      tiers: CREDIT_TIERS,
      testMode: /^rzp_test_/i.test(keyId),
    },
  });
};

exports.getMyWallet = async (req, res) => {
  const [user, transactions] = await Promise.all([
    User.findById(req.user._id)
      .select("name email role creditBalance projectCredits activePlanId activePlanName")
      .lean(),
    CreditTransaction.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),
  ]);

  const roleGroup = getRoleGroupForRole(user?.role);
  res.json({
    success: true,
    data: {
      creditBalance: Number(user?.creditBalance || 0),
      projectCredits: Number(user?.projectCredits || 0),
      activePlanId: user?.activePlanId || "",
      activePlanName: user?.activePlanName || "",
      roleGroup,
      plans: CREDIT_PLANS[roleGroup] || CREDIT_PLANS.startup,
      costs: CREDIT_COSTS,
      transactions,
    },
  });
};

exports.createOrder = async (req, res) => {
  const plan = getPlanById(req.body?.planId);
  if (!plan) {
    return res.status(400).json({ success: false, message: "Please select a valid pricing plan." });
  }

  const couponCode = String(req.body?.couponCode || "").trim();
  const originalAmountInr = Number(plan.priceInr);
  let discountAmountInr = 0;
  let finalAmountInr = originalAmountInr;
  let appliedCoupon = null;

  if (couponCode) {
    const check = await evaluateCoupon(couponCode, originalAmountInr);
    if (!check.valid) {
      return res.status(check.status || 400).json({ success: false, message: check.message });
    }
    appliedCoupon = check.coupon;
    discountAmountInr = check.discountAmountInr;
    finalAmountInr = check.finalAmountInr;
  }

  // 100% OFF Coupon — grant credits & project slot immediately!
  if (finalAmountInr === 0 && appliedCoupon) {
    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      {
        $inc: {
          creditBalance: plan.credits,
          projectCredits: plan.projectSlots || 0,
        },
        $set: {
          activePlanId: plan.id,
          activePlanName: plan.name,
        },
      },
      { new: true },
    );

    const tx = await CreditTransaction.create({
      user: req.user._id,
      type: "coupon",
      amount: plan.credits,
      balanceAfter: updatedUser.creditBalance,
      projectSlotsDelta: plan.projectSlots || 0,
      planId: plan.id,
      amountInr: 0,
      couponCode: appliedCoupon.code,
      description: `${plan.name} unlocked via coupon ${appliedCoupon.code} (+${plan.credits} credits${plan.projectSlots ? ` + ${plan.projectSlots} project slot` : ""})`,
    });

    await Coupon.findByIdAndUpdate(appliedCoupon._id, { $inc: { usedCount: 1 } }).catch(() => {});
    emitWalletUpdate(updatedUser);

    createNotification({
      user: req.user._id,
      type: "payment_success",
      audience: req.user.role === "investor" ? "investor" : "user",
      title: `Plan activated: ${plan.name}`,
      message: `Your ${plan.name} was activated via coupon ${appliedCoupon.code}. Wallet balance: ${updatedUser.creditBalance} credits${updatedUser.projectCredits ? ` · ${updatedUser.projectCredits} project slot(s)` : ""}.`,
      link: "/credits",
    }).catch(() => {});

    return res.json({
      success: true,
      message: `${plan.name} activated! +${plan.credits} credits${plan.projectSlots ? ` & ${plan.projectSlots} project listing slot` : ""} added.`,
      data: {
        freeUnlock: true,
        creditBalance: updatedUser.creditBalance,
        projectCredits: updatedUser.projectCredits,
        activePlanName: updatedUser.activePlanName,
        transaction: tx,
      },
    });
  }

  const { keyId, keySecret } = getRazorpayCreds();
  if (!keyId || !keySecret) {
    return res.status(503).json({
      success: false,
      message: "Payment gateway (Razorpay) is not configured yet.",
    });
  }

  const amountPaise = Math.round(finalAmountInr * 100);
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: "INR",
      receipt: `crd_${String(req.user._id).slice(-6)}_${Date.now().toString().slice(-8)}`,
      notes: {
        purpose: "credit_plan",
        planId: plan.id,
        userId: String(req.user._id),
        couponCode: appliedCoupon ? appliedCoupon.code : "",
        credits: String(plan.credits),
        projectSlots: String(plan.projectSlots || 0),
      },
    }),
  });
  const rzpOrder = await rzpRes.json();
  if (!rzpRes.ok || !rzpOrder?.id) {
    return res.status(502).json({
      success: false,
      message: rzpOrder?.error?.description || "Unable to create Razorpay order.",
    });
  }

  res.json({
    success: true,
    data: {
      keyId,
      orderId: rzpOrder.id,
      amountPaise,
      currency: "INR",
      plan,
      originalAmountInr,
      discountAmountInr,
      finalAmountInr,
      couponCode: appliedCoupon ? appliedCoupon.code : "",
      prefill: {
        name: req.user.name || "",
        email: req.user.email || "",
        contact: req.user.phone || req.user.whatsappNumber || "",
      },
    },
  });
};

exports.verifyPayment = async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, planId, couponCode } = req.body || {};
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !planId) {
    return res.status(400).json({ success: false, message: "Missing payment verification fields." });
  }

  const plan = getPlanById(planId);
  if (!plan) {
    return res.status(400).json({ success: false, message: "Invalid plan." });
  }

  const existingTx = await CreditTransaction.findOne({ razorpayOrderId: razorpay_order_id }).lean();
  if (existingTx) {
    const user = await User.findById(req.user._id).select("creditBalance projectCredits activePlanName").lean();
    return res.json({
      success: true,
      message: "Payment already credited.",
      data: {
        creditBalance: Number(user?.creditBalance || 0),
        projectCredits: Number(user?.projectCredits || 0),
        activePlanName: user?.activePlanName || plan.name,
      },
    });
  }

  const { keySecret } = getRazorpayCreds();
  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  const valid =
    expected.length === String(razorpay_signature).length &&
    crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(String(razorpay_signature)));

  if (!valid) {
    return res.status(400).json({ success: false, message: "Invalid payment signature." });
  }

  const updatedUser = await User.findByIdAndUpdate(
    req.user._id,
    {
      $inc: {
        creditBalance: plan.credits,
        projectCredits: plan.projectSlots || 0,
      },
      $set: {
        activePlanId: plan.id,
        activePlanName: plan.name,
      },
    },
    { new: true },
  );

  const tx = await CreditTransaction.create({
    user: req.user._id,
    type: "purchase",
    amount: plan.credits,
    balanceAfter: updatedUser.creditBalance,
    projectSlotsDelta: plan.projectSlots || 0,
    planId: plan.id,
    amountInr: plan.priceInr,
    couponCode: String(couponCode || "").trim().toUpperCase(),
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
    description: `Purchased ${plan.name} (+${plan.credits} credits${plan.projectSlots ? ` + ${plan.projectSlots} project slot` : ""})`,
  });

  if (couponCode) {
    await Coupon.findOneAndUpdate(
      { code: String(couponCode).trim().toUpperCase() },
      { $inc: { usedCount: 1 } },
    ).catch(() => {});
  }

  emitWalletUpdate(updatedUser);

  createNotification({
    user: req.user._id,
    type: "payment_success",
    audience: "both",
    title: `${plan.name} Activated (+${plan.credits} Credits)`,
    message: `Your wallet now has ${updatedUser.creditBalance} credits${updatedUser.projectCredits ? ` and ${updatedUser.projectCredits} project slot(s)` : ""}.`,
    link: "/credits",
  }).catch(() => {});

  res.json({
    success: true,
    message: `${plan.name} activated! +${plan.credits} credits added.`,
    data: {
      creditBalance: updatedUser.creditBalance,
      projectCredits: updatedUser.projectCredits,
      activePlanName: updatedUser.activePlanName,
      transaction: tx,
    },
  });
};

async function isChatUnlockedForRecipient(userId, threadKey, target) {
  if (!userId) return false;

  // Rule: Once ANY message exists in a thread between two people:
  // - Sender already unlocked it on the first message -> unlimited free messages after
  // - Receiver replying MUST NEVER be charged credits -> unlimited free replies
  if (threadKey) {
    const existingThreadMsg = await DirectMessage.exists({ threadKey });
    if (existingThreadMsg) return true;
  }

  const dmOr = [];
  const txOr = [];
  if (threadKey) {
    dmOr.push({ threadKey });
    txOr.push({ "meta.threadKey": threadKey });
  }
  if (target?.type && target?.refId) {
    dmOr.push({ recipientType: target.type, recipientRefId: String(target.refId) });
    txOr.push({ "meta.recipientType": target.type, "meta.recipientRefId": String(target.refId) });
  }
  if (dmOr.length === 0) return false;
  const [dmHit, txHit] = await Promise.all([
    DirectMessage.exists({ sender: userId, creditsUsed: { $gt: 0 }, $or: dmOr }),
    CreditTransaction.exists({ user: userId, type: "chat_message", $or: txOr }),
  ]);
  return Boolean(dmHit || txHit);
}

async function isEmailUnlockedForRecipient(userId, target) {
  if (!userId || !target) return false;
  const orConds = [];
  if (target.email) orConds.push({ "meta.recipientEmail": String(target.email).toLowerCase() });
  if (target.type && target.refId) {
    orConds.push({ "meta.recipientType": target.type, "meta.recipientRefId": String(target.refId) });
  }
  if (orConds.length === 0) return false;
  const txHit = await CreditTransaction.exists({
    user: userId,
    type: "email_outreach",
    $or: orConds,
  });
  return Boolean(txHit);
}

async function resolveViewTarget(recipientType, recipientId) {
  const cleanType = String(recipientType || "").trim().toLowerCase();
  const cleanId = String(recipientId || "").trim();
  if (!cleanId || !mongoose.Types.ObjectId.isValid(cleanId)) return null;

  if (cleanType === "startup" || cleanType === "project") {
    const doc = await Project.findById(cleanId).select("name createdBy isFeatured").lean();
    if (!doc) return null;
    const costInfo = getViewUnlockCost("startup", doc);
    return {
      type: "startup",
      refId: String(doc._id),
      ownerUserId: doc.createdBy ? String(doc.createdBy) : null,
      name: doc.name || "Startup",
      targetKey: `startup:${String(doc._id)}`,
      ...costInfo,
    };
  }

  const target = await resolveRecipient(cleanType, cleanId);
  if (!target) return null;
  const costInfo = getViewUnlockCost(target.type, target);
  return {
    type: target.type,
    refId: target.refId,
    ownerUserId: target.userId ? String(target.userId) : null,
    name: target.name || "Profile",
    targetKey: `${target.type}:${String(target.refId)}`,
    ...costInfo,
  };
}

exports.getViewStatus = async (req, res) => {
  const target = await resolveViewTarget(req.query.recipientType, req.query.recipientId);
  if (!target) {
    return res.json({
      success: true,
      data: {
        unlocked: false,
        cost: PROFILE_VIEW_COSTS.low,
        tierLabel: "Entry Tier",
        name: "",
      },
    });
  }
  const isAdmin = req.user.role === "admin";
  const isOwner = Boolean(target.ownerUserId && String(req.user._id) === target.ownerUserId);
  if (isAdmin || isOwner) {
    return res.json({
      success: true,
      data: {
        unlocked: true,
        isAdmin,
        isOwner,
        cost: 0,
        tierLabel: target.tierLabel,
        name: target.name,
        targetKey: target.targetKey,
      },
    });
  }
  const existing = await CreditTransaction.exists({
    user: req.user._id,
    type: "profile_view",
    "meta.targetKey": target.targetKey,
  });
  return res.json({
    success: true,
    data: {
      unlocked: Boolean(existing),
      isAdmin: false,
      isOwner: false,
      cost: existing ? 0 : target.viewCost,
      tierLabel: target.tierLabel,
      name: target.name,
      targetKey: target.targetKey,
    },
  });
};

exports.unlockProfileView = async (req, res) => {
  const { recipientType, recipientId } = req.body || {};
  const target = await resolveViewTarget(recipientType, recipientId);
  if (!target) {
    return res.status(404).json({ success: false, message: "Profile not found." });
  }

  const isAdmin = req.user.role === "admin";
  const isOwner = Boolean(target.ownerUserId && String(req.user._id) === target.ownerUserId);
  if (isAdmin || isOwner) {
    return res.json({
      success: true,
      data: {
        unlocked: true,
        alreadyUnlocked: true,
        creditsUsed: 0,
        creditBalance: Number(req.user.creditBalance || 0),
        name: target.name,
        targetKey: target.targetKey,
      },
    });
  }

  const existing = await CreditTransaction.exists({
    user: req.user._id,
    type: "profile_view",
    "meta.targetKey": target.targetKey,
  });
  if (existing) {
    const fresh = await User.findById(req.user._id).select("creditBalance").lean();
    return res.json({
      success: true,
      data: {
        unlocked: true,
        alreadyUnlocked: true,
        creditsUsed: 0,
        creditBalance: Number(fresh?.creditBalance || 0),
        name: target.name,
        targetKey: target.targetKey,
      },
    });
  }

  const cost = Number(target.viewCost || PROFILE_VIEW_COSTS.low);
  const updatedUser = await User.findOneAndUpdate(
    { _id: req.user._id, creditBalance: { $gte: cost } },
    { $inc: { creditBalance: -cost } },
    { returnDocument: "after" },
  );

  if (!updatedUser) {
    const fresh = await User.findById(req.user._id).select("creditBalance").lean();
    return res.status(402).json({
      success: false,
      code: "LOW_CREDITS",
      required: cost,
      balance: Number(fresh?.creditBalance || 0),
      message: `Viewing ${target.name} requires ${cost} credits once (future views are free). Add credits to continue.`,
    });
  }

  await CreditTransaction.create({
    user: req.user._id,
    type: "profile_view",
    amount: -cost,
    balanceAfter: updatedUser.creditBalance,
    description: `Unlocked full details: ${target.name} (${target.type})`,
    meta: {
      targetKey: target.targetKey,
      recipientType: target.type,
      recipientRefId: target.refId,
    },
  });

  emitWalletUpdate(updatedUser);

  return res.json({
    success: true,
    message: `Unlocked ${target.name} (-${cost} credits · free to view again)`,
    data: {
      unlocked: true,
      alreadyUnlocked: false,
      creditsUsed: cost,
      creditBalance: Number(updatedUser.creditBalance || 0),
      name: target.name,
      targetKey: target.targetKey,
    },
  });
};

exports.getUnlockStatus = async (req, res) => {
  if (req.user.role === "admin") {
    return res.json({
      success: true,
      data: { chatUnlocked: true, emailUnlocked: true, isAdmin: true },
    });
  }
  const recipientType = String(req.query.recipientType || "").trim();
  const recipientId = String(req.query.recipientId || "").trim();
  const rawEmail = String(req.query.email || "").trim().toLowerCase();

  let target = null;
  if (recipientType && recipientId) {
    target = await resolveRecipient(recipientType, recipientId);
  }
  if (!target && rawEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
    target = {
      type: "external",
      refId: rawEmail,
      userId: null,
      name: rawEmail,
      email: rawEmail,
      ...getCreditTierForRecipient("external"),
    };
  }
  if (!target) {
    return res.json({
      success: true,
      data: { chatUnlocked: false, emailUnlocked: false, tier: "low", tierLabel: "Entry Tier", creditCost: CREDIT_COSTS.low },
    });
  }

  const threadKey =
    target.type !== "external"
      ? buildThreadKey(req.user._id, target.type, target.refId, target.userId)
      : "";

  const [chatUnlocked, emailUnlocked] = await Promise.all([
    threadKey ? isChatUnlockedForRecipient(req.user._id, threadKey, target) : false,
    isEmailUnlockedForRecipient(req.user._id, target),
  ]);

  res.json({
    success: true,
    data: {
      chatUnlocked,
      emailUnlocked,
      canChat: Boolean(target.canChat),
      threadKey,
      tier: target.tier || "low",
      tierLabel: target.tierLabel || "Entry Tier",
      creditCost: Number(target.creditCost || CREDIT_COSTS.low),
    },
  });
};

exports.sendCreditEmail = async (req, res) => {
  const { recipientType, recipientId, toEmail, toName, subject, message } = req.body || {};
  const cleanSubject = String(subject || "").trim().slice(0, 140);
  const cleanMessage = String(message || "").trim().slice(0, 4000);

  if (!cleanSubject || !cleanMessage) {
    return res.status(400).json({ success: false, message: "Subject and message are required." });
  }

  let target = null;
  if (recipientType && recipientId) {
    target = await resolveRecipient(recipientType, recipientId);
  }
  if (!target && toEmail) {
    const cleanEmail = String(toEmail).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: "Please enter a valid recipient email address." });
    }
    target = {
      type: "external",
      refId: cleanEmail,
      userId: null,
      name: String(toName || cleanEmail.split("@")[0]).trim(),
      email: cleanEmail,
      ...getCreditTierForRecipient("external"),
    };
  }
  if (!target) {
    return res.status(404).json({ success: false, message: "Please select a recipient or enter a valid email address." });
  }
  if (!target.email) {
    return res.status(400).json({
      success: false,
      message: "This contact does not have an email address listed yet.",
    });
  }

  const isAdmin = req.user.role === "admin";
  const alreadyUnlocked = isAdmin ? true : await isEmailUnlockedForRecipient(req.user._id, target);
  const tierCost = Number(target.creditCost || CREDIT_COSTS.mid);
  const cost = isAdmin || alreadyUnlocked ? 0 : tierCost;
  let updatedUser = req.user;

  if (cost > 0) {
    updatedUser = await User.findOneAndUpdate(
      { _id: req.user._id, creditBalance: { $gte: cost } },
      { $inc: { creditBalance: -cost } },
      { new: true },
    );
    if (!updatedUser) {
      const fresh = await User.findById(req.user._id).select("creditBalance").lean();
      return res.status(402).json({
        success: false,
        code: "LOW_CREDITS",
        required: cost,
        balance: Number(fresh?.creditBalance || 0),
        message: `Low credits! Unlocking email outreach for ${target.name} requires ${cost} credits (one-time). Future emails to them are free.`,
      });
    }
  }

  let zohoDelivered = false;
  if (isZohoEmailConfigured()) {
    const emailBody = [
      `Hi ${target.name},`,
      "",
      cleanMessage,
      "",
      "---",
      `Sent by ${req.user.name}${req.user.email ? ` (${req.user.email})` : ""}${req.user.company ? ` · ${req.user.company}` : ""} via Investor Ally.`,
    ].join("\n");

    const sent = await sendZohoEmail({
      to: { email: target.email, name: target.name },
      title: cleanSubject,
      message: emailBody,
      link: "https://www.investorally.cv",
    }).catch((err) => ({ sent: 0, failed: 1, skipped: false, lastError: err?.message || "Send failed" }));

    zohoDelivered = Boolean(sent && Number(sent.sent || 0) > 0);
    if (!zohoDelivered) {
      if (cost > 0) {
        // Refund credits cleanly if email provider rejected delivery or recipient unsubscribed
        updatedUser = await User.findByIdAndUpdate(
          req.user._id,
          { $inc: { creditBalance: cost } },
          { new: true },
        );
        emitWalletUpdate(updatedUser);
      }
      if (sent?.skipped && sent?.reason === "recipient_unsubscribed") {
        return res.status(400).json({
          success: false,
          message: `This recipient has unsubscribed from emails.${cost > 0 ? " Your credits were refunded." : ""}`,
        });
      }
      const errDetail = sent?.lastError ? ` (${sent.lastError})` : sent?.reason ? ` (${sent.reason})` : "";
      console.error("[credit.sendEmail] Zoho delivery failed:", {
        to: target.email,
        sent,
      });
      return res.status(502).json({
        success: false,
        message: `Email service could not deliver right now${errDetail}.${cost > 0 ? " Your credits were refunded." : ""}`,
      });
    }
  } else {
    if (cost > 0) {
      updatedUser = await User.findByIdAndUpdate(
        req.user._id,
        { $inc: { creditBalance: cost } },
        { new: true },
      );
      emitWalletUpdate(updatedUser);
    }
    return res.status(503).json({
      success: false,
      message: `Email delivery service (Zoho) is not configured.${cost > 0 ? " Your credits were refunded." : ""}`,
    });
  }

  if (cost > 0) {
    await CreditTransaction.create({
      user: req.user._id,
      type: "email_outreach",
      amount: -cost,
      balanceAfter: updatedUser.creditBalance,
      description: `Email sent to ${target.name} (${target.type}) — "${cleanSubject}"`,
      meta: { recipientType: target.type, recipientRefId: target.refId, recipientEmail: target.email },
    });
  }

  emitWalletUpdate(updatedUser);

  // Send confirmation email copy to sender's own email account (non-blocking)
  if (req.user.email && req.user.email.toLowerCase() !== String(target.email || "").toLowerCase()) {
    sendZohoEmail({
      to: { email: req.user.email, name: req.user.name || "Member" },
      title: `Email sent confirmation: ${target.name}`,
      message: [
        `Hi ${req.user.name || "there"},`,
        "",
        "Your email was delivered successfully via Investor Ally.",
        "",
        `Recipient: ${target.name}`,
        `Subject: ${cleanSubject}`,
        `Credits Used: ${cost > 0 ? `${cost} credits (one-time unlock)` : "0 credits (Free)"}`,
        `Remaining Balance: ${Number(updatedUser.creditBalance || 0)} credits`,
      ].join("\n"),
      link: "https://www.investorally.cv/chat",
    }).catch(() => {});
  }

  res.json({
    success: true,
    message:
      cost > 0
        ? `Email sent to ${target.name}! (-${cost} credits · future emails to them are free)`
        : `Email sent to ${target.name}!${isAdmin ? "" : " (Already unlocked · Free)"}`,
    data: {
      creditBalance: Number(updatedUser.creditBalance || 0),
      creditsUsed: cost,
      alreadyUnlocked,
      sentViaZoho: zohoDelivered,
    },
  });
};

exports.listThreads = async (req, res) => {
  const uid = String(req.user._id);
  const [messages, unreadAgg] = await Promise.all([
    DirectMessage.find({
      $or: [{ sender: req.user._id }, { recipientUser: req.user._id }],
    })
      .sort({ createdAt: -1 })
      .limit(300)
      .lean(),
    DirectMessage.aggregate([
      {
        $match: {
          recipientUser: req.user._id,
          $or: [{ readAt: null }, { readAt: { $exists: false } }],
        },
      },
      { $group: { _id: "$threadKey", count: { $sum: 1 } } },
    ]),
  ]);

  const unreadMap = new Map(unreadAgg.map((row) => [row._id, Number(row.count || 0)]));
  const byThread = new Map();
  for (const m of messages) {
    if (byThread.has(m.threadKey)) continue;
    const isMeSender = String(m.sender) === uid;
    byThread.set(m.threadKey, {
      threadKey: m.threadKey,
      lastMessage: m.text,
      lastAt: m.createdAt,
      lastFromMe: isMeSender,
      otherName: (isMeSender ? m.recipientName : m.senderName) || "Member",
      // When replying to a sender, `otherRefId` is always their User._id -> use "user"
      // so resolveRecipient() never fails trying to look up a User._id inside Founder/Investor/etc.
      otherType: isMeSender ? m.recipientType : "user",
      otherRoleLabel: isMeSender ? m.recipientType : m.senderRole || "member",
      otherRefId: isMeSender ? m.recipientRefId : String(m.sender),
      hasEmail: Boolean(isMeSender ? m.recipientEmail : m.senderEmail),
      unreadCount: unreadMap.get(m.threadKey) || 0,
    });
  }

  const threads = Array.from(byThread.values());
  const totalUnread = threads.reduce((sum, t) => sum + Number(t.unreadCount || 0), 0);
  // Every existing conversation thread is already unlocked for BOTH sender (1st msg paid)
  // and receiver (replies are always free — 0 credits deducted).
  threads.forEach((t) => {
    t.chatUnlocked = true;
  });

  res.json({
    success: true,
    data: { threads, totalUnread },
  });
};

exports.getThreadMessages = async (req, res) => {
  const threadKey = String(req.params.threadKey || "").trim();
  if (!threadKey) {
    return res.status(400).json({ success: false, message: "Missing thread key." });
  }
  const [messages] = await Promise.all([
    DirectMessage.find({
      threadKey,
      $or: [{ sender: req.user._id }, { recipientUser: req.user._id }],
    })
      .sort({ createdAt: 1 })
      .limit(200)
      .lean(),
    DirectMessage.updateMany(
      {
        threadKey,
        recipientUser: req.user._id,
        $or: [{ readAt: null }, { readAt: { $exists: false } }],
      },
      { $set: { readAt: new Date() } },
    ).catch(() => {}),
  ]);

  res.json({ success: true, data: { messages } });
};

exports.markThreadRead = async (req, res) => {
  const threadKey = String(req.params.threadKey || "").trim();
  if (!threadKey) {
    return res.status(400).json({ success: false, message: "Missing thread key." });
  }
  const result = await DirectMessage.updateMany(
    {
      threadKey,
      recipientUser: req.user._id,
      $or: [{ readAt: null }, { readAt: { $exists: false } }],
    },
    { $set: { readAt: new Date() } },
  );
  res.json({ success: true, data: { markedRead: result.modifiedCount || 0 } });
};

exports.sendDirectMessage = async (req, res) => {
  const { recipientType, recipientId, text } = req.body || {};
  const cleanText = String(text || "").trim();
  if (!cleanText) {
    return res.status(400).json({ success: false, message: "Please enter a message." });
  }
  if (cleanText.length > 2000) {
    return res.status(400).json({ success: false, message: "Message must be under 2,000 characters." });
  }

  const target = await resolveRecipient(recipientType, recipientId);
  if (!target) {
    return res.status(404).json({ success: false, message: "Recipient not found." });
  }
  if (!target.canChat && req.user.role !== "admin") {
    return res.status(403).json({
      success: false,
      code: "CHAT_UNAVAILABLE",
      message: "Chat is only available for accounts with a verified email. Please use Email outreach instead.",
    });
  }

  const threadKey = buildThreadKey(req.user._id, target.type, target.refId, target.userId);
  const isAdmin = req.user.role === "admin";
  const alreadyUnlocked = isAdmin
    ? true
    : await isChatUnlockedForRecipient(req.user._id, threadKey, target);
  const tierCost = Number(target.creditCost || CREDIT_COSTS.low);
  const cost = isAdmin || alreadyUnlocked ? 0 : tierCost;
  let updatedUser = req.user;

  if (cost > 0) {
    updatedUser = await User.findOneAndUpdate(
      { _id: req.user._id, creditBalance: { $gte: cost } },
      { $inc: { creditBalance: -cost } },
      { new: true },
    );
    if (!updatedUser) {
      const fresh = await User.findById(req.user._id).select("creditBalance").lean();
      return res.status(402).json({
        success: false,
        code: "LOW_CREDITS",
        required: cost,
        balance: Number(fresh?.creditBalance || 0),
        message: `Chat locked — unlocking chat with ${target.name} requires ${cost} credits (one-time). Further messages to them are free.`,
      });
    }
  }

  const msg = await DirectMessage.create({
    threadKey,
    sender: req.user._id,
    senderName: req.user.name || req.user.email?.split("@")[0] || "Member",
    senderRole: req.user.role,
    senderEmail: req.user.email || "",
    recipientUser: target.userId || null,
    recipientType: target.type,
    recipientRefId: target.refId,
    recipientName: target.name,
    recipientEmail: target.email || "",
    text: cleanText,
    creditsUsed: cost,
  });

  if (cost > 0) {
    await CreditTransaction.create({
      user: req.user._id,
      type: "chat_message",
      amount: -cost,
      balanceAfter: updatedUser.creditBalance,
      description: `Chat message sent to ${target.name} (${target.type})`,
      meta: { threadKey, recipientType: target.type, recipientRefId: target.refId },
    });
  }

  emitWalletUpdate(updatedUser);

  // Live delivery if recipient has an active platform account
  const senderLabel = req.user.name || req.user.email?.split("@")[0] || "Member";
  if (target.userId && String(target.userId) !== String(req.user._id)) {
    emitToUser(target.userId, "direct_message", msg);
    createNotification({
      user: target.userId,
      type: "chat_message",
      audience: "both",
      title: `New message from ${senderLabel}`,
      message: cleanText.slice(0, 140),
      link: `/chat?thread=${encodeURIComponent(threadKey)}`,
      meta: { threadKey, tag: `dm-${threadKey}` },
    }).catch(() => {});
  }

  // ALWAYS deliver full chat message copy to receiver's email via Zoho ZeptoMail when available
  if (target.email && isZohoEmailConfigured()) {
    const replyHint = req.user.email || req.user.phone || "Investor Ally";
    sendZohoEmail({
      to: { email: target.email, name: target.name },
      title: `New message from ${senderLabel} on Investor Ally`,
      message: [
        `Hi ${target.name},`,
        "",
        `${senderLabel}${req.user.company ? ` (${req.user.company})` : ""} sent you a message:`,
        "",
        cleanText,
        "",
        `Reply for free on Investor Ally Chat or contact: ${replyHint}`,
      ].join("\n"),
      link: target.userId
        ? `https://www.investorally.cv/chat?thread=${encodeURIComponent(threadKey)}`
        : "https://www.investorally.cv/chat",
    }).catch(() => {});
  }

  res.status(201).json({
    success: true,
    data: {
      message: msg,
      threadKey,
      creditBalance: Number(updatedUser.creditBalance || 0),
      creditsUsed: cost,
      alreadyUnlocked,
      chatUnlocked: true,
    },
  });
};
