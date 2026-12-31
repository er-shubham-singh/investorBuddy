const User = require("../models/User");
const Founder = require("../models/Founder");
const Investor = require("../models/Investor");
const Cofounder = require("../models/Cofounder");
const Consultant = require("../models/Consultant");
const Notification = require("../models/Notification");
const EmailDeliveryLog = require("../models/EmailDeliveryLog");
const DeletedAccount = require("../models/DeletedAccount");

const ROLE_LABELS = {
  user: "Startup",
  investor: "Investor",
  founder: "Founder",
  cofounder: "Co-Founder",
  consultant: "Consultant",
  client: "Client",
  admin: "Admin",
};

function getAccountRoleLabel(role) {
  return ROLE_LABELS[String(role || "user").toLowerCase()] || "Startup";
}

function getCategoryDefsSafe() {
  try {
    const emailCampaign = require("../controllers/emailCampaign.controller");
    return Array.isArray(emailCampaign.CATEGORY_DEFS) ? emailCampaign.CATEGORY_DEFS : [];
  } catch {
    return [];
  }
}

async function resolveAccountCategories(user) {
  const email = String(user?.email || "").trim().toLowerCase();
  const defs = getCategoryDefsSafe();
  const labelMap = new Map(defs.map((c) => [c.id, c.label]));
  const mailCategories = new Set();

  // Always check user-sourced categories directly from the User doc
  for (const cat of defs) {
    if (cat.source !== "user") continue;
    const f = cat.filter || {};
    if (f.role && user.role !== f.role) continue;
    if (f.status && user.status !== f.status) continue;
    if (email) mailCategories.add(cat.id);
  }

  let sentLogs = [];
  if (email) {
    const [logs, founderDocs, investorDocs, consultantDocs] = await Promise.all([
      EmailDeliveryLog.find({ status: "sent", email })
        .select("category sentAt updatedAt")
        .lean()
        .catch(() => []),
      Founder.find({ email, status: "published" })
        .select("badge")
        .lean()
        .catch(() => []),
      Investor.find({ email })
        .select("type")
        .lean()
        .catch(() => []),
      Consultant.find({ email })
        .select("_id")
        .lean()
        .catch(() => []),
    ]);

    sentLogs = logs;

    for (const f of founderDocs) {
      if (f.badge === "YC Alumni") mailCategories.add("yc_alumni");
      if (f.badge === "Agency Owner") mailCategories.add("agency_owners");
      if (f.badge === "CXO Executive") mailCategories.add("cxo");
      if (f.badge === "E-Commerce Founder") mailCategories.add("ecommerce");
      if (f.badge === "CTO / IT Head") mailCategories.add("cto");
    }
    if (investorDocs.length > 0) {
      mailCategories.add("investors");
      if (investorDocs.some((inv) => /angel/i.test(String(inv.type || "")))) {
        mailCategories.add("ai_angels");
      }
    }
    if (consultantDocs.length > 0) {
      mailCategories.add("consultants");
    }
  }

  const sentMailCategories = Array.from(
    new Set(sentLogs.map((l) => l.category).filter(Boolean)),
  );
  const sentMailAt = sentLogs.reduce((min, l) => {
    const dt = l.sentAt || l.updatedAt;
    if (!dt) return min;
    const d = new Date(dt);
    return !min || d < min ? d : min;
  }, null);

  const catIds = Array.from(mailCategories);
  const catLabels = catIds.map((id) => labelMap.get(id) || id);

  return {
    mailCategories: catIds,
    mailCategoryLabels: catLabels,
    fromSentMail: sentLogs.length > 0,
    sentMailCategories,
    sentMailAt,
  };
}

async function performAccountDeletion({
  targetUser,
  deletedBy,
  deletedByType = "self",
  sourcePanel = "",
  reason = "",
}) {
  const catMeta = await resolveAccountCategories(targetUser);
  const actor = deletedBy || targetUser;

  const auditDoc = await DeletedAccount.create({
    originalUserId: String(targetUser._id),
    name: String(targetUser.name || "").trim(),
    email: String(targetUser.email || "").trim().toLowerCase(),
    phone: String(targetUser.phone || "").trim(),
    company: String(targetUser.company || "").trim(),
    role: String(targetUser.role || "user").trim(),
    roleLabel: getAccountRoleLabel(targetUser.role),
    mailCategories: catMeta.mailCategories,
    mailCategoryLabels: catMeta.mailCategoryLabels,
    fromSentMail: catMeta.fromSentMail,
    sentMailCategories: catMeta.sentMailCategories,
    sentMailAt: catMeta.sentMailAt,
    deletedByType: deletedByType === "admin" ? "admin" : "self",
    deletedById: actor?._id ? String(actor._id) : "",
    deletedByName: String(actor?.name || actor?.email || "Unknown").trim(),
    deletedByEmail: String(actor?.email || "").trim().toLowerCase(),
    deletedByRole: String(actor?.role || deletedByType).trim(),
    sourcePanel: String(sourcePanel || (deletedByType === "admin" ? "admin-panel" : `${targetUser.role || "user"}-panel`)).trim(),
    reason: String(reason || "").trim().slice(0, 500),
    loginCount: Number(targetUser.loginCount || 0),
    accountCreatedAt: targetUser.createdAt || null,
    lastLoginAt: targetUser.lastLoginAt || null,
    deletedAt: new Date(),
  });

  await Promise.all([
    User.findByIdAndDelete(targetUser._id),
    Notification.deleteMany({ user: targetUser._id }),
    Investor.deleteMany({ user: targetUser._id }),
    Cofounder.deleteMany({ user: targetUser._id }),
    Consultant.deleteMany({ user: targetUser._id }),
    // Keep seeded directory founder profiles intact; just unlink user reference
    Founder.updateMany({ user: targetUser._id }, { $set: { user: null } }),
  ]);

  return auditDoc;
}

module.exports = {
  ROLE_LABELS,
  getAccountRoleLabel,
  resolveAccountCategories,
  performAccountDeletion,
};
