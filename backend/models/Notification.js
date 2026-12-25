const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  type: {
    type: String,
    enum: [
      "outbid",
      "bid_competing",
      "project_bid",
      "bid_status",
      "project_approved",
      "project_rejected",
      "project_updated",
      "payment_success",
      "chat_message",
      "meeting_reminder",
      "system",
    ],
    default: "system",
    index: true,
  },
  audience: {
    type: String,
    enum: ["investor", "user", "both"],
    default: "both",
  },
  title: { type: String, required: true, trim: true },
  message: { type: String, required: true, trim: true },
  link: { type: String, trim: true, default: "" },
  project: { type: mongoose.Schema.Types.ObjectId, ref: "Project" },
  relatedBid: { type: mongoose.Schema.Types.ObjectId, ref: "InvestmentInterest" },
  meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  isRead: { type: Boolean, default: false, index: true },
}, { timestamps: true });

notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });

module.exports = mongoose.model("Notification", notificationSchema);
