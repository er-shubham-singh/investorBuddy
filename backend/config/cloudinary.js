const path = require("path");
const dotenv = require("dotenv");
const { v2: cloudinary } = require("cloudinary");
const env = require("./environment");

function getCloudinaryCreds() {
  let cloudName = String(process.env.CLOUDINARY_CLOUD_NAME || env.cloudinary?.cloudName || "").trim();
  let apiKey = String(process.env.CLOUDINARY_API_KEY || env.cloudinary?.apiKey || "").trim();
  let apiSecret = String(process.env.CLOUDINARY_API_SECRET || env.cloudinary?.apiSecret || "").trim();

  if (!cloudName || !apiKey || !apiSecret) {
    dotenv.config({ path: path.resolve(__dirname, "../.env"), override: true });
    cloudName = String(process.env.CLOUDINARY_CLOUD_NAME || "").trim();
    apiKey = String(process.env.CLOUDINARY_API_KEY || "").trim();
    apiSecret = String(process.env.CLOUDINARY_API_SECRET || "").trim();
  }

  return { cloudName, apiKey, apiSecret };
}

function isCloudinaryConfigured() {
  const { cloudName, apiKey, apiSecret } = getCloudinaryCreds();
  return Boolean(cloudName && apiKey && apiSecret);
}

function getCloudinary() {
  const { cloudName, apiKey, apiSecret } = getCloudinaryCreds();
  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
  return cloudinary;
}

/**
 * Signed upload directly to Cloudinary REST API so any 403/401/400 response body
 * and `x-cld-error` header are preserved verbatim instead of being hidden.
 */
async function uploadImageToCloudinary({
  buffer,
  mimeType = "image/jpeg",
  fileName = "thumbnail.jpg",
  dataUrl,
  folder = "investors-buddy/projects",
}) {
  const { cloudName, apiKey, apiSecret } = getCloudinaryCreds();
  if (!cloudName || !apiKey || !apiSecret) {
    const missing = [];
    if (!cloudName) missing.push("CLOUDINARY_CLOUD_NAME");
    if (!apiKey) missing.push("CLOUDINARY_API_KEY");
    if (!apiSecret) missing.push("CLOUDINARY_API_SECRET");
    const err = new Error(`Cloudinary is missing: ${missing.join(", ")} in backend/.env`);
    err.statusCode = 503;
    throw err;
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const paramsToSign = { folder, timestamp };
  const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret);

  const form = new FormData();
  if (buffer) {
    form.append("file", new Blob([buffer], { type: mimeType }), fileName);
  } else if (dataUrl) {
    form.append("file", dataUrl);
  } else {
    const err = new Error("No image data provided.");
    err.statusCode = 400;
    throw err;
  }

  form.append("api_key", apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("signature", signature);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`;
  const response = await fetch(endpoint, { method: "POST", body: form });
  const rawText = await response.text();
  let json = null;
  try {
    json = JSON.parse(rawText);
  } catch {
    json = null;
  }

  if (!response.ok) {
    const cldHeader = response.headers.get("x-cld-error");
    const detail =
      json?.error?.message ||
      cldHeader ||
      (rawText && rawText.slice(0, 240)) ||
      `Cloudinary returned HTTP ${response.status}`;
    const err = new Error(`Cloudinary (${response.status}): ${detail}`);
    err.statusCode = response.status;
    throw err;
  }

  if (!json?.secure_url) {
    const err = new Error("Cloudinary response did not include secure_url.");
    err.statusCode = 502;
    throw err;
  }

  return json;
}

async function uploadRawToCloudinary({
  buffer,
  mimeType = "application/pdf",
  fileName = "syllabus.pdf",
  folder = "investors-buddy/courses/syllabus",
}) {
  const { cloudName, apiKey, apiSecret } = getCloudinaryCreds();
  if (!cloudName || !apiKey || !apiSecret) {
    const err = new Error("Cloudinary is not configured in backend/.env");
    err.statusCode = 503;
    throw err;
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const safePublicName = String(fileName || "syllabus.pdf")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/\.pdf$/i, "");
  const publicId = `${safePublicName}_${timestamp}.pdf`;
  const paramsToSign = { folder, public_id: publicId, timestamp };
  const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret);

  const form = new FormData();
  form.append("file", new Blob([buffer], { type: mimeType }), fileName);
  form.append("api_key", apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("public_id", publicId);
  form.append("signature", signature);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/raw/upload`;
  const response = await fetch(endpoint, { method: "POST", body: form });
  const rawText = await response.text();
  let json = null;
  try {
    json = JSON.parse(rawText);
  } catch {
    json = null;
  }
  if (!response.ok || !json?.secure_url) {
    const detail =
      json?.error?.message ||
      response.headers.get("x-cld-error") ||
      `Cloudinary returned HTTP ${response.status}`;
    const err = new Error(`Cloudinary (${response.status}): ${detail}`);
    err.statusCode = response.status || 502;
    throw err;
  }
  return json;
}

async function deleteCloudinaryImage(publicId) {
  if (!isCloudinaryConfigured() || !publicId) return null;
  const client = getCloudinary();
  return client.uploader.destroy(publicId, { resource_type: "image" });
}

module.exports = {
  getCloudinaryCreds,
  isCloudinaryConfigured,
  getCloudinary,
  uploadImageToCloudinary,
  uploadRawToCloudinary,
  deleteCloudinaryImage,
};
