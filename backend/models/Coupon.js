const mongoose = require("mongoose");

const couponSchema = new mongoose.Schema({
  code: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    trim: true,
    index: true,
  },
  description: { type: String, trim: true, default: "" },
  discountType: {
    type: String,
    enum: ["percent", "flat"],
    default: "percent",
  },
  discountValue: {
    type: Number,
    required: true,
    min: 1,
  },
  minOrderAmountInr: { type: Number, default: 0, min: 0 },
  maxUses: { type: Number, default: 0, min: 0 }, // 0 = unlimited
  usedCount: { type: Number, default: 0, min: 0 },
  expiresAt: { type: Date, default: null },
  isActive: { type: Boolean, default: true, index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });

module.exports = mongoose.model("Coupon", couponSchema);
