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
const EMAIL_HERO_ICONS = {
  book: "https://res.cloudinary.com/da1ugn0cq/image/upload/f_png,w_180,q_auto/v1798263204/investors-buddy/brand/gu15aopnfnay6u13dmeb.png",
  calendar: "https://res.cloudinary.com/da1ugn0cq/image/upload/f_png,w_180,q_auto/v1798263204/investors-buddy/brand/r92xdvjjjs0pwz7e0tgd.png",
  shield: "https://res.cloudinary.com/da1ugn0cq/image/upload/f_png,w_180,q_auto/v1798263205/investors-buddy/brand/kdcjcb4du5cfu6xc5t03.png",
  mail: "https://res.cloudinary.com/da1ugn0cq/image/upload/f_png,w_180,q_auto/v1798263206/investors-buddy/brand/eghzapb0hx32jgnpu5tw.png",
};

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
  if (/new event/.test(t)) {
    return { badge: "Event", heroTitle: "Events and courses", heroIcon: EMAIL_HERO_ICONS.book, ctaLabel: "Reserve a seat" };
  }
  if (/seat confirmed|event/.test(t)) {
    return { badge: "Confirmed", heroTitle: "Events and courses", heroIcon: EMAIL_HERO_ICONS.book, ctaLabel: "View event" };
  }
  if (/course unlocked/.test(t)) {
    return { badge: "Course", heroTitle: "Events and courses", heroIcon: EMAIL_HERO_ICONS.book, ctaLabel: "Start learning" };
  }
  if (/enrolled/.test(t)) {
    return { badge: "Course", heroTitle: "Events and courses", heroIcon: EMAIL_HERO_ICONS.book, ctaLabel: "Open course" };
  }
  if (/new course/.test(t)) {
    return { badge: "New course", heroTitle: "Events and courses", heroIcon: EMAIL_HERO_ICONS.book, ctaLabel: "View course" };
  }
  if (/booking confirmed/.test(t)) {
    return { badge: "Confirmed", heroTitle: "Consultations", heroIcon: EMAIL_HERO_ICONS.calendar, ctaLabel: "View booking" };
  }
  if (/new booking/.test(t)) {
    return { badge: "New booking", heroTitle: "Consultations", heroIcon: EMAIL_HERO_ICONS.calendar, ctaLabel: "View booking" };
  }
  if (/paid.*booking/.test(t)) {
    return { badge: "Paid", heroTitle: "Consultations", heroIcon: EMAIL_HERO_ICONS.calendar, ctaLabel: "View booking" };
  }
  if (/link ready|join now/.test(t)) {
    return { badge: "Join now", heroTitle: "Consultations", heroIcon: EMAIL_HERO_ICONS.calendar, ctaLabel: "Join meeting" };
  }
  if (/starts in|reminder/.test(t)) {
    return { badge: "Reminder", heroTitle: "Consultations", heroIcon: EMAIL_HERO_ICONS.calendar, ctaLabel: "Open meeting" };
  }
  if (/link updated/.test(t)) {
    return { badge: "Updated", heroTitle: "Consultations", heroIcon: EMAIL_HERO_ICONS.calendar, ctaLabel: "Open new link" };
  }
  if (/payment|receipt|paid|waived|plan activated/.test(t)) {
    return { badge: "Paid", heroTitle: "Payments & billing", heroIcon: EMAIL_HERO_ICONS.shield, ctaLabel: "View receipt" };
  }
  if (/welcome|account created/.test(t)) {
    return { badge: "Welcome", heroTitle: "Welcome aboard", heroIcon: EMAIL_HERO_ICONS.mail, ctaLabel: "Open dashboard" };
  }
  if (/is now live|approved/.test(t)) {
    return { badge: "Approved", heroTitle: "Project review", heroIcon: EMAIL_HERO_ICONS.shield, ctaLabel: "View live listing" };
  }
  if (/action needed|needs updates|rejected/.test(t)) {
    return { badge: "Action needed", heroTitle: "Project review", heroIcon: EMAIL_HERO_ICONS.shield, ctaLabel: "Update project" };
  }
  if (/project submitted|pending review/.test(t)) {
    return { badge: "Submitted", heroTitle: "Project review", heroIcon: EMAIL_HERO_ICONS.shield, ctaLabel: "Track submission" };
  }
  if (/new message/.test(t)) {
    return { badge: "Message", heroTitle: "Messages", heroIcon: EMAIL_HERO_ICONS.mail, ctaLabel: "Reply now" };
  }
  return { badge: "Update", heroTitle: "Investor Ally", heroIcon: EMAIL_HERO_ICONS.mail, ctaLabel: "Open Investor Ally" };
}

function buildEmailShell({ preheader, badge, title, innerHtml, ctaLabel, ctaUrl, unsubscribeUrl }) {
  const siteUrl = getPublicSiteUrl();
  const safeSite = escapeHtml(siteUrl);
  const logoUrl = String(process.env.EMAIL_LOGO_URL || "").trim() || DEFAULT_EMAIL_LOGO_URL;
  const safeUnsubUrl = escapeHtml(unsubscribeUrl || `${siteUrl}/unsubscribe`);
  const safePreheader = escapeHtml(String(preheader || title || "").slice(0, 140));
  const safeCta = ctaUrl ? escapeHtml(ctaUrl) : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0; padding:0; background-color:#f4f6f4; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif; color:#1e293b; -webkit-font-smoothing:antialiased;">
  <div style="display:none; max-height:0; overflow:hidden; opacity:0; color:transparent;">
    ${safePreheader}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  </div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f4f6f4; padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px; background-color:#ffffff; border:1px solid #e2e8e3; border-radius:8px; overflow:hidden;">
          <!-- Thin Authoritative Brand Accent -->
          <tr>
            <td style="height:3px; background-color:#0a2e24; font-size:0; line-height:0;">&nbsp;</td>
          </tr>

          <!-- Standard Minimal Header -->
          <tr>
            <td style="padding:20px 32px; border-bottom:1px solid #eaeeea; background-color:#ffffff;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="left" valign="middle">
                    <a href="${safeSite}" style="text-decoration:none; display:inline-block; font-size:18px; font-weight:700; letter-spacing:-0.02em; color:#0a2e24;">
                      Investor Ally
                    </a>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block; font-size:11px; font-weight:600; letter-spacing:0.06em; text-transform:uppercase; color:#0a2e24; background-color:#f2f6f0; border:1px solid #d5e0cf; padding:4px 10px; border-radius:4px; white-space:nowrap;">
                      ${escapeHtml(badge)}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding:32px 32px 28px; background-color:#ffffff;">
              <h1 style="margin:0; font-size:20px; line-height:1.35; font-weight:700; color:#0f172a; letter-spacing:-0.01em;">
                ${escapeHtml(title)}
              </h1>

              ${innerHtml}

              ${safeCta ? `
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-top:24px;">
                <tr>
                  <td align="center" style="border-radius:6px; background-color:#0a2e24;">
                    <a href="${safeCta}" target="_blank" rel="noopener noreferrer" style="display:inline-block; padding:12px 24px; font-size:14px; font-weight:600; color:#ffffff; text-decoration:none; border-radius:6px;">
                      ${escapeHtml(ctaLabel || "Open Investor Ally")}
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:18px 0 0; font-size:12px; line-height:1.55; color:#64748b; word-break:break-all;">
                If the button above doesn&apos;t work, copy and paste this link into your browser:<br />
                <a href="${safeCta}" style="color:#0a2e24; text-decoration:underline;">${safeCta}</a>
              </p>` : ""}

              <p style="margin:26px 0 0; padding-top:20px; border-top:1px solid #eef1ee; font-size:13.5px; line-height:1.6; color:#475569;">
                Best regards,<br />
                <strong style="color:#0f172a;">The Investor Ally Team</strong>
              </p>
            </td>
          </tr>

          <!-- Standard Enterprise Footer -->
          <tr>
            <td style="background-color:#f8faf8; border-top:1px solid #eaeeea; padding:20px 32px; font-size:11.5px; line-height:1.65; color:#64748b;">
              <div style="font-weight:600; color:#334155;">Investor Ally</div>
              <div style="margin-top:2px;">Verified venture discovery, funding &amp; advisory platform</div>
              <div style="margin-top:8px;">
                <a href="${safeSite}" style="color:#0a2e24; text-decoration:none; font-weight:600;">www.investorally.cv</a>
                &nbsp;&middot;&nbsp;
                <a href="${safeSite}/contact" style="color:#64748b; text-decoration:none;">Support</a>
                &nbsp;&middot;&nbsp;
                <a href="${safeSite}/privacy" style="color:#64748b; text-decoration:none;">Privacy Policy</a>
                &nbsp;&middot;&nbsp;
                <a href="${safeSite}/terms" style="color:#64748b; text-decoration:none;">Terms</a>
              </div>
              <div style="margin-top:10px; font-size:11px; color:#8492a6;">
                You are receiving this email because of your account or activity on Investor Ally. Please do not reply directly to this automated email.
                <br />
                <a href="${safeUnsubUrl}" style="color:#475569; text-decoration:underline;">Unsubscribe</a> from email notifications.
              </div>
            </td>
          </tr>
        </table>

        <p style="margin:14px 0 0; font-size:11px; color:#94a3b8; text-align:center;">
          &copy; ${new Date().getFullYear()} Investor Ally. All rights reserved.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function splitMessageAndDetails(rawMessage) {
  const lines = String(rawMessage || "").split(/\r?\n/);
  const textLines = [];
  const rows = [];
  for (const line of lines) {
    const trimmed = line.trim();
    const kv = trimmed.match(/^([A-Za-z0-9 &\/-]{2,24}):\s+(.+)$/);
    if (kv && !/^https?:$/i.test(kv[1])) {
      rows.push({ label: kv[1].trim(), value: kv[2].trim() });
    } else {
      textLines.push(line);
    }
  }
  return {
    introText: textLines.join("\n").replace(/\n{3,}/g, "\n\n").trim(),
    rows,
  };
}

function renderEmailHtml({ title, message, link, unsubscribeUrl }) {
  const tone = detectEmailTone(title);
  const ctaUrl = buildAbsoluteLink(link);
  const { introText, rows } = splitMessageAndDetails(message);

  const introHtml = introText
    ? `<p style="margin:14px 0 0; font-size:15px; line-height:1.65; color:#334155; white-space:pre-line;">${escapeHtml(introText)}</p>`
    : "";

  const rowsHtml = rows.length > 0
    ? `
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:20px; background-color:#fafbfa; border:1px solid #e6eae6; border-radius:6px; border-collapse:separate;">
        ${rows
          .map(
            (r, idx) => `
          <tr>
            <td style="padding:11px 16px; font-size:13px; color:#64748b; ${idx > 0 ? "border-top:1px solid #e6eae6;" : ""}">${escapeHtml(r.label)}</td>
            <td align="right" style="padding:11px 16px; font-size:13px; font-weight:600; color:#0f172a; ${idx > 0 ? "border-top:1px solid #e6eae6;" : ""}">${escapeHtml(r.value)}</td>
          </tr>`,
          )
          .join("")}
      </table>`
    : "";

  return buildEmailShell({
    preheader: introText || message,
    badge: tone.badge,
    title,
    innerHtml: `${introHtml}${rowsHtml}`,
    ctaLabel: tone.ctaLabel,
    ctaUrl,
    unsubscribeUrl,
  });
}

function renderVerificationEmailHtml({ name, code, verifyUrl, unsubscribeUrl }) {
  const safeName = escapeHtml(name || "there");
  const safeCode = escapeHtml(code);
  const safeUrl = buildAbsoluteLink(verifyUrl);

  const innerHtml = `
    <p style="margin:14px 0 0; font-size:15px; line-height:1.65; color:#334155;">
      Hi <strong style="color:#0f172a;">${safeName}</strong>, please enter the verification code below or click the button to confirm your email address.
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:22px; background-color:#fafbfa; border:1px solid #dce2dc; border-radius:6px;">
      <tr>
        <td align="center" style="padding:20px 16px;">
          <div style="font-size:11px; font-weight:600; letter-spacing:0.1em; text-transform:uppercase; color:#64748b;">Verification code</div>
          <div style="margin-top:8px; font-size:30px; font-weight:700; letter-spacing:0.26em; color:#0a2e24; font-family:'Courier New',Courier,monospace;">${safeCode}</div>
          <div style="margin-top:8px; font-size:12px; color:#64748b;">This code expires in 30 minutes. Never share it with anyone.</div>
        </td>
      </tr>
    </table>
    <p style="margin:16px 0 0; font-size:13px; line-height:1.55; color:#64748b;">
      If you didn&apos;t request this verification, you can safely ignore this email.
    </p>
  `;

  return buildEmailShell({
    preheader: `Your verification code is ${code}. Expires in 30 minutes.`,
    badge: "Security",
    title: "Verify your email address",
    innerHtml,
    ctaLabel: "Verify email address",
    ctaUrl: safeUrl,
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
    const textbody = `${cleanSubject}\n\n${String(message || "").trim()}\n\nOpen: ${buildAbsoluteLink(link)}\n\n--\nInvestor Ally · www.investorally.cv\nUnsubscribe: ${unsubscribeUrl}`;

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
          textbody,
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

function renderRegistrationOtpEmailHtml({ code, roleLabel = "Investor Ally", unsubscribeUrl }) {
  const safeCode = escapeHtml(code);
  const safeRole = escapeHtml(roleLabel);

  const innerHtml = `
    <p style="margin:14px 0 0; font-size:15px; line-height:1.65; color:#334155;">
      Welcome to <strong style="color:#0f172a;">Investor Ally</strong>! Enter the 6-digit OTP below to verify your email and finish creating your <strong style="color:#0f172a;">${safeRole}</strong> account.
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:22px; background-color:#fafbfa; border:1px solid #dce2dc; border-radius:6px;">
      <tr>
        <td align="center" style="padding:20px 16px;">
          <div style="font-size:11px; font-weight:600; letter-spacing:0.1em; text-transform:uppercase; color:#64748b;">Your registration OTP</div>
          <div style="margin-top:8px; font-size:32px; font-weight:700; letter-spacing:0.28em; color:#0a2e24; font-family:'Courier New',Courier,monospace;">${safeCode}</div>
          <div style="margin-top:8px; font-size:12px; color:#64748b;">Expires in 15 minutes. Never share this code with anyone.</div>
        </td>
      </tr>
    </table>
    <p style="margin:16px 0 0; font-size:13px; line-height:1.55; color:#64748b;">
      If you didn&apos;t try to create an account on Investor Ally, you can safely ignore this email.
    </p>
  `;

  return buildEmailShell({
    preheader: `Your Investor Ally registration OTP is ${code}. Expires in 15 minutes.`,
    badge: "OTP Verification",
    title: "Confirm your email to continue",
    innerHtml,
    unsubscribeUrl,
  });
}

async function sendRegistrationOtpEmail({ email, code, roleLabel = "Member" }) {
  const unsubscribeUrl = buildUnsubscribeUrl(email);
  return sendZohoEmail({
    to: { email, name: email },
    title: `Your Investor Ally OTP: ${code}`,
    htmlbody: renderRegistrationOtpEmailHtml({ code, roleLabel, unsubscribeUrl }),
    ignoreUnsubscribe: true,
  });
}

/**
 * Builds the dashboard / claim-profile URL for seeded welcome emails.
 * Always pre-fills `?email=` so the recipient never has to retype it.
 * If the email already belongs to a registered User, routes to `/login`.
 */
function buildSeededClaimUrl({ role = "founder", email = "", existingRole = "" } = {}) {
  const base = getPublicSiteUrl();
  const cleanEmail = String(email || "").trim().toLowerCase();
  const params = new URLSearchParams();
  if (existingRole) {
    if (existingRole !== "admin") params.set("mode", existingRole);
    if (cleanEmail) params.set("email", cleanEmail);
    return `${base}/login?${params.toString()}`;
  }
  if (role) params.set("mode", role);
  if (cleanEmail) params.set("email", cleanEmail);
  return `${base}/register?${params.toString()}`;
}

function renderCustomCampaignEmailHtml({
  subject = "Welcome to Investor Ally",
  body = "",
  buttonLabel = "Open Dashboard",
  buttonUrl = "",
  unsubscribeUrl = "",
}) {
  const safeBody = escapeHtml(body);
  const safeUrl = buttonUrl ? buildAbsoluteLink(buttonUrl) : "";
  const innerHtml = `
    <p style="margin:14px 0 0; font-size:15px; line-height:1.7; color:#334155; white-space:pre-line;">${safeBody}</p>
  `;

  return buildEmailShell({
    preheader: String(body || subject).replace(/\s+/g, " ").slice(0, 120),
    badge: "Welcome",
    title: subject,
    innerHtml,
    ctaLabel: buttonLabel && safeUrl ? buttonLabel : "",
    ctaUrl: safeUrl,
    unsubscribeUrl,
  });
}

async function sendCustomCampaignEmail({
  email,
  name = "",
  subject,
  body,
  buttonLabel = "Open Dashboard",
  buttonUrl = "",
}) {
  const unsubscribeUrl = buildUnsubscribeUrl(email);
  return sendZohoEmail({
    to: { email, name },
    title: subject,
    message: body,
    link: buttonUrl || DEFAULT_PUBLIC_SITE_URL,
    htmlbody: renderCustomCampaignEmailHtml({
      subject,
      body,
      buttonLabel,
      buttonUrl,
      unsubscribeUrl,
    }),
    ignoreUnsubscribe: false,
  });
}

module.exports = {
  DEFAULT_PUBLIC_SITE_URL,
  getPublicSiteUrl,
  isZohoEmailConfigured,
  getZohoEmailConfig,
  sendZohoEmail,
  sendVerificationEmail,
  sendRegistrationOtpEmail,
  sendCustomCampaignEmail,
  buildSeededClaimUrl,
  buildAbsoluteLink,
  createUnsubscribeToken,
  verifyUnsubscribeToken,
  buildUnsubscribeUrl,
};
