const User = require("../models/User");
const Founder = require("../models/Founder");
const Cofounder = require("../models/Cofounder");
const Investor = require("../models/Investor");
const Consultant = require("../models/Consultant");
const EmailPreference = require("../models/EmailPreference");
const EmailCampaign = require("../models/EmailCampaign");
const {
  isZohoEmailConfigured,
  sendCustomCampaignEmail,
  buildSeededClaimUrl,
  buildAbsoluteLink,
} = require("../utils/zohoEmail");

const EMAIL_PRESENT = { email: { $exists: true, $nin: ["", null] } };
const cancelledCampaigns = new Set();

function buildSafeSearchOr(cat, search) {
  const cleanSearch = String(search || "").trim();
  if (!cleanSearch) return null;
  const safe = cleanSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const rx = new RegExp(safe, "i");
  return [
    { name: rx },
    { email: rx },
    ...(cat.source === "founder" ? [{ company: rx }, { jobTitle: rx }] : []),
    ...(cat.source === "investor" ? [{ type: rx }, { location: rx }] : []),
    ...(cat.source === "consultant" ? [{ company: rx }, { domain: rx }] : []),
    ...(cat.source === "user" ? [{ company: rx }, { role: rx }] : []),
  ];
}

async function processCampaignChunks({
  campaignId,
  toSend,
  cleanSubject,
  cleanBody,
  cleanBtnLabel,
  cleanBtnUrl,
  useAutoClaimLink,
  defaultRole,
  existingRoleMap,
  chunkSize = 8,
  delayMs = 120,
}) {
  let sentCount = 0;
  let failedCount = 0;
  let processedCount = 0;
  const failedDetails = [];
  let cancelled = false;

  for (let i = 0; i < toSend.length; i += chunkSize) {
    if (cancelledCampaigns.has(String(campaignId))) {
      cancelled = true;
      cancelledCampaigns.delete(String(campaignId));
      break;
    }

    const chunk = toSend.slice(i, i + chunkSize);
    const results = await Promise.all(
      chunk.map(async (recipient) => {
        const personalizedSubject = applyPlaceholders(cleanSubject, recipient);
        const personalizedBody = applyPlaceholders(cleanBody, recipient);
        const existingRole = existingRoleMap.get(recipient.email) || "";
        const ctaUrl = useAutoClaimLink
          ? buildSeededClaimUrl({
              role: recipient.role || defaultRole,
              email: recipient.email,
              existingRole,
            })
          : cleanBtnUrl
            ? buildAbsoluteLink(cleanBtnUrl)
            : "";

        try {
          const result = await sendCustomCampaignEmail({
            email: recipient.email,
            name: recipient.name,
            subject: personalizedSubject,
            body: personalizedBody,
            buttonLabel: cleanBtnLabel,
            buttonUrl: ctaUrl,
          });
          if ((result?.sent || 0) > 0) return { ok: true, recipient };
          return {
            ok: false,
            recipient,
            reason: result?.lastError || result?.reason || "Rejected by email server",
          };
        } catch (err) {
          return {
            ok: false,
            recipient,
            reason: err?.message || "Unexpected send error",
          };
        }
      }),
    );

    const newFails = [];
    for (const r of results) {
      processedCount += 1;
      if (r.ok) {
        sentCount += 1;
      } else {
        failedCount += 1;
        if (failedDetails.length < 500) {
          const entry = {
            email: r.recipient.email,
            name: r.recipient.name,
            reason: r.reason,
          };
          failedDetails.push(entry);
          newFails.push(entry);
        }
      }
    }

    // Persist progress after every chunk so admin UI & refreshes stay 100% live
    const updateOp = {
      $set: { sentCount, failedCount, processedCount },
      ...(newFails.length > 0
        ? { $push: { failedDetails: { $each: newFails, $slice: 500 } } }
        : {}),
    };
    await EmailCampaign.findByIdAndUpdate(campaignId, updateOp).catch(() => {});

    if (delayMs > 0 && i + chunkSize < toSend.length) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  await EmailCampaign.findByIdAndUpdate(campaignId, {
    $set: {
      sentCount,
      failedCount,
      processedCount,
      status: cancelled ? "cancelled" : "completed",
      completedAt: new Date(),
    },
  }).catch(() => {});

  return { sentCount, failedCount, processedCount, failedDetails, cancelled };
}

const CATEGORY_DEFS = [
  { id: "yc_alumni", label: "YC Alumni", source: "founder", filter: { status: "published", badge: "YC Alumni", ...EMAIL_PRESENT }, defaultRole: "founder" },
  { id: "founders", label: "Registered Founders", source: "user", filter: { role: "founder", status: "active", ...EMAIL_PRESENT }, defaultRole: "founder" },
  { id: "cofounders", label: "Registered Co-Founders", source: "user", filter: { role: "cofounder", status: "active", ...EMAIL_PRESENT }, defaultRole: "cofounder" },
  { id: "startups", label: "Startups", source: "user", filter: { role: "user", status: "active", ...EMAIL_PRESENT }, defaultRole: "user" },
  { id: "ai_angels", label: "AI Angel Investors", source: "investor", filter: { type: /angel/i, ...EMAIL_PRESENT }, defaultRole: "investor" },
  { id: "investors", label: "All Investors / VCs", source: "investor", filter: { ...EMAIL_PRESENT }, defaultRole: "investor" },
  { id: "consultants", label: "Consultants", source: "consultant", filter: { ...EMAIL_PRESENT }, defaultRole: "consultant" },
  { id: "clients", label: "Users (Clients)", source: "user", filter: { role: "client", status: "active", ...EMAIL_PRESENT }, defaultRole: "client" },
  { id: "agency_owners", label: "Agency Owners", source: "founder", filter: { status: "published", badge: "Agency Owner", ...EMAIL_PRESENT }, defaultRole: "cofounder" },
  { id: "cxo", label: "CXO Executives", source: "founder", filter: { status: "published", badge: "CXO Executive", ...EMAIL_PRESENT }, defaultRole: "cofounder" },
  { id: "ecommerce", label: "E-Commerce Founders", source: "founder", filter: { status: "published", badge: "E-Commerce Founder", ...EMAIL_PRESENT }, defaultRole: "cofounder" },
  { id: "cto", label: "CTO / IT Heads", source: "founder", filter: { status: "published", badge: "CTO / IT Head", ...EMAIL_PRESENT }, defaultRole: "cofounder" },
  { id: "all_users", label: "All Registered Users", source: "user", filter: { status: "active", ...EMAIL_PRESENT }, defaultRole: "user" },
];

function getModelBySource(source) {
  if (source === "founder") return Founder;
  if (source === "investor") return Investor;
  if (source === "consultant") return Consultant;
  return User;
}

function getCategoryDef(id) {
  return CATEGORY_DEFS.find((c) => c.id === String(id || "").trim()) || CATEGORY_DEFS[0];
}

function applyPlaceholders(template, { name = "", email = "" } = {}) {
  const safeName = String(name || "").trim() || "there";
  return String(template || "")
    .replace(/\{\{\s*name\s*\}\}/gi, safeName)
    .replace(/\{\{\s*email\s*\}\}/gi, String(email || "").trim().toLowerCase());
}

exports.getCategories = async (req, res) => {
  const counts = await Promise.all(
    CATEGORY_DEFS.map(async (cat) => {
      const Model = getModelBySource(cat.source);
      const count = await Model.countDocuments(cat.filter).catch(() => 0);
      return {
        id: cat.id,
        label: cat.label,
        source: cat.source,
        defaultRole: cat.defaultRole,
        count,
      };
    }),
  );

  const [unsubscribedCount, campaignsAgg] = await Promise.all([
    EmailPreference.countDocuments({ unsubscribed: true }).catch(() => 0),
    EmailCampaign.aggregate([
      {
        $group: {
          _id: null,
          totalCampaigns: { $sum: 1 },
          totalSent: { $sum: "$sentCount" },
          totalFailed: { $sum: "$failedCount" },
          totalSkipped: { $sum: "$skippedUnsubscribedCount" },
        },
      },
    ]).catch(() => []),
  ]);

  const summary = campaignsAgg[0] || {
    totalCampaigns: 0,
    totalSent: 0,
    totalFailed: 0,
    totalSkipped: 0,
  };

  res.json({
    success: true,
    data: {
      zohoConfigured: isZohoEmailConfigured(),
      categories: counts,
      unsubscribedCount,
      summary,
    },
  });
};

exports.listRecipients = async (req, res) => {
  const cat = getCategoryDef(req.query.category);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 10), 100);
  const search = String(req.query.search || "").trim();
  const hideUnsubscribed = String(req.query.hideUnsubscribed || "") === "1";

  const filter = { ...cat.filter };
  if (search) {
    const safe = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(safe, "i");
    filter.$or = [
      { name: rx },
      { email: rx },
      ...(cat.source === "founder" ? [{ company: rx }, { jobTitle: rx }] : []),
      ...(cat.source === "investor" ? [{ type: rx }, { location: rx }] : []),
      ...(cat.source === "consultant" ? [{ company: rx }, { domain: rx }] : []),
      ...(cat.source === "user" ? [{ company: rx }, { role: rx }] : []),
    ];
  }

  let unsubEmails = [];
  if (hideUnsubscribed) {
    const prefs = await EmailPreference.find({ unsubscribed: true }).select("email").lean();
    unsubEmails = prefs.map((p) => String(p.email).toLowerCase());
    if (unsubEmails.length > 0) {
      filter.email = { ...EMAIL_PRESENT.email, $nin: ["", null, ...unsubEmails] };
    }
  }

  const Model = getModelBySource(cat.source);
  const projection =
    cat.source === "founder"
      ? "name email company jobTitle badge industry user"
      : cat.source === "investor"
        ? "name email type location user"
        : cat.source === "consultant"
          ? "name email company domain user"
          : "name email company role isEmailVerified";

  const [docs, total] = await Promise.all([
    Model.find(filter)
      .select(projection)
      .sort({ createdAt: -1, name: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Model.countDocuments(filter),
  ]);

  const emails = docs
    .map((d) => String(d.email || "").trim().toLowerCase())
    .filter((e) => e.includes("@"));

  const [matchedUsers, matchedUnsubs] = await Promise.all([
    emails.length > 0
      ? User.find({ email: { $in: emails } }).select("email role isEmailVerified").lean()
      : [],
    emails.length > 0
      ? EmailPreference.find({ email: { $in: emails }, unsubscribed: true }).select("email").lean()
      : [],
  ]);

  const userMap = new Map(matchedUsers.map((u) => [String(u.email).toLowerCase(), u]));
  const unsubSet = new Set(matchedUnsubs.map((p) => String(p.email).toLowerCase()));

  const recipients = docs.map((d) => {
    const cleanEmail = String(d.email || "").trim().toLowerCase();
    const matchedUser = userMap.get(cleanEmail) || null;
    return {
      _id: String(d._id),
      source: cat.source,
      name: String(d.name || cleanEmail.split("@")[0] || "Member").trim(),
      email: cleanEmail,
      role: matchedUser?.role || d.role || cat.defaultRole,
      subtitle:
        cat.source === "founder"
          ? [d.jobTitle, d.company, d.badge].filter(Boolean).join(" · ")
          : cat.source === "investor"
            ? [d.type, d.location].filter(Boolean).join(" · ")
            : cat.source === "consultant"
              ? [d.domain, d.company].filter(Boolean).join(" · ")
              : [d.role, d.company].filter(Boolean).join(" · "),
      isRegistered: Boolean(matchedUser),
      isEmailVerified: Boolean(matchedUser?.isEmailVerified),
      unsubscribed: unsubSet.has(cleanEmail),
    };
  });

  res.json({
    success: true,
    data: {
      category: cat.id,
      categoryLabel: cat.label,
      recipients,
      pagination: {
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit)),
      },
    },
  });
};

exports.sendCampaign = async (req, res) => {
  const {
    subject,
    body,
    buttonLabel = "Open Dashboard",
    buttonUrl = "",
    useAutoClaimLink = true,
    category = "custom",
    selectedRecipients = [],
    sendToCategory = false,
    sendAllInCategory = false,
    maxBatch = 0,
    skipCount = 0,
    search = "",
  } = req.body || {};

  const cleanSubject = String(subject || "").trim().slice(0, 200);
  const cleanBody = String(body || "").trim().slice(0, 8000);
  const cleanBtnLabel = String(buttonLabel || "Open Dashboard").trim().slice(0, 80);
  const cleanBtnUrl = String(buttonUrl || "").trim().slice(0, 500);

  if (!cleanSubject || !cleanBody) {
    return res.status(400).json({
      success: false,
      message: "Email subject and message content are required.",
    });
  }
  if (!isZohoEmailConfigured()) {
    return res.status(503).json({
      success: false,
      message: "Zoho ZeptoMail is not configured yet. Check backend .env settings.",
    });
  }

  let candidateList = [];
  const cat = getCategoryDef(category);

  if (Array.isArray(selectedRecipients) && selectedRecipients.length > 0) {
    candidateList = selectedRecipients
      .map((r) => ({
        email: String(r?.email || "").trim().toLowerCase(),
        name: String(r?.name || "").trim(),
        role: String(r?.role || cat.defaultRole).trim().toLowerCase(),
      }))
      .filter((r) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email));
  } else if (sendToCategory || sendAllInCategory) {
    const Model = getModelBySource(cat.source);
    const unsubPrefs = await EmailPreference.find({ unsubscribed: true }).select("email").lean();
    const unsubList = unsubPrefs.map((p) => String(p.email).toLowerCase());
    const filter = { ...cat.filter };
    if (unsubList.length > 0) {
      filter.email = { ...EMAIL_PRESENT.email, $nin: ["", null, ...unsubList] };
    }
    const searchOr = buildSafeSearchOr(cat, search);
    if (searchOr) filter.$or = searchOr;

    let cursorQuery = Model.find(filter).select("name email role").sort({ _id: 1 });
    const skip = Math.max(Number(skipCount) || 0, 0);
    if (skip > 0) cursorQuery = cursorQuery.skip(skip);
    // When sendAllInCategory is true (or maxBatch <= 0), load EVERY matching contact (1k, 7k, 50k+)
    const explicitCap = sendAllInCategory ? 0 : Math.max(Number(maxBatch) || 0, 0);
    if (explicitCap > 0) cursorQuery = cursorQuery.limit(explicitCap);

    const docs = await cursorQuery.lean();
    candidateList = docs
      .map((d) => ({
        email: String(d.email || "").trim().toLowerCase(),
        name: String(d.name || "").trim(),
        role: String(d.role || cat.defaultRole).trim().toLowerCase(),
      }))
      .filter((r) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email));
  } else {
    return res.status(400).json({
      success: false,
      message: "Please select at least one recipient using checkboxes or Select All.",
    });
  }

  // Deduplicate strictly by lowercase email
  const seen = new Set();
  const deduped = [];
  for (const item of candidateList) {
    if (seen.has(item.email)) continue;
    seen.add(item.email);
    deduped.push(item);
  }

  if (deduped.length === 0) {
    return res.status(400).json({
      success: false,
      message: "No valid email recipients found to send.",
    });
  }

  const allEmails = deduped.map((r) => r.email);
  const [unsubDocs, existingUsers] = await Promise.all([
    EmailPreference.find({ email: { $in: allEmails }, unsubscribed: true }).select("email").lean(),
    User.find({ email: { $in: allEmails } }).select("email role").lean(),
  ]);

  const unsubSet = new Set(unsubDocs.map((p) => String(p.email).toLowerCase()));
  const existingRoleMap = new Map(existingUsers.map((u) => [String(u.email).toLowerCase(), u.role]));

  const toSend = [];
  const skippedDetails = [];

  for (const r of deduped) {
    if (unsubSet.has(r.email)) {
      skippedDetails.push({ email: r.email, name: r.name, reason: "Unsubscribed" });
    } else {
      toSend.push(r);
    }
  }

  // Create campaign record right away
  const isLargeBatch = toSend.length > 25;
  const campaign = await EmailCampaign.create({
    subject: cleanSubject,
    body: cleanBody,
    buttonLabel: cleanBtnLabel,
    buttonUrl: useAutoClaimLink ? "" : cleanBtnUrl,
    useAutoClaimLink: Boolean(useAutoClaimLink),
    category: cat.id,
    totalTargeted: deduped.length,
    processedCount: 0,
    sentCount: 0,
    failedCount: 0,
    skippedUnsubscribedCount: skippedDetails.length,
    status: isLargeBatch ? "running" : "running",
    failedDetails: [],
    skippedDetails: skippedDetails.slice(0, 200),
    sentBy: req.user._id,
    sentByName: req.user.name || req.user.email || "Admin",
  });

  // Small sends (1–25): complete inline for instant confirmation
  if (!isLargeBatch) {
    await processCampaignChunks({
      campaignId: campaign._id,
      toSend,
      cleanSubject,
      cleanBody,
      cleanBtnLabel,
      cleanBtnUrl,
      useAutoClaimLink,
      defaultRole: cat.defaultRole,
      existingRoleMap,
      chunkSize: 5,
      delayMs: 0,
    });
    const finalDoc = await EmailCampaign.findById(campaign._id).lean();
    return res.json({
      success: true,
      message: `Sent ${finalDoc.sentCount} of ${deduped.length} email(s).${finalDoc.failedCount ? ` ${finalDoc.failedCount} failed.` : ""}${skippedDetails.length ? ` ${skippedDetails.length} skipped (unsubscribed).` : ""}`,
      data: { campaign: finalDoc, runningInBackground: false },
    });
  }

  // Large sends (26, 1,000, 7,000+): return 202 immediately & process cleanly in background
  setImmediate(() => {
    processCampaignChunks({
      campaignId: campaign._id,
      toSend,
      cleanSubject,
      cleanBody,
      cleanBtnLabel,
      cleanBtnUrl,
      useAutoClaimLink,
      defaultRole: cat.defaultRole,
      existingRoleMap,
      chunkSize: 8,
      delayMs: 120,
    }).catch(async (err) => {
      console.error("Background email campaign failed:", err?.message || err);
      await EmailCampaign.findByIdAndUpdate(campaign._id, {
        $set: { status: "failed", completedAt: new Date() },
      }).catch(() => {});
    });
  });

  return res.status(202).json({
    success: true,
    message: `Started sending ${toSend.length.toLocaleString("en-IN")} email(s) in the background! Track live progress below.`,
    data: { campaign, runningInBackground: true },
  });
};

exports.getCampaignById = async (req, res) => {
  const campaign = await EmailCampaign.findById(req.params.id).lean();
  if (!campaign) {
    return res.status(404).json({ success: false, message: "Campaign not found." });
  }
  return res.json({ success: true, data: { campaign } });
};

exports.cancelCampaign = async (req, res) => {
  const campaign = await EmailCampaign.findById(req.params.id);
  if (!campaign) {
    return res.status(404).json({ success: false, message: "Campaign not found." });
  }
  if (campaign.status !== "running" && campaign.status !== "queued") {
    return res.json({
      success: true,
      message: `Campaign is already ${campaign.status}.`,
      data: { campaign },
    });
  }
  cancelledCampaigns.add(String(campaign._id));
  return res.json({
    success: true,
    message: "Stopping campaign right after the current batch finishes...",
    data: { campaign },
  });
};

exports.listCampaigns = async (req, res) => {
  const campaigns = await EmailCampaign.find()
    .sort({ createdAt: -1 })
    .limit(30)
    .lean();
  res.json({ success: true, data: { campaigns } });
};

exports.listUnsubscribed = async (req, res) => {
  const prefs = await EmailPreference.find({ unsubscribed: true })
    .sort({ unsubscribedAt: -1, updatedAt: -1 })
    .limit(200)
    .lean();

  const emails = prefs.map((p) => String(p.email || "").toLowerCase()).filter(Boolean);
  if (emails.length === 0) {
    return res.json({ success: true, data: { unsubscribed: [] } });
  }

  const [users, founders, investors, consultants] = await Promise.all([
    User.find({ email: { $in: emails } }).select("name email role company").lean(),
    Founder.find({ email: { $in: emails } }).select("name email company badge").lean(),
    Investor.find({ email: { $in: emails } }).select("name email type").lean(),
    Consultant.find({ email: { $in: emails } }).select("name email company domain").lean(),
  ]);

  const byEmail = new Map();
  const pushMatch = (email, entry) => {
    const k = String(email || "").toLowerCase();
    if (!byEmail.has(k)) byEmail.set(k, []);
    byEmail.get(k).push(entry);
  };

  users.forEach((u) => pushMatch(u.email, { collection: "users", id: String(u._id), name: u.name, meta: u.role === "admin" ? "admin (protected)" : `${u.role}${u.company ? ` · ${u.company}` : ""}`, protected: u.role === "admin" }));
  founders.forEach((f) => pushMatch(f.email, { collection: "founders", id: String(f._id), name: f.name, meta: [f.badge, f.company].filter(Boolean).join(" · ") }));
  investors.forEach((i) => pushMatch(i.email, { collection: "investors", id: String(i._id), name: i.name, meta: i.type || "Investor" }));
  consultants.forEach((c) => pushMatch(c.email, { collection: "consultants", id: String(c._id), name: c.name, meta: [c.domain, c.company].filter(Boolean).join(" · ") }));

  const unsubscribed = prefs.map((p) => {
    const email = String(p.email || "").toLowerCase();
    const matches = byEmail.get(email) || [];
    const primaryName = matches[0]?.name || email.split("@")[0];
    return {
      _id: String(p._id),
      email,
      name: primaryName,
      unsubscribedAt: p.unsubscribedAt || p.updatedAt,
      reason: p.reason || "",
      matches,
      canRemoveCount: matches.filter((m) => !m.protected).length,
    };
  });

  res.json({ success: true, data: { unsubscribed } });
};

exports.removeUnsubscribedFromDb = async (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const removeFrom = Array.isArray(req.body?.removeFrom) && req.body.removeFrom.length > 0
    ? req.body.removeFrom
    : ["founders", "investors", "consultants", "users"];

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ success: false, message: "Valid email address is required." });
  }

  // Ensure permanently suppressed so even future re-seeds won't email them
  await EmailPreference.findOneAndUpdate(
    { email },
    { $set: { unsubscribed: true, unsubscribedAt: new Date() } },
    { upsert: true },
  );

  const deleted = { founders: 0, investors: 0, consultants: 0, users: 0 };

  if (removeFrom.includes("founders")) {
    const r = await Founder.deleteMany({ email });
    deleted.founders = r.deletedCount || 0;
  }
  if (removeFrom.includes("investors")) {
    const r = await Investor.deleteMany({ email });
    deleted.investors = r.deletedCount || 0;
  }
  if (removeFrom.includes("consultants")) {
    const r = await Consultant.deleteMany({ email });
    deleted.consultants = r.deletedCount || 0;
  }
  if (removeFrom.includes("users")) {
    const matched = await User.find({ email, role: { $ne: "admin" } }).select("_id").lean();
    if (matched.length > 0) {
      const ids = matched.map((u) => u._id);
      await Cofounder.deleteMany({ user: { $in: ids } }).catch(() => {});
      const r = await User.deleteMany({ _id: { $in: ids }, role: { $ne: "admin" } });
      deleted.users = r.deletedCount || 0;
    }
  }

  const totalRemoved = deleted.founders + deleted.investors + deleted.consultants + deleted.users;
  res.json({
    success: true,
    message:
      totalRemoved > 0
        ? `Removed ${email} from ${totalRemoved} database record(s) and kept on permanent unsubscribe blocklist.`
        : `${email} has no remaining removable records (kept on permanent unsubscribe blocklist).`,
    data: { email, deleted, totalRemoved },
  });
};
