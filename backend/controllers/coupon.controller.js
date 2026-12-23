const Coupon = require("../models/Coupon");

const DEFAULT_COUPON_CODE = "FREE100";

function normalizeCode(raw) {
  return String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

async function evaluateCoupon(rawCode, baseAmountInr) {
  const code = normalizeCode(rawCode);
  if (!code) {
    return { valid: false, status: 400, message: "Please enter a coupon code." };
  }

  const coupon = await Coupon.findOne({ code });
  if (!coupon) {
    return { valid: false, status: 404, message: `Coupon "${code}" was not found.` };
  }
  if (!coupon.isActive) {
    return { valid: false, status: 400, message: `Coupon "${code}" is currently inactive.` };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
    return { valid: false, status: 400, message: `Coupon "${code}" has expired.` };
  }
  if (coupon.maxUses > 0 && coupon.usedCount >= coupon.maxUses) {
    return { valid: false, status: 400, message: `Coupon "${code}" has reached its usage limit.` };
  }
  if (coupon.minOrderAmountInr > 0 && baseAmountInr < coupon.minOrderAmountInr) {
    return {
      valid: false,
      status: 400,
      message: `Coupon "${code}" requires a minimum order of ₹${coupon.minOrderAmountInr.toLocaleString("en-IN")}.`,
    };
  }

  let discountAmountInr = 0;
  if (coupon.discountType === "percent") {
    const pct = Math.min(100, Math.max(0, Number(coupon.discountValue || 0)));
    discountAmountInr = Math.round((baseAmountInr * pct) / 100);
  } else {
    discountAmountInr = Math.round(Number(coupon.discountValue || 0));
  }
  discountAmountInr = Math.min(baseAmountInr, Math.max(0, discountAmountInr));
  const finalAmountInr = Math.max(0, baseAmountInr - discountAmountInr);

  return {
    valid: true,
    coupon,
    code: coupon.code,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    originalAmountInr: baseAmountInr,
    discountAmountInr,
    finalAmountInr,
    isFree: finalAmountInr === 0,
  };
}

async function ensureDefaultCoupon() {
  try {
    const exists = await Coupon.findOne({ code: DEFAULT_COUPON_CODE });
    if (!exists) {
      await Coupon.create({
        code: DEFAULT_COUPON_CODE,
        description: "100% off startup project listing fee (full waiver)",
        discountType: "percent",
        discountValue: 100,
        minOrderAmountInr: 0,
        maxUses: 0, // unlimited
        isActive: true,
      });
      console.log(`Seeded default 100% OFF coupon: ${DEFAULT_COUPON_CODE}`);
    }
  } catch (err) {
    console.error("Default coupon seed check failed:", err.message);
  }
}

exports.evaluateCoupon = evaluateCoupon;
exports.ensureDefaultCoupon = ensureDefaultCoupon;
exports.normalizeCode = normalizeCode;

exports.listCoupons = async (req, res) => {
  await ensureDefaultCoupon();
  const coupons = await Coupon.find().sort({ createdAt: -1 }).limit(100);
  const summary = {
    total: coupons.length,
    active: coupons.filter((c) => c.isActive).length,
    totalRedemptions: coupons.reduce((sum, c) => sum + Number(c.usedCount || 0), 0),
  };
  res.json({ success: true, data: { coupons, summary } });
};

exports.createCoupon = async (req, res) => {
  const {
    code,
    description,
    discountType,
    discountValue,
    minOrderAmountInr,
    maxUses,
    expiresAt,
    isActive,
  } = req.body || {};

  const cleanCode = normalizeCode(code);
  if (!cleanCode || cleanCode.length < 3 || !/^[A-Z0-9_-]+$/.test(cleanCode)) {
    return res.status(400).json({
      success: false,
      message: "Coupon code must be at least 3 characters (letters, numbers, - or _).",
    });
  }

  const safeType = discountType === "flat" ? "flat" : "percent";
  const numericValue = Number(discountValue || 0);
  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    return res.status(400).json({ success: false, message: "Discount value must be greater than 0." });
  }
  if (safeType === "percent" && numericValue > 100) {
    return res.status(400).json({ success: false, message: "Percentage discount cannot exceed 100%." });
  }

  if (await Coupon.findOne({ code: cleanCode })) {
    return res.status(409).json({ success: false, message: `Coupon code "${cleanCode}" already exists.` });
  }

  const coupon = await Coupon.create({
    code: cleanCode,
    description: String(description || "").trim(),
    discountType: safeType,
    discountValue: numericValue,
    minOrderAmountInr: Math.max(0, Number(minOrderAmountInr || 0)),
    maxUses: Math.max(0, Math.floor(Number(maxUses || 0))),
    expiresAt: expiresAt ? new Date(expiresAt) : null,
    isActive: isActive !== false,
    createdBy: req.user._id,
  });

  res.status(201).json({
    success: true,
    message: `Coupon "${coupon.code}" created successfully.`,
    data: { coupon },
  });
};

exports.updateCoupon = async (req, res) => {
  const updates = {};
  if (req.body.description !== undefined) updates.description = String(req.body.description || "").trim();
  if (req.body.isActive !== undefined) updates.isActive = Boolean(req.body.isActive);
  if (req.body.maxUses !== undefined) updates.maxUses = Math.max(0, Math.floor(Number(req.body.maxUses || 0)));
  if (req.body.minOrderAmountInr !== undefined) updates.minOrderAmountInr = Math.max(0, Number(req.body.minOrderAmountInr || 0));
  if (req.body.expiresAt !== undefined) updates.expiresAt = req.body.expiresAt ? new Date(req.body.expiresAt) : null;
  if (req.body.discountType !== undefined) updates.discountType = req.body.discountType === "flat" ? "flat" : "percent";
  if (req.body.discountValue !== undefined) {
    const val = Number(req.body.discountValue || 0);
    if (!Number.isFinite(val) || val <= 0) {
      return res.status(400).json({ success: false, message: "Discount value must be greater than 0." });
    }
    updates.discountValue = val;
  }

  const coupon = await Coupon.findByIdAndUpdate(
    req.params.id,
    { $set: updates },
    { new: true, runValidators: true },
  );
  if (!coupon) {
    return res.status(404).json({ success: false, message: "Coupon not found." });
  }
  res.json({ success: true, message: "Coupon updated.", data: { coupon } });
};

exports.deleteCoupon = async (req, res) => {
  const coupon = await Coupon.findByIdAndDelete(req.params.id);
  if (!coupon) {
    return res.status(404).json({ success: false, message: "Coupon not found." });
  }
  res.json({ success: true, message: `Coupon "${coupon.code}" deleted.` });
};
