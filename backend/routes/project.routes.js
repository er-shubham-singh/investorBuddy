const router = require("express").Router();
const projects = require("../controllers/project.controller");
const interests = require("../controllers/interest.controller");
const protect = require("../middleware/auth.middleware");
const authorize = require("../middleware/role.middleware");

router.get("/", projects.listPublic);
router.get("/stats/overview", projects.statsOverview);
router.get("/mine", protect, projects.listMine);
router.get("/mine/:id", protect, projects.getMineById);
router.get("/:slug", protect.optionalAuth, projects.getBySlug);

// Any logged-in user (investor/normal user/admin) can add or edit their own project
// Non-admin additions & edits automatically require Admin verification before appearing publicly.
router.post("/", protect, projects.create);
router.put("/:id", protect, projects.update);
router.patch("/:id/owner-status", protect, projects.ownerSetStatus);
router.delete("/:id", protect, authorize("admin"), projects.remove);
router.patch("/:id/status", protect, authorize("admin"), projects.setStatus);
router.post("/:id/review-comment", protect, authorize("admin"), projects.sendReviewComment);
router.patch("/:id/stage-bid", protect, authorize("admin"), projects.updateStageAndBidMeta);
router.patch("/:id/featured", protect, authorize("admin"), projects.setFeatured);
router.patch("/:id/verified", protect, authorize("admin"), projects.setVerified);

router.get("/:id/bids", protect.optionalAuth, interests.listProjectBidsPublic);
router.post("/:id/bid", protect, interests.submitInterest);
router.post("/:id/interest", protect, interests.submitInterest);

module.exports = router;
