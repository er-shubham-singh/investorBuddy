const router = require("express").Router();
const projects = require("../controllers/project.controller");
const interests = require("../controllers/interest.controller");
const protect = require("../middleware/auth.middleware");
const authorize = require("../middleware/role.middleware");

router.get("/", projects.listPublic);
router.get("/stats/overview", projects.statsOverview);
router.get("/mine", protect, projects.listMine);
router.get("/:slug", protect.optionalAuth, projects.getBySlug);

router.post("/", protect, authorize("admin", "founder", "cofounder"), projects.create);
router.put("/:id", protect, authorize("admin", "founder", "cofounder"), projects.update);
router.delete("/:id", protect, authorize("admin"), projects.remove);
router.patch("/:id/status", protect, authorize("admin"), projects.setStatus);
router.patch("/:id/featured", protect, authorize("admin"), projects.setFeatured);
router.patch("/:id/verified", protect, authorize("admin"), projects.setVerified);

router.post("/:id/interest", protect.optionalAuth, interests.submitInterest);

module.exports = router;
