const router = require("express").Router();
const protect = require("../middleware/auth.middleware");
const authorize = require("../middleware/role.middleware");
const admin = require("../controllers/admin.controller");
const projects = require("../controllers/project.controller");
const cofounders = require("../controllers/cofounder.controller");
const interests = require("../controllers/interest.controller");
const contact = require("../controllers/contact.controller");
const payments = require("../controllers/payment.controller");
const coupons = require("../controllers/coupon.controller");

router.use(protect, authorize("admin"));
router.get("/dashboard", admin.dashboard);
router.get("/analytics", admin.analytics);
router.get("/projects", projects.adminList);
router.patch("/projects/:id/stage-bid", projects.updateStageAndBidMeta);
router.get("/projects/:id/bids", interests.listProjectBidsPublic);
router.post("/projects/:id/bids", interests.adminAddBid);
router.delete("/bids/:id", interests.adminDeleteBid);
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
router.get("/inquiries", contact.listInquiries);
router.patch("/inquiries/:id/status", contact.updateStatus);
router.delete("/inquiries/:id", contact.deleteInquiry);
router.get("/payments", payments.adminList);
router.get("/coupons", coupons.listCoupons);
router.post("/coupons", coupons.createCoupon);
router.patch("/coupons/:id", coupons.updateCoupon);
router.delete("/coupons/:id", coupons.deleteCoupon);

module.exports = router;
