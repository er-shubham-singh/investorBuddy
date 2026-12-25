// Optional Zoho WhatsApp Business adapter — zero extra npm packages.
// Never throws or blocks existing in-app / SSE / Firebase FCM notifications.

const path = require("path");
const dotenv = require("dotenv");

function getZohoWhatsappConfig() {
  dotenv.config({ path: path.resolve(__dirname, "../.env"), override: true });
  const apiUrl = String(process.env.ZOHO_WHATSAPP_API_URL || "").trim();
  const apiKey = String(process.env.ZOHO_WHATSAPP_API_KEY || "").trim();
  const fromNumber = String(process.env.ZOHO_WHATSAPP_FROM || "").trim();
  const templateName = String(process.env.ZOHO_WHATSAPP_TEMPLATE_NAME || "").trim();
  const authHeaderName = String(process.env.ZOHO_WHATSAPP_AUTH_HEADER || "Authorization").trim();
  const authPrefix = String(process.env.ZOHO_WHATSAPP_AUTH_PREFIX || "Zoho-oauthtoken").trim();
  return {
    apiUrl,
    apiKey,
    fromNumber,
    templateName,
    authHeaderName,
    authPrefix,
    configured: Boolean(apiUrl && apiKey),
  };
}

function isZohoWhatsappConfigured() {
  return getZohoWhatsappConfig().configured;
}

function normalizeWhatsappNumber(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `91${digits}`; // default India country code for 10-digit numbers
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return "";
}

function buildAbsoluteLink(link) {
  const safe = String(link || "/").trim() || "/";
  const liveFallback = "https://www.investorally.cv";
  const candidates = String(process.env.PUBLIC_SITE_URL || process.env.CLIENT_URL || "")
    .split(",")
    .map((u) => u.trim().replace(/\/+$/, ""))
    .filter(Boolean);
  const base =
    candidates.find((u) => /^https?:\/\//i.test(u) && !/localhost|127\.0\.0\.1/i.test(u)) ||
    liveFallback;
  if (/^https?:\/\//i.test(safe)) {
    if (/^https?:\/\/localhost(:\d+)?/i.test(safe)) {
      return safe.replace(/^https?:\/\/localhost(:\d+)?/i, base);
    }
    if (/^https?:\/\/investorally\.cv(?=\/|$)/i.test(safe)) {
      return safe.replace(/^https?:\/\/investorally\.cv/i, liveFallback);
    }
    return safe;
  }
  return `${base}${safe.startsWith("/") ? safe : `/${safe}`}`;
}

async function sendZohoWhatsapp({ to, title, message, link = "/" }) {
  const cfg = getZohoWhatsappConfig();
  if (!cfg.configured) {
    return { sent: 0, failed: 0, skipped: true, reason: "zoho_whatsapp_not_configured" };
  }

  const numbers = Array.from(
    new Set(
      (Array.isArray(to) ? to : [to])
        .map((n) => normalizeWhatsappNumber(typeof n === "string" ? n : n?.phone))
        .filter(Boolean),
    ),
  );

  if (numbers.length === 0) {
    return { sent: 0, failed: 0, skipped: true, reason: "no_valid_phone_numbers" };
  }

  const fullText = `*${String(title || "Investor Ally")}*\n${String(message || "")}\n\nOpen: ${buildAbsoluteLink(link)}`;
  const authValue = cfg.authPrefix ? `${cfg.authPrefix} ${cfg.apiKey}` : cfg.apiKey;

  let sent = 0;
  let failed = 0;
  let lastError = "";

  for (const recipient of numbers) {
    try {
      const payload = cfg.templateName
        ? {
            from: cfg.fromNumber || undefined,
            to: recipient,
            type: "template",
            template: {
              name: cfg.templateName,
              language: { code: "en" },
              components: [
                {
                  type: "body",
                  parameters: [
                    { type: "text", text: String(title || "Investor Ally") },
                    { type: "text", text: String(message || "") },
                  ],
                },
              ],
            },
          }
        : {
            from: cfg.fromNumber || undefined,
            to: recipient,
            type: "text",
            text: { body: fullText },
          };

      const res = await fetch(cfg.apiUrl, {
        method: "POST",
        headers: {
          [cfg.authHeaderName]: authValue,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        sent += 1;
      } else {
        failed += 1;
        const body = await res.json().catch(() => ({}));
        lastError = body?.error?.message || body?.message || `HTTP ${res.status}`;
      }
    } catch (err) {
      failed += 1;
      lastError = err?.message || "Network error sending WhatsApp message";
    }
  }

  return { sent, failed, skipped: false, lastError };
}

module.exports = {
  isZohoWhatsappConfigured,
  getZohoWhatsappConfig,
  normalizeWhatsappNumber,
  sendZohoWhatsapp,
};
