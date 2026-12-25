const Notification = require("../models/Notification");
const InvestmentInterest = require("../models/InvestmentInterest");
const User = require("../models/User");
const { sendPushToUser } = require("./firebasePush");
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

module.exports = {
  PROFILE_FIELDS,
  computeProfileCompletion,
  createNotification,
  notifyProjectBiddersOnNewBid,
  formatINR,
};
