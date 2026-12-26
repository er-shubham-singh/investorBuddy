const mongoose = require("mongoose");

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    summary: { type: String, default: "", trim: true, maxlength: 360 },
    description: { type: String, default: "", trim: true },
    bannerImage: { type: String, default: "", trim: true },
    category: {
      type: String,
      enum: ["Pitch Day", "Demo Day", "Webinar", "Workshop", "Networking", "Summit", "AMA", "Other"],
      default: "Webinar",
    },
    mode: {
      type: String,
      enum: ["Online", "In-Person", "Hybrid"],
      default: "Online",
    },
    venue: { type: String, default: "Online (Zoom / Google Meet)", trim: true, maxlength: 260 },
    meetingUrl: { type: String, default: "", trim: true },
    startAt: { type: Date, required: true, index: true },
    endAt: { type: Date, default: null },
    timezone: { type: String, default: "IST (UTC+5:30)", trim: true },
    organizerName: { type: String, default: "Investor Ally", trim: true, maxlength: 140 },
    hostSpeaker: { type: String, default: "", trim: true, maxlength: 180 },
    capacity: { type: Number, default: 0, min: 0 }, // 0 = unlimited
    attendeesCount: { type: Number, default: 0, min: 0 },
    registrationOpen: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
    isPublished: { type: Boolean, default: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

module.exports = mongoose.models.Event || mongoose.model("Event", eventSchema);
