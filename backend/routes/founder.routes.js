const router = require("express").Router();
const founder = require("../controllers/founder.controller");

router.get("/startups", founder.listStartupFounders);
router.get("/", founder.list);

module.exports = router;
