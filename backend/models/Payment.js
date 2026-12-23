const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true, index: true },
  planId: { type: String, required: true, trim: true },
  planName: { type: String, required: true, trim: true },
  originalAmountInr: { type: Number, default: 0, min: 0 },
  discountAmountInr: { type: Number, default: 0, min: 0 },
  couponCode: { type: String, trim: true, uppercase: true, default: "" },
  paymentMethod: { type: String, enum: ["razorpay", "coupon"], default: "razorpay" },
  amountInr: { type: Number, required: true, min: 0 },
  amountPaise: { type: Number, required: true, min: 0 },
  currency: { type: String, default: "INR" },
  razorpayOrderId: { type: String, required: true, unique: true, index: true },
  razorpayPaymentId: { type: String, default: "" },
  razorpaySignature: { type: String, default: "" },
  status: { type: String, enum: ["created", "paid", "failed"], default: "created", index: true },
  paidAt: Date,
}, { timestamps: true });

module.exports = mongoose.model("Payment", paymentSchema);
