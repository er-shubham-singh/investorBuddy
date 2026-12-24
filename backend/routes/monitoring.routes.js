const router = require("express").Router();
const protect = require("../middleware/auth.middleware");
const monitoring = require("../controllers/monitoring.controller");

router.get("/uptime", monitoring.uptimeStatus);
router.post("/event", protect.optionalAuth, monitoring.trackEvent);
router.post("/feedback", protect.optionalAuth, monitoring.submitFeedback);

module.exports = router;
