const router = require("express").Router();
const protect = require("../middleware/auth.middleware");
const notifications = require("../controllers/notification.controller");

router.use(protect);
router.get("/", notifications.listMine);
router.get("/stream", notifications.stream);
router.get("/push-status", notifications.getPushStatus);
router.post("/fcm-token", notifications.registerFcmToken);
router.patch("/read-all", notifications.markAllRead);
router.patch("/:id/read", notifications.markOneRead);

module.exports = router;
