const mongoose = require("mongoose");

const lessonSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    durationMinutes: { type: Number, default: 8, min: 0 },
    videoUrl: { type: String, default: "", trim: true },
    description: { type: String, default: "", trim: true, maxlength: 1000 },
    resourcePdfUrl: { type: String, default: "", trim: true },
    isPreview: { type: Boolean, default: false },
  },
  { _id: true },
);

const sectionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    lessons: { type: [lessonSchema], default: [] },
  },
  { _id: true },
);

const courseSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    subtitle: { type: String, default: "", trim: true, maxlength: 320 },
    description: { type: String, default: "", trim: true },
    instructorName: { type: String, default: "Investor Ally Faculty", trim: true, maxlength: 120 },
    instructorTitle: { type: String, default: "Venture & Startup Mentor", trim: true, maxlength: 160 },
    category: {
      type: String,
      default: "Fundraising",
      trim: true,
      index: true,
    },
    level: {
      type: String,
      enum: ["Beginner", "Intermediate", "Advanced", "All Levels"],
      default: "All Levels",
    },
    language: { type: String, default: "English / Hinglish", trim: true },
    thumbnail: { type: String, default: "", trim: true },
    syllabusPdfUrl: { type: String, default: "", trim: true },
    priceInr: { type: Number, default: 999, min: 0 },
    originalPriceInr: { type: Number, default: 2999, min: 0 },
    rating: { type: Number, default: 4.8, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    studentsCount: { type: Number, default: 0, min: 0 },
    whatYouWillLearn: { type: [String], default: [] },
    requirements: { type: [String], default: [] },
    sections: { type: [sectionSchema], default: [] },
    announcements: {
      type: [
        {
          title: { type: String, required: true, trim: true, maxlength: 180 },
          body: { type: String, required: true, trim: true, maxlength: 2000 },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    isFeatured: { type: Boolean, default: false },
    isPublished: { type: Boolean, default: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

module.exports = mongoose.models.Course || mongoose.model("Course", courseSchema);
