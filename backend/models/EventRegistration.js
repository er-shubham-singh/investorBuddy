const mongoose = require("mongoose");

const eventRegistrationSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 180 },
    phone: { type: String, default: "", trim: true, maxlength: 30 },
    company: { type: String, default: "", trim: true, maxlength: 140 },
    role: { type: String, default: "", trim: true, maxlength: 100 },
    note: { type: String, default: "", trim: true, maxlength: 400 },
    status: {
      type: String,
      enum: ["registered", "cancelled"],
      default: "registered",
    },
  },
  { timestamps: true },
);

eventRegistrationSchema.index({ event: 1, email: 1 }, { unique: true });

module.exports =
  mongoose.models.EventRegistration ||
  mongoose.model("EventRegistration", eventRegistrationSchema);
