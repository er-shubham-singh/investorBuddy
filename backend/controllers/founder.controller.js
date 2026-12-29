const Founder = require("../models/Founder");
const Project = require("../models/Project");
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
  if (req.query.excludeBadge && String(req.query.excludeBadge).trim()) {
    filter.badge = { $nin: String(req.query.excludeBadge).split(",").map((x) => x.trim()).filter(Boolean) };
  }
  const excludeFounderRole = String(req.query.excludeFounderRole || "") === "1";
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
    if (excludeFounderRole) {
      filter.$and = [
        ...(filter.$and || []),
        { jobTitle: new RegExp(safeRole, "i") },
        { jobTitle: { $not: /founder/i } },
      ];
    } else {
      filter.jobTitle = new RegExp(safeRole, "i");
    }
  } else if (excludeFounderRole) {
    filter.jobTitle = { $not: /founder/i };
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

// Helper: map a Project document into a Founder card item
function mapProjectToFounder(p) {
  const owner = p.createdBy && typeof p.createdBy === "object" ? p.createdBy : null;
  const founderName = String(p.founder?.name || owner?.name || p.name || "Founder").trim();
  const designation = String(p.founder?.designation || "Founder & CEO").trim();
  const email = String(p.companyEmail || owner?.email || "").trim().toLowerCase();
  const canChat = Boolean(owner && owner.isEmailVerified);
  const hasEmail = Boolean(email);
  return {
    _id: String(p._id),
    kind: "startup",
    ownerUserId: owner ? String(owner._id) : null,
    recipientType: owner ? "user" : "external",
    recipientId: owner ? String(owner._id) : email,
    name: founderName,
    designation,
    bio: String(p.founder?.bio || p.shortDescription || p.tagline || "").trim(),
    photo: p.founder?.photo || p.logo || p.coverImage || "",
    startupName: p.name,
    slug: p.slug,
    coverImage: p.coverImage || "",
    industry: p.industry || "Startup",
    stage: p.cohortName || p.stage || "Pre-Seed",
    location: p.location || "",
    website: p.website || "",
    isVerified: Boolean(p.isVerified),
    canChat,
    hasEmail,
    email: hasEmail ? email : "",
  };
}

// Helper: map a Founder collection document into a Founder card item
function mapNetworkToFounder(f) {
  const linked = f.user && typeof f.user === "object" ? f.user : null;
  return {
    _id: String(f._id),
    kind: "network",
    recipientType: "founder",
    recipientId: String(f._id),
    name: f.name,
    designation: f.jobTitle || "Founder",
    bio: f.description || "",
    photo: "",
    startupName: f.company || "Startup",
    slug: "",
    industry: f.industry || "Startup",
    stage: f.badge || "Founder",
    location: "",
    isVerified: Boolean(f.isVerified),
    canChat: Boolean(linked && linked.isEmailVerified),
    hasEmail: Boolean(f.email || (linked && linked.email)),
    email: f.email || linked?.email || "",
  };
}

// Explore Founder tabs: all (default) | yc | recoz | wtfund | other
exports.listStartupFounders = async (req, res) => {
  const requestedTab = String(req.query.tab || "all").toLowerCase();
  const tab = ["all", "yc", "recoz", "wtfund", "other"].includes(requestedTab) ? requestedTab : "all";
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 24, 1), 60);
  const safeSearch = req.query.search ? String(req.query.search).trim() : "";

  const [ycCount, recozCount, wtProjCount, wtFounderCount, otherProjCount, otherFounderCount] = await Promise.all([
    Founder.countDocuments({ status: "published", badge: "YC Alumni" }),
    Project.countDocuments({ status: "published", originType: "recoz" }),
    Project.countDocuments({
      status: "published",
      $or: [{ name: /wt\s*fund/i }, { cohortName: /wt\s*fund/i }, { tags: /wt\s*fund/i }],
    }),
    Founder.countDocuments({ status: "published", badge: /wt\s*fund/i }),
    Project.countDocuments({
      status: "published",
      originType: { $ne: "recoz" },
      name: { $not: /wt\s*fund/i },
      cohortName: { $not: /wt\s*fund/i },
    }),
    Founder.countDocuments({
      status: "published",
      badge: { $ne: "YC Alumni" },
      jobTitle: /founder/i,
    }),
  ]);

  const tabCounts = {
    all: ycCount + recozCount + wtProjCount + wtFounderCount + otherProjCount + otherFounderCount,
    yc: ycCount,
    recoz: recozCount,
    wtfund: wtProjCount + wtFounderCount,
    other: otherProjCount + otherFounderCount,
  };

  // Helper to build Founder collection filter for network-backed tabs
  async function buildNetworkFilter(baseCond) {
    const f = { status: "published", ...baseCond };
    if (req.query.industry && String(req.query.industry).trim()) {
      f.industry = String(req.query.industry).trim();
    }
    if (req.query.role && String(req.query.role).trim()) {
      const safeRole = String(req.query.role).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      f.$and = [...(f.$and || []), { jobTitle: new RegExp(safeRole, "i") }];
    }
    if (safeSearch) {
      const rx = new RegExp(safeSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      f.$and = [
        ...(f.$and || []),
        { $or: [{ name: rx }, { company: rx }, { jobTitle: rx }, { industry: rx }, { description: rx }] },
      ];
    }
    if (req.query.contact === "email" || req.query.contact === "both") {
      f.email = { $exists: true, $nin: ["", null] };
    }
    if (req.query.contact === "chat" || req.query.contact === "both") {
      const verifiedUserIds = await User.find({ isEmailVerified: true, status: "active" }).distinct("_id");
      f.user = { $in: verifiedUserIds };
    }
    return f;
  }

  // Helper to build Project collection filter for startup-backed tabs
  function buildProjectFilter(baseCond) {
    const pf = { status: "published", ...baseCond };
    if (req.query.industry && String(req.query.industry).trim()) {
      pf.industry = String(req.query.industry).trim();
    }
    if (req.query.stage && String(req.query.stage).trim()) {
      pf.stage = String(req.query.stage).trim();
    }
    if (safeSearch) {
      const rx = new RegExp(safeSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      pf.$and = [
        ...(pf.$and || []),
        {
          $or: [
            { name: rx },
            { "founder.name": rx },
            { "founder.designation": rx },
            { industry: rx },
            { location: rx },
            { tagline: rx },
            { shortDescription: rx },
          ],
        },
      ];
    }
    return pf;
  }

  function applyContactFilter(list) {
    if (req.query.contact === "email") return list.filter((x) => x.hasEmail);
    if (req.query.contact === "chat") return list.filter((x) => x.canChat);
    if (req.query.contact === "both") return list.filter((x) => x.hasEmail && x.canChat);
    return list;
  }

  if (tab === "yc") {
    const f = await buildNetworkFilter({ badge: "YC Alumni" });
    const [rawRows, total, industries] = await Promise.all([
      Founder.find(f)
        .populate("user", "isEmailVerified email")
        .sort({ isVerified: -1, company: -1, name: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Founder.countDocuments(f),
      Founder.distinct("industry", { status: "published", badge: "YC Alumni", industry: { $ne: "" } }),
    ]);

    return res.json({
      success: true,
      data: {
        tab,
        tabCounts,
        founders: rawRows.map(mapNetworkToFounder),
        industries: industries.sort((a, b) => String(a).localeCompare(String(b))),
        stages: ["YC Alumni"],
        total,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      },
    });
  }

  if (tab === "recoz" || tab === "wtfund") {
    const pf =
      tab === "recoz"
        ? buildProjectFilter({ originType: "recoz" })
        : buildProjectFilter({
            $or: [{ name: /wt\s*fund/i }, { cohortName: /wt\s*fund/i }, { tags: /wt\s*fund/i }],
          });
    const rawProjects = await Project.find(pf)
      .populate("createdBy", "name email isEmailVerified")
      .sort({ isFeatured: -1, isVerified: -1, createdAt: -1 })
      .lean();
    const founders = applyContactFilter(rawProjects.map(mapProjectToFounder));
    const [industries, stages] = await Promise.all([
      Project.distinct("industry", { status: "published", industry: { $nin: ["", null] } }),
      Project.distinct("stage", { status: "published", stage: { $nin: ["", null] } }),
    ]);
    return res.json({
      success: true,
      data: {
        tab,
        tabCounts,
        founders,
        industries: industries.sort((a, b) => String(a).localeCompare(String(b))),
        stages: stages.sort((a, b) => String(a).localeCompare(String(b))),
        total: founders.length,
        pagination: { page: 1, limit: Math.max(founders.length, limit), total: founders.length, pages: 1 },
      },
    });
  }

  // Combined tabs: "all" (default) and "other" (self-listed startups + non-YC founder-role records)
  const netBase =
    tab === "all"
      ? { $or: [{ badge: "YC Alumni" }, { jobTitle: /founder/i }] }
      : { badge: { $ne: "YC Alumni" }, jobTitle: /founder/i };
  const projBase =
    tab === "all"
      ? {}
      : {
          originType: { $ne: "recoz" },
          name: { $not: /wt\s*fund/i },
          cohortName: { $not: /wt\s*fund/i },
        };

  const nf = await buildNetworkFilter(netBase);
  const pf = buildProjectFilter(projBase);

  const [rawProjects, netTotal, projIndustries, netIndustries] = await Promise.all([
    req.query.role
      ? Promise.resolve([])
      : Project.find(pf)
          .populate("createdBy", "name email isEmailVerified")
          .sort({ isFeatured: -1, isVerified: -1, createdAt: -1 })
          .lean(),
    Founder.countDocuments(nf),
    Project.distinct("industry", { status: "published", industry: { $nin: ["", null] } }),
    Founder.distinct("industry", { status: "published", industry: { $ne: "" } }),
  ]);

  const startupCards = applyContactFilter(rawProjects.map(mapProjectToFounder));
  const startupCount = startupCards.length;
  const combinedTotal = startupCount + netTotal;

  // Offset network slice cleanly right after startup cards
  const globalStart = (page - 1) * limit;
  const pageStartups = globalStart < startupCount ? startupCards.slice(globalStart, globalStart + limit) : [];
  const remaining = limit - pageStartups.length;
  const netSkip = Math.max(0, globalStart - startupCount);

  let pageNetwork = [];
  if (remaining > 0 && netSkip < netTotal) {
    const rawNet = await Founder.find(nf)
      .populate("user", "isEmailVerified email")
      .sort({ isVerified: -1, company: -1, name: 1 })
      .skip(netSkip)
      .limit(remaining)
      .lean();
    pageNetwork = rawNet.map(mapNetworkToFounder);
  }

  const allIndustries = Array.from(new Set([...projIndustries, ...netIndustries]))
    .filter(Boolean)
    .sort((a, b) => String(a).localeCompare(String(b)));

  res.json({
    success: true,
    data: {
      tab,
      tabCounts,
      founders: [...pageStartups, ...pageNetwork],
      industries: allIndustries,
      stages: [],
      total: combinedTotal,
      pagination: {
        page,
        limit,
        total: combinedTotal,
        pages: Math.max(1, Math.ceil(combinedTotal / limit)),
      },
    },
  });
};

exports.getMine = async (req, res) => {
  const founder = await Founder.findOne({ user: req.user._id }).lean();
  res.json({ success: true, data: { founder } });
};

exports.upsertMine = async (req, res) => {
  const existing = await Founder.findOne({ user: req.user._id });
  const name = String(req.body.name || existing?.name || req.user.name || "").trim();
  if (!name) {
    return res.status(400).json({ success: false, message: "Full name is required." });
  }
  const company = String(req.body.company || existing?.company || req.user.company || "").trim();
  const parts = name.split(/\s+/);
  const payload = {
    user: req.user._id,
    name,
    firstName: parts[0] || name,
    lastName: parts.slice(1).join(" "),
    jobTitle: String(req.body.jobTitle ?? existing?.jobTitle ?? "Founder").trim(),
    company,
    industry: String(req.body.industry ?? existing?.industry ?? "").trim(),
    description: String(req.body.description ?? existing?.description ?? "").trim(),
    email: String(req.user.email || existing?.email || "").trim().toLowerCase(),
    badge: String(req.body.badge || existing?.badge || (req.user.role === "cofounder" ? "Co-Founder" : "Founder")).trim(),
    source: existing?.source || "Self-Registered",
    status: "published",
  };

  let founder;
  if (existing) {
    founder = await Founder.findByIdAndUpdate(existing._id, { $set: payload }, { new: true });
  } else {
    founder = await Founder.findOneAndUpdate(
      { name, company },
      { $set: payload },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  }
  if (!String(req.user.name || "").trim() || req.body.name) {
    await User.findByIdAndUpdate(req.user._id, { $set: { name } }).catch(() => {});
  }
  res.json({ success: true, message: "Founder profile saved successfully.", data: { founder } });
};
