const router = require("express").Router();
const founder = require("../controllers/founder.controller");

router.get("/", founder.list);

module.exports = router;
