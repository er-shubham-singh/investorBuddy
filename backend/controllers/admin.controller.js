const Project = require("../models/Project");
const Investor = require("../models/Investor");
const User = require("../models/User");
const Founder = require("../models/Founder");
const Consultant = require("../models/Consultant");
const Cofounder = require("../models/Cofounder");
const InvestmentInterest = require("../models/InvestmentInterest");
const Notification = require("../models/Notification");
const EmailDeliveryLog = require("../models/EmailDeliveryLog");
const DeletedAccount = require("../models/DeletedAccount");
const { CATEGORY_DEFS, getModelBySource } = require("./emailCampaign.controller");
const { performAccountDeletion } = require("../utils/accountDeletion");

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function toIstDateKey(value) {
  if (!value) return "";
  const d = new Date(new Date(value).getTime() + IST_OFFSET_MS);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function formatDayLabel(dateKey) {
  const [y, m, d] = String(dateKey).split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: "UTC" });
}

function buildDateKeys(days) {
  const nowIst = new Date(Date.now() + IST_OFFSET_MS);
  const keys = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const dt = new Date(nowIst);
    dt.setUTCDate(dt.getUTCDate() - i);
    keys.push(dt.toISOString().slice(0, 10));
  }
  return keys;
}

function matchesUserCategoryFilter(user, cat) {
  if (!user) return false;
  const email = String(user.email || "").trim().toLowerCase();
  if (!email) return false;
  const filter = cat.filter || {};
  if (filter.role && user.role !== filter.role) return false;
  if (filter.status && user.status !== filter.status) return false;
  return true;
}

const CATEGORY_LABEL_MAP = new Map(CATEGORY_DEFS.map((c) => [c.id, c.label]));

async function buildUserEmailAttributionData() {
  const allUsers = await User.find()
    .select("-password")
    .sort({ lastLoginAt: -1, createdAt: -1 })
    .lean();

  const userEmails = [];
  const seenEmails = new Set();
  for (const u of allUsers) {
    const e = String(u.email || "").trim().toLowerCase();
    if (e && !seenEmails.has(e)) {
      seenEmails.add(e);
      userEmails.push(e);
    }
  }

  // Run fast indexed lookups in parallel for sent logs matching registered users
  // and category membership across Founder, Investor, and Consultant collections.
  const [sentLogsForUsers, ...sourceCategorySets] = await Promise.all([
    userEmails.length
      ? EmailDeliveryLog.find({ status: "sent", email: { $in: userEmails } })
          .select("email category subject sentAt updatedAt")
          .lean()
      : Promise.resolve([]),
    ...CATEGORY_DEFS.map(async (cat) => {
      if (cat.source === "user") {
        const set = new Set();
        for (const u of allUsers) {
          if (matchesUserCategoryFilter(u, cat)) {
            set.add(String(u.email || "").trim().toLowerCase());
          }
        }
        return { id: cat.id, emails: set };
      }
      if (!userEmails.length) return { id: cat.id, emails: new Set() };
      const Model = getModelBySource(cat.source);
      const docs = await Model.find({ ...cat.filter, email: { $in: userEmails } })
        .select("email")
        .lean()
        .catch(() => []);
      const set = new Set();
      for (const doc of docs) {
        const e = String(doc.email || "").trim().toLowerCase();
        if (e) set.add(e);
      }
      return { id: cat.id, emails: set };
    }),
  ]);

  const categoryEmailMap = new Map();
  const emailToMailCategories = new Map();
  for (const entry of sourceCategorySets) {
    categoryEmailMap.set(entry.id, entry.emails);
    for (const email of entry.emails) {
      if (!emailToMailCategories.has(email)) emailToMailCategories.set(email, []);
      emailToMailCategories.get(email).push(entry.id);
    }
  }

  const sentByEmail = new Map();
  for (const log of sentLogsForUsers) {
    const email = String(log.email || "").trim().toLowerCase();
    if (!email) continue;
    const sentAt = log.sentAt || log.updatedAt || null;
    if (!sentByEmail.has(email)) {
      sentByEmail.set(email, {
        categories: new Set(),
        subjects: new Set(),
        logs: [],
        earliestSentAt: sentAt ? new Date(sentAt) : null,
        latestSentAt: sentAt ? new Date(sentAt) : null,
      });
    }
    const bucket = sentByEmail.get(email);
    if (log.category) bucket.categories.add(log.category);
    if (log.subject) bucket.subjects.add(log.subject);
    bucket.logs.push({
      category: log.category || "custom",
      sentAt: sentAt ? new Date(sentAt) : null,
      subject: log.subject || "",
    });
    if (sentAt) {
      const dt = new Date(sentAt);
      if (!bucket.earliestSentAt || dt < bucket.earliestSentAt) bucket.earliestSentAt = dt;
      if (!bucket.latestSentAt || dt > bucket.latestSentAt) bucket.latestSentAt = dt;
    }
  }

  const enrichedUsers = allUsers.map((u) => {
    const email = String(u.email || "").trim().toLowerCase();
    const sentInfo = email ? sentByEmail.get(email) : null;
    const sentMailCategories = sentInfo ? Array.from(sentInfo.categories) : [];
    const sentMailCategoryLabels = sentMailCategories.map(
      (id) => CATEGORY_LABEL_MAP.get(id) || id,
    );
    const earliestSentAt = sentInfo?.earliestSentAt || null;
    const latestSentAt = sentInfo?.latestSentAt || null;
    const registeredAfterEmail = Boolean(
      earliestSentAt && u.createdAt && new Date(u.createdAt) >= earliestSentAt,
    );
    const primarySubject = sentInfo?.logs?.[0]?.subject || "";
    const mailCategories = email ? emailToMailCategories.get(email) || [] : [];

    return {
      ...u,
      fromSentMail: Boolean(sentInfo),
      registeredAfterEmail,
      sentMailCategories,
      sentMailCategoryLabels,
      sentMailAt: earliestSentAt,
      sentMailLatestAt: latestSentAt,
      sentMailSubject: primarySubject,
      sentMailLogs: sentInfo ? sentInfo.logs : [],
      mailCategories,
    };
  });

  return { enrichedUsers, categoryEmailMap, sentByEmail };
}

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

  const reason = String(req.body?.reason || req.query?.reason || "").trim();
  const audit = await performAccountDeletion({
    targetUser: user,
    deletedBy: req.user,
    deletedByType: "admin",
    sourcePanel: "admin-panel",
    reason,
  });

  res.json({
    success: true,
    message: `User "${user.name || user.email}" has been removed and logged.`,
    data: { deletedAccount: audit },
  });
};

exports.listDeletedUsers = async (req, res) => {
  const { category, deletedBy, search } = req.query || {};
  const cleanCategory = String(category || "all").trim();
  const cleanDeletedBy = String(deletedBy || "all").trim();
  const cleanSearch = String(search || "").trim().toLowerCase();

  const allDeleted = await DeletedAccount.find()
    .sort({ deletedAt: -1, createdAt: -1 })
    .limit(1000)
    .lean();

  let selfDeleted = 0;
  let adminDeleted = 0;
  let fromSentMailCount = 0;
  const byRole = {};
  const byMailCategory = {};

  for (const d of allDeleted) {
    if (d.deletedByType === "self") selfDeleted += 1;
    else adminDeleted += 1;
    if (d.fromSentMail) fromSentMailCount += 1;
    const rKey = d.role || "user";
    byRole[rKey] = (byRole[rKey] || 0) + 1;
    for (const c of d.mailCategories || []) {
      byMailCategory[c] = (byMailCategory[c] || 0) + 1;
    }
  }

  let filtered = allDeleted;

  if (cleanDeletedBy === "self" || cleanDeletedBy === "admin") {
    filtered = filtered.filter((d) => d.deletedByType === cleanDeletedBy);
  }

  if (cleanCategory && cleanCategory !== "all") {
    if (["user", "investor", "founder", "cofounder", "consultant", "client"].includes(cleanCategory)) {
      filtered = filtered.filter((d) => d.role === cleanCategory);
    } else if (cleanCategory === "startup") {
      filtered = filtered.filter((d) => ["user", "founder", "cofounder"].includes(d.role));
    } else {
      filtered = filtered.filter(
        (d) =>
          (Array.isArray(d.mailCategories) && d.mailCategories.includes(cleanCategory)) ||
          (Array.isArray(d.sentMailCategories) && d.sentMailCategories.includes(cleanCategory)),
      );
    }
  }

  if (cleanSearch) {
    filtered = filtered.filter((d) => {
      const hay = [
        d.name,
        d.email,
        d.phone,
        d.company,
        d.roleLabel,
        d.deletedByName,
        d.deletedByEmail,
        d.sourcePanel,
        d.reason,
        ...(d.mailCategoryLabels || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(cleanSearch);
    });
  }

  res.json({
    success: true,
    data: {
      deletedAccounts: filtered,
      summary: {
        total: allDeleted.length,
        selfDeleted,
        adminDeleted,
        fromSentMailCount,
        byRole,
        byMailCategory,
      },
    },
  });
};

exports.listUsers = async (req, res) => {
  const { role, category, source, search } = req.query || {};
  const cleanCategory = String(category || "").trim();
  const cleanSource = String(source || "all").trim();
  const cleanSearch = String(search || "").trim().toLowerCase();

  const [attribution, sentLogAgg] = await Promise.all([
    buildUserEmailAttributionData(),
    EmailDeliveryLog.aggregate([
      { $match: { status: "sent" } },
      { $group: { _id: "$category", count: { $sum: 1 } } },
    ]),
  ]);

  const { enrichedUsers, categoryEmailMap } = attribution;
  const sentCountByCat = new Map(sentLogAgg.map((r) => [r._id, Number(r.count || 0)]));
  const totalEmailsSentAll = sentLogAgg.reduce((sum, r) => sum + Number(r.count || 0), 0);

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  let totalUsers = 0;
  let activeUsers = 0;
  let startupCount = 0;
  let investorCount = 0;
  let adminCount = 0;
  let totalLogins = 0;
  let startupLogins = 0;
  let investorLogins = 0;
  let adminLogins = 0;
  let newLast7Days = 0;
  let loggedInToday = 0;
  let registeredFromEmailCount = 0;
  let registeredAfterEmailCount = 0;

  for (const u of enrichedUsers) {
    totalUsers += 1;
    if (u.status === "active") activeUsers += 1;
    const logins = Number(u.loginCount || 0);
    totalLogins += logins;
    if (["user", "founder", "cofounder"].includes(u.role)) {
      startupCount += 1;
      startupLogins += logins;
    } else if (u.role === "investor") {
      investorCount += 1;
      investorLogins += logins;
    } else if (u.role === "admin") {
      adminCount += 1;
      adminLogins += logins;
    }
    if (u.createdAt && new Date(u.createdAt) >= sevenDaysAgo) newLast7Days += 1;
    if (u.lastLoginAt && new Date(u.lastLoginAt) >= startOfToday) loggedInToday += 1;
    if (u.fromSentMail) registeredFromEmailCount += 1;
    if (u.registeredAfterEmail) registeredAfterEmailCount += 1;
  }

  const categoryCounts = {};
  for (const cat of CATEGORY_DEFS) {
    const emailSet = categoryEmailMap.get(cat.id) || new Set();
    categoryCounts[cat.id] = enrichedUsers.reduce((acc, u) => {
      const e = String(u.email || "").trim().toLowerCase();
      return acc + (e && emailSet.has(e) ? 1 : 0);
    }, 0);
  }

  let filtered = enrichedUsers;

  if (cleanCategory && cleanCategory !== "all" && categoryEmailMap.has(cleanCategory)) {
    const allowedEmails = categoryEmailMap.get(cleanCategory);
    filtered = filtered.filter((u) => {
      const e = String(u.email || "").trim().toLowerCase();
      return Boolean(e && allowedEmails.has(e));
    });
  } else if (role === "startup") {
    filtered = filtered.filter((u) => ["user", "founder", "cofounder"].includes(u.role));
  } else if (
    ["investor", "founder", "cofounder", "consultant", "client", "admin", "user"].includes(role)
  ) {
    filtered = filtered.filter((u) => u.role === role);
  }

  if (cleanSource === "from_email") {
    filtered = filtered.filter((u) => {
      if (!u.fromSentMail) return false;
      if (cleanCategory && cleanCategory !== "all" && categoryEmailMap.has(cleanCategory)) {
        return u.sentMailCategories.includes(cleanCategory);
      }
      return true;
    });
  } else if (cleanSource === "organic") {
    filtered = filtered.filter((u) => !u.fromSentMail);
  }

  if (cleanSearch) {
    filtered = filtered.filter((u) => {
      const hay = [
        u.name,
        u.email,
        u.phone,
        u.company,
        u.role,
        ...(u.sentMailCategoryLabels || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(cleanSearch);
    });
  }

  const scopedEmailsSent =
    cleanCategory && cleanCategory !== "all"
      ? sentCountByCat.get(cleanCategory) || 0
      : totalEmailsSentAll;

  res.json({
    success: true,
    data: {
      users: filtered,
      categoryCounts,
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
        registeredFromEmailCount,
        registeredAfterEmailCount,
        organicCount: Math.max(0, totalUsers - registeredFromEmailCount),
        totalEmailsSent: totalEmailsSentAll,
        scopedEmailsSent,
        emailConversionRatePct:
          totalEmailsSentAll > 0
            ? Number(((registeredFromEmailCount / totalEmailsSentAll) * 100).toFixed(2))
            : 0,
      },
    },
  });
};

exports.userEmailAnalytics = async (req, res) => {
  const rawDays = Number(req.query.days) || 14;
  const days = [7, 14, 30, 90].includes(rawDays) ? rawDays : 14;
  const category = String(req.query.category || "all").trim();
  const isSpecificCategory =
    category && category !== "all" && CATEGORY_DEFS.some((c) => c.id === category);

  const dateKeys = buildDateKeys(days);
  const startUtc = new Date(`${dateKeys[0]}T00:00:00+05:30`);

  const [attribution, deliveryByCatStatus, dailySentAgg, categoryTotalContacts] = await Promise.all([
    buildUserEmailAttributionData(),
    EmailDeliveryLog.aggregate([
      {
        $group: {
          _id: { category: "$category", status: "$status" },
          count: { $sum: 1 },
        },
      },
    ]),
    EmailDeliveryLog.aggregate([
      {
        $match: {
          status: "sent",
          ...(isSpecificCategory ? { category } : {}),
          $or: [{ sentAt: { $gte: startUtc } }, { sentAt: null, updatedAt: { $gte: startUtc } }],
        },
      },
      {
        $project: {
          day: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: { $ifNull: ["$sentAt", "$updatedAt"] },
              timezone: "+05:30",
            },
          },
        },
      },
      { $group: { _id: "$day", count: { $sum: 1 } } },
    ]),
    Promise.all(
      CATEGORY_DEFS.map(async (cat) => {
        const Model = getModelBySource(cat.source);
        const total = await Model.countDocuments(cat.filter).catch(() => 0);
        return [cat.id, total];
      }),
    ),
  ]);

  const { enrichedUsers, categoryEmailMap } = attribution;
  const contactsMap = new Map(categoryTotalContacts);
  const sentMap = new Map();
  const failedMap = new Map();

  let allSentTotal = 0;
  let allFailedTotal = 0;
  for (const row of deliveryByCatStatus) {
    const catId = row._id?.category || "custom";
    const st = row._id?.status;
    const count = Number(row.count || 0);
    if (st === "sent") {
      sentMap.set(catId, (sentMap.get(catId) || 0) + count);
      allSentTotal += count;
    } else if (st === "failed") {
      failedMap.set(catId, (failedMap.get(catId) || 0) + count);
      allFailedTotal += count;
    }
  }

  // Filter users into active scope (all or specific mail category)
  const scopedUsers = isSpecificCategory
    ? enrichedUsers.filter((u) => {
        const e = String(u.email || "").trim().toLowerCase();
        return Boolean(e && categoryEmailMap.get(category)?.has(e));
      })
    : enrichedUsers;

  const isUserFromEmailInScope = (u) => {
    if (!u.fromSentMail) return false;
    if (isSpecificCategory) return u.sentMailCategories.includes(category);
    return true;
  };

  const registeredFromEmail = scopedUsers.filter(isUserFromEmailInScope).length;
  const registeredAfterEmail = scopedUsers.filter((u) => {
    if (!isUserFromEmailInScope(u)) return false;
    if (isSpecificCategory) {
      const catLogs = (u.sentMailLogs || []).filter((l) => l.category === category && l.sentAt);
      const earliest = catLogs.reduce(
        (min, l) => (!min || new Date(l.sentAt) < min ? new Date(l.sentAt) : min),
        null,
      );
      return Boolean(earliest && u.createdAt && new Date(u.createdAt) >= earliest);
    }
    return Boolean(u.registeredAfterEmail);
  }).length;

  const totalEmailsSent = isSpecificCategory ? sentMap.get(category) || 0 : allSentTotal;
  const totalEmailsFailed = isSpecificCategory ? failedMap.get(category) || 0 : allFailedTotal;
  const totalRegisteredUsers = scopedUsers.length;

  // Build daily series map
  const dailySentMap = new Map(dailySentAgg.map((r) => [r._id, Number(r.count || 0)]));
  const dailyBuckets = new Map(
    dateKeys.map((date) => [
      date,
      {
        date,
        label: formatDayLabel(date),
        emailsSent: dailySentMap.get(date) || 0,
        registeredTotal: 0,
        registeredFromEmail: 0,
      },
    ]),
  );

  for (const u of scopedUsers) {
    const key = toIstDateKey(u.createdAt);
    if (dailyBuckets.has(key)) {
      const bucket = dailyBuckets.get(key);
      bucket.registeredTotal += 1;
      if (isUserFromEmailInScope(u)) {
        bucket.registeredFromEmail += 1;
      }
    }
  }

  const dailySeries = dateKeys.map((date) => {
    const b = dailyBuckets.get(date);
    const registeredOrganic = Math.max(0, b.registeredTotal - b.registeredFromEmail);
    return {
      date: b.date,
      label: b.label,
      emailsSent: b.emailsSent,
      registeredTotal: b.registeredTotal,
      registeredFromEmail: b.registeredFromEmail,
      registeredOrganic,
      dailyConversionRatePct:
        b.emailsSent > 0
          ? Number(((b.registeredFromEmail / b.emailsSent) * 100).toFixed(2))
          : 0,
      dailyEmailSharePct:
        b.registeredTotal > 0
          ? Number(((b.registeredFromEmail / b.registeredTotal) * 100).toFixed(1))
          : 0,
    };
  });

  // Build full 13-category conversion breakdown matching /admin/welcome-mail
  const categories = CATEGORY_DEFS.map((cat) => {
    const catEmailSet = categoryEmailMap.get(cat.id) || new Set();
    const catUsers = enrichedUsers.filter((u) => {
      const e = String(u.email || "").trim().toLowerCase();
      return Boolean(e && catEmailSet.has(e));
    });
    const sent = sentMap.get(cat.id) || 0;
    const failed = failedMap.get(cat.id) || 0;
    const regFromMail = catUsers.filter(
      (u) => u.fromSentMail && u.sentMailCategories.includes(cat.id),
    ).length;

    return {
      id: cat.id,
      label: cat.label,
      source: cat.source,
      defaultRole: cat.defaultRole,
      totalContacts: contactsMap.get(cat.id) || 0,
      emailsSent: sent,
      emailsFailed: failed,
      registeredUsersCount: catUsers.length,
      registeredFromEmail: regFromMail,
      conversionRatePct: sent > 0 ? Number(((regFromMail / sent) * 100).toFixed(2)) : 0,
    };
  });

  const recentConverted = scopedUsers
    .filter(isUserFromEmailInScope)
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .slice(0, 12)
    .map((u) => ({
      _id: u._id,
      name: u.name,
      email: u.email,
      role: u.role,
      company: u.company || "",
      createdAt: u.createdAt,
      sentMailAt: u.sentMailAt,
      sentMailCategories: u.sentMailCategories,
      sentMailCategoryLabels: u.sentMailCategoryLabels,
      registeredAfterEmail: u.registeredAfterEmail,
      loginCount: u.loginCount || 0,
    }));

  res.json({
    success: true,
    data: {
      days,
      category: isSpecificCategory ? category : "all",
      overview: {
        totalContacts: isSpecificCategory ? contactsMap.get(category) || 0 : totalRegisteredUsers,
        totalEmailsSent,
        totalEmailsFailed,
        totalRegisteredUsers,
        registeredFromEmail,
        registeredAfterEmail,
        organicUsers: Math.max(0, totalRegisteredUsers - registeredFromEmail),
        conversionRatePct:
          totalEmailsSent > 0
            ? Number(((registeredFromEmail / totalEmailsSent) * 100).toFixed(2))
            : 0,
        signupShareFromEmailPct:
          totalRegisteredUsers > 0
            ? Number(((registeredFromEmail / totalRegisteredUsers) * 100).toFixed(1))
            : 0,
      },
      dailySeries,
      categories,
      recentConverted,
    },
  });
};
