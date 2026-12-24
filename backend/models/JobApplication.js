const mongoose = require("mongoose");

const jobApplicationSchema = new mongoose.Schema({
  job: { type: mongoose.Schema.Types.ObjectId, ref: "CmsItem" },
  jobTitle: { type: String, required: true, trim: true },
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  phone: { type: String, trim: true, default: "" },
  linkedin: { type: String, trim: true, default: "" },
  portfolio: { type: String, trim: true, default: "" },
  experience: { type: String, trim: true, default: "" },
  coverLetter: { type: String, trim: true, maxlength: 3000, default: "" },
  status: {
    type: String,
    enum: ["new", "shortlisted", "interview", "hired", "rejected"],
    default: "new",
    index: true,
  },
}, { timestamps: true });

module.exports = mongoose.model("JobApplication", jobApplicationSchema);
