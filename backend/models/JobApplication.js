const mongoose = require("mongoose");

const APPLICATION_STATUSES = [
  "new",
  "screening",
  "shortlisted",
  "next_round",
  "interview",
  "technical_round",
  "hr_round",
  "offer",
  "hired",
  "on_hold",
  "rejected",
];

const stageHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: APPLICATION_STATUSES, required: true },
    round: { type: String, trim: true, default: "" },
    note: { type: String, trim: true, default: "" },
    interviewDate: { type: Date, default: null },
    interviewTime: { type: String, trim: true, default: "" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const jobApplicationSchema = new mongoose.Schema(
  {
    job: { type: mongoose.Schema.Types.ObjectId, ref: "CmsItem", default: null, index: true },
    applicantUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    jobTitle: { type: String, required: true, trim: true },
    company: { type: String, trim: true, default: "Investor Ally" },
    department: { type: String, trim: true, default: "" },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    phone: { type: String, trim: true, default: "" },
    degree: { type: String, trim: true, default: "", index: true },
    college: { type: String, trim: true, default: "" },
    designation: { type: String, trim: true, default: "", index: true },
    currentCompany: { type: String, trim: true, default: "" },
    location: { type: String, trim: true, default: "" },
    skills: { type: [String], default: [] },
    experience: { type: String, trim: true, default: "" },
    currentCtc: { type: String, trim: true, default: "" },
    expectedCtc: { type: String, trim: true, default: "" },
    noticePeriod: { type: String, trim: true, default: "" },
    linkedin: { type: String, trim: true, default: "" },
    portfolio: { type: String, trim: true, default: "" },
    resumeFileName: { type: String, trim: true, default: "" },
    coverLetter: { type: String, trim: true, maxlength: 3000, default: "" },
    appliedDate: { type: Date, default: Date.now, index: true },
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      default: "new",
      index: true,
    },
    currentRound: { type: String, trim: true, default: "Application Review" },
    interviewDate: { type: Date, default: null, index: true },
    interviewTime: { type: String, trim: true, default: "" },
    interviewMode: {
      type: String,
      enum: ["", "online", "phone", "in_person"],
      default: "",
    },
    interviewLink: { type: String, trim: true, default: "" },
    interviewerName: { type: String, trim: true, default: "" },
    rating: { type: Number, min: 0, max: 5, default: 0 },
    adminNotes: { type: String, trim: true, maxlength: 3000, default: "" },
    stageHistory: { type: [stageHistorySchema], default: [] },
  },
  { timestamps: true },
);

jobApplicationSchema.index({ jobTitle: "text", name: "text", degree: "text", designation: "text", skills: "text" });

module.exports = mongoose.model("JobApplication", jobApplicationSchema);
module.exports.APPLICATION_STATUSES = APPLICATION_STATUSES;
