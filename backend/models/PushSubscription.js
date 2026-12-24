const mongoose = require("mongoose");

const pushSubscriptionSchema = new mongoose.Schema({
  token: { type: String, required: true, unique: true, trim: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
  audience: {
    type: String,
    enum: ["guest", "user", "investor", "admin"],
    default: "guest",
    index: true,
  },
  userAgent: { type: String, trim: true, default: "" },
  lastSeenAt: { type: Date, default: Date.now },
}, { timestamps: true });

module.exports = mongoose.model("PushSubscription", pushSubscriptionSchema);
