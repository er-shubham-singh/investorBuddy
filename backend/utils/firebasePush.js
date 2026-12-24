const crypto = require("crypto");
const User = require("../models/User");

let cachedAccessToken = null;
let cachedTokenExpiry = 0;

function getFcmConfig() {
  const projectId = String(process.env.FIREBASE_PROJECT_ID || "").trim();
  const clientEmail = String(process.env.FIREBASE_CLIENT_EMAIL || "").trim();
  const privateKey = String(process.env.FIREBASE_PRIVATE_KEY || "")
    .trim()
    .replace(/\\n/g, "\n");
  return {
    projectId,
    clientEmail,
    privateKey,
    configured: Boolean(projectId && clientEmail && privateKey),
  };
}

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function getGoogleAccessToken(clientEmail, privateKey) {
  if (cachedAccessToken && Date.now() < cachedTokenExpiry - 60000) {
    return cachedAccessToken;
  }

  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: clientEmail,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  );

  const unsignedJwt = `${header}.${claim}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(unsignedJwt);
  signer.end();
  const signature = base64UrlEncode(signer.sign(privateKey));
  const assertion = `${unsignedJwt}.${signature}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  const payload = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !payload.access_token) {
    throw new Error(payload.error_description || payload.error || "Unable to fetch Firebase OAuth token");
  }

  cachedAccessToken = payload.access_token;
  cachedTokenExpiry = Date.now() + Number(payload.expires_in || 3600) * 1000;
  return cachedAccessToken;
}

function isFcmConfigured() {
  return getFcmConfig().configured;
}

async function sendPushToUser(userId, { title, body, link = "/", data = {} }) {
  const cfg = getFcmConfig();
  if (!cfg.configured) {
    return { sent: 0, skipped: true, reason: "fcm_not_configured" };
  }

  try {
    const user = await User.findById(userId).select("fcmTokens").lean();
    const tokens = Array.isArray(user?.fcmTokens) ? user.fcmTokens.filter(Boolean) : [];
    if (tokens.length === 0) {
      return { sent: 0, skipped: true, reason: "no_device_tokens" };
    }

    const accessToken = await getGoogleAccessToken(cfg.clientEmail, cfg.privateKey);
    const endpoint = `https://fcm.googleapis.com/v1/projects/${cfg.projectId}/messages:send`;

    let sent = 0;
    const staleTokens = [];

    for (const token of tokens) {
      const fcmRes = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: {
            token,
            notification: {
              title: String(title || "Investor Ally"),
              body: String(body || ""),
            },
            webpush: {
              fcm_options: {
                link: link.startsWith("http")
                  ? link
                  : `${String(process.env.CLIENT_URL || "http://localhost:3000").split(",")[0].trim().replace(/\/+$/, "")}${link}`,
              },
            },
            data: Object.entries({ ...data, link }).reduce((acc, [k, v]) => {
              acc[k] = String(v ?? "");
              return acc;
            }, {}),
          },
        }),
      });

      if (fcmRes.ok) {
        sent += 1;
      } else {
        const errPayload = await fcmRes.json().catch(() => ({}));
        const code = errPayload?.error?.details?.[0]?.errorCode || errPayload?.error?.status || "";
        if (code === "UNREGISTERED" || code === "NOT_FOUND" || fcmRes.status === 404) {
          staleTokens.push(token);
        }
      }
    }

    if (staleTokens.length > 0) {
      await User.findByIdAndUpdate(userId, { $pull: { fcmTokens: { $in: staleTokens } } }).catch(() => {});
    }

    return { sent, skipped: false, total: tokens.length };
  } catch (err) {
    console.error("FCM push send failed:", err.message);
    return { sent: 0, skipped: true, reason: err.message };
  }
}

module.exports = {
  isFcmConfigured,
  sendPushToUser,
};
