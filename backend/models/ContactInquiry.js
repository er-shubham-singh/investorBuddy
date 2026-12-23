const mongoose = require("mongoose");

const contactInquirySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  inquiryType: {
    type: String,
    enum: ["General", "Project Listing", "External Startup Onboarding", "Global Investor Partnership", "Ricoz Innovations Startup", "Recoz Innovations Startup"],
    default: "General",
  },
  organization: { type: String, trim: true },
  message: { type: String, required: true, trim: true, maxlength: 3000 },
  status: { type: String, enum: ["new", "in_review", "resolved"], default: "new" },
}, { timestamps: true });

module.exports = mongoose.model("ContactInquiry", contactInquirySchema);
