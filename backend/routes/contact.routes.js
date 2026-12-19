const router = require("express").Router();
const contact = require("../controllers/contact.controller");

router.post("/", contact.submit);

module.exports = router;
