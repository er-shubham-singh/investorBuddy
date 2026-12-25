const mongoose = require("mongoose");

const consultancyMessageSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "ConsultancyBooking", required: true, index: true },
    consultant: { type: mongoose.Schema.Types.ObjectId, ref: "Consultant", required: true, index: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    senderName: { type: String, trim: true, default: "" },
    senderRole: { type: String, enum: ["client", "consultant", "admin"], required: true },
    text: { type: String, required: true, trim: true, maxlength: 2000 },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true },
);

consultancyMessageSchema.index({ booking: 1, createdAt: 1 });

module.exports = mongoose.model("ConsultancyMessage", consultancyMessageSchema);
