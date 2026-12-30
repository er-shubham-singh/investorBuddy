const Project = require("../models/Project");
const Investor = require("../models/Investor");
const User = require("../models/User");
const Cofounder = require("../models/Cofounder");
const InvestmentInterest = require("../models/InvestmentInterest");
const Notification = require("../models/Notification");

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
    startupUsers,
    investorUsers,
    adminUsers,
    loginAgg,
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
    User.countDocuments({ role: { $in: ["user", "founder", "cofounder"] } }),
    User.countDocuments({ role: "investor" }),
    User.countDocuments({ role: "admin" }),
    User.aggregate([
      { $group: { _id: "$role", count: { $sum: 1 }, logins: { $sum: { $ifNull: ["$loginCount", 0] } } } },
    ]),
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
        startupUsers,
        investorUsers,
        adminUsers,
        totalLogins: loginAgg.reduce((sum, r) => sum + Number(r.logins || 0), 0),
        startupLogins: loginAgg
          .filter((r) => ["user", "founder", "cofounder"].includes(r._id))
          .reduce((sum, r) => sum + Number(r.logins || 0), 0),
        investorLogins: loginAgg
          .filter((r) => r._id === "investor")
          .reduce((sum, r) => sum + Number(r.logins || 0), 0),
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

exports.deleteUser = async (req, res) => {
  const user = await User.findById(req.params.id).select("-password");
  if (!user) {
    return res.status(404).json({ success: false, message: "User not found" });
  }
  if (String(user._id) === String(req.user._id)) {
    return res.status(400).json({ success: false, message: "You cannot delete your own admin account." });
  }
  if (user.role === "admin") {
    return res.status(403).json({ success: false, message: "Admin accounts cannot be deleted." });
  }

  await Promise.all([
    User.findByIdAndDelete(user._id),
    Notification.deleteMany({ user: user._id }),
    Investor.deleteMany({ user: user._id }),
    Cofounder.deleteMany({ user: user._id }),
  ]);

  res.json({
    success: true,
    message: `User "${user.name}" has been removed.`,
  });
};

exports.listUsers = async (req, res) => {
  const { role, search } = req.query || {};
  const query = {};
  if (role === "startup") {
    query.role = { $in: ["user", "founder", "cofounder"] };
  } else if (["investor", "founder", "cofounder", "consultant", "client", "admin", "user"].includes(role)) {
    query.role = role;
  }
  if (search && String(search).trim()) {
    const safe = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(safe, "i");
    query.$or = [{ name: rx }, { email: rx }, { phone: rx }, { company: rx }];
  }

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [users, roleAgg, newLast7Days, loggedInToday, activeUsers] = await Promise.all([
    User.find(query).select("-password").sort({ lastLoginAt: -1, createdAt: -1 }).limit(300),
    User.aggregate([
      {
        $group: {
          _id: "$role",
          count: { $sum: 1 },
          logins: { $sum: { $ifNull: ["$loginCount", 0] } },
        },
      },
    ]),
    User.countDocuments({ createdAt: { $gte: sevenDaysAgo } }),
    User.countDocuments({ lastLoginAt: { $gte: startOfToday } }),
    User.countDocuments({ status: "active" }),
  ]);

  let totalUsers = 0;
  let startupCount = 0;
  let investorCount = 0;
  let adminCount = 0;
  let totalLogins = 0;
  let startupLogins = 0;
  let investorLogins = 0;
  let adminLogins = 0;

  for (const row of roleAgg) {
    const c = Number(row.count || 0);
    const l = Number(row.logins || 0);
    totalUsers += c;
    totalLogins += l;
    if (["user", "founder", "cofounder"].includes(row._id)) {
      startupCount += c;
      startupLogins += l;
    } else if (row._id === "investor") {
      investorCount += c;
      investorLogins += l;
    } else if (row._id === "admin") {
      adminCount += c;
      adminLogins += l;
    }
  }

  res.json({
    success: true,
    data: {
      users,
      summary: {
        totalUsers,
        activeUsers,
        startupCount,
        investorCount,
        adminCount,
        totalLogins,
        startupLogins,
        investorLogins,
        adminLogins,
        newLast7Days,
        loggedInToday,
      },
    },
  });
};
