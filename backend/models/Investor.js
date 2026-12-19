const mongoose = require("mongoose");
const investorSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  name: { type: String, required: true, trim: true },
  type: { type: String, enum: ["Angel Investor", "VC Firm", "Corporate Investor", "Family Office", "Syndicate"], default: "Angel Investor" },
  photo: String,
  companyLogo: String,
  bio: String,
  thesis: String,
  website: String,
  linkedin: String,
  interests: [String],
  industries: [String],
  stages: [String],
  focusLifecycleStages: [{ type: String, enum: ["MVP", "In-Market", "Multi-Round Funded"] }],
  ticketSize: { min: Number, max: Number },
  location: String,
  geographicPreferences: [String],
  portfolio: [String],
  dealsCompleted: { type: Number, default: 0 },
  isGlobalPartner: { type: Boolean, default: false },
  isVerified: { type: Boolean, default: false },
}, { timestamps: true });
investorSchema.index({ name: "text", industries: "text", interests: "text", location: "text", thesis: "text" });
module.exports = mongoose.model("Investor", investorSchema);
