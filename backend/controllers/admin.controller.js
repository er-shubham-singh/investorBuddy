const Project = require("../models/Project");
const Investor = require("../models/Investor");
const User = require("../models/User");
const Cofounder = require("../models/Cofounder");
const InvestmentInterest = require("../models/InvestmentInterest");

exports.dashboard = async (req, res) => {
  const [
    totalProjects,
    publishedProjects,
    draftProjects,
    pendingApproval,
    recozProjects,
    externalProjects,
    mvpProjects,
    inMarketProjects,
    multiRoundProjects,
    investors,
    verifiedInvestors,
    users,
    cofounders,
    totalInterests,
    fundingSummary,
    bidSummary,
    recentProjects,
    recentInterests,
  ] = await Promise.all([
    Project.countDocuments(),
    Project.countDocuments({ status: "published" }),
    Project.countDocuments({ status: "draft" }),
    Project.countDocuments({ status: "pending" }),
    Project.countDocuments({ originType: "recoz" }),
    Project.countDocuments({ originType: "external" }),
    Project.countDocuments({ lifecycleStage: "MVP" }),
    Project.countDocuments({ lifecycleStage: "In-Market" }),
    Project.countDocuments({ lifecycleStage: "Multi-Round Funded" }),
    Investor.countDocuments(),
    Investor.countDocuments({ isVerified: true }),
    User.countDocuments(),
    Cofounder.countDocuments(),
    InvestmentInterest.countDocuments(),
    Project.aggregate([
      { $group: { _id: null, raised: { $sum: "$fundingRaised" }, target: { $sum: "$fundingRequired" } } },
    ]),
    Project.aggregate([
      { $group: { _id: null, totalBids: { $sum: "$bidCount" }, totalBidAmount: { $sum: "$totalBidAmount" } } },
    ]),
    Project.find().sort({ updatedAt: -1 }).limit(8).select("name slug stage lifecycleStage originType status reviewStatus hasPendingChanges changedFields submittedForReviewAt bidStatus bidType bidCount totalBidAmount isFeatured isVerified createdAt updatedAt"),
    InvestmentInterest.find().populate("project", "name slug stage").sort({ createdAt: -1 }).limit(6),
  ]);

  res.json({
    success: true,
    data: {
      statistics: {
        totalProjects,
        publishedProjects,
        draftProjects,
        pendingApproval,
        recozProjects,
        externalProjects,
        mvpProjects,
        inMarketProjects,
        multiRoundProjects,
        investors,
        verifiedInvestors,
        users,
        cofounders,
        totalInterests,
        totalBids: bidSummary[0]?.totalBids || totalInterests,
        totalBidAmount: bidSummary[0]?.totalBidAmount || 0,
        totalFundingRaised: fundingSummary[0]?.raised || 0,
        totalFundingTarget: fundingSummary[0]?.target || 0,
      },
      recentProjects,
      recentInterests,
    },
  });
};

exports.analytics = async (req, res) => {
  const [byLifecycleStage, byOrigin, byIndustry, investorTypes] = await Promise.all([
    Project.aggregate([
      {
        $group: {
          _id: "$lifecycleStage",
          count: { $sum: 1 },
          raised: { $sum: "$fundingRaised" },
          required: { $sum: "$fundingRequired" },
        },
      },
    ]),
    Project.aggregate([
      {
        $group: {
          _id: "$originType",
          count: { $sum: 1 },
          raised: { $sum: "$fundingRaised" },
        },
      },
    ]),
    Project.aggregate([
      {
        $group: {
          _id: { $ifNull: ["$industry", "Other"] },
          count: { $sum: 1 },
          raised: { $sum: "$fundingRaised" },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]),
    Investor.aggregate([
      { $group: { _id: "$type", count: { $sum: 1 } } },
    ]),
  ]);

  res.json({
    success: true,
    data: { byLifecycleStage, byOrigin, byIndustry, investorTypes },
  });
};

exports.updateUserStatus = async (req, res) => {
  const allowed = ["active", "pending", "suspended"];
  if (!allowed.includes(req.body.status)) {
    return res.status(400).json({ success: false, message: "Invalid user status" });
  }
  const user = await User.findByIdAndUpdate(
    req.params.id,
    { status: req.body.status },
    { new: true },
  ).select("-password");
  if (!user) return res.status(404).json({ success: false, message: "User not found" });
  res.json({ success: true, message: "User status updated", data: { user } });
};
