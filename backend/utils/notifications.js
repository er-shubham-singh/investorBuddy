const Notification = require("../models/Notification");
const InvestmentInterest = require("../models/InvestmentInterest");
const User = require("../models/User");
const { sendPushToUser, sendBroadcastPush } = require("./firebasePush");
const { emitToUser } = require("./realtime");
const { isZohoEmailConfigured, sendZohoEmail } = require("./zohoEmail");
const { isZohoWhatsappConfigured, sendZohoWhatsapp } = require("./zohoWhatsapp");

const PROFILE_FIELDS = [
  { key: "name", label: "Full Name" },
  { key: "email", label: "Email Address" },
  { key: "phone", label: "Phone Number" },
  { key: "whatsappNumber", label: "WhatsApp Number" },
  { key: "location", label: "City / Location" },
  { key: "company", label: "Company / Organization" },
  { key: "designation", label: "Role / Designation" },
  { key: "bio", label: "Short Bio" },
  { key: "linkedin", label: "LinkedIn URL" },
];

function computeProfileCompletion(user) {
  if (!user) return { percentage: 0, completedCount: 0, totalCount: PROFILE_FIELDS.length, missingFields: PROFILE_FIELDS };
  const missingFields = [];
  let completedCount = 0;

  for (const field of PROFILE_FIELDS) {
    const val = user[field.key];
    if (val && String(val).trim().length > 0) {
      completedCount += 1;
    } else {
      missingFields.push(field);
    }
  }

  const percentage = Math.round((completedCount / PROFILE_FIELDS.length) * 100);
  return { percentage, completedCount, totalCount: PROFILE_FIELDS.length, missingFields };
}

function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString("en-IN")}`;
}

async function createNotification(payload) {
  try {
    if (!payload?.user) return null;
    const doc = await Notification.create(payload);
    // Instant real-time in-app delivery via SSE (no refresh or push permission needed)
    emitToUser(payload.user, "notification", {
      _id: doc._id,
      type: doc.type,
      audience: doc.audience,
      title: doc.title,
      message: doc.message,
      link: doc.link,
      project: doc.project,
      meta: doc.meta,
      isRead: false,
      createdAt: doc.createdAt,
    });
    // Background / mobile (Web Push + React Native Android/iOS) FCM push
    const pushTag =
      payload.meta?.tag ||
      (payload.type === "chat_message" && payload.meta?.bookingId
        ? `chat-${payload.meta.bookingId}`
        : `ia-${payload.type || "alert"}-${doc._id}`);

    sendPushToUser(payload.user, {
      title: payload.title,
      body: payload.message,
      link: payload.link || "/",
      tag: pushTag,
      data: {
        notificationId: String(doc._id),
        type: payload.type || "system",
        bookingId: payload.meta?.bookingId ? String(payload.meta.bookingId) : "",
      },
    }).catch(() => {});

    // Optional additive Zoho Email & WhatsApp channels (silently skip until keys are configured)
    if (isZohoEmailConfigured() || isZohoWhatsappConfigured()) {
      User.findById(payload.user)
        .select("name email phone whatsappNumber")
        .lean()
        .then((recipient) => {
          if (!recipient) return;
          const waTarget = recipient.whatsappNumber || recipient.phone;
          if (isZohoEmailConfigured() && recipient.email) {
            sendZohoEmail({
              to: { email: recipient.email, name: recipient.name },
              title: payload.title,
              message: payload.message,
              link: payload.link || "/",
            }).catch(() => {});
          }
          if (isZohoWhatsappConfigured() && waTarget) {
            sendZohoWhatsapp({
              to: waTarget,
              title: payload.title,
              message: payload.message,
              link: payload.link || "/",
            }).catch(() => {});
          }
        })
        .catch(() => {});
    }

    return doc;
  } catch (err) {
    console.error("Notification creation failed:", err.message);
    return null;
  }
}

/**
 * When a new bid is placed on a project:
 * 1) Notify every other active bidder whether the new bid is HIGHER (outbid),
 *    LOWER (still leading), or EQUAL (matched).
 * 2) Notify the project owner about the new bid.
 */
async function notifyProjectBiddersOnNewBid({ project, newBid, actorUserId }) {
  if (!project?._id || !newBid) return;
  const newAmount = Number(newBid.ticketAmount || 0);
  if (newAmount <= 0) return;

  const projectLink = project.slug ? `/startups/${project.slug}` : "/startups";

  // Find all other active bids on the same project linked to user accounts
  const otherBids = await InvestmentInterest.find({
    project: project._id,
    _id: { $ne: newBid._id },
    investorUser: { $exists: true, $ne: null },
    status: { $ne: "declined" },
  })
    .select("investorUser ticketAmount investorName")
    .lean();

  // Keep highest active bid per investorUser so each user gets ONE crisp alert
  const highestByUser = new Map();
  for (const bid of otherBids) {
    const uid = String(bid.investorUser);
    if (actorUserId && uid === String(actorUserId)) continue;
    const amt = Number(bid.ticketAmount || 0);
    if (!highestByUser.has(uid) || amt > highestByUser.get(uid).amount) {
      highestByUser.set(uid, { userId: bid.investorUser, amount: amt });
    }
  }

  const notifications = [];

  for (const { userId, amount: prevAmount } of highestByUser.values()) {
    const diff = Math.abs(newAmount - prevAmount);
    if (newAmount > prevAmount) {
      notifications.push({
        user: userId,
        type: "outbid",
        audience: "investor",
        title: `Higher bid on ${project.name}`,
        message: `Another investor just placed a ${formatINR(newAmount)} bid — ${formatINR(diff)} higher than your ${formatINR(prevAmount)} bid.`,
        link: projectLink,
        project: project._id,
        relatedBid: newBid._id,
        meta: { comparison: "higher", newAmount, yourAmount: prevAmount, difference: diff },
      });
    } else if (newAmount < prevAmount) {
      notifications.push({
        user: userId,
        type: "bid_competing",
        audience: "investor",
        title: `New lower bid on ${project.name}`,
        message: `Another investor placed a ${formatINR(newAmount)} bid (${formatINR(diff)} below your ${formatINR(prevAmount)} bid). Your bid is still higher!`,
        link: projectLink,
        project: project._id,
        relatedBid: newBid._id,
        meta: { comparison: "lower", newAmount, yourAmount: prevAmount, difference: diff },
      });
    } else {
      notifications.push({
        user: userId,
        type: "bid_competing",
        audience: "investor",
        title: `Matched bid on ${project.name}`,
        message: `Another investor matched your ${formatINR(prevAmount)} bid on ${project.name}.`,
        link: projectLink,
        project: project._id,
        relatedBid: newBid._id,
        meta: { comparison: "equal", newAmount, yourAmount: prevAmount, difference: 0 },
      });
    }
  }

  // Notify project owner (if different from bidder)
  if (project.createdBy && (!actorUserId || String(project.createdBy) !== String(actorUserId))) {
    notifications.push({
      user: project.createdBy,
      type: "project_bid",
      audience: "user",
      title: `New bid received on ${project.name}`,
      message: `${newBid.investorName || "An investor"} placed a ${newBid.bidType || "Equity"} bid of ${formatINR(newAmount)} on your project.`,
      link: `/my-projects`,
      project: project._id,
      relatedBid: newBid._id,
      meta: { newAmount, bidType: newBid.bidType || "Equity" },
    });
  }

  if (notifications.length > 0) {
    try {
      await Notification.insertMany(notifications);
    } catch (err) {
      console.error("Batch notification insert failed:", err.message);
    }
  }
}

function resolveTargetRolesFromCategories(rawCategories) {
  const list = Array.isArray(rawCategories)
    ? rawCategories.map((c) => String(c || "").toLowerCase().trim()).filter(Boolean)
    : rawCategories
      ? [String(rawCategories).toLowerCase().trim()]
      : ["all"];

  if (list.length === 0 || list.includes("none")) {
    return { skip: true, sendAll: false, roles: [], pushAudiences: [], label: "none" };
  }
  if (list.includes("all")) {
    return { skip: false, sendAll: true, roles: [], pushAudiences: [], label: "all users" };
  }

  const roleSet = new Set();
  const pushSet = new Set();
  const labels = [];

  if (list.includes("startup") || list.includes("startups") || list.includes("founder")) {
    roleSet.add("user");
    roleSet.add("founder");
    roleSet.add("cofounder");
    pushSet.add("user");
    labels.push("Startups");
  }
  if (list.includes("investor") || list.includes("investors")) {
    roleSet.add("investor");
    pushSet.add("investor");
    labels.push("Investors");
  }
  if (list.includes("consultant") || list.includes("consultants")) {
    roleSet.add("consultant");
    pushSet.add("user");
    labels.push("Consultants");
  }
  if (list.includes("client") || list.includes("clients") || list.includes("user")) {
    roleSet.add("client");
    pushSet.add("user");
    labels.push("Users/Clients");
  }

  if (roleSet.size === 0) {
    return { skip: true, sendAll: false, roles: [], pushAudiences: [], label: "none" };
  }

  return {
    skip: false,
    sendAll: false,
    roles: Array.from(roleSet),
    pushAudiences: Array.from(pushSet),
    label: labels.join(", "),
  };
}

/**
 * Broadcasts an announcement (e.g. new Course or Event published) to ALL or selected
 * role categories (startups, investors, consultants, clients), across In-app, Socket.IO/SSE,
 * FCM Push, Zoho Email & optional Zoho WhatsApp. Runs safely without throwing or blocking.
 */
async function broadcastToAllUsers({ title, message, link = "/", meta = {}, targetCategories = ["all"] }) {
  try {
    const resolved = resolveTargetRolesFromCategories(targetCategories);
    if (resolved.skip) {
      return { ok: true, skipped: true, recipientsCount: 0, targetLabel: "none" };
    }

    const cleanTitle = String(title || "Investor Ally Update").trim();
    const cleanMessage = String(message || "").trim();
    const cleanLink = String(link || "/").trim();

    // 1. Fetch matching active user accounts
    const userQuery = { status: "active" };
    if (!resolved.sendAll) {
      userQuery.role = { $in: resolved.roles };
    }
    const users = await User.find(userQuery)
      .select("_id name email phone whatsappNumber role")
      .lean();

    // 2. FCM push (all devices when sendAll, otherwise selected user IDs)
    const pushPayload = resolved.sendAll
      ? {
          audience: "all",
          title: cleanTitle,
          body: cleanMessage,
          link: cleanLink,
          data: {
            kind: meta?.kind || "broadcast",
            tag: meta?.tag || `ia-broadcast-${Date.now()}`,
          },
        }
      : {
          audience: "selected",
          userIds: users.map((u) => u._id),
          title: cleanTitle,
          body: cleanMessage,
          link: cleanLink,
          data: {
            kind: meta?.kind || "broadcast",
            tag: meta?.tag || `ia-broadcast-${Date.now()}`,
          },
        };
    if (resolved.sendAll || users.length > 0) {
      sendBroadcastPush(pushPayload).catch((err) => console.error("Broadcast push error:", err.message));
    }

    if (users.length > 0) {
      // In-app notifications + real-time Socket.IO / SSE delivery
      const docs = await Notification.insertMany(
        users.map((u) => ({
          user: u._id,
          type: "system",
          audience: u.role === "investor" ? "investor" : "user",
          title: cleanTitle,
          message: cleanMessage,
          link: cleanLink,
          meta: { broadcast: true, targetAudience: resolved.label, targetCategories, ...meta },
        })),
      );
      for (const doc of docs) {
        emitToUser(doc.user, "notification", {
          _id: doc._id,
          type: doc.type,
          audience: doc.audience,
          title: doc.title,
          message: doc.message,
          link: doc.link,
          meta: doc.meta,
          isRead: false,
          createdAt: doc.createdAt,
        });
      }

      // 3. Zoho Email broadcast (automatically skips unsubscribed recipients)
      if (isZohoEmailConfigured()) {
        const emailRecipients = users
          .filter((u) => u.email)
          .map((u) => ({ email: u.email, name: u.name }));
        if (emailRecipients.length > 0) {
          sendZohoEmail({
            to: emailRecipients,
            title: cleanTitle,
            message: cleanMessage,
            link: cleanLink,
          }).catch((err) => console.error("Broadcast email error:", err.message));
        }
      }

      // 4. Optional Zoho WhatsApp broadcast (skips automatically if unconfigured)
      if (isZohoWhatsappConfigured()) {
        const phones = users.map((u) => u.whatsappNumber || u.phone).filter(Boolean);
        if (phones.length > 0) {
          sendZohoWhatsapp({
            to: phones,
            title: cleanTitle,
            message: cleanMessage,
            link: cleanLink,
          }).catch((err) => console.error("Broadcast WhatsApp error:", err.message));
        }
      }
    }

    return { ok: true, recipientsCount: users.length, targetLabel: resolved.label };
  } catch (err) {
    console.error("broadcastToAllUsers failed:", err.message);
    return { ok: false, error: err.message };
  }
}

module.exports = {
  PROFILE_FIELDS,
  computeProfileCompletion,
  createNotification,
  broadcastToAllUsers,
  notifyProjectBiddersOnNewBid,
  formatINR,
};
