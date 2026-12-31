const mongoose = require("mongoose");

const deletedAccountSchema = new mongoose.Schema(
  {
    originalUserId: { type: String, required: true, index: true },
    name: { type: String, trim: true, default: "" },
    email: { type: String, trim: true, lowercase: true, default: "", index: true },
    phone: { type: String, trim: true, default: "" },
    company: { type: String, trim: true, default: "" },
    role: { type: String, trim: true, default: "user", index: true },
    roleLabel: { type: String, trim: true, default: "Startup" },
    mailCategories: { type: [String], default: [], index: true },
    mailCategoryLabels: { type: [String], default: [] },
    fromSentMail: { type: Boolean, default: false, index: true },
    sentMailCategories: { type: [String], default: [] },
    sentMailAt: { type: Date, default: null },
    deletedByType: {
      type: String,
      enum: ["self", "admin"],
      required: true,
      index: true,
    },
    deletedById: { type: String, default: "" },
    deletedByName: { type: String, trim: true, default: "" },
    deletedByEmail: { type: String, trim: true, lowercase: true, default: "" },
    deletedByRole: { type: String, trim: true, default: "" },
    sourcePanel: { type: String, trim: true, default: "" },
    reason: { type: String, trim: true, maxlength: 500, default: "" },
    loginCount: { type: Number, default: 0 },
    accountCreatedAt: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
    deletedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true },
);

deletedAccountSchema.index({ deletedAt: -1 });
deletedAccountSchema.index({ deletedByType: 1, role: 1, deletedAt: -1 });

module.exports =
  mongoose.models.DeletedAccount ||
  mongoose.model("DeletedAccount", deletedAccountSchema);
