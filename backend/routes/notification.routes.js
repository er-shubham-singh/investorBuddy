const router = require("express").Router();
const protect = require("../middleware/auth.middleware");
const notifications = require("../controllers/notification.controller");

// Allow anonymous website visitors AND logged-in users to register their device for push alerts
router.post("/fcm-token", protect.optionalAuth, notifications.registerFcmToken);

router.use(protect);
router.get("/", notifications.listMine);
router.get("/stream", notifications.stream);
router.get("/push-status", notifications.getPushStatus);
router.patch("/read-all", notifications.markAllRead);
router.patch("/:id/read", notifications.markOneRead);

module.exports = router;
