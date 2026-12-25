const mongoose = require("mongoose");

const emailPreferenceSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    unsubscribed: {
      type: Boolean,
      default: false,
    },
    unsubscribedAt: {
      type: Date,
      default: null,
    },
    resubscribedAt: {
      type: Date,
      default: null,
    },
    reason: {
      type: String,
      default: "",
      trim: true,
      maxlength: 300,
    },
  },
  { timestamps: true },
);

module.exports =
  mongoose.models.EmailPreference || mongoose.model("EmailPreference", emailPreferenceSchema);
