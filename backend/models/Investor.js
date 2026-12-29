const mongoose = require("mongoose");
const INVESTOR_TYPES = [
  // Early-Stage & Individual
  "Angel Investor",
  "Super Angel",
  "Angel Network",
  "Syndicate",
  "Friends & Family",
  // Institutional & Venture Funds
  "VC Firm",
  "Micro VC",
  "Growth Equity",
  "Private Equity (PE)",
  "Post-IPO / Public Equity",
  "Secondary Market Investor",
  "Hedge Fund",
  "Sovereign Wealth Fund",
  // Corporate & Strategic
  "Corporate Investor",
  "Corporate VC (CVC)",
  "Strategic Investor",
  // Wealth & Institutional Allocators
  "Family Office",
  "Endowment / Foundation",
  "Pension Fund",
  "Fund of Funds",
  // Ecosystem & Alternative Capital
  "Accelerator / Incubator",
  "Venture Studio",
  "Crowdfunding Platform",
  "Venture Debt",
  "Convertible Note Investor",
  "Crypto / Web3 Fund",
  "Revenue-Based Financing (RBF)",
  "Impact Investor",
  "Government / Grant Agency",
  "Non-Equity / Ecosystem Support",
  "Bank / NBFC",
];

const investorSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  name: { type: String, required: true, trim: true },
  type: { type: String, enum: INVESTOR_TYPES, default: "Angel Investor" },
  photo: String,
  companyLogo: String,
  bio: String,
  thesis: String,
  website: String,
  linkedin: String,
  email: { type: String, trim: true, lowercase: true },
  categories: [String],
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
investorSchema.index({ email: 1 }, { sparse: true });
investorSchema.index({ user: 1 }, { sparse: true });
module.exports = mongoose.model("Investor", investorSchema);
