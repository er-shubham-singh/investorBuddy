const router = require("express").Router();
const protect = require("../middleware/auth.middleware");
const authorize = require("../middleware/role.middleware");
const events = require("../controllers/event.controller");

// Public listing & open-for-all registration
router.get("/", protect.optionalAuth, events.listPublic);

// Admin CRUD & attendees
router.get("/admin/all", protect, authorize("admin"), events.adminList);
router.post("/", protect, authorize("admin"), events.adminCreate);
router.put("/:id", protect, authorize("admin"), events.adminUpdate);
router.delete("/:id", protect, authorize("admin"), events.adminDelete);
router.get("/:id/attendees", protect, authorize("admin"), events.adminAttendees);

// Public detail + RSVP (open to guests & logged-in users)
router.get("/:slugOrId", protect.optionalAuth, events.getBySlugOrId);
router.post("/:id/register", protect.optionalAuth, events.register);

module.exports = router;
