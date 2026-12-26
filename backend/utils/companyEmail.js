const FREE_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "gamil.com",
  "gmial.com",
  "gmai.com",
  "gmail.co.in",
  "yahoo.com",
  "yahoo.in",
  "yahoo.co.in",
  "yahoo.co.uk",
  "yahoo.ca",
  "yahoo.com.au",
  "yaho.com",
  "ymail.com",
  "rocketmail.com",
  "outlook.com",
  "outlook.in",
  "outlook.co.uk",
  "hotmail.com",
  "hotmail.in",
  "hotmail.co.uk",
  "live.com",
  "live.in",
  "msn.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "proton.me",
  "protonmail.com",
  "pm.me",
  "aol.com",
  "rediffmail.com",
  "mail.com",
  "gmx.com",
  "gmx.net",
  "yandex.com",
  "yandex.ru",
  "tutanota.com",
  "tuta.io",
  "inbox.com",
  "fastmail.com",
  "zoho.com",
  "zohomail.com",
  "zohomail.in",
  "qq.com",
  "163.com",
  "126.com",
  "hey.com",
  "duck.com",
  "mailinator.com",
  "tempmail.com",
  "guerrillamail.com",
  "10minutemail.com",
]);

const FREE_PREFIX_RE = /^(gmail|googlemail|gamil|gmial|yahoo|hotmail|outlook|live|yandex|gmx)\./i;

function isValidEmailFormat(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || "").trim());
}

function getEmailDomain(email) {
  const parts = String(email || "").trim().toLowerCase().split("@");
  return parts.length === 2 ? parts[1] : "";
}

function isPersonalEmailDomain(email) {
  const domain = getEmailDomain(email);
  if (!domain) return true;
  if (FREE_EMAIL_DOMAINS.has(domain)) return true;
  if (FREE_PREFIX_RE.test(domain)) return true;
  return false;
}

/**
 * Validates that an email is a non-personal company/work domain email.
 * Returns { valid: true, email } or { valid: false, message }.
 */
function validateCompanyEmail(rawEmail) {
  const clean = String(rawEmail || "").trim().toLowerCase();
  if (!clean) {
    return {
      valid: false,
      message: "A company/work email address is required for startups (e.g., founder@yourcompany.com).",
    };
  }
  if (!isValidEmailFormat(clean)) {
    return {
      valid: false,
      message: "Please enter a valid company email address (e.g., founder@yourcompany.com).",
    };
  }
  if (isPersonalEmailDomain(clean)) {
    const domain = getEmailDomain(clean);
    return {
      valid: false,
      message: `Personal email domains like "${domain}" are not allowed for startups. Please use your company/work email address (e.g., founder@yourcompany.com).`,
    };
  }
  return { valid: true, email: clean };
}

module.exports = {
  FREE_EMAIL_DOMAINS,
  isValidEmailFormat,
  isPersonalEmailDomain,
  validateCompanyEmail,
};
