const InvestmentInterest = require("../models/InvestmentInterest");
const Project = require("../models/Project");

function buildPortfolioSummary(interests) {
  let totalInvested = 0;
  let activePipeline = 0;
  let investedCount = 0;
  const backedSet = new Set();
  const byStageMap = {};
  const byOriginMap = { recoz: 0, external: 0 };

  for (const item of interests) {
    const amt = Number(item.ticketAmount || 0);
    if (item.status === "invested") {
      totalInvested += amt;
      investedCount += 1;
      if (item.project?._id) backedSet.add(String(item.project._id));
      const stageKey = item.project?.lifecycleStage || "MVP";
      byStageMap[stageKey] = (byStageMap[stageKey] || 0) + amt;
      const originKey = item.project?.originType === "recoz" ? "recoz" : "external";
      byOriginMap[originKey] += amt;
    } else if (["pending", "reviewed", "connected"].includes(item.status)) {
      activePipeline += amt;
    }
  }

  return {
    totalInvested,
    activePipeline,
    investedCount,
    startupsBacked: backedSet.size,
    byStage: Object.entries(byStageMap).map(([name, amount]) => ({ name, amount })),
    byOrigin: [
      { name: "Recoz Innovations", amount: byOriginMap.recoz },
      { name: "External Startups", amount: byOriginMap.external },
    ],
  };
}

exports.submitInterest = async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project || project.status !== "published") {
    return res.status(404).json({ success: false, message: "Startup not found or not published" });
  }

  const investorName = req.body.investorName || req.user?.name;
  const investorEmail = req.body.investorEmail || req.user?.email;
  if (!investorName || !investorEmail) {
    return res.status(400).json({ success: false, message: "Name and email are required to express investment interest" });
  }

  const isDirectInvest = Boolean(req.body.commitDirect && req.user);
  const ticketAmount = Math.max(0, Number(req.body.ticketAmount || 0));

  const interest = await InvestmentInterest.create({
    project: project._id,
    investorUser: req.user?._id,
    investorName,
    investorEmail,
    investorType: req.body.investorType || "Angel Investor",
    organization: req.body.organization || "",
    location: req.body.location || "",
    ticketAmount,
    equityPercent: Number(req.body.equityPercent || 0),
    stageInterest: req.body.stageInterest || project.stage,
    message: req.body.message || "",
    requestDataRoom: req.body.requestDataRoom !== false,
    status: isDirectInvest ? "invested" : "pending",
    investedAt: isDirectInvest ? new Date() : undefined,
  });

  const updateOps = { $inc: { interestsCount: 1 } };
  if (isDirectInvest && ticketAmount > 0) {
    updateOps.$inc.fundingRaised = ticketAmount;
  }
  await Project.updateOne({ _id: project._id }, updateOps);

  res.status(201).json({
    success: true,
    message: isDirectInvest
      ? "Investment committed and added to your portfolio."
      : "Investment interest submitted. The founder and deal team have been notified.",
    data: { interest },
  });
};

exports.listMine = async (req, res) => {
  if (req.user.role === "admin") {
    const interests = await InvestmentInterest.find()
      .populate("project", "name slug stage lifecycleStage originType industry fundingRequired fundingRaised")
      .sort({ createdAt: -1 })
      .limit(150);
    return res.json({ success: true, data: { interests, mode: "admin", summary: buildPortfolioSummary(interests) } });
  }

  if (req.user.role === "investor") {
    const interests = await InvestmentInterest.find({
      $or: [{ investorUser: req.user._id }, { investorEmail: req.user.email }],
    })
      .populate("project", "name slug stage lifecycleStage originType industry fundingRequired fundingRaised valuation location")
      .sort({ createdAt: -1 });
    return res.json({
      success: true,
      data: { interests, mode: "investor", summary: buildPortfolioSummary(interests) },
    });
  }

  const myProjects = await Project.find({ createdBy: req.user._id }).select("_id");
  const projectIds = myProjects.map((p) => p._id);
  const interests = await InvestmentInterest.find({ project: { $in: projectIds } })
    .populate("project", "name slug stage lifecycleStage originType industry fundingRequired fundingRaised")
    .sort({ createdAt: -1 });

  res.json({ success: true, data: { interests, mode: "founder", summary: buildPortfolioSummary(interests) } });
};

exports.updateStatus = async (req, res) => {
  const allowed = ["pending", "reviewed", "connected", "invested", "declined"];
  if (!allowed.includes(req.body.status)) {
    return res.status(400).json({ success: false, message: "Invalid status" });
  }

  const interest = await InvestmentInterest.findById(req.params.id).populate("project", "createdBy");
  if (!interest) return res.status(404).json({ success: false, message: "Interest record not found" });

  const isProjectOwner =
    interest.project?.createdBy && String(interest.project.createdBy) === String(req.user._id);
  if (req.user.role !== "admin" && !isProjectOwner) {
    return res.status(403).json({ success: false, message: "Permission denied" });
  }

  const wasInvested = interest.status === "invested";
  const becomingInvested = req.body.status === "invested";

  interest.status = req.body.status;
  if (becomingInvested && !wasInvested) {
    interest.investedAt = new Date();
    if (interest.ticketAmount > 0 && interest.project?._id) {
      await Project.updateOne({ _id: interest.project._id }, { $inc: { fundingRaised: interest.ticketAmount } });
    }
  }
  await interest.save();

  res.json({ success: true, message: "Interest status updated", data: { interest } });
};
