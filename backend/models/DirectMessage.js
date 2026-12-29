const mongoose = require("mongoose");

const directMessageSchema = new mongoose.Schema(
  {
    threadKey: { type: String, required: true, index: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    senderName: { type: String, trim: true, default: "" },
    senderRole: { type: String, trim: true, default: "user" },
    senderEmail: { type: String, trim: true, lowercase: true, default: "" },
    recipientUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    recipientType: {
      type: String,
      enum: ["user", "investor", "founder", "cofounder", "consultant"],
      required: true,
    },
    recipientRefId: { type: String, required: true, trim: true },
    recipientName: { type: String, trim: true, default: "" },
    recipientEmail: { type: String, trim: true, lowercase: true, default: "" },
    text: { type: String, required: true, trim: true, maxlength: 2000 },
    creditsUsed: { type: Number, default: 5, min: 0 },
    readAt: { type: Date, default: null },
  },
  { timestamps: true },
);

directMessageSchema.index({ threadKey: 1, createdAt: 1 });
directMessageSchema.index({ recipientUser: 1, readAt: 1, threadKey: 1 });

module.exports = mongoose.model("DirectMessage", directMessageSchema);
