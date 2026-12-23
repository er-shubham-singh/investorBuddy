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

router.get("/status", uploadController.status);
router.post("/image", protect, upload.single("image"), uploadController.uploadImage);
router.delete("/image", protect, uploadController.deleteImage);

module.exports = router;
