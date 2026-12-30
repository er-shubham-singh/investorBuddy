const crypto = require("crypto");
const User = require("../models/User");
const PushSubscription = require("../models/PushSubscription");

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

function buildAbsoluteLink(link) {
  const safe = String(link || "/").trim() || "/";
  if (/^https?:\/\//i.test(safe)) return safe;
  const base = String(process.env.CLIENT_URL || "http://localhost:3000")
    .split(",")[0]
    .trim()
    .replace(/\/+$/, "");
  return `${base}${safe.startsWith("/") ? safe : `/${safe}`}`;
}

async function sendPushToTokens(tokens, { title, body, link = "/", data = {}, tag = "" }) {
  const cfg = getFcmConfig();
  if (!cfg.configured) {
    return { sent: 0, failed: 0, staleTokens: [], skipped: true, reason: "fcm_not_configured" };
  }

  const uniqueTokens = Array.from(new Set((tokens || []).filter(Boolean)));
  if (uniqueTokens.length === 0) {
    return { sent: 0, failed: 0, staleTokens: [], skipped: true, reason: "no_device_tokens" };
  }

  const accessToken = await getGoogleAccessToken(cfg.clientEmail, cfg.privateKey);
  const endpoint = `https://fcm.googleapis.com/v1/projects/${cfg.projectId}/messages:send`;
  const absoluteLink = buildAbsoluteLink(link);
  const notifTag = tag || `ia-alert-${Date.now()}`;
  const logoIconUrl =
    String(process.env.NOTIFICATION_ICON_URL || "").trim() ||
    "https://res.cloudinary.com/da1ugn0cq/image/upload/f_png,w_256,q_auto/v1798263203/investors-buddy/brand/zenm8erlk7xs8mpahgzs.png";

  let sent = 0;
  let failed = 0;
  let lastError = "";
  const staleTokens = [];

  for (const token of uniqueTokens) {
    try {
      const fcmRes = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: {
            token,
            // Native notification payload for React Native (Android & iOS) with real Investor Ally logo
            notification: {
              title: String(title || "Investor Ally"),
              body: String(body || ""),
              image: logoIconUrl,
            },
            android: {
              priority: "HIGH",
              ttl: "86400s",
              notification: {
                channel_id: "investor_ally_alerts",
                sound: "default",
                tag: notifTag,
                color: "#0a2e24",
                image: logoIconUrl,
                notification_priority: "PRIORITY_MAX",
                default_vibrate_timings: true,
              },
            },
            apns: {
              headers: {
                "apns-priority": "10",
              },
              payload: {
                aps: {
                  alert: {
                    title: String(title || "Investor Ally"),
                    body: String(body || ""),
                  },
                  sound: "default",
                  badge: 1,
                  "mutable-content": 1,
                },
              },
              fcm_options: {
                image: logoIconUrl,
              },
            },
            webpush: {
              headers: {
                Urgency: "high",
                TTL: "86400",
              },
              notification: {
                title: String(title || "Investor Ally"),
                body: String(body || ""),
                icon: logoIconUrl,
                badge: logoIconUrl,
                tag: notifTag,
                renotify: true,
                vibrate: [180, 90, 180],
              },
              fcm_options: {
                link: absoluteLink,
              },
            },
            data: Object.entries({
              ...data,
              title: String(title || "Investor Ally"),
              body: String(body || ""),
              link,
              icon: logoIconUrl,
              logo: logoIconUrl,
            }).reduce((acc, [k, v]) => {
              acc[k] = String(v ?? "");
              return acc;
            }, {}),
          },
        }),
      });

      if (fcmRes.ok) {
        sent += 1;
      } else {
        failed += 1;
        const errPayload = await fcmRes.json().catch(() => ({}));
        lastError =
          errPayload?.error?.message ||
          errPayload?.error?.status ||
          `HTTP ${fcmRes.status}`;
        const code = errPayload?.error?.details?.[0]?.errorCode || errPayload?.error?.status || "";
        if (code === "UNREGISTERED" || code === "NOT_FOUND" || fcmRes.status === 404) {
          staleTokens.push(token);
        }
      }
    } catch (err) {
      failed += 1;
      lastError = err?.message || "Network error sending FCM message";
    }
  }

  if (staleTokens.length > 0) {
    await Promise.all([
      PushSubscription.deleteMany({ token: { $in: staleTokens } }).catch(() => {}),
      User.updateMany(
        { fcmTokens: { $in: staleTokens } },
        { $pull: { fcmTokens: { $in: staleTokens } } },
      ).catch(() => {}),
    ]);
  }

  return { sent, failed, staleTokens, skipped: false, total: uniqueTokens.length, lastError };
}

async function sendPushToUser(userId, payload) {
  try {
    const [user, subs] = await Promise.all([
      User.findById(userId).select("fcmTokens").lean(),
      PushSubscription.find({ user: userId }).select("token").lean(),
    ]);
    const tokens = [
      ...(Array.isArray(user?.fcmTokens) ? user.fcmTokens : []),
      ...subs.map((s) => s.token),
    ];
    return await sendPushToTokens(tokens, payload);
  } catch (err) {
    console.error("FCM user push send failed:", err.message);
    return { sent: 0, skipped: true, reason: err.message };
  }
}

async function sendBroadcastPush({ audience = "all", userIds = [], title, body, link = "/", data = {} }) {
  const subQuery = {};
  const userQuery = { fcmTokens: { $exists: true, $ne: [] } };

  if (audience === "selected") {
    const validIds = Array.isArray(userIds) ? userIds.filter(Boolean) : [];
    if (validIds.length === 0) {
      return { sent: 0, failed: 0, staleTokens: [], skipped: true, reason: "no_selected_users" };
    }
    subQuery.user = { $in: validIds };
    userQuery._id = { $in: validIds };
  } else if (audience === "startup") {
    subQuery.audience = "user";
    userQuery.role = { $in: ["user", "founder", "cofounder"] };
  } else if (audience === "investor") {
    subQuery.audience = "investor";
    userQuery.role = "investor";
  } else if (["founder", "cofounder", "consultant", "client"].includes(audience)) {
    const roleUsers = await User.find({ status: "active", role: audience }).select("_id").lean();
    const roleUserIds = roleUsers.map((u) => u._id);
    if (roleUserIds.length === 0) {
      return { sent: 0, failed: 0, staleTokens: [], skipped: true, reason: "no_device_tokens" };
    }
    subQuery.user = { $in: roleUserIds };
    userQuery._id = { $in: roleUserIds };
  }

  const [subs, users] = await Promise.all([
    PushSubscription.find(subQuery).select("token").lean(),
    User.find(userQuery).select("fcmTokens").lean(),
  ]);

  const tokens = [
    ...subs.map((s) => s.token),
    ...users.flatMap((u) => (Array.isArray(u.fcmTokens) ? u.fcmTokens : [])),
  ];

  return sendPushToTokens(tokens, {
    title,
    body,
    link,
    data: { ...data, broadcast: "true", audience },
  });
}

module.exports = {
  isFcmConfigured,
  sendPushToTokens,
  sendPushToUser,
  sendBroadcastPush,
};
