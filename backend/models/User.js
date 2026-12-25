const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
  password: { type: String, minlength: 8, select: false },
  firebaseUid: { type: String, unique: true, sparse: true, index: true },
  authProvider: { type: String, enum: ["local", "firebase", "google"], default: "local" },
  role: { type: String, enum: ["user", "investor", "founder", "cofounder", "consultant", "client", "admin"], default: "user" },
  status: { type: String, enum: ["active", "pending", "suspended"], default: "active" },
  avatar: String,
  phone: { type: String, trim: true, default: "" },
  phoneNormalized: { type: String, unique: true, sparse: true, index: true },
  whatsappNumber: { type: String, trim: true, default: "" },
  bio: { type: String, trim: true, maxlength: 600, default: "" },
  location: { type: String, trim: true, default: "" },
  company: { type: String, trim: true, default: "" },
  designation: { type: String, trim: true, default: "" },
  linkedin: { type: String, trim: true, default: "" },
  website: { type: String, trim: true, default: "" },
  isEmailVerified: { type: Boolean, default: false },
  emailVerificationTokenHash: { type: String, select: false },
  emailVerificationCodeHash: { type: String, select: false },
  emailVerificationExpires: { type: Date, select: false },
  emailVerificationSentAt: { type: Date, select: false },
  loginCount: { type: Number, default: 0, min: 0 },
  lastLoginAt: { type: Date, default: null },
  lastLoginProvider: { type: String, trim: true, default: "" },
  fcmTokens: { type: [String], default: [] },
  creditBalance: { type: Number, default: 0, min: 0 },
  projectCredits: { type: Number, default: 0, min: 0 },
  activePlanId: { type: String, trim: true, default: "" },
  activePlanName: { type: String, trim: true, default: "" },
  payoutDetails: {
    upiId: { type: String, trim: true, default: "" },
    accountHolder: { type: String, trim: true, default: "" },
    accountNumber: { type: String, trim: true, default: "" },
    ifscCode: { type: String, trim: true, uppercase: true, default: "" },
    bankName: { type: String, trim: true, default: "" },
  },
}, { timestamps: true });

userSchema.pre("save", async function () {
  if (this.password && this.isModified("password")) {
    this.password = await bcrypt.hash(this.password, 12);
  }
});
userSchema.methods.comparePassword = function (password) {
  if (!this.password) return Promise.resolve(false);
  return bcrypt.compare(password, this.password);
};

module.exports = mongoose.model("User", userSchema);
