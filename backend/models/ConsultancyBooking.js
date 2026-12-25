const mongoose = require("mongoose");

const consultancyBookingSchema = new mongoose.Schema(
  {
    consultant: { type: mongoose.Schema.Types.ObjectId, ref: "Consultant", required: true, index: true },
    clientUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    clientName: { type: String, trim: true, default: "" },
    clientEmail: { type: String, trim: true, default: "" },
    clientPhone: { type: String, trim: true, default: "" },
    topic: { type: String, trim: true, maxlength: 600, default: "" },

    hours: { type: Number, required: true, min: 1, max: 20, default: 1 },
    hourlyFeeInr: { type: Number, required: true, min: 0 },
    originalAmountInr: { type: Number, required: true, min: 0 },
    discountAmountInr: { type: Number, default: 0, min: 0 },
    couponCode: { type: String, trim: true, uppercase: true, default: "" },
    totalAmountInr: { type: Number, required: true, min: 0 },
    platformFeePercent: { type: Number, default: 10, min: 0, max: 100 },
    platformFeeInr: { type: Number, default: 0, min: 0 },
    consultantNetInr: { type: Number, default: 0, min: 0 },
    amountPaise: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "INR" },

    paymentMethod: { type: String, enum: ["razorpay", "coupon"], default: "razorpay" },
    razorpayOrderId: { type: String, required: true, unique: true, index: true },
    razorpayPaymentId: { type: String, default: "" },
    razorpaySignature: { type: String, default: "" },

    status: {
      type: String,
      enum: ["created", "paid", "failed", "completed"],
      default: "created",
      index: true,
    },
    slotId: { type: String, trim: true, default: "" },
    slotDate: { type: String, trim: true, default: "" },
    slotStart: { type: String, trim: true, default: "" },
    slotEnd: { type: String, trim: true, default: "" },
    slotStartAt: { type: Date, default: null, index: true },
    slotEndAt: { type: Date, default: null },
    joinOpensAt: { type: Date, default: null, index: true },
    meetingPlatform: {
      type: String,
      enum: ["google_meet", "zoom", ""],
      default: "google_meet",
    },
    meetingStatus: {
      type: String,
      enum: ["scheduled", "ready", "live", "ended"],
      default: "scheduled",
      index: true,
    },
    meetingUrl: { type: String, trim: true, default: "" },
    calendarUrl: { type: String, trim: true, default: "" },
    meetingProviderNote: { type: String, trim: true, default: "" },
    meetingGeneratedAt: { type: Date, default: null },
    reminder5SentAt: { type: Date, default: null },
    reminder1SentAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    paidAt: { type: Date, default: null },
  },
  { timestamps: true },
);

consultancyBookingSchema.index({ consultant: 1, clientUser: 1, status: 1 });

module.exports = mongoose.model("ConsultancyBooking", consultancyBookingSchema);
