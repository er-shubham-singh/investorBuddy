const mongoose = require("mongoose");

const analyticsEventSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["pageview", "registration", "conversion", "error", "feedback"],
      required: true,
      index: true,
    },
    eventName: { type: String, trim: true, default: "" },
    path: { type: String, trim: true, default: "", maxlength: 300 },
    referrer: { type: String, trim: true, default: "", maxlength: 400 },
    sessionId: { type: String, trim: true, default: "", maxlength: 80 },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    role: { type: String, trim: true, default: "" },
    statusCode: { type: Number, default: 0 },
    source: { type: String, enum: ["client", "server", ""], default: "" },
    message: { type: String, trim: true, default: "", maxlength: 1200 },
    rating: { type: Number, min: 1, max: 5, default: null },
    category: { type: String, trim: true, default: "" },
    email: { type: String, trim: true, default: "", maxlength: 200 },
    status: {
      type: String,
      enum: ["open", "reviewed", "resolved"],
      default: "open",
    },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

analyticsEventSchema.index({ type: 1, createdAt: -1 });
analyticsEventSchema.index({ type: 1, eventName: 1, createdAt: -1 });

module.exports = mongoose.model("AnalyticsEvent", analyticsEventSchema);
