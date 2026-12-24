const Notification = require("../models/Notification");
const User = require("../models/User");
const { isFcmConfigured } = require("../utils/firebasePush");
const { addClient, removeClient } = require("../utils/realtime");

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
  await User.findByIdAndUpdate(req.user._id, {
    $addToSet: { fcmTokens: token },
  });
  res.json({
    success: true,
    message: "Push notification device registered.",
    data: { fcmConfigured: isFcmConfigured() },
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
