const InvestmentInterest = require("../models/InvestmentInterest");
const Project = require("../models/Project");
const { syncProjectBidStats } = require("../utils/bidStats");
const { createNotification, notifyProjectBiddersOnNewBid, formatINR } = require("../utils/notifications");
const { logConversion } = require("../utils/monitoring");

const ALLOWED_BID_TYPES = ["Equity", "SAFE", "Convertible Note", "Debt", "Revenue Share"];

function buildPortfolioSummary(interests) {
  let totalInvested = 0;
  let activePipeline = 0;
  let totalBidVolume = 0;
  let investedCount = 0;
  const backedSet = new Set();
  const byStageMap = {};
  const byOriginMap = { recoz: 0, external: 0 };

  for (const item of interests) {
    const amt = Number(item.ticketAmount || 0);
    if (item.status !== "declined") {
      totalBidVolume += amt;
    }
    if (item.status === "invested") {
      totalInvested += amt;
      investedCount += 1;
      if (item.project?._id) backedSet.add(String(item.project._id));
      const stageKey = item.project?.stage || item.project?.lifecycleStage || "Pre-Seed";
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
    totalBidVolume,
    investedCount,
    startupsBacked: backedSet.size,
    byStage: Object.entries(byStageMap).map(([name, amount]) => ({ name, amount })),
    byOrigin: [
      { name: "Ricoz Innovations", amount: byOriginMap.recoz },
      { name: "External Startups", amount: byOriginMap.external },
    ],
  };
}

exports.submitInterest = async (req, res) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Please log in with your investor account to place a bid.",
    });
  }

  if (req.user.role !== "investor") {
    return res.status(403).json({
      success: false,
      message: "Only investor accounts can apply for a bid. Please sign in with an investor account.",
    });
  }

  const project = await Project.findById(req.params.id);
  if (!project || project.status !== "published") {
    return res.status(404).json({ success: false, message: "Project not found or not published" });
  }

  if (project.bidStatus === "closed") {
    return res.status(400).json({ success: false, message: "Bidding is currently closed for this project." });
  }

  const investorName = req.body.investorName || req.user.name;
  const investorEmail = req.body.investorEmail || req.user.email;
  const ticketAmount = Number(req.body.ticketAmount ?? req.body.bidAmount ?? 0);

  if (!Number.isFinite(ticketAmount) || ticketAmount <= 0) {
    return res.status(400).json({ success: false, message: "Please enter a valid bid amount greater than 0." });
  }

  const bidType = ALLOWED_BID_TYPES.includes(req.body.bidType)
    ? req.body.bidType
    : project.bidType || "Equity";

  const isDirectInvest = Boolean(req.body.commitDirect);

  const interest = await InvestmentInterest.create({
    project: project._id,
    investorUser: req.user._id,
    investorName,
    investorEmail,
    investorType: req.body.investorType || "Angel Investor",
    organization: req.body.organization || "",
    location: req.body.location || "",
    ticketAmount,
    equityPercent: Math.max(0, Number(req.body.equityPercent || 0)),
    bidType,
    stageInterest: req.body.stageInterest || project.stage,
    message: req.body.message || "",
    requestDataRoom: req.body.requestDataRoom !== false,
    source: "investor",
    status: isDirectInvest ? "invested" : "pending",
    investedAt: isDirectInvest ? new Date() : undefined,
  });

  if (isDirectInvest && ticketAmount > 0) {
    await Project.updateOne({ _id: project._id }, { $inc: { fundingRaised: ticketAmount } });
  }
  const bidStats = await syncProjectBidStats(project._id);

  // Notify competing bidders (higher / lower / equal) and project owner
  notifyProjectBiddersOnNewBid({ project, newBid: interest, actorUserId: req.user._id }).catch(() => {});
  logConversion("bid_placed", { user: req.user, path: project.slug ? `/startups/${project.slug}` : "/startups", meta: { projectId: String(project._id), amount: ticketAmount } });

  res.status(201).json({
    success: true,
    message: isDirectInvest
      ? "Bid confirmed and added to your portfolio."
      : "Your bid has been placed successfully!",
    data: { interest, bidStats },
  });
};

exports.listMine = async (req, res) => {
  const projectFields = "name slug stage lifecycleStage originType industry fundingRequired fundingRaised valuation location bidCount totalBidAmount bidType bidStatus minBidAmount";

  if (req.user.role === "admin") {
    const interests = await InvestmentInterest.find()
      .populate("project", projectFields)
      .sort({ createdAt: -1 })
      .limit(200);
    return res.json({ success: true, data: { interests, mode: "admin", summary: buildPortfolioSummary(interests) } });
  }

  if (req.user.role === "investor") {
    const interests = await InvestmentInterest.find({
      $or: [{ investorUser: req.user._id }, { investorEmail: req.user.email }],
    })
      .populate("project", projectFields)
      .sort({ createdAt: -1 });
    return res.json({
      success: true,
      data: { interests, mode: "investor", summary: buildPortfolioSummary(interests) },
    });
  }

  const myProjects = await Project.find({ createdBy: req.user._id }).select("_id");
  const projectIds = myProjects.map((p) => p._id);
  const interests = await InvestmentInterest.find({ project: { $in: projectIds } })
    .populate("project", projectFields)
    .sort({ createdAt: -1 });

  res.json({ success: true, data: { interests, mode: "founder", summary: buildPortfolioSummary(interests) } });
};

exports.listProjectBidsPublic = async (req, res) => {
  const project = await Project.findById(req.params.id).select(
    "name slug stage status bidStatus bidType bidCount totalBidAmount minBidAmount minTicketSize adminBidAdjustCount adminBidAdjustAmount",
  );
  if (!project) return res.status(404).json({ success: false, message: "Project not found" });

  const isAdmin = req.user && req.user.role === "admin";
  if (project.status !== "published" && !isAdmin) {
    return res.status(404).json({ success: false, message: "Project not found" });
  }

  const bids = await InvestmentInterest.find({
    project: project._id,
    ...(isAdmin ? {} : { status: { $ne: "declined" } }),
  })
    .sort({ createdAt: -1 })
    .limit(isAdmin ? 100 : 20)
    .select(
      isAdmin
        ? "investorName investorEmail investorType organization location ticketAmount equityPercent bidType status source message createdAt investedAt"
        : "investorName investorType organization ticketAmount equityPercent bidType status source createdAt",
    );

  const liveActive = bids.filter((b) => b.status !== "declined");
  const liveBidCount = isAdmin
    ? liveActive.length
    : await InvestmentInterest.countDocuments({ project: project._id, status: { $ne: "declined" } });
  const liveAgg = await InvestmentInterest.aggregate([
    { $match: { project: project._id, status: { $ne: "declined" } } },
    { $group: { _id: null, total: { $sum: "$ticketAmount" } } },
  ]);
  const liveBidAmount = liveAgg[0]?.total || 0;
  const adminBidAdjustCount = Math.max(0, Number(project.adminBidAdjustCount || 0));
  const adminBidAdjustAmount = Math.max(0, Number(project.adminBidAdjustAmount || 0));

  res.json({
    success: true,
    data: {
      summary: {
        bidCount: adminBidAdjustCount + liveBidCount,
        totalBidAmount: adminBidAdjustAmount + liveBidAmount,
        liveBidCount,
        liveBidAmount,
        adminBidAdjustCount,
        adminBidAdjustAmount,
        bidType: project.bidType || "Equity",
        bidStatus: project.bidStatus || "open",
        minBidAmount: project.minBidAmount || project.minTicketSize || 10000,
      },
      bids,
    },
  });
};

exports.adminAddBid = async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) return res.status(404).json({ success: false, message: "Project not found" });

  const investorName = String(req.body.investorName || "").trim();
  const ticketAmount = Number(req.body.ticketAmount ?? req.body.bidAmount ?? 0);
  if (!investorName) {
    return res.status(400).json({ success: false, message: "Bidder / Investor name is required." });
  }
  if (!Number.isFinite(ticketAmount) || ticketAmount <= 0) {
    return res.status(400).json({ success: false, message: "Valid bid amount is required." });
  }

  const investorEmail = String(req.body.investorEmail || `${investorName.toLowerCase().replace(/[^a-z0-9]+/g, ".")}@bidder.local`).trim();
  const bidType = ALLOWED_BID_TYPES.includes(req.body.bidType) ? req.body.bidType : project.bidType || "Equity";
  const allowedStatuses = ["pending", "reviewed", "connected", "invested", "declined"];
  const status = allowedStatuses.includes(req.body.status) ? req.body.status : "pending";

  const bid = await InvestmentInterest.create({
    project: project._id,
    investorName,
    investorEmail,
    investorType: req.body.investorType || "Angel Investor",
    organization: req.body.organization || "",
    location: req.body.location || "",
    ticketAmount,
    equityPercent: Math.max(0, Number(req.body.equityPercent || 0)),
    bidType,
    stageInterest: req.body.stageInterest || project.stage,
    message: req.body.message || "Added by Admin",
    source: "admin",
    status,
    investedAt: status === "invested" ? new Date() : undefined,
  });

  if (status === "invested" && ticketAmount > 0) {
    await Project.updateOne({ _id: project._id }, { $inc: { fundingRaised: ticketAmount } });
  }
  const bidStats = await syncProjectBidStats(project._id);
  notifyProjectBiddersOnNewBid({ project, newBid: bid, actorUserId: req.user._id }).catch(() => {});

  res.status(201).json({
    success: true,
    message: "Bid record added to project",
    data: { bid, bidStats },
  });
};

exports.adminDeleteBid = async (req, res) => {
  const bid = await InvestmentInterest.findByIdAndDelete(req.params.id);
  if (!bid) return res.status(404).json({ success: false, message: "Bid record not found" });

  if (bid.status === "invested" && bid.ticketAmount > 0) {
    const project = await Project.findById(bid.project).select("fundingRaised");
    if (project) {
      await Project.updateOne(
        { _id: bid.project },
        { $set: { fundingRaised: Math.max(0, Number(project.fundingRaised || 0) - bid.ticketAmount) } },
      );
    }
  }

  const bidStats = await syncProjectBidStats(bid.project);
  res.json({ success: true, message: "Bid record deleted", data: { bidStats } });
};

exports.updateStatus = async (req, res) => {
  const allowed = ["pending", "reviewed", "connected", "invested", "declined"];
  if (!allowed.includes(req.body.status)) {
    return res.status(400).json({ success: false, message: "Invalid status" });
  }

  const interest = await InvestmentInterest.findById(req.params.id).populate("project", "createdBy fundingRaised");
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
  } else if (wasInvested && !becomingInvested && interest.ticketAmount > 0 && interest.project?._id) {
    const nextRaised = Math.max(0, Number(interest.project.fundingRaised || 0) - interest.ticketAmount);
    await Project.updateOne({ _id: interest.project._id }, { $set: { fundingRaised: nextRaised } });
  }
  await interest.save();

  const bidStats = interest.project?._id ? await syncProjectBidStats(interest.project._id) : null;

  if (interest.investorUser && interest.project) {
    const labelMap = {
      reviewed: "reviewed by the team",
      connected: "connected for next steps",
      invested: "confirmed as invested",
      declined: "declined",
      pending: "moved back to pending",
    };
    createNotification({
      user: interest.investorUser,
      type: "bid_status",
      audience: "investor",
      title: `Bid status updated`,
      message: `Your ${formatINR(interest.ticketAmount)} bid has been ${labelMap[req.body.status] || req.body.status}.`,
      link: "/investor-panel",
      project: interest.project._id,
      relatedBid: interest._id,
      meta: { status: req.body.status },
    }).catch(() => {});
  }

  res.json({ success: true, message: "Bid status updated", data: { interest, bidStats } });
};
