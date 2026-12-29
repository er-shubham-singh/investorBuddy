const mongoose = require("mongoose");

const creditTransactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: {
      type: String,
      enum: ["purchase", "coupon", "admin_grant", "welcome_bonus", "profile_view", "chat_message", "email_outreach", "project_slot"],
      required: true,
      index: true,
    },
    amount: { type: Number, required: true }, // Positive for additions, negative for usage
    balanceAfter: { type: Number, required: true, min: 0 },
    projectSlotsDelta: { type: Number, default: 0 },
    description: { type: String, trim: true, default: "" },
    razorpayOrderId: { type: String, trim: true, default: "", index: true },
    razorpayPaymentId: { type: String, trim: true, default: "" },
    planId: { type: String, trim: true, default: "" },
    amountInr: { type: Number, default: 0 },
    couponCode: { type: String, trim: true, uppercase: true, default: "" },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

creditTransactionSchema.index({ user: 1, createdAt: -1 });
creditTransactionSchema.index({ user: 1, type: 1, "meta.targetKey": 1 });

module.exports = mongoose.model("CreditTransaction", creditTransactionSchema);
