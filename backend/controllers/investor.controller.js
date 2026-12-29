const Investor = require("../models/Investor");
const User = require("../models/User");

exports.list = async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 18, 1), 50);
  const filter = {};
  if (req.query.industry) filter.industries = req.query.industry;
  if (req.query.type) {
    const types = String(req.query.type)
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    if (types.length === 1) filter.type = types[0];
    else if (types.length > 1) filter.type = { $in: types };
  }
  if (req.query.stage) filter.stages = req.query.stage;
  if (req.query.lifecycleStage) filter.focusLifecycleStages = req.query.lifecycleStage;
  if (req.query.region) filter.geographicPreferences = req.query.region;
  if (req.query.verified === "true") filter.isVerified = true;
  if (req.query.contact === "email" || req.query.contact === "both") {
    filter.email = { $exists: true, $nin: ["", null] };
  }
  if (req.query.contact === "chat" || req.query.contact === "both") {
    const verifiedUserIds = await User.find({ isEmailVerified: true, status: "active" })
      .distinct("_id");
    filter.user = { $in: verifiedUserIds };
  }
  if (req.query.search) filter.$text = { $search: req.query.search };

  const [rawInvestors, total] = await Promise.all([
    Investor.find(filter)
      .populate("user", "isEmailVerified email")
      .sort({ isVerified: -1, isGlobalPartner: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Investor.countDocuments(filter),
  ]);

  const investors = rawInvestors.map((inv) => {
    const linked = inv.user && typeof inv.user === "object" ? inv.user : null;
    const canChat = Boolean(linked && linked.isEmailVerified);
    const hasEmail = Boolean(inv.email || (linked && linked.email));
    return {
      ...inv,
      user: linked ? linked._id : inv.user || null,
      canChat,
      hasEmail,
    };
  });

  res.json({ success: true, data: { investors, pagination: { page, limit, total, pages: Math.ceil(total / limit) } } });
};

exports.getById = async (req, res) => {
  const doc = await Investor.findById(req.params.id).populate("user", "isEmailVerified email").lean();
  if (!doc) return res.status(404).json({ success: false, message: "Investor not found" });
  const linked = doc.user && typeof doc.user === "object" ? doc.user : null;
  const investor = {
    ...doc,
    user: linked ? linked._id : doc.user || null,
    canChat: Boolean(linked && linked.isEmailVerified),
    hasEmail: Boolean(doc.email || (linked && linked.email)),
  };
  res.json({ success: true, data: { investor } });
};

exports.getMyProfile = async (req, res) => {
  const investor = await Investor.findOne({ user: req.user._id });
  res.json({ success: true, data: { investor } });
};

exports.upsertProfile = async (req, res) => {
  const cleanName = String(req.body.name || req.user.name || "").trim();
  if (!cleanName) {
    return res.status(400).json({ success: false, message: "Full name / firm name is required." });
  }
  const payload = {
    user: req.user._id,
    name: cleanName,
    type: req.body.type || "Angel Investor",
    bio: req.body.bio || "",
    thesis: req.body.thesis || "",
    website: req.body.website || "",
    linkedin: req.body.linkedin || "",
    location: req.body.location || "",
    industries: Array.isArray(req.body.industries) ? req.body.industries : [],
    interests: Array.isArray(req.body.interests) ? req.body.interests : [],
    stages: Array.isArray(req.body.stages) ? req.body.stages : [],
    focusLifecycleStages: Array.isArray(req.body.focusLifecycleStages) ? req.body.focusLifecycleStages : ["MVP", "In-Market", "Multi-Round Funded"],
    geographicPreferences: Array.isArray(req.body.geographicPreferences) ? req.body.geographicPreferences : ["Global"],
    portfolio: Array.isArray(req.body.portfolio) ? req.body.portfolio : [],
    ticketSize: {
      min: Number(req.body.ticketSize?.min || 0),
      max: Number(req.body.ticketSize?.max || 0),
    },
    isGlobalPartner: true,
  };

  const investor = await Investor.findOneAndUpdate(
    { user: req.user._id },
    payload,
    { upsert: true, new: true, runValidators: true },
  );
  if (!String(req.user.name || "").trim() || req.body.name) {
    await User.findByIdAndUpdate(req.user._id, { $set: { name: cleanName } }).catch(() => {});
  }

  res.status(200).json({ success: true, message: "Global investor profile saved", data: { investor } });
};

exports.setVerified = async (req, res) => {
  const investor = await Investor.findByIdAndUpdate(
    req.params.id,
    { isVerified: Boolean(req.body.isVerified) },
    { new: true },
  );
  if (!investor) return res.status(404).json({ success: false, message: "Investor not found" });
  res.json({ success: true, message: "Investor verification updated", data: { investor } });
};
