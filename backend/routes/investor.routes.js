const router = require("express").Router();
const controller = require("../controllers/investor.controller");
const protect = require("../middleware/auth.middleware");
const authorize = require("../middleware/role.middleware");
const Investor = require("../models/Investor");

router.get("/", controller.list);
router.get("/me", protect, controller.getMyProfile);
router.put("/profile", protect, controller.upsertProfile);
router.get("/:id", controller.getById);
router.post("/", protect, authorize("admin"), async (req, res) => {
  const investor = await Investor.create(req.body);
  res.status(201).json({ success: true, message: "Investor created", data: { investor } });
});
router.patch("/:id/verified", protect, authorize("admin"), controller.setVerified);

module.exports = router;
