const mongoose = require("mongoose");
const cofounderSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", unique: true },
  name: { type: String, required: true },
  photo: String,
  skills: [String],
  experience: String,
  industries: [String],
  location: String,
  startupInterests: [String],
  availability: { type: String, enum: ["Full-time", "Part-time", "Advisory"], default: "Full-time" },
  status: { type: String, enum: ["draft", "pending", "published", "rejected"], default: "pending" },
}, { timestamps: true });
module.exports = mongoose.model("Cofounder", cofounderSchema);
