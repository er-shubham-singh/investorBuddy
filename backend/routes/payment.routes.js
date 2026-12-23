const router = require("express").Router();
const protect = require("../middleware/auth.middleware");
const payments = require("../controllers/payment.controller");

router.get("/plans", payments.getPlans);
router.post("/validate-coupon", protect, payments.validateCoupon);
router.post("/create-order", protect, payments.createOrder);
router.post("/verify", protect, payments.verifyPayment);
router.get("/mine", protect, payments.listMine);

module.exports = router;
