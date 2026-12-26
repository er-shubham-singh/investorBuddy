const mongoose = require("mongoose");

const cmsItemSchema = new mongoose.Schema({
  collectionType: {
    type: String,
    required: true,
    enum: ["service", "blog", "career", "partner", "testimonial", "faq", "pricing"],
    index: true,
  },
  title: { type: String, required: true, trim: true },
  slug: { type: String, trim: true, lowercase: true, index: true },
  subtitle: { type: String, trim: true, default: "" },
  category: { type: String, trim: true, default: "" },
  description: { type: String, trim: true, default: "" },
  content: { type: String, default: "" },
  image: { type: String, trim: true, default: "" },
  videoUrl: { type: String, trim: true, default: "" },
  linkUrl: { type: String, trim: true, default: "" },
  icon: { type: String, trim: true, default: "Sparkles" },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  order: { type: Number, default: 0 },
  isPublished: { type: Boolean, default: true, index: true },
  publishAt: { type: Date, default: null, index: true },
  notifyOnPublish: { type: Boolean, default: false },
  notifyCategories: { type: [String], default: [] },
  notifiedAt: { type: Date, default: null },
  isFeatured: { type: Boolean, default: false },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });

cmsItemSchema.index({ collectionType: 1, isPublished: 1, order: 1, createdAt: -1 });

module.exports = mongoose.model("CmsItem", cmsItemSchema);
