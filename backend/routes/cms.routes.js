const router = require("express").Router();
const cms = require("../controllers/cms.controller");

router.get("/public-counts", cms.getPublicCounts);
router.get("/pages/:key", cms.getPublicPage);
router.get("/items/:type", cms.getPublicItems);
router.get("/blog/:slug", cms.getBlogBySlug);
router.post("/careers/apply", cms.submitJobApplication);

module.exports = router;
