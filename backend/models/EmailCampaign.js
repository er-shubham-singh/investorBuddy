const mongoose = require("mongoose");

const failedEntrySchema = new mongoose.Schema(
  {
    email: { type: String, trim: true, lowercase: true },
    name: { type: String, trim: true, default: "" },
    reason: { type: String, trim: true, default: "Delivery failed" },
  },
  { _id: false },
);

const emailCampaignSchema = new mongoose.Schema(
  {
    subject: { type: String, required: true, trim: true, maxlength: 200 },
    body: { type: String, required: true, trim: true, maxlength: 8000 },
    buttonLabel: { type: String, trim: true, default: "Open Dashboard", maxlength: 80 },
    buttonUrl: { type: String, trim: true, default: "", maxlength: 500 },
    useAutoClaimLink: { type: Boolean, default: true },
    category: { type: String, trim: true, default: "custom" },
    totalTargeted: { type: Number, default: 0, min: 0 },
    processedCount: { type: Number, default: 0, min: 0 },
    sentCount: { type: Number, default: 0, min: 0 },
    failedCount: { type: Number, default: 0, min: 0 },
    skippedUnsubscribedCount: { type: Number, default: 0, min: 0 },
    skippedAlreadySentCount: { type: Number, default: 0, min: 0 },
    stopReason: { type: String, trim: true, default: "" },
    status: {
      type: String,
      enum: ["queued", "running", "completed", "cancelled", "failed"],
      default: "completed",
      index: true,
    },
    completedAt: { type: Date, default: null },
    failedDetails: { type: [failedEntrySchema], default: [] },
    skippedDetails: { type: [failedEntrySchema], default: [] },
    sentBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    sentByName: { type: String, trim: true, default: "" },
  },
  { timestamps: true },
);

emailCampaignSchema.index({ createdAt: -1 });

module.exports =
  mongoose.models.EmailCampaign || mongoose.model("EmailCampaign", emailCampaignSchema);
