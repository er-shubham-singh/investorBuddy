const mongoose = require("mongoose");

const CONSULTANCY_DOMAINS = [
  "Fundraising & Pitch Strategy",
  "Technology & Architecture",
  "AI / ML & Data Science",
  "Marketing & Growth",
  "Product Management",
  "UI/UX & Design",
  "Legal & Compliance",
  "CA, Tax & Finance",
  "Sales & GTM",
  "Operations & Supply Chain",
  "HR & Talent",
  "Business Strategy",
  "Other",
];

const consultantSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", unique: true, sparse: true, index: true },
    name: { type: String, required: true, trim: true },
    headline: { type: String, required: true, trim: true, maxlength: 160 },
    domain: { type: String, enum: CONSULTANCY_DOMAINS, required: true, default: "Business Strategy" },
    skills: { type: [String], default: [] },
    experienceYears: { type: Number, required: true, min: 0, max: 60, default: 1 },
    currentRole: { type: String, trim: true, default: "" },
    company: { type: String, trim: true, default: "" },
    bio: { type: String, trim: true, maxlength: 2000, default: "" },
    highlights: { type: String, trim: true, maxlength: 1200, default: "" },
    photo: { type: String, trim: true, default: "" },
    location: { type: String, trim: true, default: "" },
    languages: { type: [String], default: ["English", "Hindi"] },
    availability: {
      type: String,
      enum: ["Available", "Limited", "Booked"],
      default: "Available",
    },
    hourlyFeeInr: { type: Number, required: true, min: 100, default: 1000 },
    minHours: { type: Number, min: 1, max: 10, default: 1 },
    responseTime: { type: String, trim: true, default: "Within 24 hours" },
    timezone: { type: String, trim: true, default: "IST (UTC+5:30)" },
    consultationModes: {
      type: [String],
      default: ["Video Call", "Phone Call", "WhatsApp"],
    },
    industriesServed: { type: [String], default: [] },
    portfolioUrl: { type: String, trim: true, default: "" },

    workExperience: [
      {
        title: { type: String, trim: true, default: "" },
        company: { type: String, trim: true, default: "" },
        startYear: { type: String, trim: true, default: "" },
        endYear: { type: String, trim: true, default: "Present" },
        description: { type: String, trim: true, maxlength: 500, default: "" },
      },
    ],
    education: [
      {
        degree: { type: String, trim: true, default: "" },
        institution: { type: String, trim: true, default: "" },
        fieldOfStudy: { type: String, trim: true, default: "" },
        graduationYear: { type: String, trim: true, default: "" },
      },
    ],
    certifications: [
      {
        name: { type: String, trim: true, default: "" },
        issuer: { type: String, trim: true, default: "" },
        year: { type: String, trim: true, default: "" },
        credentialUrl: { type: String, trim: true, default: "" },
      },
    ],
    timeSlots: [
      {
        date: { type: String, required: true, trim: true }, // YYYY-MM-DD
        startTime: { type: String, required: true, trim: true }, // HH:MM (24h)
        endTime: { type: String, required: true, trim: true }, // HH:MM (24h)
        allowedPlatform: {
          type: String,
          enum: ["both", "google_meet", "zoom"],
          default: "both",
        },
        isBooked: { type: Boolean, default: false },
        bookedByUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        bookedByName: { type: String, trim: true, default: "" },
        meetingPlatform: { type: String, enum: ["google_meet", "zoom", ""], default: "" },
        meetingUrl: { type: String, trim: true, default: "" },
        calendarUrl: { type: String, trim: true, default: "" },
      },
    ],

    // Private contact details — strictly hidden/masked until paid booking exists
    email: { type: String, trim: true, lowercase: true, default: "" },
    phone: { type: String, trim: true, default: "" },
    whatsappNumber: { type: String, trim: true, default: "" },
    linkedin: { type: String, trim: true, default: "" },
    meetingUrl: { type: String, trim: true, default: "" },

    status: {
      type: String,
      enum: ["pending", "published", "rejected", "paused"],
      default: "pending",
      index: true,
    },
    isVerified: { type: Boolean, default: false },
    totalBookings: { type: Number, default: 0 },
    totalEarningsInr: { type: Number, default: 0 },
  },
  { timestamps: true },
);

consultantSchema.index({ name: "text", headline: "text", domain: "text", skills: "text", bio: "text", location: "text" });
consultantSchema.index({ email: 1 }, { sparse: true });

module.exports = mongoose.model("Consultant", consultantSchema);
module.exports.CONSULTANCY_DOMAINS = CONSULTANCY_DOMAINS;
