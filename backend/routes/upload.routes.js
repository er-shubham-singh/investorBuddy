const router = require("express").Router();
const multer = require("multer");
const protect = require("../middleware/auth.middleware");
const uploadController = require("../controllers/upload.controller");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files (PNG, JPG, WebP, GIF) are allowed."));
    }
  },
});

const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf" || /\.pdf$/i.test(file.originalname || "")) {
      cb(null, true);
    } else {
      cb(new Error("Only PDF files are allowed."));
    }
  },
});

router.get("/status", uploadController.status);
router.post("/image", protect, upload.single("image"), uploadController.uploadImage);
router.post("/pdf", protect, pdfUpload.single("file"), uploadController.uploadPdf);
router.delete("/image", protect, uploadController.deleteImage);

module.exports = router;
