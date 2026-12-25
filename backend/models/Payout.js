const mongoose = require("mongoose");

const payoutSchema = new mongoose.Schema(
  {
    recipientUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    recipientType: {
      type: String,
      enum: ["consultant", "investor"],
      required: true,
      index: true,
    },
    recipientName: { type: String, trim: true, default: "" },
    recipientEmail: { type: String, trim: true, default: "" },
    consultant: { type: mongoose.Schema.Types.ObjectId, ref: "Consultant", default: null },

    amountInr: { type: Number, required: true, min: 1 },
    periodLabel: { type: String, trim: true, default: "" },
    payoutMethod: { type: String, enum: ["upi", "bank", "manual"], default: "upi" },
    payoutDetails: {
      upiId: { type: String, trim: true, default: "" },
      accountHolder: { type: String, trim: true, default: "" },
      accountNumber: { type: String, trim: true, default: "" },
      ifscCode: { type: String, trim: true, default: "" },
      bankName: { type: String, trim: true, default: "" },
    },

    status: {
      type: String,
      enum: ["pending", "processing", "paid", "rejected"],
      default: "pending",
      index: true,
    },
    referenceId: { type: String, trim: true, default: "" },
    notes: { type: String, trim: true, maxlength: 500, default: "" },
    requestedAt: { type: Date, default: Date.now },
    paidAt: { type: Date, default: null },
    processedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

payoutSchema.index({ recipientUser: 1, createdAt: -1 });
payoutSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("Payout", payoutSchema);
