const mongoose = require("mongoose");

const founderSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    firstName: { type: String, trim: true, default: "" },
    lastName: { type: String, trim: true, default: "" },
    jobTitle: { type: String, trim: true, default: "Founder" },
    description: { type: String, trim: true, default: "" },
    email: { type: String, trim: true, lowercase: true, default: "" },
    company: { type: String, trim: true, default: "" },
    industry: { type: String, trim: true, default: "" },
    source: { type: String, trim: true, default: "YC Founders 2024" },
    badge: { type: String, trim: true, default: "YC Alumni" },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    isVerified: { type: Boolean, default: true },
    status: {
      type: String,
      enum: ["published", "pending", "hidden"],
      default: "published",
      index: true,
    },
  },
  { timestamps: true },
);

founderSchema.index({ name: "text", company: "text", jobTitle: "text", industry: "text", description: "text" });
founderSchema.index({ name: 1, company: 1 }, { unique: true });
founderSchema.index({ status: 1, badge: 1, industry: 1 });
founderSchema.index({ email: 1 }, { sparse: true });

module.exports = mongoose.model("Founder", founderSchema);
