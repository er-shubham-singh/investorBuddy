const mongoose = require("mongoose");

const investmentInterestSchema = new mongoose.Schema({
  project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true, index: true },
  investorUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
  investorName: { type: String, required: true, trim: true },
  investorEmail: { type: String, required: true, lowercase: true, trim: true },
  investorType: {
    type: String,
    enum: ["Angel Investor", "VC Firm", "Corporate Investor", "Family Office", "Syndicate"],
    default: "Angel Investor",
  },
  organization: { type: String, trim: true },
  location: { type: String, trim: true },
  ticketAmount: { type: Number, default: 0, min: 0 },
  equityPercent: { type: Number, default: 0, min: 0 },
  bidType: {
    type: String,
    enum: ["Equity", "SAFE", "Convertible Note", "Debt", "Revenue Share"],
    default: "Equity",
  },
  stageInterest: { type: String, trim: true },
  message: { type: String, trim: true, maxlength: 2000 },
  requestDataRoom: { type: Boolean, default: true },
  source: {
    type: String,
    enum: ["investor", "admin"],
    default: "investor",
  },
  status: {
    type: String,
    enum: ["pending", "reviewed", "connected", "invested", "declined"],
    default: "pending",
    index: true,
  },
  investedAt: Date,
}, { timestamps: true });

module.exports = mongoose.model("InvestmentInterest", investmentInterestSchema);
