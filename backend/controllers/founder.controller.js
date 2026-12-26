const Founder = require("../models/Founder");
const User = require("../models/User");

exports.list = async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 24, 1), 60);
  const filter = { status: "published" };

  if (req.query.industry && String(req.query.industry).trim()) {
    filter.industry = String(req.query.industry).trim();
  }
  if (req.query.badge && String(req.query.badge).trim()) {
    filter.badge = String(req.query.badge).trim();
  }
  if (req.query.contact === "email" || req.query.contact === "both") {
    filter.email = { $exists: true, $nin: ["", null] };
  }
  if (req.query.contact === "chat" || req.query.contact === "both") {
    const verifiedUserIds = await User.find({ isEmailVerified: true, status: "active" })
      .distinct("_id");
    filter.user = { $in: verifiedUserIds };
  }
  if (req.query.role && String(req.query.role).trim()) {
    const safeRole = String(req.query.role).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.jobTitle = new RegExp(safeRole, "i");
  }
  if (req.query.search && String(req.query.search).trim()) {
    const safe = String(req.query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(safe, "i");
    filter.$or = [
      { name: rx },
      { company: rx },
      { jobTitle: rx },
      { industry: rx },
      { description: rx },
    ];
  }

  const [rawFounders, total, industries, badges] = await Promise.all([
    Founder.find(filter)
      .populate("user", "isEmailVerified email")
      .sort({ isVerified: -1, company: -1, name: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Founder.countDocuments(filter),
    Founder.distinct("industry", { status: "published", industry: { $ne: "" } }),
    Founder.distinct("badge", { status: "published", badge: { $ne: "" } }),
  ]);

  const founders = rawFounders.map((f) => {
    const linked = f.user && typeof f.user === "object" ? f.user : null;
    return {
      ...f,
      user: linked ? linked._id : f.user || null,
      canChat: Boolean(linked && linked.isEmailVerified),
      hasEmail: Boolean(f.email || (linked && linked.email)),
    };
  });

  res.json({
    success: true,
    data: {
      founders,
      industries: industries.sort((a, b) => a.localeCompare(b)),
      badges: badges.sort((a, b) => a.localeCompare(b)),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    },
  });
};
