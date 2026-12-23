const crypto = require("crypto");

const CERTS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";

let cachedCerts = null;
let certsExpiresAt = 0;

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/");
  const padLength = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + "=".repeat(padLength), "base64");
}

async function getGooglePublicCerts() {
  if (cachedCerts && Date.now() < certsExpiresAt) {
    return cachedCerts;
  }

  const response = await fetch(CERTS_URL);
  if (!response.ok) {
    throw new Error("Failed to fetch Firebase public verification certificates.");
  }

  const cacheControl = response.headers.get("cache-control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;

  cachedCerts = await response.json();
  certsExpiresAt = Date.now() + Math.max(60, maxAgeSec - 60) * 1000;
  return cachedCerts;
}

/**
 * Cryptographically verifies a Firebase Authentication ID token (RS256)
 * against Google's official public x509 certificates without requiring
 * the heavy firebase-admin service-account SDK.
 */
async function verifyFirebaseIdToken(idToken, projectId) {
  if (!projectId) {
    const err = new Error("Firebase is not configured on the server (missing FIREBASE_PROJECT_ID).");
    err.statusCode = 503;
    throw err;
  }

  if (!idToken || typeof idToken !== "string") {
    const err = new Error("Firebase ID token is required.");
    err.statusCode = 400;
    throw err;
  }

  const parts = idToken.split(".");
  if (parts.length !== 3) {
    const err = new Error("Malformed Firebase ID token.");
    err.statusCode = 401;
    throw err;
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  let header;
  let payload;
  try {
    header = JSON.parse(base64UrlDecode(headerB64).toString("utf8"));
    payload = JSON.parse(base64UrlDecode(payloadB64).toString("utf8"));
  } catch {
    const err = new Error("Unable to parse Firebase ID token.");
    err.statusCode = 401;
    throw err;
  }

  if (header.alg !== "RS256" || !header.kid) {
    const err = new Error("Invalid Firebase token algorithm or key id.");
    err.statusCode = 401;
    throw err;
  }

  const certs = await getGooglePublicCerts();
  const cert = certs[header.kid];
  if (!cert) {
    const err = new Error("Firebase token signing key not recognized.");
    err.statusCode = 401;
    throw err;
  }

  const verifier = crypto.createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const isValidSignature = verifier.verify(cert, base64UrlDecode(signatureB64));
  if (!isValidSignature) {
    const err = new Error("Invalid Firebase token signature.");
    err.statusCode = 401;
    throw err;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;

  if (payload.aud !== projectId) {
    const err = new Error("Firebase token audience mismatch.");
    err.statusCode = 401;
    throw err;
  }
  if (payload.iss !== expectedIssuer) {
    const err = new Error("Firebase token issuer mismatch.");
    err.statusCode = 401;
    throw err;
  }
  if (!payload.sub || typeof payload.sub !== "string") {
    const err = new Error("Firebase token missing subject.");
    err.statusCode = 401;
    throw err;
  }
  if (typeof payload.exp !== "number" || payload.exp <= nowSec) {
    const err = new Error("Firebase token has expired. Please sign in again.");
    err.statusCode = 401;
    throw err;
  }
  if (typeof payload.iat !== "number" || payload.iat > nowSec + 300) {
    const err = new Error("Firebase token issued-at time is invalid.");
    err.statusCode = 401;
    throw err;
  }

  return payload;
}

module.exports = { verifyFirebaseIdToken };
