const router = require("express").Router();
const cofounders = require("../controllers/cofounder.controller");
const protect = require("../middleware/auth.middleware");

router.get("/", cofounders.list);
router.get("/mine", protect, cofounders.getMine);
router.put("/profile", protect, cofounders.upsertMine);

module.exports = router;
