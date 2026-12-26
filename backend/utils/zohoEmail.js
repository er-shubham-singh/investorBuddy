// Optional Zoho Email (ZeptoMail REST API) adapter — zero extra npm packages.
// Never throws or blocks existing in-app / SSE / Firebase FCM notifications.

const crypto = require("crypto");
const path = require("path");
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const EmailPreference = require("../models/EmailPreference");

const DEFAULT_PUBLIC_SITE_URL = "https://www.investorally.cv";
const DEFAULT_EMAIL_LOGO_URL =
  "https://res.cloudinary.com/da1ugn0cq/image/upload/f_png,w_360,q_auto/v1798262048/investors-buddy/brand/yneiy3np15h33ew5ezhy.png";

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

function detectEmailTone(title = "") {
  const t = String(title || "").toLowerCase();
  if (/payment|receipt|paid|waived|plan activated|course unlocked/.test(t)) {
    return {
      badge: "PAYMENT CONFIRMED",
      badgeBg: "#ecfdf5",
      badgeBorder: "#a7f3d0",
      badgeColor: "#065f46",
      ctaLabel: "View Receipt & Panel",
      icon: "&#10003;",
      boxBg: "#f6fbf8",
      boxBorder: "#d1fae5",
      trustLine: "Protected checkout &bull; Official transaction notification",
    };
  }
  if (/welcome|account created/.test(t)) {
    return {
      badge: "WELCOME TO INVESTOR ALLY",
      badgeBg: "#eef3e8",
      badgeBorder: "#cbd8bd",
      badgeColor: "#0a2e24",
      ctaLabel: "Open Your Dashboard",
      icon: "&#9733;",
      boxBg: "#f6f8f4",
      boxBorder: "#dce4c9",
      trustLine: "Your verified account is ready to explore",
      showQuickLinks: true,
    };
  }
  if (/is now live|approved/.test(t)) {
    return {
      badge: "APPROVED & LIVE",
      badgeBg: "#ecfdf5",
      badgeBorder: "#a7f3d0",
      badgeColor: "#065f46",
      ctaLabel: "View Live Listing",
      icon: "&#10003;",
      boxBg: "#f6fbf8",
      boxBorder: "#d1fae5",
      trustLine: "Verified by Investor Ally Review Team",
    };
  }
  if (/action needed|needs updates|rejected/.test(t)) {
    return {
      badge: "ACTION REQUESTED",
      badgeBg: "#fffbeb",
      badgeBorder: "#fde68a",
      badgeColor: "#92400e",
      ctaLabel: "Review & Update Project",
      icon: "!",
      boxBg: "#fffdf5",
      boxBorder: "#fef3c7",
      trustLine: "Please update the flagged details and resubmit",
    };
  }
  if (/project submitted|pending review/.test(t)) {
    return {
      badge: "SUBMISSION RECEIVED",
      badgeBg: "#eef3e8",
      badgeBorder: "#cbd8bd",
      badgeColor: "#0a2e24",
      ctaLabel: "Track Submission",
      icon: "&#9679;",
      boxBg: "#f6f8f4",
      boxBorder: "#dce4c9",
      trustLine: "Our review team checks submissions promptly",
    };
  }
  if (/seat confirmed|new event/.test(t)) {
    return {
      badge: "EVENT UPDATE",
      badgeBg: "#eff6ff",
      badgeBorder: "#bfdbfe",
      badgeColor: "#1e40af",
      ctaLabel: "View Event Details",
      icon: "&#9719;",
      boxBg: "#f8fbff",
      boxBorder: "#dbeafe",
      trustLine: "Community event hosted on Investor Ally",
    };
  }
  if (/new course/.test(t)) {
    return {
      badge: "NEW COURSE",
      badgeBg: "#eef3e8",
      badgeBorder: "#cbd8bd",
      badgeColor: "#0a2e24",
      ctaLabel: "Explore Course & Syllabus PDF",
      icon: "&#9658;",
      boxBg: "#f6f8f4",
      boxBorder: "#dce4c9",
      trustLine: "Free downloadable PDF syllabus included",
    };
  }
  if (/meeting|reminder/.test(t)) {
    return {
      badge: "MEETING REMINDER",
      badgeBg: "#eff6ff",
      badgeBorder: "#bfdbfe",
      badgeColor: "#1e40af",
      ctaLabel: "Open Meeting Panel",
      icon: "&#9200;",
      boxBg: "#f8fbff",
      boxBorder: "#dbeafe",
      trustLine: "Scheduled 1-on-1 session via Investor Ally",
    };
  }
  if (/new message/.test(t)) {
    return {
      badge: "DIRECT MESSAGE",
      badgeBg: "#eef3e8",
      badgeBorder: "#cbd8bd",
      badgeColor: "#0a2e24",
      ctaLabel: "Reply on Investor Ally",
      icon: "&#9993;",
      boxBg: "#f8faf9",
      boxBorder: "#e2e8e4",
      trustLine: "Private message delivered securely",
    };
  }
  return {
    badge: "NOTIFICATION",
    badgeBg: "#eef3e8",
    badgeBorder: "#cbd8bd",
    badgeColor: "#0a2e24",
    ctaLabel: "Open Investor Ally",
    icon: "&#9679;",
    boxBg: "#f8faf9",
    boxBorder: "#e2e8e4",
    trustLine: "Official update from Investor Ally",
  };
}

function buildEmailShell({ preheader, badge, badgeBg, badgeBorder, badgeColor, icon, title, innerHtml, ctaLabel, ctaUrl, trustLine, unsubscribeUrl }) {
  const siteUrl = getPublicSiteUrl();
  const safeSite = escapeHtml(siteUrl);
  const logoUrl = String(process.env.EMAIL_LOGO_URL || "").trim() || DEFAULT_EMAIL_LOGO_URL;
  const safeUnsubUrl = escapeHtml(unsubscribeUrl || `${siteUrl}/unsubscribe`);
  const safePreheader = escapeHtml(String(preheader || title || "").slice(0, 140));

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0; padding:0; background-color:#f2f5f0; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif; color:#0f172a; -webkit-font-smoothing:antialiased;">
  <!-- Hidden Inbox Preheader -->
  <div style="display:none; max-height:0; overflow:hidden; opacity:0; color:transparent;">
    ${safePreheader}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  </div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f2f5f0; padding:32px 12px;">
    <tr>
      <td align="center">
        <!-- Main Card -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px; background-color:#ffffff; border:1px solid #dde4d9; border-radius:16px; overflow:hidden; box-shadow:0 8px 30px rgba(10,46,36,0.06);">
          <!-- Top Brand Accent Strip -->
          <tr>
            <td style="height:5px; background:linear-gradient(90deg,#041e3a 0%,#0a2e24 45%,#15803d 100%); font-size:0; line-height:0;">&nbsp;</td>
          </tr>

          <!-- Clean Header With Official Logo -->
          <tr>
            <td style="padding:24px 32px 18px; border-bottom:1px solid #eef2ec; background-color:#ffffff;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="left" valign="middle">
                    <a href="${safeSite}" style="text-decoration:none; display:inline-block;">
                      <img src="${escapeHtml(logoUrl)}" alt="Investor Ally" height="36" style="display:block; height:36px; width:auto; border:0; outline:none;" />
                    </a>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block; background-color:${badgeBg}; border:1px solid ${badgeBorder}; color:${badgeColor}; font-size:10px; font-weight:700; letter-spacing:0.08em; text-transform:uppercase; padding:5px 11px; border-radius:999px; white-space:nowrap;">
                      ${icon}&nbsp; ${escapeHtml(badge)}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding:32px 32px 24px;">
              <h1 style="margin:0; font-size:22px; line-height:1.3; font-weight:700; letter-spacing:-0.015em; color:#0a2e24;">
                ${escapeHtml(title)}
              </h1>

              ${innerHtml}

              ${ctaUrl ? `
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-top:26px;">
                <tr>
                  <td align="center" style="border-radius:10px; background-color:#0a2e24;">
                    <a href="${escapeHtml(ctaUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block; padding:13px 28px; font-size:14px; font-weight:700; color:#ffffff; text-decoration:none; border-radius:10px; letter-spacing:0.01em;">
                      ${escapeHtml(ctaLabel || "Open Investor Ally")} &rarr;
                    </a>
                  </td>
                </tr>
              </table>` : ""}

              ${trustLine ? `
              <p style="margin:22px 0 0; font-size:12px; color:#5b6d64; line-height:1.5;">
                &#128274; ${trustLine}
              </p>` : ""}
            </td>
          </tr>

          <!-- Trust Footer -->
          <tr>
            <td style="background-color:#f6f8f4; border-top:1px solid #e3e9de; padding:22px 32px; font-size:11.5px; line-height:1.65; color:#5c6b64;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="padding-bottom:8px;">
                    <strong style="color:#0a2e24;">Investor Ally</strong> &middot; Verified Venture Discovery, Funding &amp; Advisory Platform
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom:10px;">
                    <a href="${safeSite}" style="color:#0f5132; text-decoration:none; font-weight:600;">www.investorally.cv</a>
                    &nbsp;&bull;&nbsp;
                    <a href="${safeSite}/contact" style="color:#5c6b64; text-decoration:none;">Help &amp; Support</a>
                    &nbsp;&bull;&nbsp;
                    <a href="${safeSite}/privacy" style="color:#5c6b64; text-decoration:none;">Privacy Policy</a>
                    &nbsp;&bull;&nbsp;
                    <a href="${safeSite}/terms" style="color:#5c6b64; text-decoration:none;">Terms</a>
                  </td>
                </tr>
                <tr>
                  <td style="font-size:11px; color:#77857e;">
                    You received this message regarding your activity or outreach on Investor Ally. Please do not reply directly to this automated address.
                    <br />
                    Don&apos;t want to receive these emails?
                    <a href="${safeUnsubUrl}" style="color:#0a2e24; text-decoration:underline; font-weight:600;">Unsubscribe here</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>

        <p style="margin:14px 0 0; font-size:10.5px; color:#86948c; text-align:center;">
          &copy; ${new Date().getFullYear()} Investor Ally. All rights reserved.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function renderEmailHtml({ title, message, link, unsubscribeUrl }) {
  const tone = detectEmailTone(title);
  const ctaUrl = buildAbsoluteLink(link);
  const siteUrl = getPublicSiteUrl();
  const safeMsg = escapeHtml(message).replace(/\n/g, "<br />");

  const quickLinksHtml = tone.showQuickLinks
    ? `
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:20px; border:1px solid #e2e8e0; border-radius:12px; overflow:hidden; background-color:#fafcf9;">
        <tr>
          <td width="33.33%" align="center" style="padding:14px 8px; border-right:1px solid #e2e8e0;">
            <a href="${escapeHtml(siteUrl)}/startups" style="text-decoration:none; color:#0a2e24; font-size:12px; font-weight:700;">Startups &rarr;</a>
          </td>
          <td width="33.33%" align="center" style="padding:14px 8px; border-right:1px solid #e2e8e0;">
            <a href="${escapeHtml(siteUrl)}/investors" style="text-decoration:none; color:#0a2e24; font-size:12px; font-weight:700;">Investors &rarr;</a>
          </td>
          <td width="33.33%" align="center" style="padding:14px 8px;">
            <a href="${escapeHtml(siteUrl)}/courses" style="text-decoration:none; color:#0a2e24; font-size:12px; font-weight:700;">Courses &rarr;</a>
          </td>
        </tr>
      </table>`
    : "";

  const innerHtml = `
    <div style="margin-top:18px; padding:18px 20px; background-color:${tone.boxBg}; border:1px solid ${tone.boxBorder}; border-radius:12px; font-size:14px; line-height:1.7; color:#2b3a34;">
      ${safeMsg}
    </div>
    ${quickLinksHtml}
  `;

  return buildEmailShell({
    preheader: message,
    badge: tone.badge,
    badgeBg: tone.badgeBg,
    badgeBorder: tone.badgeBorder,
    badgeColor: tone.badgeColor,
    icon: tone.icon,
    title,
    innerHtml,
    ctaLabel: tone.ctaLabel,
    ctaUrl,
    trustLine: tone.trustLine,
    unsubscribeUrl,
  });
}

function renderVerificationEmailHtml({ name, code, verifyUrl, unsubscribeUrl }) {
  const safeName = escapeHtml(name || "there");
  const safeCode = escapeHtml(code);
  const safeUrl = buildAbsoluteLink(verifyUrl);

  const innerHtml = `
    <p style="margin:14px 0 0; font-size:14.5px; line-height:1.65; color:#3b4b44;">
      Hi <strong style="color:#0a2e24;">${safeName}</strong>, please confirm your email address using the one-time 6-digit verification code below or click the button to verify instantly.
    </p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0; background-color:#f6f8f4; border:1.5px dashed #9fb49c; border-radius:14px;">
      <tr>
        <td align="center" style="padding:22px 16px;">
          <div style="font-size:10.5px; font-weight:700; letter-spacing:0.14em; text-transform:uppercase; color:#4b6357; margin-bottom:8px;">
            One-Time Verification Code
          </div>
          <div style="font-size:34px; font-weight:800; letter-spacing:0.3em; color:#0a2e24; font-family:'Courier New',Courier,monospace; line-height:1.1;">
            ${safeCode}
          </div>
          <div style="margin-top:8px; font-size:11.5px; color:#64746c;">
            Expires in <strong>30 minutes</strong> &middot; Never share this code with anyone
          </div>
        </td>
      </tr>
    </table>

    <p style="margin:0; font-size:12.5px; line-height:1.6; color:#5c6b64;">
      If you did not create an Investor Ally account or request this verification, you can safely ignore this email &mdash; no changes will be made to your account.
    </p>
  `;

  return buildEmailShell({
    preheader: `Your Investor Ally verification code is ${code}. Valid for 30 minutes.`,
    badge: "SECURITY VERIFICATION",
    badgeBg: "#eef3e8",
    badgeBorder: "#cbd8bd",
    badgeColor: "#0a2e24",
    icon: "&#128274;",
    title: "Verify your email address",
    innerHtml,
    ctaLabel: "Verify Email Address",
    ctaUrl: safeUrl,
    trustLine: "Encrypted verification link &bull; Sent from verified Investor Ally domain",
    unsubscribeUrl,
  });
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
