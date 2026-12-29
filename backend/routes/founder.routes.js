const router = require("express").Router();
const founder = require("../controllers/founder.controller");
const protect = require("../middleware/auth.middleware");

router.get("/mine", protect, founder.getMine);
router.put("/profile", protect, founder.upsertMine);
router.get("/startups", founder.listStartupFounders);
router.get("/", founder.list);

module.exports = router;
