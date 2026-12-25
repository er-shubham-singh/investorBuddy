// Optional Zoho Email (ZeptoMail REST API) adapter — zero extra npm packages.
// Never throws or blocks existing in-app / SSE / Firebase FCM notifications.

const crypto = require("crypto");
const path = require("path");
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const EmailPreference = require("../models/EmailPreference");

const DEFAULT_PUBLIC_SITE_URL = "https://www.investorally.cv";

function getPublicSiteUrl() {
  const explicit = String(process.env.PUBLIC_SITE_URL || "").trim().replace(/\/+$/, "");
  if (explicit && /^https?:\/\//i.test(explicit) && !/localhost|127\.0\.0\.1/i.test(explicit)) {
    return explicit;
  }
  const candidates = String(process.env.CLIENT_URL || "")
    .split(",")
    .map((u) => u.trim().replace(/\/+$/, ""))
    .filter(Boolean);
  const liveUrl = candidates.find((u) => /^https?:\/\//i.test(u) && !/localhost|127\.0\.0\.1/i.test(u));
  return liveUrl || DEFAULT_PUBLIC_SITE_URL;
}

function getUnsubscribeSecret() {
  return String(
    process.env.UNSUBSCRIBE_SECRET || process.env.JWT_SECRET || "ia-email-unsubscribe-secret",
  ).trim();
}

function createUnsubscribeToken(email) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  return crypto
    .createHmac("sha256", getUnsubscribeSecret())
    .update(`unsubscribe:${cleanEmail}`)
    .digest("hex")
    .slice(0, 32);
}

function verifyUnsubscribeToken(email, token) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanToken = String(token || "").trim();
  if (!cleanEmail || !cleanToken) return false;
  const expected = createUnsubscribeToken(cleanEmail);
  if (expected.length !== cleanToken.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(cleanToken));
}

function buildUnsubscribeUrl(email) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const token = createUnsubscribeToken(cleanEmail);
  return `${getPublicSiteUrl()}/unsubscribe?email=${encodeURIComponent(cleanEmail)}&token=${encodeURIComponent(token)}`;
}

function getZohoEmailConfig() {
  dotenv.config({ path: path.resolve(__dirname, "../.env"), override: true });
  const apiUrl = String(process.env.ZOHO_EMAIL_API_URL || "https://cpaas.zoho.in/v1.1/email").trim();
  const apiKey = String(process.env.ZOHO_EMAIL_API_KEY || "").trim();
  const fromEmail = String(process.env.ZOHO_EMAIL_FROM || "").trim();
  const fromName = String(process.env.ZOHO_EMAIL_FROM_NAME || "Investor Ally").trim();
  return {
    apiUrl,
    apiKey,
    fromEmail,
    fromName,
    configured: Boolean(apiUrl && apiKey && fromEmail),
  };
}

function isZohoEmailConfigured() {
  return getZohoEmailConfig().configured;
}

function buildAbsoluteLink(link) {
  const safe = String(link || "/").trim() || "/";
  const base = getPublicSiteUrl();
  if (/^https?:\/\//i.test(safe)) {
    // Always route live emails to www.investorally.cv instead of localhost or bare domain
    if (/^https?:\/\/localhost(:\d+)?/i.test(safe)) {
      return safe.replace(/^https?:\/\/localhost(:\d+)?/i, base);
    }
    if (/^https?:\/\/investorally\.cv(?=\/|$)/i.test(safe)) {
      return safe.replace(/^https?:\/\/investorally\.cv/i, DEFAULT_PUBLIC_SITE_URL);
    }
    return safe;
  }
  return `${base}${safe.startsWith("/") ? safe : `/${safe}`}`;
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderEmailHtml({ title, message, link, unsubscribeUrl }) {
  const ctaUrl = buildAbsoluteLink(link);
  const safeUnsubUrl = escapeHtml(unsubscribeUrl || `${getPublicSiteUrl()}/unsubscribe`);
  return `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background:#f8fafc; padding:32px 16px;">
    <div style="max-width:560px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:20px; overflow:hidden;">
      <div style="height:5px; background:linear-gradient(90deg,#15803d,#0f766e,#0d9488);"></div>
      <div style="padding:28px 28px 24px;">
        <h1 style="margin:0; font-size:20px; line-height:1.3; color:#0f172a;">
          ${escapeHtml(title)}
        </h1>
        <p style="margin:14px 0 0; font-size:14px; line-height:1.65; color:#475569; white-space:pre-line;">
          ${escapeHtml(message)}
        </p>
        <div style="margin-top:24px;">
          <a href="${escapeHtml(ctaUrl)}" style="display:inline-block; background:#0f172a; color:#ffffff; text-decoration:none; font-size:13px; font-weight:600; padding:11px 22px; border-radius:10px;">
            Open Investor Ally →
          </a>
        </div>
      </div>
      <div style="border-top:1px solid #f1f5f9; background:#f8fafc; padding:16px 28px; font-size:11px; color:#64748b; line-height:1.6;">
        <div>Please do not reply directly to this automated email. Visit <a href="${escapeHtml(getPublicSiteUrl())}" style="color:#0f766e; text-decoration:none;">www.investorally.cv</a>.</div>
        <div style="margin-top:6px;">
          Don&apos;t want to receive these emails?
          <a href="${safeUnsubUrl}" style="color:#0f172a; text-decoration:underline; font-weight:600;">Unsubscribe here</a>
        </div>
      </div>
    </div>
  </div>`;
}

function renderVerificationEmailHtml({ name, code, verifyUrl, unsubscribeUrl }) {
  const safeName = escapeHtml(name || "there");
  const safeCode = escapeHtml(code);
  const safeUrl = escapeHtml(buildAbsoluteLink(verifyUrl));
  const safeUnsubUrl = escapeHtml(unsubscribeUrl || `${getPublicSiteUrl()}/unsubscribe`);
  return `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background:#f8fafc; padding:32px 16px;">
    <div style="max-width:560px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:20px; overflow:hidden;">
      <div style="height:5px; background:linear-gradient(90deg,#15803d,#0f766e,#0d9488);"></div>
      <div style="padding:28px 28px 24px;">
        <h1 style="margin:0; font-size:21px; line-height:1.3; color:#0f172a;">
          Verify your email address
        </h1>
        <p style="margin:12px 0 0; font-size:14px; line-height:1.65; color:#475569;">
          Hi ${safeName}, use the 6-digit verification code below or click the button to confirm your email address.
        </p>
        <div style="margin:22px 0; text-align:center; background:#f8fafc; border:1px dashed #cbd5e1; border-radius:14px; padding:18px;">
          <p style="margin:0 0 6px; font-size:11px; font-weight:600; letter-spacing:0.08em; text-transform:uppercase; color:#64748b;">
            Verification Code
          </p>
          <p style="margin:0; font-size:32px; font-weight:800; letter-spacing:0.28em; color:#0f172a; font-family:'Courier New', monospace;">
            ${safeCode}
          </p>
        </div>
        <div style="text-align:center;">
          <a href="${safeUrl}" style="display:inline-block; background:#0f172a; color:#ffffff; text-decoration:none; font-size:13px; font-weight:600; padding:12px 26px; border-radius:10px;">
            Verify Email Address →
          </a>
        </div>
        <p style="margin:20px 0 0; font-size:12px; color:#64748b; line-height:1.5;">
          This code and link expire in <strong>30 minutes</strong>. If you didn&apos;t create an account or request this verification, you can safely ignore this email.
        </p>
      </div>
      <div style="border-top:1px solid #f1f5f9; background:#f8fafc; padding:16px 28px; font-size:11px; color:#64748b; line-height:1.6;">
        <div>Automated verification email · <a href="${escapeHtml(getPublicSiteUrl())}" style="color:#0f766e; text-decoration:none;">www.investorally.cv</a></div>
        <div style="margin-top:6px;">
          Don&apos;t want to receive emails from us?
          <a href="${safeUnsubUrl}" style="color:#0f172a; text-decoration:underline; font-weight:600;">Unsubscribe here</a>
        </div>
      </div>
    </div>
  </div>`;
}

async function sendZohoEmail({
  to,
  toName = "",
  title,
  message,
  link = "/",
  htmlbody: customHtml = "",
  ignoreUnsubscribe = false,
}) {
  const cfg = getZohoEmailConfig();
  if (!cfg.configured) {
    return { sent: 0, failed: 0, skipped: true, reason: "zoho_email_not_configured" };
  }

  const seen = new Set();
  const recipients = (Array.isArray(to) ? to : [to])
    .map((entry) =>
      typeof entry === "string"
        ? { email: entry.trim().toLowerCase(), name: toName || "" }
        : { email: String(entry?.email || "").trim().toLowerCase(), name: String(entry?.name || "").trim() },
    )
    .filter((r) => {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) return false;
      if (seen.has(r.email)) return false;
      seen.add(r.email);
      return true;
    });

  if (recipients.length === 0) {
    return { sent: 0, failed: 0, skipped: true, reason: "no_valid_emails" };
  }

  let blockedEmails = new Set();
  if (!ignoreUnsubscribe && mongoose.connection.readyState === 1) {
    try {
      const prefs = await EmailPreference.find({
        email: { $in: recipients.map((r) => r.email) },
        unsubscribed: true,
      })
        .select("email")
        .lean();
      blockedEmails = new Set(prefs.map((p) => String(p.email).toLowerCase()));
    } catch {
      // Never block sending if preference lookup transiently fails
    }
  }

  const activeRecipients = recipients.filter((r) => !blockedEmails.has(r.email));
  if (activeRecipients.length === 0) {
    return { sent: 0, failed: 0, skipped: true, reason: "recipient_unsubscribed" };
  }

  const authHeader = cfg.apiKey.startsWith("Zoho-enczapikey ")
    ? cfg.apiKey
    : `Zoho-enczapikey ${cfg.apiKey}`;

  let sent = 0;
  let failed = 0;
  let lastError = "";
  const cleanSubject = String(title || "Update")
    .replace(/\s*[×*]\s*Investor Ally\s*$/i, "")
    .trim();

  for (const recipient of activeRecipients) {
    const unsubscribeUrl = buildUnsubscribeUrl(recipient.email);
    const htmlbody = customHtml
      ? customHtml.replace(/__UNSUBSCRIBE_URL__/g, escapeHtml(unsubscribeUrl))
      : renderEmailHtml({ title: cleanSubject, message, link, unsubscribeUrl });

    try {
      const res = await fetch(cfg.apiUrl, {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          from: { address: cfg.fromEmail, name: cfg.fromName },
          to: [
            {
              email_address: {
                address: recipient.email,
                name: recipient.name || recipient.email,
              },
            },
          ],
          subject: cleanSubject || "Update",
          htmlbody,
        }),
      });
      if (res.ok) {
        sent += 1;
      } else {
        failed += 1;
        const body = await res.json().catch(() => ({}));
        lastError = body?.error?.details?.[0]?.message || body?.message || `HTTP ${res.status}`;
      }
    } catch (err) {
      failed += 1;
      lastError = err?.message || "Network error sending Zoho email";
    }
  }

  return { sent, failed, skipped: false, lastError };
}

async function sendVerificationEmail({ email, name = "", code, verifyUrl }) {
  const unsubscribeUrl = buildUnsubscribeUrl(email);
  return sendZohoEmail({
    to: { email, name },
    title: "Verify your email address",
    htmlbody: renderVerificationEmailHtml({ name, code, verifyUrl, unsubscribeUrl }),
    ignoreUnsubscribe: true,
  });
}

module.exports = {
  DEFAULT_PUBLIC_SITE_URL,
  getPublicSiteUrl,
  isZohoEmailConfigured,
  getZohoEmailConfig,
  sendZohoEmail,
  sendVerificationEmail,
  buildAbsoluteLink,
  createUnsubscribeToken,
  verifyUnsubscribeToken,
  buildUnsubscribeUrl,
};
