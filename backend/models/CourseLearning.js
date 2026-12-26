const mongoose = require("mongoose");

const questionReplySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    userName: { type: String, required: true, trim: true },
    isInstructor: { type: Boolean, default: false },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const courseQuestionSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    lessonId: { type: String, default: "", trim: true, index: true },
    lessonTitle: { type: String, default: "", trim: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    userName: { type: String, required: true, trim: true },
    userRole: { type: String, default: "user", trim: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    body: { type: String, default: "", trim: true, maxlength: 3000 },
    replies: { type: [questionReplySchema], default: [] },
  },
  { timestamps: true },
);

const courseNoteSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    lessonId: { type: String, default: "", trim: true, index: true },
    lessonTitle: { type: String, default: "", trim: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    body: { type: String, required: true, trim: true, maxlength: 3000 },
    timestampLabel: { type: String, default: "", trim: true, maxlength: 20 },
  },
  { timestamps: true },
);

const courseReviewSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    userName: { type: String, required: true, trim: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: "", trim: true, maxlength: 2000 },
  },
  { timestamps: true },
);

courseReviewSchema.index({ course: 1, user: 1 }, { unique: true });

module.exports = {
  CourseQuestion:
    mongoose.models.CourseQuestion || mongoose.model("CourseQuestion", courseQuestionSchema),
  CourseNote: mongoose.models.CourseNote || mongoose.model("CourseNote", courseNoteSchema),
  CourseReview: mongoose.models.CourseReview || mongoose.model("CourseReview", courseReviewSchema),
};
