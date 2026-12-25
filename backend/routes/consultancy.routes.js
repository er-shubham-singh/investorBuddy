const router = require("express").Router();
const protect = require("../middleware/auth.middleware");
const consultancy = require("../controllers/consultancy.controller");
const payout = require("../controllers/payout.controller");

router.get("/", protect.optionalAuth, consultancy.listPublic);
router.get("/mine", protect, consultancy.getMine);
router.get("/panel-overview", protect, payout.getMyConsultancyDashboard);
router.put("/payout-details", protect, payout.saveMyPayoutDetails);
router.post("/withdrawals", protect, payout.requestWithdrawal);
router.post("/slots", protect, consultancy.addTimeSlot);
router.delete("/slots/:slotId", protect, consultancy.deleteTimeSlot);
router.get("/bookings/:bookingId/messages", protect, consultancy.listBookingMessages);
router.post("/bookings/:bookingId/messages", protect, consultancy.sendBookingMessage);
router.patch("/bookings/:bookingId/meeting", protect, consultancy.updateBookingMeeting);
router.post("/register", protect, consultancy.registerOrUpdate);
router.get("/:id", protect.optionalAuth, consultancy.getById);
router.post("/:id/create-order", protect, consultancy.createBookingOrder);
router.post("/:id/verify-payment", protect, consultancy.verifyBookingPayment);

module.exports = router;
