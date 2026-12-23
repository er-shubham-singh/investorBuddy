const {
  isCloudinaryConfigured,
  uploadImageToCloudinary,
  deleteCloudinaryImage,
} = require("../config/cloudinary");

exports.uploadImage = async (req, res) => {
  try {
    const folder = typeof req.body?.folder === "string" && req.body.folder.trim()
      ? `investors-buddy/${req.body.folder.trim().replace(/[^a-zA-Z0-9/_-]/g, "")}`
      : "investors-buddy/projects";

    let result;
    if (req.file?.buffer) {
      result = await uploadImageToCloudinary({
        buffer: req.file.buffer,
        mimeType: req.file.mimetype || "image/jpeg",
        fileName: req.file.originalname || "thumbnail.jpg",
        folder,
      });
    } else if (typeof req.body?.image === "string" && req.body.image.startsWith("data:image/")) {
      result = await uploadImageToCloudinary({ dataUrl: req.body.image, folder });
    } else {
      return res.status(400).json({
        success: false,
        message: "Please provide an image file or base64 image data URL.",
      });
    }

    res.status(201).json({
      success: true,
      message: "Image uploaded to Cloudinary",
      data: {
        url: result.secure_url,
        publicId: result.public_id,
        width: result.width,
        height: result.height,
        format: result.format,
        provider: "cloudinary",
      },
    });
  } catch (error) {
    const message =
      error?.message ||
      error?.error?.message ||
      "Failed to upload image to Cloudinary";
    const status = error?.statusCode || error?.http_code || 500;
    console.error("Cloudinary upload error:", message);
    res.status(status).json({
      success: false,
      message,
    });
  }
};

exports.deleteImage = async (req, res) => {
  const { publicId } = req.body || {};
  if (!publicId) {
    return res.status(400).json({ success: false, message: "publicId is required" });
  }
  if (!isCloudinaryConfigured()) {
    return res.status(503).json({ success: false, message: "Cloudinary is not fully configured." });
  }
  try {
    const result = await deleteCloudinaryImage(publicId);
    res.json({ success: true, message: "Image removed from Cloudinary", data: { result } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || "Failed to remove image" });
  }
};

exports.status = (req, res) => {
  res.json({
    success: true,
    data: { configured: isCloudinaryConfigured() },
  });
};
