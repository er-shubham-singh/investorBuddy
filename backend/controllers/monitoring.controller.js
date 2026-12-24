const mongoose = require("mongoose");
const AnalyticsEvent = require("../models/AnalyticsEvent");
const User = require("../models/User");
const Project = require("../models/Project");
const InvestmentInterest = require("../models/InvestmentInterest");
const Payment = require("../models/Payment");
const ContactInquiry = require("../models/ContactInquiry");

function csvEscape(value) {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

exports.uptimeStatus = (req, res) => {
  const mem = process.memoryUsage();
  const dbReadyMap = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };
  res.json({
    success: true,
    data: {
      status: mongoose.connection.readyState === 1 ? "healthy" : "degraded",
      uptimeSeconds: Math.floor(process.uptime()),
      dbStatus: dbReadyMap[mongoose.connection.readyState] || "unknown",
      memoryRssMB: Math.round(mem.rss / (1024 * 1024)),
      heapUsedMB: Math.round(mem.heapUsed / (1024 * 1024)),
      nodeVersion: process.version,
      timestamp: new Date().toISOString(),
    },
  });
};

exports.trackEvent = async (req, res) => {
  const { type, eventName, path, referrer, sessionId, message, meta } = req.body || {};
  const allowedTypes = ["pageview", "conversion", "error"];
  if (!allowedTypes.includes(type)) {
    return res.status(400).json({ success: false, message: "Invalid event type" });
  }

  AnalyticsEvent.create({
    type,
    eventName: String(eventName || (type === "pageview" ? "page_view" : type)).slice(0, 80),
    path: String(path || "").slice(0, 300),
    referrer: String(referrer || "").slice(0, 400),
    sessionId: String(sessionId || "").slice(0, 80),
    source: type === "error" ? "client" : "",
    message: String(message || "").slice(0, 1000),
    user: req.user?._id || null,
    role: req.user?.role || "",
    meta: meta && typeof meta === "object" ? meta : {},
  }).catch(() => {});

  res.status(202).json({ success: true });
};

exports.submitFeedback = async (req, res) => {
  const ratingNum = Number(req.body?.rating);
  const message = String(req.body?.message || "").trim();
  const category = String(req.body?.category || "General").trim().slice(0, 60);
  const email = String(req.body?.email || req.user?.email || "").trim().slice(0, 200);
  const path = String(req.body?.path || "").trim().slice(0, 300);

  if (!Number.isFinite(ratingNum) || ratingNum < 1 || ratingNum > 5) {
    return res.status(400).json({ success: false, message: "Please select a rating from 1 to 5 stars." });
  }
  if (!message || message.length < 3) {
    return res.status(400).json({ success: false, message: "Please share a short feedback message." });
  }

  const doc = await AnalyticsEvent.create({
    type: "feedback",
    eventName: "customer_feedback",
    rating: Math.round(ratingNum),
    category,
    message: message.slice(0, 1200),
    email,
    path,
    user: req.user?._id || null,
    role: req.user?.role || "",
    status: "open",
  });

  res.status(201).json({
    success: true,
    message: "Thank you for your feedback! It helps us improve Investor Ally.",
    data: { feedback: doc },
  });
};

exports.adminOverview = async (req, res) => {
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const fourteenDaysAgo = new Date(startOfToday.getTime() - 13 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [
    viewsToday,
    views7d,
    views30d,
    uniqueSessionsAgg,
    topPagesAgg,
    dailyUsersAgg,
    conversionsAgg,
    errors24h,
    errors7d,
    recentErrors,
    feedbackAgg,
    recentFeedback,
    totalUsers,
    totalProjects,
    totalBids,
    totalPaidPayments,
    totalInquiries,
  ] = await Promise.all([
    AnalyticsEvent.countDocuments({ type: "pageview", createdAt: { $gte: startOfToday } }),
    AnalyticsEvent.countDocuments({ type: "pageview", createdAt: { $gte: sevenDaysAgo } }),
    AnalyticsEvent.countDocuments({ type: "pageview", createdAt: { $gte: thirtyDaysAgo } }),
    AnalyticsEvent.aggregate([
      { $match: { type: "pageview", createdAt: { $gte: thirtyDaysAgo }, sessionId: { $ne: "" } } },
      { $group: { _id: "$sessionId" } },
      { $count: "count" },
    ]),
    AnalyticsEvent.aggregate([
      { $match: { type: "pageview", createdAt: { $gte: thirtyDaysAgo }, path: { $ne: "" } } },
      { $group: { _id: "$path", views: { $sum: 1 } } },
      { $sort: { views: -1 } },
      { $limit: 8 },
    ]),
    User.aggregate([
      { $match: { createdAt: { $gte: fourteenDaysAgo } } },
      {
        $group: {
          _id: {
            day: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
            role: "$role",
          },
          count: { $sum: 1 },
        },
      },
    ]),
    AnalyticsEvent.aggregate([
      { $match: { type: { $in: ["conversion", "registration"] }, createdAt: { $gte: thirtyDaysAgo } } },
      { $group: { _id: "$eventName", count: { $sum: 1 } } },
    ]),
    AnalyticsEvent.countDocuments({ type: "error", createdAt: { $gte: oneDayAgo } }),
    AnalyticsEvent.countDocuments({ type: "error", createdAt: { $gte: sevenDaysAgo } }),
    AnalyticsEvent.find({ type: "error" }).sort({ createdAt: -1 }).limit(25).lean(),
    AnalyticsEvent.aggregate([
      { $match: { type: "feedback" } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          avgRating: { $avg: "$rating" },
          openCount: { $sum: { $cond: [{ $eq: ["$status", "open"] }, 1, 0] } },
        },
      },
    ]),
    AnalyticsEvent.find({ type: "feedback" })
      .populate("user", "name email role")
      .sort({ createdAt: -1 })
      .limit(40)
      .lean(),
    User.countDocuments(),
    Project.countDocuments(),
    InvestmentInterest.countDocuments(),
    Payment.countDocuments({ status: "paid" }),
    ContactInquiry.countDocuments(),
  ]);

  // Build continuous 14-day acquisition series
  const dayMap = new Map();
  for (let i = 0; i < 14; i += 1) {
    const d = new Date(fourteenDaysAgo.getTime() + i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    dayMap.set(key, {
      date: key,
      label: d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
      startups: 0,
      investors: 0,
      total: 0,
    });
  }
  for (const row of dailyUsersAgg) {
    const entry = dayMap.get(row._id.day);
    if (!entry) continue;
    const c = Number(row.count || 0);
    if (row._id.role === "investor") entry.investors += c;
    else if (["user", "founder", "cofounder"].includes(row._id.role)) entry.startups += c;
    entry.total += c;
  }

  const convMap = Object.fromEntries(conversionsAgg.map((c) => [c._id, c.count]));
  const mem = process.memoryUsage();

  res.json({
    success: true,
    data: {
      uptime: {
        status: mongoose.connection.readyState === 1 ? "healthy" : "degraded",
        uptimeSeconds: Math.floor(process.uptime()),
        dbStatus: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
        memoryRssMB: Math.round(mem.rss / (1024 * 1024)),
        checkedAt: now.toISOString(),
      },
      traffic: {
        viewsToday,
        views7d,
        views30d,
        uniqueSessions30d: uniqueSessionsAgg[0]?.count || 0,
        topPages: topPagesAgg.map((p) => ({ path: p._id, views: p.views })),
      },
      dailyAcquisition: Array.from(dayMap.values()),
      conversions: {
        last30Days: {
          registrations: convMap.user_registered || 0,
          projectsSubmitted: convMap.project_submitted || 0,
          bidsPlaced: convMap.bid_placed || 0,
          paymentsCompleted: (convMap.payment_completed || 0) + (convMap.coupon_waived || 0),
          inquiries: convMap.contact_inquiry || 0,
        },
        totals: {
          totalUsers,
          totalProjects,
          totalBids,
          totalPaidPayments,
          totalInquiries,
        },
      },
      errors: {
        last24h: errors24h,
        last7d: errors7d,
        recent: recentErrors,
      },
      feedback: {
        totalCount: feedbackAgg[0]?.count || 0,
        avgRating: feedbackAgg[0]?.avgRating ? Number(feedbackAgg[0].avgRating.toFixed(1)) : 0,
        openCount: feedbackAgg[0]?.openCount || 0,
        items: recentFeedback,
      },
    },
  });
};

exports.updateFeedbackStatus = async (req, res) => {
  const { status } = req.body || {};
  if (!["open", "reviewed", "resolved"].includes(status)) {
    return res.status(400).json({ success: false, message: "Invalid status" });
  }
  const updated = await AnalyticsEvent.findOneAndUpdate(
    { _id: req.params.id, type: { $in: ["feedback", "error"] } },
    { $set: { status } },
    { new: true },
  );
  if (!updated) return res.status(404).json({ success: false, message: "Item not found" });
  res.json({ success: true, message: "Status updated", data: { item: updated } });
};

exports.deleteEvent = async (req, res) => {
  const deleted = await AnalyticsEvent.findByIdAndDelete(req.params.id);
  if (!deleted) return res.status(404).json({ success: false, message: "Record not found" });
  res.json({ success: true, message: "Record deleted" });
};

exports.exportReportCsv = async (req, res) => {
  const type = String(req.query.type || "acquisition").toLowerCase();
  let csv = "";
  let filename = `investor-ally-${type}-report.csv`;

  if (type === "acquisition") {
    const users = await User.find()
      .select("name email phone role authProvider loginCount createdAt")
      .sort({ createdAt: -1 })
      .limit(1000)
      .lean();
    csv = "Name,Email,Phone,Role,Provider,Logins,Joined\n";
    csv += users
      .map((u) =>
        [
          u.name,
          u.email || "",
          u.phone || "",
          u.role,
          u.authProvider || "local",
          u.loginCount || 0,
          u.createdAt ? new Date(u.createdAt).toISOString() : "",
        ]
          .map(csvEscape)
          .join(","),
      )
      .join("\n");
  } else if (type === "feedback") {
    const rows = await AnalyticsEvent.find({ type: "feedback" }).sort({ createdAt: -1 }).limit(500).lean();
    csv = "Date,Rating,Category,Email,Status,Path,Message\n";
    csv += rows
      .map((r) =>
        [r.createdAt?.toISOString() || "", r.rating || "", r.category, r.email, r.status, r.path, r.message]
          .map(csvEscape)
          .join(","),
      )
      .join("\n");
  } else if (type === "errors") {
    const rows = await AnalyticsEvent.find({ type: "error" }).sort({ createdAt: -1 }).limit(500).lean();
    csv = "Date,Source,StatusCode,Path,Status,Message\n";
    csv += rows
      .map((r) =>
        [r.createdAt?.toISOString() || "", r.source, r.statusCode, r.path, r.status, r.message]
          .map(csvEscape)
          .join(","),
      )
      .join("\n");
  } else {
    const rows = await AnalyticsEvent.find({ type: { $in: ["conversion", "registration"] } })
      .sort({ createdAt: -1 })
      .limit(1000)
      .lean();
    csv = "Date,Type,Event,Role,Path\n";
    csv += rows
      .map((r) => [r.createdAt?.toISOString() || "", r.type, r.eventName, r.role, r.path].map(csvEscape).join(","))
      .join("\n");
  }

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.send(csv);
};
