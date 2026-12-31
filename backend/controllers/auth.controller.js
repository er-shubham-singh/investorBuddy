const crypto = require("crypto");
const User = require("../models/User");
const EmailOtp = require("../models/EmailOtp");
const CreditTransaction = require("../models/CreditTransaction");
const { WELCOME_BONUS_CREDITS } = require("../config/credits");
const { emitToUser } = require("../utils/realtime");
const env = require("../config/environment");
const generateToken = require("../utils/generateToken");
const { verifyFirebaseIdToken } = require("../utils/verifyFirebaseToken");
const { computeProfileCompletion } = require("../utils/notifications");
const {
  isZohoEmailConfigured,
  sendVerificationEmail,
  sendRegistrationOtpEmail,
  sendZohoEmail,
  getPublicSiteUrl,
} = require("../utils/zohoEmail");
const { logRegistration } = require("../utils/monitoring");
const { validateCompanyEmail } = require("../utils/companyEmail");
const { linkSeededProfilesForUser, getLinkedProfilesSummary } = require("../utils/profileLinker");

function normalizePublicRole(rawRole) {
  const r = String(rawRole || "user").trim().toLowerCase();
  if (r === "investor" || r === "ai_angel" || r === "angel") return "investor";
  if (r === "founder") return "founder";
  if (r === "cofounder" || r === "co-founder") return "cofounder";
  if (r === "consultant") return "consultant";
  if (r === "client") return "client";
  return "user";
}

function getRoleLabel(role) {
  if (role === "investor") return "Investor / AI Angel";
  if (role === "founder") return "Founder";
  if (role === "cofounder") return "Co-Founder";
  if (role === "consultant") return "Consultancy";
  if (role === "client") return "User (Client)";
  return "Startup";
}

function sha256(value) {
  return crypto.createHash("sha256").update(String(value)).digest("hex");
}

function resolveClientBaseUrl(req) {
  const origin = String(req?.headers?.origin || "").trim().replace(/\/+$/, "");
  if (origin && /^https?:\/\/(www\.)?investorally\.cv$/i.test(origin)) {
    return "https://www.investorally.cv";
  }
  return getPublicSiteUrl();
}

async function issueAndSendEmailVerification(user, req) {
  if (!user || !user.email) {
    return { sent: false, reason: "no_email" };
  }
  if (!isZohoEmailConfigured()) {
    return { sent: false, reason: "zoho_email_not_configured" };
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const code = String(crypto.randomInt(100000, 1000000));
  const expires = new Date(Date.now() + 30 * 60 * 1000);

  await User.findByIdAndUpdate(user._id, {
    $set: {
      emailVerificationTokenHash: sha256(rawToken),
      emailVerificationCodeHash: sha256(code),
      emailVerificationExpires: expires,
      emailVerificationSentAt: new Date(),
    },
  });

  const verifyUrl = `${resolveClientBaseUrl(req)}/verify-email?token=${encodeURIComponent(rawToken)}`;
  const result = await sendVerificationEmail({
    email: user.email,
    name: user.name,
    code,
    verifyUrl,
  });

  return { sent: (result.sent || 0) > 0, reason: result.reason || result.lastError || "" };
}

function normalizePhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

function isValidPhone(normalized) {
  return /^\d{7,15}$/.test(normalized);
}

function getCookieOptions() {
  const isProd = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

function setTokenCookie(res, token) {
  res.cookie("token", token, getCookieOptions());
}

function serializeUser(user) {
  const completion = computeProfileCompletion(user);
  return {
    id: user._id,
    _id: user._id,
    name: user.name,
    email: user.email || "",
    role: user.role,
    avatar: user.avatar || "",
    phone: user.phone || "",
    whatsappNumber: user.whatsappNumber || "",
    bio: user.bio || "",
    location: user.location || "",
    company: user.company || "",
    designation: user.designation || "",
    linkedin: user.linkedin || "",
    website: user.website || "",
    authProvider: user.authProvider || "local",
    isEmailVerified: Boolean(user.isEmailVerified),
    needsName: !String(user.name || "").trim(),
    creditBalance: Number(user.creditBalance || 0),
    projectCredits: Number(user.projectCredits || 0),
    activePlanId: user.activePlanId || "",
    activePlanName: user.activePlanName || "",
    profileCompletion: completion.percentage,
    missingProfileFields: completion.missingFields,
  };
}

function safeHexEqual(a, b) {
  const s1 = String(a || "");
  const s2 = String(b || "");
  if (!s1 || s1.length !== s2.length) return false;
  return crypto.timingSafeEqual(Buffer.from(s1), Buffer.from(s2));
}

exports.sendRegistrationOtp = async (req, res) => {
  const cleanEmail = String(req.body?.email || "").trim().toLowerCase();
  const safeRole = normalizePublicRole(req.body?.accountType || req.body?.role);

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ success: false, message: "Please enter a valid email address." });
  }

  const existingByEmail = await User.findOne({ email: cleanEmail }).select("role").lean();
  if (existingByEmail) {
    if (existingByEmail.role === "admin") {
      return res.status(409).json({
        success: false,
        code: "EMAIL_EXISTS",
        message: "Email address is already registered. Please sign in to continue.",
      });
    }
    const roleLabel = getRoleLabel(existingByEmail.role);
    return res.status(409).json({
      success: false,
      code: "EMAIL_EXISTS",
      existingRole: existingByEmail.role,
      message: `This email is already registered as a ${roleLabel} account. Please sign in to access your panel.`,
    });
  }

  if (safeRole === "user") {
    const check = validateCompanyEmail(cleanEmail);
    if (!check.valid) {
      return res.status(400).json({ success: false, message: check.message });
    }
  }

  if (!isZohoEmailConfigured()) {
    return res.status(503).json({
      success: false,
      message: "Email verification service is not configured yet. Please contact support.",
    });
  }

  const recentOtp = await EmailOtp.findOne({ email: cleanEmail, purpose: "register" })
    .sort({ sentAt: -1 })
    .lean();
  if (recentOtp?.sentAt && Date.now() - new Date(recentOtp.sentAt).getTime() < 45 * 1000) {
    const waitSec = Math.ceil((45 * 1000 - (Date.now() - new Date(recentOtp.sentAt).getTime())) / 1000);
    return res.status(429).json({
      success: false,
      message: `Please wait ${waitSec}s before requesting another OTP.`,
    });
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  await EmailOtp.deleteMany({ email: cleanEmail, purpose: "register" });
  await EmailOtp.create({
    email: cleanEmail,
    purpose: "register",
    codeHash: sha256(code),
    attempts: 0,
    sentAt: new Date(),
    verifiedAt: null,
    verificationTokenHash: "",
    expiresAt,
  });

  const roleLabel = getRoleLabel(safeRole);
  const result = await sendRegistrationOtpEmail({ email: cleanEmail, code, roleLabel });
  if ((result.sent || 0) <= 0) {
    return res.status(502).json({
      success: false,
      message: result.lastError || result.reason || "Unable to send OTP email right now.",
    });
  }

  return res.json({
    success: true,
    message: `A 6-digit OTP has been sent to ${cleanEmail}.`,
    data: { email: cleanEmail, sent: true },
  });
};

exports.verifyRegistrationOtp = async (req, res) => {
  const cleanEmail = String(req.body?.email || "").trim().toLowerCase();
  const rawCode = String(req.body?.code || "").replace(/\D/g, "").trim();

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ success: false, message: "Please enter a valid email address." });
  }
  if (rawCode.length !== 6) {
    return res.status(400).json({ success: false, message: "Please enter the 6-digit OTP sent to your email." });
  }

  const record = await EmailOtp.findOne({
    email: cleanEmail,
    purpose: "register",
    expiresAt: { $gt: new Date() },
  }).sort({ createdAt: -1 });

  if (!record) {
    return res.status(400).json({
      success: false,
      message: "OTP expired or not found. Please request a new OTP.",
    });
  }

  if (record.attempts >= 5) {
    await EmailOtp.deleteOne({ _id: record._id });
    return res.status(429).json({
      success: false,
      message: "Too many invalid attempts. Please request a new OTP.",
    });
  }

  if (!safeHexEqual(record.codeHash, sha256(rawCode))) {
    record.attempts += 1;
    if (record.attempts >= 5) {
      await EmailOtp.deleteOne({ _id: record._id });
      return res.status(429).json({
        success: false,
        message: "Too many invalid attempts. Please request a new OTP.",
      });
    }
    await record.save();
    return res.status(400).json({
      success: false,
      message: `Invalid OTP. ${5 - record.attempts} attempt(s) remaining.`,
    });
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  record.verifiedAt = new Date();
  record.verificationTokenHash = sha256(rawToken);
  record.expiresAt = new Date(Date.now() + 20 * 60 * 1000);
  await record.save();

  return res.json({
    success: true,
    message: "Email verified! Now create your password.",
    data: {
      verified: true,
      email: cleanEmail,
      emailVerificationToken: rawToken,
    },
  });
};

exports.register = async (req, res) => {
  const {
    name,
    identifier,
    email,
    phone,
    whatsappNumber,
    password,
    accountType,
    role,
    emailVerificationToken,
  } = req.body || {};
  const cleanName = String(name || "").trim();
  const rawIdentifier = String(identifier || "").trim();
  const rawOtpToken = String(emailVerificationToken || "").trim();

  let cleanEmail = String(email || "").trim().toLowerCase();
  let cleanPhone = String(phone || "").trim();
  const cleanWhatsapp = String(whatsappNumber || "").trim();

  if (rawIdentifier) {
    if (rawIdentifier.includes("@")) {
      if (!cleanEmail) cleanEmail = rawIdentifier.toLowerCase();
    } else {
      if (!cleanPhone) cleanPhone = rawIdentifier;
    }
  }

  if (!password) {
    return res.status(400).json({ success: false, message: "Password is required" });
  }
  if (!cleanEmail && !cleanPhone) {
    return res.status(400).json({ success: false, message: "Please provide either an email address or a mobile number" });
  }
  if (String(password).length < 8) {
    return res.status(400).json({ success: false, message: "Password must be at least 8 characters long" });
  }

  // Require OTP token OR name (legacy quick-publish modals send name and remain unverified until verified)
  let otpVerifiedRecord = null;
  if (rawOtpToken) {
    if (!cleanEmail) {
      return res.status(400).json({ success: false, message: "Email address is required with OTP verification." });
    }
    otpVerifiedRecord = await EmailOtp.findOne({
      email: cleanEmail,
      purpose: "register",
      verificationTokenHash: sha256(rawOtpToken),
      verifiedAt: { $ne: null },
      expiresAt: { $gt: new Date() },
    });
    if (!otpVerifiedRecord) {
      return res.status(400).json({
        success: false,
        message: "Email verification expired or invalid. Please verify your email OTP again.",
      });
    }
  } else if (!cleanName) {
    return res.status(400).json({ success: false, message: "Please verify your email OTP first, or provide your full name." });
  }

  if (cleanEmail) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: "Please enter a valid email address" });
    }
    const existingByEmail = await User.findOne({ email: cleanEmail }).select("role").lean();
    if (existingByEmail) {
      if (existingByEmail.role === "admin") {
        return res.status(409).json({
          success: false,
          code: "EMAIL_EXISTS",
          message: "Email address is already registered. Please sign in to continue.",
        });
      }
      const roleLabel = getRoleLabel(existingByEmail.role);
      return res.status(409).json({
        success: false,
        code: "EMAIL_EXISTS",
        existingRole: existingByEmail.role,
        message: `This email is already registered as a ${roleLabel} account. Please sign in to access your panel.`,
      });
    }
  }

  let phoneNormalized;
  if (cleanPhone) {
    const normalized = normalizePhone(cleanPhone);
    if (!isValidPhone(normalized)) {
      return res.status(400).json({ success: false, message: "Please enter a valid mobile number (7–15 digits)" });
    }
    const existingPhone = await User.findOne({ phoneNormalized: normalized });
    if (existingPhone) {
      return res.status(409).json({ success: false, message: "Mobile number is already registered" });
    }
    phoneNormalized = normalized;
  }

  if (cleanWhatsapp) {
    const normalizedWa = normalizePhone(cleanWhatsapp);
    if (!isValidPhone(normalizedWa)) {
      return res.status(400).json({ success: false, message: "Please enter a valid WhatsApp number (7–15 digits)" });
    }
  }

  // Strictly allow public roles (never admin)
  const safeRole = normalizePublicRole(accountType || role);

  // Require company/work domain email ONLY for new Startup registrations (do not restrict other roles or existing accounts)
  if (safeRole === "user") {
    const check = validateCompanyEmail(cleanEmail);
    if (!check.valid) {
      return res.status(400).json({ success: false, message: check.message });
    }
  }
  const isPreVerified = Boolean(otpVerifiedRecord);
  const userData = {
    name: cleanName,
    password,
    role: safeRole,
    authProvider: "local",
    phone: cleanPhone,
    whatsappNumber: cleanWhatsapp,
    isEmailVerified: isPreVerified,
    creditBalance: WELCOME_BONUS_CREDITS,
    loginCount: 1,
    lastLoginAt: new Date(),
    lastLoginProvider: cleanPhone && !rawIdentifier.includes("@") ? "phone" : cleanEmail ? "email" : "phone",
  };
  if (cleanEmail) userData.email = cleanEmail;
  if (phoneNormalized) userData.phoneNormalized = phoneNormalized;

  const user = await User.create(userData);
  if (WELCOME_BONUS_CREDITS > 0) {
    await CreditTransaction.create({
      user: user._id,
      type: "welcome_bonus",
      amount: WELCOME_BONUS_CREDITS,
      balanceAfter: WELCOME_BONUS_CREDITS,
      description: `Welcome bonus — ${WELCOME_BONUS_CREDITS} free credits on account creation`,
    }).catch(() => {});
    emitToUser(user._id, "credits_updated", {
      creditBalance: WELCOME_BONUS_CREDITS,
      projectCredits: Number(user.projectCredits || 0),
    });
  }
  if (otpVerifiedRecord) {
    await EmailOtp.deleteMany({ email: cleanEmail, purpose: "register" }).catch(() => {});
  }
  const linkInfo = await linkSeededProfilesForUser(user).catch(() => ({ linked: {} }));
  logRegistration(user, userData.lastLoginProvider);
  let verificationEmailSent = false;
  if (cleanEmail && isZohoEmailConfigured()) {
    const greetingName = cleanName || "there";
    const subjectTitle = cleanName ? `Welcome to Investor Ally, ${cleanName}!` : "Welcome to Investor Ally!";
    // 1. Welcome / Registration Confirmation email
    sendZohoEmail({
      to: { email: cleanEmail, name: cleanName || cleanEmail },
      title: subjectTitle,
      message: [
        `Hi ${greetingName},`,
        "",
        `Your Investor Ally account (${getRoleLabel(safeRole)}) has been created successfully${isPreVerified ? " and your email is verified" : ""}!`,
        `We added ${WELCOME_BONUS_CREDITS} free welcome credits to your wallet so you can unlock profiles and start connecting right away.`,
        "Please complete your profile (Full Name is required) in your panel to unlock all features.",
      ].join("\n"),
      link: "https://www.investorally.cv/login",
    }).catch(() => {});

    // 2. Only send post-signup verification link if email was NOT already OTP-verified
    if (!isPreVerified) {
      try {
        const verifyResult = await issueAndSendEmailVerification(user, req);
        verificationEmailSent = Boolean(verifyResult.sent);
      } catch {
        verificationEmailSent = false;
      }
    }
  }
  const token = generateToken(user);
  setTokenCookie(res, token);
  res.status(201).json({
    success: true,
    message: verificationEmailSent
      ? "Account created! Verification code sent to your email."
      : "Account created",
    data: { user: serializeUser(user), token, verificationEmailSent, linkedProfiles: linkInfo.linked || {} },
  });
};

exports.login = async (req, res) => {
  const { identifier, email, phone, password } = req.body || {};
  const rawIdentifier = String(identifier || email || phone || "").trim();
  if (!rawIdentifier || !password) {
    return res.status(400).json({ success: false, message: "Email or mobile number and password are required" });
  }

  let user = null;
  if (rawIdentifier.includes("@")) {
    user = await User.findOne({ email: rawIdentifier.toLowerCase() }).select("+password");
  } else {
    const normalized = normalizePhone(rawIdentifier);
    if (!isValidPhone(normalized)) {
      return res.status(400).json({ success: false, message: "Please enter a valid email address or mobile number" });
    }
    user = await User.findOne({ phoneNormalized: normalized }).select("+password");
    // Fallback for legacy profiles that saved `phone` before `phoneNormalized` was indexed
    if (!user) {
      const tail = normalized.slice(-10);
      const tailRegex = new RegExp(`${tail.split("").join("\\D*")}\\D*$`);
      const candidates = await User.find({ phone: { $regex: tailRegex } }).select("+password");
      user = candidates.find((candidate) => normalizePhone(candidate.phone) === normalized) || null;
      if (user && !user.phoneNormalized) {
        user.phoneNormalized = normalized;
        await user.save().catch(() => {});
      }
    }
  }

  if (!user || !(await user.comparePassword(password))) {
    return res.status(401).json({ success: false, message: "Invalid email/mobile number or password" });
  }
  if (user.status !== "active") return res.status(403).json({ success: false, message: "Account is not active" });
  user.loginCount = Number(user.loginCount || 0) + 1;
  user.lastLoginAt = new Date();
  user.lastLoginProvider = rawIdentifier.includes("@") ? "email" : "phone";
  await user.save().catch(() => {});
  await linkSeededProfilesForUser(user).catch(() => {});
  const token = generateToken(user);
  setTokenCookie(res, token);
  res.json({ success: true, message: "Logged in", data: { user: serializeUser(user), token } });
};

exports.firebaseLogin = async (req, res) => {
  const { idToken, accountType } = req.body || {};
  try {
    const decoded = await verifyFirebaseIdToken(idToken, env.firebaseProjectId);
    const email = String(decoded.email || "").trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ success: false, message: "Your Firebase account does not provide an email address." });
    }

    const safeNewRole = normalizePublicRole(accountType);

    let user = await User.findOne({ $or: [{ firebaseUid: decoded.sub }, { email }] });
    const signInProvider = decoded.firebase?.sign_in_provider || "firebase";
    const providerLabel = signInProvider === "google.com" ? "google" : "firebase";
    if (user) {
      if (user.status !== "active") {
        return res.status(403).json({ success: false, message: "Account is not active" });
      }
      if (!user.firebaseUid) user.firebaseUid = decoded.sub;
      if (!user.avatar && decoded.picture) user.avatar = decoded.picture;
      if (decoded.email_verified && !user.isEmailVerified) user.isEmailVerified = true;
      user.loginCount = Number(user.loginCount || 0) + 1;
      user.lastLoginAt = new Date();
      user.lastLoginProvider = providerLabel;
      await user.save();
    } else {
      // Only enforce company email for brand-new Startup accounts (existing accounts always sign in normally)
      if (safeNewRole === "user") {
        const check = validateCompanyEmail(email);
        if (!check.valid) {
          return res.status(400).json({ success: false, message: check.message });
        }
      }
      const displayName = String(decoded.name || email.split("@")[0] || "Member").trim();
      user = await User.create({
        name: displayName,
        email,
        firebaseUid: decoded.sub,
        authProvider: providerLabel,
        avatar: decoded.picture || "",
        isEmailVerified: Boolean(decoded.email_verified),
        role: safeNewRole,
        status: "active",
        creditBalance: WELCOME_BONUS_CREDITS,
        loginCount: 1,
        lastLoginAt: new Date(),
        lastLoginProvider: providerLabel,
      });
      if (WELCOME_BONUS_CREDITS > 0) {
        await CreditTransaction.create({
          user: user._id,
          type: "welcome_bonus",
          amount: WELCOME_BONUS_CREDITS,
          balanceAfter: WELCOME_BONUS_CREDITS,
          description: `Welcome bonus — ${WELCOME_BONUS_CREDITS} free credits on account creation`,
        }).catch(() => {});
      }
      logRegistration(user, providerLabel);
      if (email && isZohoEmailConfigured()) {
        sendZohoEmail({
          to: { email, name: displayName },
          title: `Welcome to Investor Ally, ${displayName}!`,
          message: [
            `Hi ${displayName},`,
            "",
            `Your Investor Ally account (${safeNewRole}) has been created successfully via ${providerLabel === "google" ? "Google" : "Firebase"}.`,
            `We added ${WELCOME_BONUS_CREDITS} free welcome credits to your wallet so you can unlock profiles and start connecting right away.`,
            "Start exploring verified startups, investors, courses, upcoming events, and 1-on-1 expert consultants.",
          ].join("\n"),
          link: "https://www.investorally.cv",
        }).catch(() => {});
      }
    }

    await linkSeededProfilesForUser(user).catch(() => {});
    const token = generateToken(user);
    setTokenCookie(res, token);
    res.json({
      success: true,
      message: "Signed in with Firebase",
      data: { user: serializeUser(user), token },
    });
  } catch (err) {
    const status = err.statusCode || 401;
    res.status(status).json({
      success: false,
      message: err.message || "Firebase authentication failed",
    });
  }
};

exports.logout = (req, res) => {
  const opts = getCookieOptions();
  res.clearCookie("token", {
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    path: opts.path,
  });
  res.json({ success: true, message: "Logged out" });
};

exports.me = async (req, res) => {
  await linkSeededProfilesForUser(req.user).catch(() => {});
  res.json({ success: true, data: { user: serializeUser(req.user) } });
};

exports.getLinkedProfiles = async (req, res) => {
  const profiles = await getLinkedProfilesSummary(req.user);
  res.json({ success: true, data: { user: serializeUser(req.user), profiles } });
};

exports.updateProfile = async (req, res) => {
  const updates = {};
  const unsetFields = {};
  const allowedStrings = ["name", "bio", "location", "company", "designation", "avatar"];
  for (const key of allowedStrings) {
    if (req.body[key] !== undefined) {
      updates[key] = String(req.body[key] || "").trim();
    }
  }
  if (req.body.email !== undefined) {
    const cleanEmail = String(req.body.email || "").trim().toLowerCase();
    if (cleanEmail) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ success: false, message: "Please enter a valid email address." });
      }
      const existingEmail = await User.findOne({
        email: cleanEmail,
        _id: { $ne: req.user._id },
      });
      if (existingEmail) {
        return res.status(409).json({ success: false, message: "This email address is already linked to another account." });
      }
      updates.email = cleanEmail;
      if (cleanEmail !== String(req.user.email || "").toLowerCase()) {
        updates.isEmailVerified = false;
      }
    }
  }
  if (req.body.phone !== undefined) {
    const cleanPhone = String(req.body.phone || "").trim();
    if (!cleanPhone) {
      updates.phone = "";
      unsetFields.phoneNormalized = 1;
    } else {
      const normalized = normalizePhone(cleanPhone);
      if (!isValidPhone(normalized)) {
        return res.status(400).json({ success: false, message: "Please enter a valid mobile number (7–15 digits)." });
      }
      const existingPhone = await User.findOne({
        phoneNormalized: normalized,
        _id: { $ne: req.user._id },
      });
      if (existingPhone) {
        return res.status(409).json({ success: false, message: "This mobile number is already linked to another account." });
      }
      updates.phone = cleanPhone;
      updates.phoneNormalized = normalized;
    }
  }
  if (req.body.whatsappNumber !== undefined) {
    const cleanWhatsapp = String(req.body.whatsappNumber || "").trim();
    if (!cleanWhatsapp) {
      updates.whatsappNumber = "";
    } else {
      const normalizedWa = normalizePhone(cleanWhatsapp);
      if (!isValidPhone(normalizedWa)) {
        return res.status(400).json({ success: false, message: "Please enter a valid WhatsApp number (7–15 digits)." });
      }
      updates.whatsappNumber = cleanWhatsapp;
    }
  }
  if (updates.name !== undefined && !updates.name) {
    return res.status(400).json({ success: false, message: "Full name cannot be empty." });
  }
  for (const urlField of ["linkedin", "website"]) {
    if (req.body[urlField] !== undefined) {
      let val = String(req.body[urlField] || "").trim();
      if (val && !/^https?:\/\//i.test(val)) val = `https://${val}`;
      updates[urlField] = val;
    }
  }

  const updateOp = Object.keys(unsetFields).length
    ? { $set: updates, $unset: unsetFields }
    : { $set: updates };

  const user = await User.findByIdAndUpdate(
    req.user._id,
    updateOp,
    { new: true, runValidators: true },
  ).select("-password");

  let verificationEmailSent = false;
  if (updates.isEmailVerified === false && user?.email && isZohoEmailConfigured()) {
    try {
      const vRes = await issueAndSendEmailVerification(user, req);
      verificationEmailSent = Boolean(vRes.sent);
    } catch {
      verificationEmailSent = false;
    }
  }

  res.json({
    success: true,
    message: verificationEmailSent
      ? "Profile updated! A verification email was sent to your new email address."
      : "Profile updated successfully",
    data: { user: serializeUser(user), verificationEmailSent },
  });
};

exports.sendEmailVerification = async (req, res) => {
  const user = await User.findById(req.user._id).select("+emailVerificationSentAt");
  if (!user) return res.status(404).json({ success: false, message: "Account not found." });
  if (!user.email) {
    return res.status(400).json({
      success: false,
      message: "Please add an email address in your profile first.",
    });
  }
  if (user.isEmailVerified) {
    return res.json({
      success: true,
      message: "Your email address is already verified.",
      data: { alreadyVerified: true, user: serializeUser(user) },
    });
  }
  if (user.emailVerificationSentAt && Date.now() - new Date(user.emailVerificationSentAt).getTime() < 45 * 1000) {
    const waitSec = Math.ceil((45 * 1000 - (Date.now() - new Date(user.emailVerificationSentAt).getTime())) / 1000);
    return res.status(429).json({
      success: false,
      message: `Please wait ${waitSec}s before requesting another verification email.`,
    });
  }
  if (!isZohoEmailConfigured()) {
    return res.status(503).json({
      success: false,
      message: "Email verification service is not configured yet. Please contact support.",
    });
  }

  const result = await issueAndSendEmailVerification(user, req);
  if (!result.sent) {
    return res.status(502).json({
      success: false,
      message: result.reason ? `Unable to send email: ${result.reason}` : "Unable to send verification email right now.",
    });
  }

  res.json({
    success: true,
    message: `Verification code & link sent to ${user.email}.`,
    data: { sent: true, email: user.email },
  });
};

exports.verifyEmail = async (req, res) => {
  const rawToken = String(req.body?.token || "").trim();
  const rawCode = String(req.body?.code || "").replace(/\D/g, "").trim();
  const rawEmail = String(req.body?.email || "").trim().toLowerCase();

  let user = null;

  if (rawToken) {
    user = await User.findOne({
      emailVerificationTokenHash: sha256(rawToken),
      emailVerificationExpires: { $gt: new Date() },
    }).select("+emailVerificationTokenHash +emailVerificationCodeHash +emailVerificationExpires");
  } else if (rawCode.length === 6) {
    const targetEmail = rawEmail || String(req.user?.email || "").toLowerCase();
    const query = req.user?._id
      ? { _id: req.user._id }
      : targetEmail
        ? { email: targetEmail }
        : null;
    if (!query) {
      return res.status(400).json({
        success: false,
        message: "Please log in or provide your email address along with the 6-digit code.",
      });
    }
    const candidate = await User.findOne(query).select(
      "+emailVerificationTokenHash +emailVerificationCodeHash +emailVerificationExpires",
    );
    if (
      candidate &&
      candidate.emailVerificationCodeHash === sha256(rawCode) &&
      candidate.emailVerificationExpires &&
      new Date(candidate.emailVerificationExpires).getTime() > Date.now()
    ) {
      user = candidate;
    }
  } else {
    return res.status(400).json({
      success: false,
      message: "Please provide a valid 6-digit verification code or verification link token.",
    });
  }

  if (!user) {
    return res.status(400).json({
      success: false,
      message: "Invalid or expired verification code/link. Please request a new one.",
    });
  }

  user.isEmailVerified = true;
  user.emailVerificationTokenHash = undefined;
  user.emailVerificationCodeHash = undefined;
  user.emailVerificationExpires = undefined;
  await user.save();

  res.json({
    success: true,
    message: "Your email address has been verified!",
    data: { user: serializeUser(user) },
  });
};

exports.deleteAccount = async (req, res) => {
  const user = await User.findById(req.user._id).select("-password");
  if (!user) {
    return res.status(404).json({ success: false, message: "Account not found." });
  }
  if (user.role === "admin") {
    return res.status(403).json({
      success: false,
      message: "Admin accounts cannot be self-deleted.",
    });
  }

  const confirmText = String(req.body?.confirmText || "").trim().toUpperCase();
  if (confirmText !== "DELETE") {
    return res.status(400).json({
      success: false,
      message: "Please type DELETE to permanently confirm account deletion.",
    });
  }

  const { performAccountDeletion } = require("../utils/accountDeletion");
  const audit = await performAccountDeletion({
    targetUser: user,
    deletedBy: user,
    deletedByType: "self",
    sourcePanel: String(req.body?.sourcePanel || `${user.role}-panel`).trim(),
    reason: String(req.body?.reason || "").trim(),
  });

  const opts = getCookieOptions();
  res.clearCookie("token", {
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    path: opts.path,
  });

  res.json({
    success: true,
    message: "Your account has been permanently deleted.",
    data: { deletedAccountId: audit._id },
  });
};
