const Project = require("../models/Project");
const Investor = require("../models/Investor");
const slugify = require("../utils/slugGenerator");

function normalizeProjectPayload(body, userRole, existingProject) {
  const payload = { ...body };

  if (Array.isArray(payload.fundingRounds)) {
    payload.fundingRounds = payload.fundingRounds
      .filter((r) => r && (r.roundName || r.stage || r.amountRaised))
      .map((r) => ({
        roundName: r.roundName || r.stage || "Funding Round",
        stage: r.stage || "",
        amountRaised: Number(r.amountRaised || 0),
        valuation: Number(r.valuation || 0),
        date: r.date || "",
        leadInvestors: Array.isArray(r.leadInvestors)
          ? r.leadInvestors.filter(Boolean)
          : typeof r.leadInvestors === "string"
            ? r.leadInvestors.split(",").map((s) => s.trim()).filter(Boolean)
            : [],
        notes: r.notes || "",
      }));

    if (payload.roundsRaisedCount === undefined || payload.roundsRaisedCount === "") {
      payload.roundsRaisedCount = payload.fundingRounds.length;
    }
  }

  if (payload.roundsRaisedCount !== undefined) {
    payload.roundsRaisedCount = Math.max(0, Number(payload.roundsRaisedCount || 0));
  }

  if (!payload.lifecycleStage && payload.stage) {
    if (["Idea", "MVP"].includes(payload.stage)) payload.lifecycleStage = "MVP";
    else if (["Series A", "Series B", "Growth"].includes(payload.stage) || (payload.roundsRaisedCount || 0) >= 2) {
      payload.lifecycleStage = "Multi-Round Funded";
    } else {
      payload.lifecycleStage = "In-Market";
    }
  }

  if (userRole !== "admin") {
    const requestedStatus = payload.status;
    payload.status = requestedStatus === "draft" ? "draft" : "pending";
    delete payload.isFeatured;
    delete payload.isVerified;
  }

  if (!existingProject && payload.name && !payload.slug) {
    payload.slug = slugify(payload.name);
  } else if (payload.slug) {
    payload.slug = slugify(payload.slug);
  }

  return payload;
}

exports.listPublic = async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 50);
  const filter = { status: "published" };

  if (req.query.industry) filter.industry = req.query.industry;
  if (req.query.stage) filter.stage = req.query.stage;
  if (req.query.lifecycleStage) filter.lifecycleStage = req.query.lifecycleStage;
  if (req.query.originType && ["recoz", "external"].includes(req.query.originType)) {
    filter.originType = req.query.originType;
  }
  if (req.query.featured === "true") filter.isFeatured = true;
  if (req.query.verified === "true") filter.isVerified = true;
  if (req.query.minRounds) filter.roundsRaisedCount = { $gte: Number(req.query.minRounds) };
  if (req.query.search) filter.$text = { $search: req.query.search };

  const sortMap = {
    featured: { isFeatured: -1, createdAt: -1 },
    newest: { createdAt: -1 },
    mostFunded: { fundingRaised: -1, createdAt: -1 },
    mostRounds: { roundsRaisedCount: -1, fundingRaised: -1 },
  };
  const sort = sortMap[req.query.sort] || sortMap.featured;

  const [projects, total, recozCount, externalCount, mvpCount, inMarketCount, multiRoundCount] = await Promise.all([
    Project.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).select("-documents"),
    Project.countDocuments(filter),
    Project.countDocuments({ status: "published", originType: "recoz" }),
    Project.countDocuments({ status: "published", originType: "external" }),
    Project.countDocuments({ status: "published", lifecycleStage: "MVP" }),
    Project.countDocuments({ status: "published", lifecycleStage: "In-Market" }),
    Project.countDocuments({ status: "published", lifecycleStage: "Multi-Round Funded" }),
  ]);

  res.json({
    success: true,
    data: {
      projects,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      facets: { recozCount, externalCount, mvpCount, inMarketCount, multiRoundCount },
    },
  });
};

exports.statsOverview = async (req, res) => {
  const [
    publishedCount,
    recozCount,
    externalCount,
    mvpCount,
    inMarketCount,
    multiRoundCount,
    investorsCount,
    fundingAgg,
  ] = await Promise.all([
    Project.countDocuments({ status: "published" }),
    Project.countDocuments({ status: "published", originType: "recoz" }),
    Project.countDocuments({ status: "published", originType: "external" }),
    Project.countDocuments({ status: "published", lifecycleStage: "MVP" }),
    Project.countDocuments({ status: "published", lifecycleStage: "In-Market" }),
    Project.countDocuments({ status: "published", lifecycleStage: "Multi-Round Funded" }),
    Investor.countDocuments(),
    Project.aggregate([
      { $match: { status: "published" } },
      { $group: { _id: null, totalRaised: { $sum: "$fundingRaised" }, totalRequired: { $sum: "$fundingRequired" } } },
    ]),
  ]);

  res.json({
    success: true,
    data: {
      publishedCount,
      recozCount,
      externalCount,
      mvpCount,
      inMarketCount,
      multiRoundCount,
      investorsCount,
      totalRaised: fundingAgg[0]?.totalRaised || 0,
      totalRequired: fundingAgg[0]?.totalRequired || 0,
    },
  });
};

exports.getBySlug = async (req, res) => {
  const project = await Project.findOne({ slug: req.params.slug }).populate("category", "name slug");
  if (!project) return res.status(404).json({ success: false, message: "Project not found" });

  const isOwnerOrAdmin =
    req.user &&
    (req.user.role === "admin" || (project.createdBy && String(project.createdBy) === String(req.user._id)));

  if (project.status !== "published" && !isOwnerOrAdmin) {
    return res.status(404).json({ success: false, message: "Project not found" });
  }

  Project.updateOne({ _id: project._id }, { $inc: { viewsCount: 1 } }).catch(() => {});

  const publicProject = project.toObject();
  if (!isOwnerOrAdmin) {
    publicProject.documents = publicProject.documents?.filter((document) => !document.restricted) || [];
  }
  res.json({ success: true, data: { project: publicProject } });
};

exports.listMine = async (req, res) => {
  const projects = await Project.find({ createdBy: req.user._id }).sort({ updatedAt: -1 });
  res.json({ success: true, data: { projects } });
};

exports.adminList = async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 25, 1), 100);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.originType) filter.originType = req.query.originType;
  if (req.query.lifecycleStage) filter.lifecycleStage = req.query.lifecycleStage;
  if (req.query.search) filter.$text = { $search: req.query.search };

  const [projects, total] = await Promise.all([
    Project.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit),
    Project.countDocuments(filter),
  ]);
  res.json({ success: true, data: { projects, pagination: { page, limit, total, pages: Math.ceil(total / limit) } } });
};

exports.create = async (req, res) => {
  const payload = normalizeProjectPayload(req.body, req.user.role, null);
  payload.createdBy = req.user._id;
  if (!payload.slug) return res.status(400).json({ success: false, message: "Startup name is required" });

  if (await Project.findOne({ slug: payload.slug })) {
    payload.slug = `${payload.slug}-${Date.now().toString(36).slice(-4)}`;
  }

  const project = await Project.create(payload);
  res.status(201).json({ success: true, message: "Startup submitted successfully", data: { project } });
};

exports.update = async (req, res) => {
  const existing = await Project.findById(req.params.id);
  if (!existing) return res.status(404).json({ success: false, message: "Project not found" });

  const isOwner = existing.createdBy && String(existing.createdBy) === String(req.user._id);
  if (req.user.role !== "admin" && !isOwner) {
    return res.status(403).json({ success: false, message: "You do not have permission to edit this startup" });
  }

  const payload = normalizeProjectPayload(req.body, req.user.role, existing);
  const project = await Project.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
  res.json({ success: true, message: "Project updated", data: { project } });
};

exports.remove = async (req, res) => {
  const project = await Project.findByIdAndDelete(req.params.id);
  if (!project) return res.status(404).json({ success: false, message: "Project not found" });
  res.json({ success: true, message: "Project deleted" });
};

exports.setStatus = async (req, res) => {
  const allowed = ["draft", "pending", "published", "rejected", "archived"];
  if (!allowed.includes(req.body.status)) return res.status(400).json({ success: false, message: "Invalid status" });
  const project = await Project.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true, runValidators: true });
  if (!project) return res.status(404).json({ success: false, message: "Project not found" });
  res.json({ success: true, message: "Project status updated", data: { project } });
};

exports.setFeatured = async (req, res) => {
  const project = await Project.findByIdAndUpdate(req.params.id, { isFeatured: Boolean(req.body.isFeatured) }, { new: true });
  if (!project) return res.status(404).json({ success: false, message: "Project not found" });
  res.json({ success: true, message: "Featured status updated", data: { project } });
};

exports.setVerified = async (req, res) => {
  const project = await Project.findByIdAndUpdate(req.params.id, { isVerified: Boolean(req.body.isVerified) }, { new: true });
  if (!project) return res.status(404).json({ success: false, message: "Project not found" });
  res.json({ success: true, message: "Verification status updated", data: { project } });
};
