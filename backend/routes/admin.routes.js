const router = require("express").Router();
const protect = require("../middleware/auth.middleware");
const authorize = require("../middleware/role.middleware");
const admin = require("../controllers/admin.controller");
const projects = require("../controllers/project.controller");
const cofounders = require("../controllers/cofounder.controller");
const interests = require("../controllers/interest.controller");

router.use(protect, authorize("admin"));
router.get("/dashboard", admin.dashboard);
router.get("/analytics", admin.analytics);
router.get("/projects", projects.adminList);
router.get("/interests", interests.listMine);
router.patch("/interests/:id/status", interests.updateStatus);
router.get("/cofounders", cofounders.adminList);
router.patch("/cofounders/:id/status", cofounders.setStatus);
router.get("/users", async (req, res) => {
  const users = await require("../models/User").find().select("-password").sort({ createdAt: -1 }).limit(100);
  res.json({ success: true, data: { users } });
});
router.patch("/users/:id/status", admin.updateUserStatus);
router.get("/investors", async (req, res) => {
  const investors = await require("../models/Investor").find().sort({ createdAt: -1 }).limit(100);
  res.json({ success: true, data: { investors } });
});
router.get("/inquiries", async (req, res) => {
  const inquiries = await require("../models/ContactInquiry").find().sort({ createdAt: -1 }).limit(100);
  res.json({ success: true, data: { inquiries } });
});

module.exports = router;
