const SiteContent = require("../models/SiteContent");
const CmsItem = require("../models/CmsItem");
const JobApplication = require("../models/JobApplication");
const Project = require("../models/Project");
const Investor = require("../models/Investor");
const Consultant = require("../models/Consultant");
const Founder = require("../models/Founder");
const Cofounder = require("../models/Cofounder");
const Course = require("../models/Course");
const Event = require("../models/Event");
const { ensureCmsDefaults, DEFAULT_PAGES } = require("../config/cmsDefaults");
const { broadcastToAllUsers } = require("../utils/notifications");

const ALLOWED_PAGE_KEYS = ["home", "about", "contact", "privacy", "terms"];
const ALLOWED_ITEM_TYPES = ["service", "blog", "career", "partner", "testimonial", "faq", "pricing"];
const ALLOWED_APP_STATUSES = [
  "new",
  "screening",
  "shortlisted",
  "next_round",
  "interview",
  "technical_round",
  "hr_round",
  "offer",
  "hired",
  "on_hold",
  "rejected",
];

function makeSlug(text) {
  const base = String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `item-${Date.now()}`;
}

function safeRegex(q) {
  const escaped = String(q || "").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(escaped, "i");
}

// ── Public Endpoints ──────────────────────────────────────────────────────────

exports.getPublicPage = async (req, res) => {
  const { key } = req.params;
  if (!ALLOWED_PAGE_KEYS.includes(key)) {
    return res.status(404).json({ success: false, message: "Page content not found" });
  }
  await ensureCmsDefaults();
  const doc = await SiteContent.findOne({ key }).lean();
  res.json({
    success: true,
    data: {
      key,
      content: doc?.data || DEFAULT_PAGES[key] || {},
      updatedAt: doc?.updatedAt || null,
    },
  });
};

exports.getPublicItems = async (req, res) => {
  const { type } = req.params;
  if (!ALLOWED_ITEM_TYPES.includes(type)) {
    return res.status(400).json({ success: false, message: "Invalid CMS content type" });
  }
  await ensureCmsDefaults();

  const query = {
    collectionType: type,
    isPublished: true,
    $and: [{ $or: [{ publishAt: null }, { publishAt: { $lte: new Date() } }] }],
  };
  if (req.query.category && req.query.category !== "all") {
    query.category = String(req.query.category).trim();
  }
  if (req.query.search && String(req.query.search).trim()) {
    const rx = safeRegex(req.query.search);
    query.$and.push({
      $or: [{ title: rx }, { subtitle: rx }, { description: rx }, { category: rx }],
    });
  }

  const sortSpec =
    type === "blog"
      ? { publishAt: -1, createdAt: -1 }
      : { order: 1, createdAt: -1 };
  const items = await CmsItem.find(query).sort(sortSpec).limit(150).lean();
  res.json({ success: true, data: { items } });
};

exports.getBlogBySlug = async (req, res) => {
  await ensureCmsDefaults();
  const item = await CmsItem.findOne({
    collectionType: "blog",
    slug: String(req.params.slug || "").toLowerCase(),
    isPublished: true,
    $or: [{ publishAt: null }, { publishAt: { $lte: new Date() } }],
  }).lean();
  if (!item) {
    return res.status(404).json({ success: false, message: "Article not found" });
  }
  res.json({ success: true, data: { item } });
};

exports.submitJobApplication = async (req, res) => {
  const { jobId, jobTitle, name, email, phone, linkedin, portfolio, experience, coverLetter } = req.body || {};
  if (!name || !email || !jobTitle) {
    return res.status(400).json({
      success: false,
      message: "Name, email, and role title are required to apply.",
    });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
    return res.status(400).json({ success: false, message: "Please enter a valid email address." });
  }

  const application = await JobApplication.create({
    job: jobId || undefined,
    jobTitle: String(jobTitle).trim(),
    name: String(name).trim(),
    email: String(email).trim().toLowerCase(),
    phone: String(phone || "").trim(),
    linkedin: String(linkedin || "").trim(),
    portfolio: String(portfolio || "").trim(),
    experience: String(experience || "").trim(),
    coverLetter: String(coverLetter || "").trim().slice(0, 3000),
  });

  res.status(201).json({
    success: true,
    message: "Application submitted! Our hiring team will review it shortly.",
    data: { application },
  });
};

// ── Admin Endpoints ───────────────────────────────────────────────────────────

exports.updateAdminPage = async (req, res) => {
  const { key } = req.params;
  if (!ALLOWED_PAGE_KEYS.includes(key)) {
    return res.status(404).json({ success: false, message: "Invalid page key" });
  }
  const incomingData = req.body?.data;
  if (!incomingData || typeof incomingData !== "object") {
    return res.status(400).json({ success: false, message: "Page content payload is required." });
  }

  const doc = await SiteContent.findOneAndUpdate(
    { key },
    { $set: { data: incomingData, updatedBy: req.user._id } },
    { upsert: true, new: true },
  );

  res.json({
    success: true,
    message: `"${key}" page updated and live on website.`,
    data: { key, content: doc.data, updatedAt: doc.updatedAt },
  });
};

exports.listAdminItems = async (req, res) => {
  const { type } = req.params;
  if (!ALLOWED_ITEM_TYPES.includes(type)) {
    return res.status(400).json({ success: false, message: "Invalid CMS content type" });
  }
  await ensureCmsDefaults();
  const items = await CmsItem.find({ collectionType: type })
    .sort({ order: 1, createdAt: -1 })
    .limit(200)
    .lean();
  res.json({ success: true, data: { items } });
};

exports.createAdminItem = async (req, res) => {
  const { type } = req.params;
  if (!ALLOWED_ITEM_TYPES.includes(type)) {
    return res.status(400).json({ success: false, message: "Invalid CMS content type" });
  }
  const {
    title,
    slug,
    subtitle,
    category,
    description,
    content,
    image,
    videoUrl,
    linkUrl,
    icon,
    metadata,
    order,
    isPublished,
    publishAt,
    notifyOnPublish,
    notifyCategories,
    isFeatured,
  } = req.body || {};

  if (!title || !String(title).trim()) {
    return res.status(400).json({ success: false, message: "Title is required." });
  }

  let resolvedSlug = slug ? makeSlug(slug) : makeSlug(title);
  const cleanImage = String(image || "").trim();
  if (type === "blog") {
    const conflict = await CmsItem.findOne({ collectionType: "blog", slug: resolvedSlug });
    if (conflict) resolvedSlug = `${resolvedSlug}-${Date.now().toString().slice(-4)}`;
    if (cleanImage) {
      const dupImg = await CmsItem.findOne({ collectionType: "blog", image: cleanImage }).select("title").lean();
      if (dupImg) {
        return res.status(409).json({
          success: false,
          message: `This thumbnail image is already used by "${dupImg.title}". Please use a unique cover image.`,
        });
      }
    }
  }

  const resolvedPublishAt = publishAt ? new Date(publishAt) : null;
  const resolvedNotifyCats = Array.isArray(notifyCategories) ? notifyCategories : [];
  const shouldNotifyFlag =
    type === "blog" && Boolean(notifyOnPublish) && !resolvedNotifyCats.includes("none");
  const isDueNow =
    type === "blog" &&
    isPublished !== false &&
    (!resolvedPublishAt || resolvedPublishAt.getTime() <= Date.now());

  const item = await CmsItem.create({
    collectionType: type,
    title: String(title).trim(),
    slug: resolvedSlug,
    subtitle: String(subtitle || "").trim(),
    category: String(category || "").trim(),
    description: String(description || "").trim(),
    content: String(content || ""),
    image: String(image || "").trim(),
    videoUrl: String(videoUrl || "").trim(),
    linkUrl: String(linkUrl || "").trim(),
    icon: String(icon || "Sparkles").trim(),
    metadata: metadata && typeof metadata === "object" ? metadata : {},
    order: Number(order || 0),
    isPublished: isPublished !== false,
    publishAt: resolvedPublishAt,
    notifyOnPublish: shouldNotifyFlag,
    notifyCategories: resolvedNotifyCats,
    notifiedAt: isDueNow && shouldNotifyFlag ? new Date() : null,
    isFeatured: Boolean(isFeatured),
    createdBy: req.user._id,
    updatedBy: req.user._id,
  });

  if (isDueNow && shouldNotifyFlag) {
    broadcastToAllUsers({
      title: `New Article: ${item.title}`,
      message: item.description || `A new ${item.category || "insights"} article is now live on Investor Ally.`,
      link: `/blog/${item.slug}`,
      targetCategories: resolvedNotifyCats.length ? resolvedNotifyCats : ["all"],
      meta: { kind: "new_blog", blogId: String(item._id), tag: `blog-${item._id}` },
    }).catch(() => {});
  }

  res.status(201).json({
    success: true,
    message:
      type === "blog" && resolvedPublishAt && resolvedPublishAt.getTime() > Date.now()
        ? `Blog scheduled for ${resolvedPublishAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}.`
        : "Content item created and published.",
    data: { item },
  });
};

exports.updateAdminItem = async (req, res) => {
  const allowed = [
    "title",
    "slug",
    "subtitle",
    "category",
    "description",
    "content",
    "image",
    "videoUrl",
    "linkUrl",
    "icon",
    "metadata",
    "order",
    "isPublished",
    "publishAt",
    "notifyOnPublish",
    "notifyCategories",
    "isFeatured",
  ];
  const updates = { updatedBy: req.user._id };
  for (const field of allowed) {
    if (req.body[field] !== undefined) {
      if (field === "slug") updates.slug = makeSlug(req.body.slug);
      else if (field === "order") updates.order = Number(req.body.order || 0);
      else if (field === "publishAt") updates.publishAt = req.body.publishAt ? new Date(req.body.publishAt) : null;
      else if (field === "notifyCategories") updates.notifyCategories = Array.isArray(req.body.notifyCategories) ? req.body.notifyCategories : [];
      else updates[field] = req.body[field];
    }
  }
  // If rescheduled into the future, allow cron to notify when it actually goes live
  if (updates.publishAt && updates.publishAt.getTime() > Date.now()) {
    updates.notifiedAt = null;
  }
  if (req.body.image !== undefined && String(req.body.image).trim()) {
    const existing = await CmsItem.findById(req.params.id).select("collectionType").lean();
    if (existing?.collectionType === "blog") {
      const dupImg = await CmsItem.findOne({
        collectionType: "blog",
        _id: { $ne: req.params.id },
        image: String(req.body.image).trim(),
      })
        .select("title")
        .lean();
      if (dupImg) {
        return res.status(409).json({
          success: false,
          message: `This thumbnail image is already used by "${dupImg.title}". Please use a unique cover image.`,
        });
      }
    }
  }
  const item = await CmsItem.findByIdAndUpdate(
    req.params.id,
    { $set: updates },
    { new: true, runValidators: true },
  );
  if (!item) {
    return res.status(404).json({ success: false, message: "Item not found" });
  }
  res.json({ success: true, message: "Content item updated.", data: { item } });
};

exports.deleteAdminItem = async (req, res) => {
  const item = await CmsItem.findByIdAndDelete(req.params.id);
  if (!item) {
    return res.status(404).json({ success: false, message: "Item not found" });
  }
  res.json({ success: true, message: "Content item deleted." });
};

exports.listApplications = async (req, res) => {
  const applications = await JobApplication.find().sort({ createdAt: -1 }).limit(200).lean();
  const counts = {
    all: applications.length,
    new: applications.filter((a) => a.status === "new").length,
    shortlisted: applications.filter((a) => a.status === "shortlisted").length,
    interview: applications.filter((a) => a.status === "interview").length,
    hired: applications.filter((a) => a.status === "hired").length,
    rejected: applications.filter((a) => a.status === "rejected").length,
  };
  res.json({ success: true, data: { applications, counts } });
};

exports.updateApplicationStatus = async (req, res) => {
  const { status } = req.body || {};
  if (!ALLOWED_APP_STATUSES.includes(status)) {
    return res.status(400).json({ success: false, message: "Invalid application status" });
  }
  const application = await JobApplication.findByIdAndUpdate(
    req.params.id,
    { $set: { status } },
    { new: true },
  );
  if (!application) {
    return res.status(404).json({ success: false, message: "Application not found" });
  }
  res.json({ success: true, message: "Application status updated.", data: { application } });
};

exports.deleteApplication = async (req, res) => {
  const application = await JobApplication.findByIdAndDelete(req.params.id);
  if (!application) {
    return res.status(404).json({ success: false, message: "Application not found" });
  }
  res.json({ success: true, message: "Application deleted." });
};

let publicCountsCache = { at: 0, data: null };
exports.getPublicCounts = async (_req, res) => {
  const now = Date.now();
  if (publicCountsCache.data && now - publicCountsCache.at < 60 * 1000) {
    return res.json({ success: true, data: publicCountsCache.data });
  }
  const [startups, investors, aiAngels, consultants, ycFounders, founderRoleNonYc, nonFounderNetwork, registeredCofounders, courses, events, jobs] =
    await Promise.all([
      Project.countDocuments({ status: "published" }),
      Investor.countDocuments({}),
      Investor.countDocuments({ type: "Angel Investor" }),
      Consultant.countDocuments({ status: "published" }),
      Founder.countDocuments({ status: "published", badge: "YC Alumni" }),
      Founder.countDocuments({ status: "published", badge: { $ne: "YC Alumni" }, jobTitle: /founder/i }),
      Founder.countDocuments({ status: "published", badge: { $ne: "YC Alumni" }, jobTitle: { $not: /founder/i } }),
      Cofounder.countDocuments({ status: "published" }),
      Course.countDocuments({ status: "published" }),
      Event.countDocuments({ status: "published" }),
      CmsItem.countDocuments({
        collectionType: "career",
        isPublished: true,
        $or: [{ "metadata.jobStatus": { $exists: false } }, { "metadata.jobStatus": { $ne: "closed" } }],
      }),
    ]);
  const data = {
    startups,
    founders: ycFounders + founderRoleNonYc + startups,
    investors,
    aiAngels,
    consultants,
    cofounders: registeredCofounders + nonFounderNetwork,
    courses,
    events,
    jobs,
  };
  publicCountsCache = { at: now, data };
  res.json({ success: true, data });
};
