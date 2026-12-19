const router = require("express").Router();
const interests = require("../controllers/interest.controller");
const protect = require("../middleware/auth.middleware");

router.get("/mine", protect, interests.listMine);
router.patch("/:id/status", protect, interests.updateStatus);

module.exports = router;
