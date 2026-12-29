const router = require("express").Router();
const protect = require("../middleware/auth.middleware");
const credits = require("../controllers/credit.controller");

router.get("/plans", credits.getPlans);

router.use(protect);
router.get("/me", credits.getMyWallet);
router.get("/view-status", credits.getViewStatus);
router.post("/unlock-view", credits.unlockProfileView);
router.get("/unlock-status", credits.getUnlockStatus);
router.post("/create-order", credits.createOrder);
router.post("/verify-payment", credits.verifyPayment);
router.post("/send-email", credits.sendCreditEmail);
router.get("/threads", credits.listThreads);
router.get("/messages/:threadKey", credits.getThreadMessages);
router.post("/messages/:threadKey/read", credits.markThreadRead);
router.post("/messages", credits.sendDirectMessage);

module.exports = router;
