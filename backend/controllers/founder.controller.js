const Founder = require("../models/Founder");

exports.list = async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 24, 1), 60);
  const filter = { status: "published" };

  if (req.query.industry && String(req.query.industry).trim()) {
    filter.industry = String(req.query.industry).trim();
  }
  if (req.query.contact === "email" || req.query.contact === "both") {
    filter.email = { $exists: true, $nin: ["", null] };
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

  const [founders, total, industries] = await Promise.all([
    Founder.find(filter)
      .sort({ isVerified: -1, company: -1, name: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Founder.countDocuments(filter),
    Founder.distinct("industry", { status: "published", industry: { $ne: "" } }),
  ]);

  res.json({
    success: true,
    data: {
      founders,
      industries: industries.sort((a, b) => a.localeCompare(b)),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    },
  });
};
