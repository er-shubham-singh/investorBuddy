// Optional Zoho Email (ZeptoMail REST API) adapter — zero extra npm packages.
// Never throws or blocks existing in-app / SSE / Firebase FCM notifications.

const path = require("path");
const dotenv = require("dotenv");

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
  if (/^https?:\/\//i.test(safe)) return safe;
  const base = String(process.env.CLIENT_URL || "http://localhost:3000")
    .split(",")[0]
    .trim()
    .replace(/\/+$/, "");
  return `${base}${safe.startsWith("/") ? safe : `/${safe}`}`;
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderEmailHtml({ title, message, link }) {
  const ctaUrl = buildAbsoluteLink(link);
  return `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background:#f8fafc; padding:32px 16px;">
    <div style="max-width:560px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:20px; overflow:hidden;">
      <div style="height:5px; background:linear-gradient(90deg,#2563eb,#4f46e5,#10b981);"></div>
      <div style="padding:28px 28px 24px;">
        <p style="margin:0; font-size:11px; font-weight:700; letter-spacing:0.08em; text-transform:uppercase; color:#4f46e5;">
          Investor Ally
        </p>
        <h1 style="margin:10px 0 0; font-size:20px; line-height:1.3; color:#0f172a;">
          ${escapeHtml(title)}
        </h1>
        <p style="margin:12px 0 0; font-size:14px; line-height:1.65; color:#475569; white-space:pre-line;">
          ${escapeHtml(message)}
        </p>
        <div style="margin-top:24px;">
          <a href="${escapeHtml(ctaUrl)}" style="display:inline-block; background:#0f172a; color:#ffffff; text-decoration:none; font-size:13px; font-weight:600; padding:11px 22px; border-radius:10px;">
            Open Investor Ally →
          </a>
        </div>
      </div>
      <div style="border-top:1px solid #f1f5f9; background:#f8fafc; padding:14px 28px; font-size:11px; color:#94a3b8;">
        Sent via Investor Ally notifications · Please do not reply directly to this automated message.
      </div>
    </div>
  </div>`;
}

function renderVerificationEmailHtml({ name, code, verifyUrl }) {
  const safeName = escapeHtml(name || "there");
  const safeCode = escapeHtml(code);
  const safeUrl = escapeHtml(verifyUrl);
  return `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background:#f8fafc; padding:32px 16px;">
    <div style="max-width:560px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:20px; overflow:hidden;">
      <div style="height:5px; background:linear-gradient(90deg,#2563eb,#4f46e5,#10b981);"></div>
      <div style="padding:28px 28px 24px;">
        <p style="margin:0; font-size:11px; font-weight:700; letter-spacing:0.08em; text-transform:uppercase; color:#4f46e5;">
          Investor Ally · Email Verification
        </p>
        <h1 style="margin:10px 0 0; font-size:21px; line-height:1.3; color:#0f172a;">
          Verify your email address
        </h1>
        <p style="margin:12px 0 0; font-size:14px; line-height:1.65; color:#475569;">
          Hi ${safeName}, thanks for joining <strong>Investor Ally</strong>. Use the 6-digit verification code below or click the button to confirm your email address.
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
      <div style="border-top:1px solid #f1f5f9; background:#f8fafc; padding:14px 28px; font-size:11px; color:#94a3b8;">
        Sent via Investor Ally · Automated verification message
      </div>
    </div>
  </div>`;
}

async function sendZohoEmail({ to, toName = "", title, message, link = "/", htmlbody: customHtml = "" }) {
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

  const authHeader = cfg.apiKey.startsWith("Zoho-enczapikey ")
    ? cfg.apiKey
    : `Zoho-enczapikey ${cfg.apiKey}`;

  let sent = 0;
  let failed = 0;
  let lastError = "";
  const htmlbody = customHtml || renderEmailHtml({ title, message, link });

  for (const recipient of recipients) {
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
          subject: String(title || "Investor Ally Update"),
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
  return sendZohoEmail({
    to: { email, name },
    title: "Verify your email — Investor Ally",
    htmlbody: renderVerificationEmailHtml({ name, code, verifyUrl }),
  });
}

module.exports = {
  isZohoEmailConfigured,
  getZohoEmailConfig,
  sendZohoEmail,
  sendVerificationEmail,
  buildAbsoluteLink,
};
