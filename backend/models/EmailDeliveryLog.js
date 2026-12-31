const mongoose = require("mongoose");

const emailDeliveryLogSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, trim: true, lowercase: true, index: true },
    name: { type: String, trim: true, default: "" },
    category: { type: String, trim: true, default: "custom", index: true },
    status: { type: String, enum: ["sent", "failed"], required: true, index: true },
    reason: { type: String, trim: true, default: "" },
    campaignId: { type: mongoose.Schema.Types.ObjectId, ref: "EmailCampaign", default: null },
    subject: { type: String, trim: true, default: "" },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true },
);

emailDeliveryLogSchema.index({ email: 1, category: 1 }, { unique: true });
emailDeliveryLogSchema.index({ status: 1, category: 1, updatedAt: -1 });

module.exports =
  mongoose.models.EmailDeliveryLog ||
  mongoose.model("EmailDeliveryLog", emailDeliveryLogSchema);
