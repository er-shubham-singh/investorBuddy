const Notification = require("../models/Notification");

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
