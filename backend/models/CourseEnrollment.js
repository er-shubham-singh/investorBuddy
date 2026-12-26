const mongoose = require("mongoose");

const courseEnrollmentSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    amountInr: { type: Number, default: 0, min: 0 },
    paymentStatus: {
      type: String,
      enum: ["paid", "free", "coupon"],
      default: "paid",
    },
    razorpayOrderId: { type: String, default: "", trim: true },
    razorpayPaymentId: { type: String, default: "", trim: true },
    couponCode: { type: String, default: "", trim: true },
    completedLessonIds: { type: [String], default: [] },
    enrolledAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

courseEnrollmentSchema.index({ course: 1, user: 1 }, { unique: true });

module.exports =
  mongoose.models.CourseEnrollment || mongoose.model("CourseEnrollment", courseEnrollmentSchema);
