const router = require("express").Router();
const auth = require("../controllers/auth.controller");
const protect = require("../middleware/auth.middleware");

router.post("/register/send-otp", auth.sendRegistrationOtp);
router.post("/register/verify-otp", auth.verifyRegistrationOtp);
router.post("/register", auth.register);
router.post("/login", auth.login);
router.post("/firebase", auth.firebaseLogin);
router.post("/logout", auth.logout);
router.get("/me", protect, auth.me);
router.delete("/me", protect, auth.deleteAccount);
router.get("/linked-profiles", protect, auth.getLinkedProfiles);
router.put("/profile", protect, auth.updateProfile);
router.post("/send-email-verification", protect, auth.sendEmailVerification);
router.post("/verify-email", protect.optionalAuth, auth.verifyEmail);

module.exports = router;
