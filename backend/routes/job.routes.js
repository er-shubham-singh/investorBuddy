const router = require("express").Router();
const jwt = require("jsonwebtoken");
const multer = require("multer");
const User = require("../models/User");
const env = require("../config/environment");
const protect = require("../middleware/auth.middleware");
const jobs = require("../controllers/job.controller");

const ALLOWED_RESUME_EXT = /\.(pdf|doc|docx)$/i;
const ALLOWED_RESUME_MIME = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

const resumeUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_RESUME_MIME.has(file.mimetype) || ALLOWED_RESUME_EXT.test(file.originalname || "")) {
      cb(null, true);
    } else {
      cb(new Error("Only PDF, DOC, or DOCX resume files (max 10 MB) are allowed."));
    }
  },
});

async function optionalAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    const token =
      req.cookies?.ia_token ||
      (authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "");
    if (token) {
      const decoded = jwt.verify(token, env.jwtSecret);
      if (decoded?.id) {
        req.user = await User.findById(decoded.id).select("_id name email role status").lean();
      }
    }
  } catch {
    // ignore invalid optional token
  }
  next();
}

router.post("/upload-resume", resumeUpload.single("file"), jobs.uploadResume);
router.get("/mine/applications", protect, jobs.listMyApplications);
router.get("/", jobs.listPublicJobs);
router.get("/:id", jobs.getPublicJobById);
router.post("/:id/apply", optionalAuth, jobs.applyToJob);

module.exports = router;
