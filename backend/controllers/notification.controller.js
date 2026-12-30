const Notification = require("../models/Notification");
const User = require("../models/User");
const PushSubscription = require("../models/PushSubscription");
const { isFcmConfigured, sendBroadcastPush } = require("../utils/firebasePush");
const { addClient, removeClient, emitToUser } = require("../utils/realtime");
const { isZohoEmailConfigured, sendZohoEmail } = require("../utils/zohoEmail");
const { isZohoWhatsappConfigured, sendZohoWhatsapp } = require("../utils/zohoWhatsapp");

exports.listMine = async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 100);
  const filter = { user: req.user._id };

  if (req.query.unreadOnly === "true") {
    filter.isRead = false;
  }
  if (req.query.audience && ["investor", "user"].includes(req.query.audience)) {
    filter.audience = { $in: [req.query.audience, "both"] };
  }

  const [notifications, unreadCount] = await Promise.all([
    Notification.find(filter)
      .populate("project", "name slug stage coverImage")
      .sort({ createdAt: -1 })
      .limit(limit),
    Notification.countDocuments({ user: req.user._id, isRead: false }),
  ]);

  res.json({
    success: true,
    data: { notifications, unreadCount },
  });
};

exports.markOneRead = async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { $set: { isRead: true } },
    { new: true },
  );
  if (!notification) {
    return res.status(404).json({ success: false, message: "Notification not found" });
  }
  const unreadCount = await Notification.countDocuments({ user: req.user._id, isRead: false });
  res.json({ success: true, data: { notification, unreadCount } });
};

exports.markAllRead = async (req, res) => {
  await Notification.updateMany({ user: req.user._id, isRead: false }, { $set: { isRead: true } });
  res.json({ success: true, message: "All notifications marked as read", data: { unreadCount: 0 } });
};

exports.registerFcmToken = async (req, res) => {
  const token = String(req.body?.token || "").trim();
  if (!token || token.length < 20) {
    return res.status(400).json({ success: false, message: "Valid FCM device token is required." });
  }

  const activeUser = req.user || null;
  const audience = activeUser
    ? activeUser.role === "investor"
      ? "investor"
      : activeUser.role === "admin"
        ? "admin"
        : "user"
    : "guest";

  await PushSubscription.findOneAndUpdate(
    { token },
    {
      $set: {
        user: activeUser ? activeUser._id : null,
        audience,
        userAgent: String(req.headers["user-agent"] || "").slice(0, 260),
        lastSeenAt: new Date(),
      },
    },
    { upsert: true, new: true },
  );

  if (activeUser) {
    await User.findByIdAndUpdate(activeUser._id, {
      $addToSet: { fcmTokens: token },
    });
  }

  res.json({
    success: true,
    message: "Push notifications enabled on this device.",
    data: { fcmConfigured: isFcmConfigured(), audience },
  });
};

exports.getSubscriberStats = async (req, res) => {
  const [
    totalDevices,
    guestDevices,
    startupDevices,
    investorDevices,
    adminDevices,
    emailAccountsCount,
    startupEmailCount,
    investorEmailCount,
    activeRoleAgg,
  ] = await Promise.all([
    PushSubscription.countDocuments(),
    PushSubscription.countDocuments({ audience: "guest" }),
    PushSubscription.countDocuments({ audience: "user" }),
    PushSubscription.countDocuments({ audience: "investor" }),
    PushSubscription.countDocuments({ audience: "admin" }),
    User.countDocuments({ status: "active", email: { $exists: true, $nin: ["", null] } }),
    User.countDocuments({
      status: "active",
      role: { $in: ["user", "founder", "cofounder"] },
      email: { $exists: true, $nin: ["", null] },
    }),
    User.countDocuments({
      status: "active",
      role: "investor",
      email: { $exists: true, $nin: ["", null] },
    }),
    User.aggregate([
      { $match: { status: "active" } },
      { $group: { _id: "$role", count: { $sum: 1 } } },
    ]),
  ]);

  const roleMap = activeRoleAgg.reduce((acc, row) => {
    acc[row._id] = row.count;
    return acc;
  }, {});
  const totalActiveAccounts = Object.values(roleMap).reduce((sum, n) => sum + Number(n || 0), 0);
  const roleCounts = {
    all: totalActiveAccounts,
    startup: Number(roleMap.user || 0) + Number(roleMap.founder || 0) + Number(roleMap.cofounder || 0),
    investor: Number(roleMap.investor || 0),
    founder: Number(roleMap.founder || 0),
    cofounder: Number(roleMap.cofounder || 0),
    consultant: Number(roleMap.consultant || 0),
    client: Number(roleMap.client || 0),
  };

  res.json({
    success: true,
    data: {
      fcmConfigured: isFcmConfigured(),
      zohoEmailConfigured: isZohoEmailConfigured(),
      zohoWhatsappConfigured: isZohoWhatsappConfigured(),
      totalDevices,
      guestDevices,
      startupDevices,
      investorDevices,
      adminDevices,
      emailAccountsCount,
      startupEmailCount,
      investorEmailCount,
      roleCounts,
    },
  });
};

exports.broadcastNotification = async (req, res) => {
  const title = String(req.body?.title || "").trim();
  const message = String(req.body?.message || "").trim();
  const link = String(req.body?.link || "/").trim() || "/";
  const validAudiences = ["all", "startup", "investor", "founder", "cofounder", "consultant", "client", "selected"];
  const audience = validAudiences.includes(req.body?.audience)
    ? req.body.audience
    : "all";
  const selectedIds = Array.isArray(req.body?.userIds)
    ? req.body.userIds.map((id) => String(id || "").trim()).filter(Boolean)
    : [];

  const extraEmailsRaw = req.body?.extraEmails;
  const extraEmails = (Array.isArray(extraEmailsRaw)
    ? extraEmailsRaw
    : String(extraEmailsRaw || "").split(/[\s,;]+/)
  )
    .map((e) => String(e || "").trim().toLowerCase())
    .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));

  const channels = {
    push: req.body?.channels?.push !== false,
    email:
      req.body?.channels?.email !== undefined
        ? Boolean(req.body.channels.email)
        : isZohoEmailConfigured(),
    whatsapp: Boolean(req.body?.channels?.whatsapp),
  };

  if (!title || !message) {
    return res.status(400).json({
      success: false,
      message: "Both title and message are required to send a notification.",
    });
  }
  if (audience === "selected" && selectedIds.length === 0 && extraEmails.length === 0) {
    return res.status(400).json({
      success: false,
      message: "Please select at least one user or enter an email address to send this notification.",
    });
  }

  // 1. Existing Firebase Push (enabled by default — untouched!)
  const pushResult = channels.push && (audience !== "selected" || selectedIds.length > 0)
    ? await sendBroadcastPush({
        audience,
        userIds: selectedIds,
        title,
        body: message,
        link,
        data: { type: "broadcast" },
      })
    : { sent: 0, skipped: true, reason: "channel_disabled" };

  // 2. Existing in-app Notification + instant SSE alert for all matching registered users
  let targetUsers = [];
  if (audience !== "selected" || selectedIds.length > 0) {
    const userQuery = { status: "active" };
    if (audience === "selected") {
      userQuery._id = { $in: selectedIds };
    } else if (audience === "startup") {
      userQuery.role = { $in: ["user", "founder", "cofounder"] };
    } else if (["investor", "founder", "cofounder", "consultant", "client"].includes(audience)) {
      userQuery.role = audience;
    }
    targetUsers = await User.find(userQuery).select("_id name email phone whatsappNumber role").lean();
  }
  if (channels.push && targetUsers.length > 0) {
    const docs = await Notification.insertMany(
      targetUsers.map((u) => ({
        user: u._id,
        type: "system",
        audience: u.role === "investor" ? "investor" : "user",
        title,
        message,
        link,
        meta: { broadcast: true, targetAudience: audience },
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
  }

  // 3. Optional additive Zoho Email & Zoho WhatsApp channels (includes any custom extraEmails)
  const emailRecipients = [
    ...targetUsers.filter((u) => u.email).map((u) => ({ email: u.email, name: u.name })),
    ...extraEmails.map((email) => ({ email, name: email.split("@")[0] })),
  ];
  const emailResult = channels.email
    ? await sendZohoEmail({
        to: emailRecipients,
        title,
        message,
        link,
      })
    : { sent: 0, skipped: true, reason: "channel_disabled" };

  const whatsappResult = channels.whatsapp
    ? await sendZohoWhatsapp({
        to: targetUsers.map((u) => u.whatsappNumber || u.phone).filter(Boolean),
        title,
        message,
        link,
      })
    : { sent: 0, skipped: true, reason: "channel_disabled" };

  res.json({
    success: true,
    message: `Notification sent! Push: ${pushResult.sent || 0} device(s), In-app: ${channels.push ? targetUsers.length : 0} account(s)${channels.email ? `, Email: ${emailResult.sent || 0}` : ""}${channels.whatsapp ? `, WhatsApp: ${whatsappResult.sent || 0}` : ""}.`,
    data: {
      audience,
      targetedCount: (channels.push || channels.whatsapp || channels.email)
        ? targetUsers.length + (channels.email ? extraEmails.length : 0)
        : 0,
      push: pushResult,
      inAppCount: channels.push ? targetUsers.length : 0,
      email: emailResult,
      whatsapp: whatsappResult,
    },
  });
};

exports.getPushStatus = async (req, res) => {
  const user = await User.findById(req.user._id).select("fcmTokens").lean();
  res.json({
    success: true,
    data: {
      fcmConfigured: isFcmConfigured(),
      deviceCount: Array.isArray(user?.fcmTokens) ? user.fcmTokens.length : 0,
    },
  });
};

exports.stream = (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") res.flushHeaders();

  const userId = String(req.user._id);
  addClient(userId, res);
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, fcmConfigured: isFcmConfigured() })}\n\n`);

  const heartbeat = setInterval(() => {
    try {
      res.write(": ping\n\n");
    } catch {
      clearInterval(heartbeat);
      removeClient(userId, res);
    }
  }, 25000);

  req.on("close", () => {
    clearInterval(heartbeat);
    removeClient(userId, res);
  });
};
