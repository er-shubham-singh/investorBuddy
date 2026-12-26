const crypto = require("crypto");
const path = require("path");
const dotenv = require("dotenv");
const Consultant = require("../models/Consultant");
const ConsultancyBooking = require("../models/ConsultancyBooking");
const ConsultancyMessage = require("../models/ConsultancyMessage");
const Coupon = require("../models/Coupon");
const { evaluateCoupon } = require("./coupon.controller");
const { createNotification } = require("../utils/notifications");
const { logConversion } = require("../utils/monitoring");
const { emitToUser, emitToBooking } = require("../utils/realtime");
const {
  generateConsultationMeeting,
  buildCustomMeetingDetails,
  addHoursToTime,
  isSafeHttpUrl,
} = require("../utils/meetingGenerator");
const {
  computeSlotWindow,
  buildPendingCalendarUrl,
  serializeBookingWithMeetingGate,
  serializeSlotWithMeetingGate,
  generateAndBroadcastMeeting,
} = require("../utils/meetingScheduler");
const { isZohoEmailConfigured, sendZohoEmail } = require("../utils/zohoEmail");

async function finalizeSlotAndMeeting({ consultant, booking, platform }) {
  const slotDoc = booking.slotId
    ? (consultant.timeSlots || []).id(booking.slotId)
    : null;
  const chosenPlatform = platform === "zoom" ? "zoom" : "google_meet";
  const now = new Date();
  const window = booking.slotDate && booking.slotStart
    ? computeSlotWindow(booking.slotDate, booking.slotStart, booking.slotEnd, booking.hours || 1)
    : null;

  booking.meetingPlatform = chosenPlatform;
  if (window) {
    booking.slotStartAt = window.slotStartAt;
    booking.slotEndAt = window.slotEndAt;
    booking.joinOpensAt = window.joinOpensAt;
  }

  // Reserve the consultant's slot immediately so nobody else can double-book it
  if (slotDoc && !slotDoc.isBooked) {
    slotDoc.isBooked = true;
    slotDoc.bookedByUser = booking.clientUser;
    slotDoc.bookedByName = booking.clientName || "Client";
    slotDoc.meetingPlatform = chosenPlatform;
    slotDoc.meetingUrl = "";
    slotDoc.calendarUrl = "";
    await consultant.save();
  }

  const shouldGenerateNow =
    !window || now.getTime() >= window.joinOpensAt.getTime();

  if (shouldGenerateNow) {
    // Immediate generation (unscheduled OR within 5 minutes of scheduled start)
    const meeting = await generateAndBroadcastMeeting(booking, consultant, now);
    return meeting;
  }

  // Scheduled > 5 minutes away: defer meeting link creation to the cron job at T - 5 min!
  const calendarUrl = buildPendingCalendarUrl({ consultant, booking, platform: chosenPlatform });
  booking.meetingStatus = "scheduled";
  booking.meetingUrl = "";
  booking.meetingGeneratedAt = null;
  booking.calendarUrl = calendarUrl;
  booking.meetingProviderNote =
    "Meeting link will auto-generate and unlock for both sides 5 minutes before the scheduled start time.";
  await booking.save();

  if (slotDoc) {
    slotDoc.calendarUrl = calendarUrl;
    await consultant.save();
  }

  // Confirmation email right now (WITHOUT early meeting link — link email fires at T - 5 min!)
  if (isZohoEmailConfigured()) {
    const platLabel = chosenPlatform === "zoom" ? "Zoom" : "Google Meet";
    const slotText = `${booking.slotDate} (${booking.slotStart} – ${booking.slotEnd} IST)`;
    const emailMsg = [
      `Your ${platLabel} consultation between ${consultant.name} and ${booking.clientName} is confirmed!`,
      `Scheduled Slot: ${slotText}`,
      `Your shared ${platLabel} link will auto-generate and unlock on both dashboards exactly 5 minutes before the session starts.`,
      `Add to Google Calendar: ${calendarUrl}`,
      booking.topic ? `Topic: ${booking.topic}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    const recipients = [
      booking.clientEmail && { email: booking.clientEmail, name: booking.clientName },
      consultant.email && { email: consultant.email, name: consultant.name },
    ].filter(Boolean);

    if (recipients.length) {
      sendZohoEmail({
        to: recipients,
        title: `Booking Confirmed (${platLabel}): ${consultant.name} × ${booking.clientName}`,
        message: emailMsg,
        link: calendarUrl,
      }).catch(() => {});
    }
  }

  return {
    meetingPlatform: chosenPlatform,
    meetingUrl: "",
    calendarUrl,
    meetingProviderNote: booking.meetingProviderNote,
    meetingStatus: "scheduled",
    joinOpensAt: window.joinOpensAt.toISOString(),
  };
}

function getRazorpayCreds() {
  dotenv.config({ path: path.resolve(__dirname, "../.env"), override: true });
  return {
    keyId: String(process.env.RAZORPAY_KEY_ID || "").trim(),
    keySecret: String(process.env.RAZORPAY_KEY_SECRET || "").trim(),
  };
}

function maskEmail(email) {
  const s = String(email || "").trim();
  if (!s || !s.includes("@")) return "";
  const [local, domain] = s.split("@");
  const head = local.slice(0, 1) || "x";
  const dTail = domain.includes(".") ? `.${domain.split(".").pop()}` : ".com";
  return `${head}••••@••••${dTail}`;
}

function maskPhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  const last2 = digits.slice(-2);
  return `+91 ••••• •••${last2}`;
}

function maskUrl(url, prefix = "linkedin.com/in/") {
  if (!String(url || "").trim()) return "";
  return `${prefix}••••••••`;
}

/**
 * STRICT PRIVACY: Real contact details are ONLY included when `unlocked === true`
 * (paid booking, consultant owner, or admin). Public / unpaid responses NEVER leak them.
 */
function serializeConsultant(doc, { unlocked = false, isOwner = false } = {}) {
  const c = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
  const base = {
    _id: c._id,
    user: c.user,
    name: c.name,
    headline: c.headline,
    domain: c.domain,
    skills: c.skills || [],
    experienceYears: c.experienceYears || 0,
    currentRole: c.currentRole || "",
    company: c.company || "",
    bio: c.bio || "",
    highlights: c.highlights || "",
    photo: c.photo || "",
    location: c.location || "",
    languages: c.languages || [],
    availability: c.availability || "Available",
    hourlyFeeInr: Number(c.hourlyFeeInr || 0),
    minHours: Number(c.minHours || 1),
    responseTime: c.responseTime || "Within 24 hours",
    timezone: c.timezone || "IST (UTC+5:30)",
    consultationModes: c.consultationModes || ["Video Call", "Phone Call", "WhatsApp"],
    industriesServed: c.industriesServed || [],
    portfolioUrl: c.portfolioUrl || "",
    workExperience: c.workExperience || [],
    education: c.education || [],
    certifications: c.certifications || [],
    timeSlots: (c.timeSlots || []).map((s) => serializeSlotWithMeetingGate(s, isOwner)),
    status: c.status,
    isVerified: Boolean(c.isVerified),
    totalBookings: c.totalBookings || 0,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    unlocked: Boolean(unlocked),
    isOwner: Boolean(isOwner),
    hasEmail: Boolean(c.email),
    hasPhone: Boolean(c.phone),
    hasWhatsapp: Boolean(c.whatsappNumber),
    hasLinkedin: Boolean(c.linkedin),
    hasMeetingUrl: Boolean(c.meetingUrl),
  };

  if (unlocked) {
    base.contact = {
      email: c.email || "",
      phone: c.phone || "",
      whatsappNumber: c.whatsappNumber || "",
      linkedin: c.linkedin || "",
      meetingUrl: c.meetingUrl || "",
    };
  } else {
    base.contactPreview = {
      email: c.email ? maskEmail(c.email) : "",
      phone: c.phone ? maskPhone(c.phone) : "",
      whatsappNumber: c.whatsappNumber ? maskPhone(c.whatsappNumber) : "",
      linkedin: c.linkedin ? maskUrl(c.linkedin, "linkedin.com/in/") : "",
      meetingUrl: c.meetingUrl ? maskUrl(c.meetingUrl, "meet.link/") : "",
    };
  }

  return base;
}

exports.listPublic = async (req, res) => {
  const filter = { status: "published" };
  if (req.query.domain) filter.domain = req.query.domain;
  if (req.query.availability) filter.availability = req.query.availability;
  if (req.query.minExp) filter.experienceYears = { $gte: Number(req.query.minExp) || 0 };
  if (req.query.maxFee) filter.hourlyFeeInr = { $lte: Number(req.query.maxFee) || 999999 };
  if (req.query.search && String(req.query.search).trim()) {
    const safe = String(req.query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(safe, "i");
    filter.$or = [
      { name: rx },
      { headline: rx },
      { domain: rx },
      { skills: rx },
      { location: rx },
      { company: rx },
    ];
  }

  const sortMap = {
    featured: { isVerified: -1, totalBookings: -1, createdAt: -1 },
    feeLow: { hourlyFeeInr: 1 },
    feeHigh: { hourlyFeeInr: -1 },
    experience: { experienceYears: -1 },
    newest: { createdAt: -1 },
  };
  const sort = sortMap[req.query.sort] || sortMap.featured;

  const consultants = await Consultant.find(filter).sort(sort).limit(100);

  let unlockedSet = new Set();
  if (req.user) {
    if (req.user.role === "admin") {
      unlockedSet = new Set(consultants.map((c) => String(c._id)));
    } else {
      const paid = await ConsultancyBooking.find({
        clientUser: req.user._id,
        status: "paid",
      })
        .lean();
      const activeIds = paid
        .map((b) => serializeBookingWithMeetingGate(b))
        .filter((b) => b && b.meetingStatus !== "ended")
        .map((b) => String(b.consultant));
      unlockedSet = new Set(activeIds);
    }
  }

  const serialized = consultants.map((c) => {
    const isOwner = Boolean(req.user && c.user && String(c.user) === String(req.user._id));
    const unlocked = isOwner || unlockedSet.has(String(c._id));
    return serializeConsultant(c, { unlocked, isOwner });
  });

  res.json({ success: true, data: { consultants: serialized } });
};

exports.getById = async (req, res) => {
  const consultant = await Consultant.findById(req.params.id);
  if (!consultant) {
    return res.status(404).json({ success: false, message: "Consultant not found." });
  }

  const isAdmin = req.user?.role === "admin";
  const isOwner = Boolean(req.user && consultant.user && String(consultant.user) === String(req.user._id));

  if (consultant.status !== "published" && !isAdmin && !isOwner) {
    return res.status(404).json({ success: false, message: "Consultant profile is not published yet." });
  }

  let activeBooking = null;
  let pastBookingCount = 0;
  let activeBookingCount = 0;
  if (req.user && !isOwner) {
    const userBookings = await ConsultancyBooking.find({
      consultant: consultant._id,
      clientUser: req.user._id,
      status: { $in: ["paid", "completed"] },
    })
      .sort({ paidAt: -1 })
      .lean();

    const gated = userBookings.map((b) => serializeBookingWithMeetingGate(b));
    const liveOnes = gated.filter((b) => b.status === "paid" && b.meetingStatus !== "ended");
    activeBookingCount = liveOnes.length;
    pastBookingCount = gated.length - liveOnes.length;
    activeBooking = liveOnes[0] || null;
  }

  // STRICT ONE-PAYMENT = ONE-SESSION: Once ended, user must book & pay again for a new session
  const unlocked = Boolean(isAdmin || isOwner || activeBooking);
  res.json({
    success: true,
    data: {
      consultant: serializeConsultant(consultant, { unlocked, isOwner }),
      booking: activeBooking,
      activeBookingCount,
      pastBookingCount,
    },
  });
};

exports.getMine = async (req, res) => {
  const consultant = await Consultant.findOne({ user: req.user._id });
  const [myBookings, incomingBookings] = await Promise.all([
    ConsultancyBooking.find({ clientUser: req.user._id, status: { $in: ["paid", "completed"] } })
      .populate("consultant", "name headline domain hourlyFeeInr photo email phone whatsappNumber linkedin meetingUrl")
      .sort({ paidAt: -1 })
      .lean(),
    consultant
      ? ConsultancyBooking.find({ consultant: consultant._id, status: { $in: ["paid", "completed"] } })
          .sort({ paidAt: -1 })
          .lean()
      : Promise.resolve([]),
  ]);

  res.json({
    success: true,
    data: {
      consultant: consultant ? serializeConsultant(consultant, { unlocked: true, isOwner: true }) : null,
      myBookings: myBookings.map((b) => {
        const gated = serializeBookingWithMeetingGate(b);
        if (gated.consultant && gated.meetingStatus === "ended") {
          // Session ended: hide private meetingUrl & mark session closed so re-booking requires payment
          gated.consultant = { ...gated.consultant, meetingUrl: "" };
        }
        return gated;
      }),
      incomingBookings: incomingBookings.map((b) => serializeBookingWithMeetingGate(b)),
    },
  });
};

exports.registerOrUpdate = async (req, res) => {
  const body = req.body || {};
  const name = String(body.name || req.user.name || "").trim();
  const headline = String(body.headline || "").trim();
  const domain = String(body.domain || "Business Strategy").trim();
  const hourlyFeeInr = Math.round(Number(body.hourlyFeeInr || 0));
  const experienceYears = Number(body.experienceYears ?? 0);

  if (!name) return res.status(400).json({ success: false, message: "Full name is required." });
  if (!headline) return res.status(400).json({ success: false, message: "Please add a short headline describing your expertise." });
  if (!Number.isFinite(hourlyFeeInr) || hourlyFeeInr < 100) {
    return res.status(400).json({ success: false, message: "Hourly fee must be at least ₹100." });
  }
  if (!Number.isFinite(experienceYears) || experienceYears < 0 || experienceYears > 60) {
    return res.status(400).json({ success: false, message: "Please enter valid years of experience (0–60)." });
  }

  const email = String(body.email || req.user.email || "").trim().toLowerCase();
  const phone = String(body.phone || req.user.phone || "").trim();
  const whatsappNumber = String(body.whatsappNumber || req.user.whatsappNumber || "").trim();
  if (!email && !phone && !whatsappNumber) {
    return res.status(400).json({
      success: false,
      message: "Please provide at least one contact detail (email, phone, or WhatsApp) so paying clients can reach you.",
    });
  }

  const existing = await Consultant.findOne({ user: req.user._id });
  const skills = (Array.isArray(body.skills) ? body.skills : String(body.skills || "").split(","))
    .map((s) => String(s || "").trim())
    .filter(Boolean)
    .slice(0, 15);
  const languages = (Array.isArray(body.languages) ? body.languages : String(body.languages || "English, Hindi").split(","))
    .map((s) => String(s || "").trim())
    .filter(Boolean)
    .slice(0, 8);

  const normalizeUrl = (raw) => {
    const val = String(raw || "").trim();
    if (!val) return "";
    return /^https?:\/\//i.test(val) ? val : `https://${val}`;
  };

  const payload = {
    user: req.user._id,
    name,
    headline,
    domain,
    skills,
    experienceYears,
    currentRole: String(body.currentRole || "").trim(),
    company: String(body.company || "").trim(),
    bio: String(body.bio || "").trim().slice(0, 2000),
    highlights: String(body.highlights || "").trim().slice(0, 1200),
    photo: String(body.photo || req.user.avatar || "").trim(),
    location: String(body.location || req.user.location || "").trim(),
    languages,
    availability: ["Available", "Limited", "Booked"].includes(body.availability) ? body.availability : "Available",
    hourlyFeeInr,
    minHours: Math.min(Math.max(Math.round(Number(body.minHours || 1)), 1), 10),
    responseTime: String(body.responseTime || "Within 24 hours").trim().slice(0, 60),
    timezone: String(body.timezone || "IST (UTC+5:30)").trim().slice(0, 60),
    consultationModes: (Array.isArray(body.consultationModes) ? body.consultationModes : String(body.consultationModes || "").split(","))
      .map((s) => String(s || "").trim())
      .filter(Boolean)
      .slice(0, 6),
    industriesServed: (Array.isArray(body.industriesServed) ? body.industriesServed : String(body.industriesServed || "").split(","))
      .map((s) => String(s || "").trim())
      .filter(Boolean)
      .slice(0, 12),
    portfolioUrl: normalizeUrl(body.portfolioUrl || ""),
    workExperience: Array.isArray(body.workExperience)
      ? body.workExperience
          .map((e) => ({
            title: String(e?.title || "").trim(),
            company: String(e?.company || "").trim(),
            startYear: String(e?.startYear || "").trim(),
            endYear: String(e?.endYear || "Present").trim(),
            description: String(e?.description || "").trim().slice(0, 500),
          }))
          .filter((e) => e.title || e.company)
          .slice(0, 10)
      : [],
    education: Array.isArray(body.education)
      ? body.education
          .map((ed) => ({
            degree: String(ed?.degree || "").trim(),
            institution: String(ed?.institution || "").trim(),
            fieldOfStudy: String(ed?.fieldOfStudy || "").trim(),
            graduationYear: String(ed?.graduationYear || "").trim(),
          }))
          .filter((ed) => ed.degree || ed.institution)
          .slice(0, 8)
      : [],
    certifications: Array.isArray(body.certifications)
      ? body.certifications
          .map((cert) => ({
            name: String(cert?.name || "").trim(),
            issuer: String(cert?.issuer || "").trim(),
            year: String(cert?.year || "").trim(),
            credentialUrl: normalizeUrl(cert?.credentialUrl || ""),
          }))
          .filter((cert) => cert.name)
          .slice(0, 12)
      : [],
    email,
    phone,
    whatsappNumber,
    linkedin: normalizeUrl(body.linkedin || req.user.linkedin || ""),
    meetingUrl: normalizeUrl(body.meetingUrl || ""),
  };

  // New submissions wait for Admin approval; Admins publish directly
  if (req.user.role === "admin") {
    payload.status = body.status || "published";
    payload.isVerified = true;
  } else if (!existing) {
    payload.status = "pending";
  } else if (existing.status === "rejected") {
    payload.status = "pending";
  }

  const consultant = await Consultant.findOneAndUpdate(
    { user: req.user._id },
    { $set: payload },
    { upsert: true, new: true, runValidators: true },
  );

  if (!existing) {
    logConversion("consultant_registered", { user: req.user, path: "/consultancy/register", meta: { domain, hourlyFeeInr } });
  }

  res.status(existing ? 200 : 201).json({
    success: true,
    message:
      req.user.role === "admin"
        ? "Consultant profile published!"
        : existing
          ? "Consultant profile updated successfully."
          : "Consultant profile submitted for Admin verification. Your contact details stay locked until clients pay.",
    data: { consultant: serializeConsultant(consultant, { unlocked: true, isOwner: true }) },
  });
};

exports.createBookingOrder = async (req, res) => {
  const consultant = await Consultant.findById(req.params.id);
  if (!consultant || consultant.status !== "published") {
    return res.status(404).json({ success: false, message: "Consultant not found or not available." });
  }
  if (consultant.user && String(consultant.user) === String(req.user._id)) {
    return res.status(400).json({ success: false, message: "You cannot book your own consultancy profile." });
  }

  const allSlots = consultant.timeSlots || [];
  const hasOpenSlots = allSlots.some((s) => !s.isBooked);
  if (allSlots.length === 0 || !hasOpenSlots) {
    return res.status(400).json({
      success: false,
      code: "NO_TIME_SLOTS",
      message:
        allSlots.length === 0
          ? "No consultation time slots are scheduled yet for this consultant. Booking opens once available time slots are published."
          : "All scheduled time slots for this consultant are currently filled. Please check back once new slots are added.",
    });
  }

  const hours = Math.min(Math.max(Math.round(Number(req.body?.hours || consultant.minHours || 1)), consultant.minHours || 1), 20);
  const topic = String(req.body?.topic || "").trim().slice(0, 600);
  const couponCode = String(req.body?.couponCode || "").trim();
  const requestedSlotId = String(req.body?.slotId || "").trim();
  const preferredDate = String(req.body?.preferredDate || "").trim();
  const preferredStart = String(req.body?.preferredStart || "").trim();
  let requestedPlatform = req.body?.meetingPlatform === "zoom" ? "zoom" : "google_meet";

  let selectedSlot = null;
  let slotDate = "";
  let slotStart = "";
  let slotEnd = "";

  if (requestedSlotId) {
    selectedSlot = (consultant.timeSlots || []).id(requestedSlotId);
    if (!selectedSlot) {
      return res.status(400).json({ success: false, message: "Selected time slot was not found." });
    }
    if (selectedSlot.isBooked) {
      return res.status(409).json({ success: false, message: "That time slot was just booked. Please pick another slot." });
    }
    slotDate = selectedSlot.date || "";
    slotStart = selectedSlot.startTime || "";
    slotEnd = selectedSlot.endTime || "";
    if (selectedSlot.allowedPlatform === "zoom") requestedPlatform = "zoom";
    else if (selectedSlot.allowedPlatform === "google_meet") requestedPlatform = "google_meet";
  } else if (preferredDate && preferredStart) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate) || !/^\d{2}:\d{2}$/.test(preferredStart)) {
      return res.status(400).json({ success: false, message: "Please provide a valid preferred date and start time." });
    }
    slotDate = preferredDate;
    slotStart = preferredStart;
    slotEnd = addHoursToTime(preferredStart, hours);
    const sameActiveSlot = await ConsultancyBooking.exists({
      consultant: consultant._id,
      clientUser: req.user._id,
      status: "paid",
      slotDate,
      slotStart,
    });
    if (sameActiveSlot) {
      return res.status(409).json({
        success: false,
        message: "You already have a paid booking for this date & time. Choose a different time slot to book another session.",
      });
    }
  }

  const hourlyFeeInr = Number(consultant.hourlyFeeInr || 0);
  const commissionPercent = Math.min(Math.max(Number(process.env.CONSULTANCY_COMMISSION_PERCENT ?? 10), 0), 50);
  const originalAmountInr = hours * hourlyFeeInr;
  let discountAmountInr = 0;
  let finalAmountInr = originalAmountInr;
  let appliedCoupon = null;

  if (couponCode) {
    const check = await evaluateCoupon(couponCode, originalAmountInr);
    if (!check.valid) {
      return res.status(check.status || 400).json({ success: false, message: check.message });
    }
    appliedCoupon = check.coupon;
    discountAmountInr = check.discountAmountInr;
    finalAmountInr = check.finalAmountInr;
  }

  // 100% OFF COUPON — unlock contact immediately without Razorpay charge
  if (finalAmountInr === 0 && appliedCoupon) {
    const ref = `cc_${String(consultant._id).slice(-6)}_${Date.now().toString().slice(-8)}`;
    const now = new Date();
    const booking = await ConsultancyBooking.create({
      consultant: consultant._id,
      clientUser: req.user._id,
      clientName: req.user.name,
      clientEmail: req.user.email || "",
      clientPhone: req.user.phone || req.user.whatsappNumber || "",
      topic,
      hours,
      hourlyFeeInr,
      originalAmountInr,
      discountAmountInr,
      couponCode: appliedCoupon.code,
      totalAmountInr: 0,
      platformFeePercent: commissionPercent,
      platformFeeInr: 0,
      consultantNetInr: 0,
      amountPaise: 0,
      paymentMethod: "coupon",
      razorpayOrderId: ref,
      razorpayPaymentId: ref,
      status: "paid",
      slotId: selectedSlot ? String(selectedSlot._id) : "",
      slotDate,
      slotStart,
      slotEnd,
      meetingPlatform: requestedPlatform,
      paidAt: now,
    });

    await Coupon.findByIdAndUpdate(appliedCoupon._id, { $inc: { usedCount: 1 } }).catch(() => {});
    await Consultant.findByIdAndUpdate(consultant._id, { $inc: { totalBookings: 1 } });
    const meeting = await finalizeSlotAndMeeting({ consultant, booking, platform: requestedPlatform });
    logConversion("consultancy_unlocked", { user: req.user, path: `/consultancy/${consultant._id}`, meta: { hours, amountInr: 0, coupon: appliedCoupon.code } });

    const platLabel = requestedPlatform === "zoom" ? "Zoom" : "Google Meet";
    const slotText = slotDate ? `${slotDate} (${slotStart}–${slotEnd} IST)` : `${hours} hr`;

    const gatedBooking = serializeBookingWithMeetingGate(booking);
    const isScheduledLater = gatedBooking?.meetingStatus === "scheduled";

    if (consultant.user) {
      createNotification({
        user: consultant.user,
        type: "system",
        audience: "both",
        title: `New Booking (${platLabel})`,
        message: isScheduledLater
          ? `${req.user.name} booked ${slotText}. Join link auto-generates 5 min before start.`
          : `${req.user.name} booked ${slotText}. Shared meeting link is ready in your dashboard.`,
        link: "/consultancy-panel?tab=subscribers",
      }).catch(() => {});
    }

    createNotification({
      user: req.user._id,
      type: "payment_success",
      audience: "both",
      title: isScheduledLater
        ? `Booked (${platLabel}): ${consultant.name}`
        : `${platLabel} Ready: ${consultant.name}`,
      message: isScheduledLater
        ? `Booked for ${slotText}. Join unlocks automatically 5 min before start on both sides.`
        : `Booked for ${slotText}. Your shared meeting link, contact details & chat are now unlocked!`,
      link: "/client-panel?tab=meetings",
    }).catch(() => {});

    return res.json({
      success: true,
      message: isScheduledLater
        ? `Booked! ${platLabel} link will auto-generate & unlock 5 min before start for both sides.`
        : `Booked! ${platLabel} link generated & shared with both sides.`,
      data: {
        freeUnlock: true,
        booking: gatedBooking,
        meeting,
        consultant: serializeConsultant(consultant, { unlocked: true }),
      },
    });
  }

  const { keyId, keySecret } = getRazorpayCreds();
  if (!keyId || !keySecret) {
    return res.status(503).json({
      success: false,
      message: "Online payment gateway (Razorpay) is not configured yet. Please contact Admin.",
    });
  }

  const amountPaise = Math.round(finalAmountInr * 100);
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: "INR",
      receipt: `cns_${String(consultant._id).slice(-6)}_${Date.now().toString().slice(-8)}`,
      notes: {
        consultantId: String(consultant._id),
        clientUserId: String(req.user._id),
        hours: String(hours),
      },
    }),
  });
  const rzpOrder = await rzpRes.json();
  if (!rzpRes.ok || !rzpOrder?.id) {
    return res.status(502).json({
      success: false,
      message: rzpOrder?.error?.description || "Unable to create Razorpay order.",
    });
  }

  const booking = await ConsultancyBooking.create({
    consultant: consultant._id,
    clientUser: req.user._id,
    clientName: req.user.name,
    clientEmail: req.user.email || "",
    clientPhone: req.user.phone || req.user.whatsappNumber || "",
    topic,
    hours,
    hourlyFeeInr,
    originalAmountInr,
    discountAmountInr,
    couponCode: appliedCoupon ? appliedCoupon.code : "",
    totalAmountInr: finalAmountInr,
    platformFeePercent: commissionPercent,
    platformFeeInr: Math.round((finalAmountInr * commissionPercent) / 100),
    consultantNetInr: Math.max(0, finalAmountInr - Math.round((finalAmountInr * commissionPercent) / 100)),
    amountPaise,
    paymentMethod: "razorpay",
    razorpayOrderId: rzpOrder.id,
    slotId: selectedSlot ? String(selectedSlot._id) : "",
    slotDate,
    slotStart,
    slotEnd,
    meetingPlatform: requestedPlatform,
    status: "created",
  });

  res.json({
    success: true,
    data: {
      keyId,
      orderId: rzpOrder.id,
      amountPaise,
      currency: "INR",
      bookingId: booking._id,
      totalAmountInr: finalAmountInr,
      originalAmountInr,
      discountAmountInr,
      hours,
      consultantName: consultant.name,
      prefill: {
        name: req.user.name || "",
        email: req.user.email || "",
        contact: req.user.phone || req.user.whatsappNumber || "",
      },
    },
  });
};

exports.verifyBookingPayment = async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ success: false, message: "Missing Razorpay payment confirmation fields." });
  }

  const booking = await ConsultancyBooking.findOne({ razorpayOrderId: razorpay_order_id });
  if (!booking) return res.status(404).json({ success: false, message: "Consultancy booking order not found." });
  if (String(booking.clientUser) !== String(req.user._id) && req.user.role !== "admin") {
    return res.status(403).json({ success: false, message: "Unauthorized booking verification." });
  }

  const { keySecret } = getRazorpayCreds();
  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");
  const valid =
    expected.length === String(razorpay_signature).length &&
    crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(String(razorpay_signature)));

  if (!valid) {
    booking.status = "failed";
    await booking.save();
    return res.status(400).json({ success: false, message: "Invalid payment signature." });
  }

  booking.razorpayPaymentId = razorpay_payment_id;
  booking.razorpaySignature = razorpay_signature;
  booking.status = "paid";
  booking.paidAt = new Date();
  await booking.save();

  if (booking.couponCode) {
    await Coupon.findOneAndUpdate({ code: booking.couponCode }, { $inc: { usedCount: 1 } }).catch(() => {});
  }

  const consultant = await Consultant.findByIdAndUpdate(
    booking.consultant,
    { $inc: { totalBookings: 1, totalEarningsInr: booking.totalAmountInr } },
    { new: true },
  );

  if (consultant) {
    await finalizeSlotAndMeeting({
      consultant,
      booking,
      platform: booking.meetingPlatform || "google_meet",
    });
  }

  logConversion("consultancy_unlocked", {
    user: req.user,
    path: `/consultancy/${booking.consultant}`,
    meta: { hours: booking.hours, amountInr: booking.totalAmountInr },
  });

  const platLabel = booking.meetingPlatform === "zoom" ? "Zoom" : "Google Meet";
  const slotText = booking.slotDate ? `${booking.slotDate} (${booking.slotStart}–${booking.slotEnd} IST)` : `${booking.hours} hr`;
  const gatedBooking = serializeBookingWithMeetingGate(booking);
  const isScheduledLater = gatedBooking?.meetingStatus === "scheduled";

  if (consultant?.user) {
    createNotification({
      user: consultant.user,
      type: "payment_success",
      audience: "both",
      title: `Paid ${platLabel} Booking (₹${booking.totalAmountInr.toLocaleString("en-IN")})`,
      message: isScheduledLater
        ? `${booking.clientName} booked ${slotText}. Shared link auto-generates 5 min before start.`
        : `${booking.clientName} booked ${slotText}${booking.topic ? ` — "${booking.topic.slice(0, 80)}"` : ""}. Shared meeting link is ready.`,
      link: "/consultancy-panel?tab=subscribers",
    }).catch(() => {});
  }

  createNotification({
    user: booking.clientUser,
    type: "payment_success",
    audience: "both",
    title: isScheduledLater
      ? `Booked (${platLabel}): ${consultant?.name || "Consultant"}`
      : `${platLabel} Ready: ${consultant?.name || "Consultant"}`,
    message: isScheduledLater
      ? `Payment of ₹${booking.totalAmountInr.toLocaleString("en-IN")} confirmed for ${slotText}. Join unlocks automatically 5 min before start.`
      : `Payment of ₹${booking.totalAmountInr.toLocaleString("en-IN")} confirmed for ${slotText}. Shared meeting link, contact info & chat are unlocked!`,
    link: "/client-panel?tab=meetings",
  }).catch(() => {});

  res.json({
    success: true,
    message: isScheduledLater
      ? `Payment verified! ${platLabel} link will auto-generate & unlock 5 min before start for both sides.`
      : `Payment verified! ${platLabel} link generated & shared with both sides.`,
    data: {
      booking: gatedBooking,
      consultant: consultant ? serializeConsultant(consultant, { unlocked: true }) : null,
    },
  });
};

exports.addTimeSlot = async (req, res) => {
  const consultant = await Consultant.findOne({ user: req.user._id });
  if (!consultant) {
    return res.status(404).json({
      success: false,
      message: "Please save your consultancy profile first before adding time slots.",
    });
  }

  const date = String(req.body?.date || "").trim();
  const startTime = String(req.body?.startTime || "").trim();
  const endTime = String(req.body?.endTime || "").trim();
  const allowedPlatform = ["both", "google_meet", "zoom"].includes(req.body?.allowedPlatform)
    ? req.body.allowedPlatform
    : "both";

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime)) {
    return res.status(400).json({ success: false, message: "Please provide a valid date and start/end time." });
  }
  if (endTime <= startTime) {
    return res.status(400).json({ success: false, message: "End time must be after start time." });
  }

  const dup = (consultant.timeSlots || []).some(
    (s) => s.date === date && s.startTime === startTime && s.endTime === endTime,
  );
  if (dup) {
    return res.status(409).json({ success: false, message: "This time slot is already added." });
  }

  consultant.timeSlots.push({ date, startTime, endTime, allowedPlatform, isBooked: false });
  consultant.timeSlots.sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
  await consultant.save();

  res.status(201).json({
    success: true,
    message: "Time slot added!",
    data: { timeSlots: consultant.timeSlots },
  });
};

exports.deleteTimeSlot = async (req, res) => {
  const consultant = await Consultant.findOne({ user: req.user._id });
  if (!consultant) return res.status(404).json({ success: false, message: "Consultant profile not found." });

  const slot = (consultant.timeSlots || []).id(req.params.slotId);
  if (!slot) return res.status(404).json({ success: false, message: "Time slot not found." });
  if (slot.isBooked) {
    return res.status(400).json({ success: false, message: "Cannot delete a slot that is already booked." });
  }

  slot.deleteOne();
  await consultant.save();
  res.json({ success: true, message: "Time slot removed.", data: { timeSlots: consultant.timeSlots } });
};

async function resolveBookingAccess(bookingId, user) {
  const booking = await ConsultancyBooking.findById(bookingId).populate("consultant");
  if (!booking) return { error: "Booking not found.", status: 404 };
  if (!["paid", "completed"].includes(booking.status)) {
    return { error: "Chat is only unlocked after payment is confirmed.", status: 403 };
  }
  const isAdmin = user.role === "admin";
  const isClient = String(booking.clientUser) === String(user._id);
  const isConsultant = Boolean(booking.consultant?.user && String(booking.consultant.user) === String(user._id));
  if (!isAdmin && !isClient && !isConsultant) {
    return { error: "You do not have access to this consultation chat.", status: 403 };
  }
  return {
    booking,
    consultant: booking.consultant,
    senderRole: isConsultant ? "consultant" : isClient ? "client" : "admin",
    recipientUserId: isConsultant ? booking.clientUser : booking.consultant?.user || null,
  };
}

exports.listBookingMessages = async (req, res) => {
  const access = await resolveBookingAccess(req.params.bookingId, req.user);
  if (access.error) {
    return res.status(access.status).json({ success: false, message: access.error });
  }

  const messages = await ConsultancyMessage.find({ booking: access.booking._id })
    .sort({ createdAt: 1 })
    .limit(300)
    .lean();

  // Mark incoming messages read for this viewer
  await ConsultancyMessage.updateMany(
    { booking: access.booking._id, sender: { $ne: req.user._id }, isRead: false },
    { $set: { isRead: true } },
  ).catch(() => {});

  const gatedChatBooking = serializeBookingWithMeetingGate(access.booking);
  res.json({
    success: true,
    data: {
      messages,
      myRole: access.senderRole,
      booking: {
        _id: gatedChatBooking._id,
        clientName: gatedChatBooking.clientName,
        consultantName: access.consultant?.name || "Consultant",
        consultantId: access.consultant?._id || "",
        slotDate: gatedChatBooking.slotDate,
        slotStart: gatedChatBooking.slotStart,
        slotEnd: gatedChatBooking.slotEnd,
        slotStartAt: gatedChatBooking.slotStartAt,
        slotEndAt: gatedChatBooking.slotEndAt,
        joinOpensAt: gatedChatBooking.joinOpensAt,
        meetingStatus: gatedChatBooking.meetingStatus,
        canJoin: gatedChatBooking.canJoin,
        countdownMs: gatedChatBooking.countdownMs,
        serverNow: gatedChatBooking.serverNow,
        meetingPlatform: gatedChatBooking.meetingPlatform,
        meetingUrl: gatedChatBooking.meetingUrl,
        calendarUrl: gatedChatBooking.calendarUrl,
        meetingProviderNote: gatedChatBooking.meetingProviderNote,
      },
    },
  });
};

exports.updateBookingMeeting = async (req, res) => {
  const access = await resolveBookingAccess(req.params.bookingId, req.user);
  if (access.error) {
    return res.status(access.status).json({ success: false, message: access.error });
  }
  if (access.senderRole !== "consultant" && req.user.role !== "admin") {
    return res.status(403).json({
      success: false,
      message: "Only the assigned consultant or Admin can update the meeting link.",
    });
  }

  const { booking, consultant } = access;
  const preGate = serializeBookingWithMeetingGate(booking);
  if (booking.status === "completed" || preGate?.meetingStatus === "ended") {
    return res.status(400).json({
      success: false,
      message: "This session has already ended. A new paid booking is required for another session.",
    });
  }
  const regenerate = Boolean(req.body?.regenerate);
  const requestedPlatform = req.body?.meetingPlatform === "zoom" ? "zoom" : "google_meet";
  const slotObj = booking.slotDate
    ? { date: booking.slotDate, startTime: booking.slotStart, endTime: booking.slotEnd }
    : null;

  let nextMeeting;
  if (regenerate) {
    nextMeeting = await generateConsultationMeeting({
      platform: requestedPlatform,
      consultant,
      clientName: booking.clientName || "Client",
      clientEmail: booking.clientEmail || "",
      slot: slotObj,
      bookingRef: `${booking._id}-${Date.now()}`,
    });
  } else {
    let rawUrl = String(req.body?.meetingUrl || "").trim();
    if (!rawUrl) {
      return res.status(400).json({ success: false, message: "Please paste a valid Google Meet or Zoom URL." });
    }
    if (!/^https?:\/\//i.test(rawUrl)) rawUrl = `https://${rawUrl}`;
    if (!isSafeHttpUrl(rawUrl)) {
      return res.status(400).json({ success: false, message: "Meeting link must be a valid http/https URL." });
    }
    nextMeeting = buildCustomMeetingDetails({
      platform: requestedPlatform,
      meetingUrl: rawUrl,
      consultant,
      clientName: booking.clientName || "Client",
      clientEmail: booking.clientEmail || "",
      slot: slotObj,
    });
  }

  booking.meetingPlatform = nextMeeting.meetingPlatform;
  booking.meetingUrl = nextMeeting.meetingUrl;
  booking.calendarUrl = nextMeeting.calendarUrl;
  booking.meetingProviderNote = nextMeeting.meetingProviderNote;
  booking.meetingGeneratedAt = new Date();
  await booking.save();

  if (booking.slotId && consultant) {
    const slotDoc = (consultant.timeSlots || []).id(booking.slotId);
    if (slotDoc) {
      slotDoc.meetingPlatform = nextMeeting.meetingPlatform;
      slotDoc.meetingUrl = nextMeeting.meetingUrl;
      slotDoc.calendarUrl = nextMeeting.calendarUrl;
      await consultant.save();
    }
  }

  const gatedAfter = serializeBookingWithMeetingGate(booking);
  const platLabel = nextMeeting.meetingPlatform === "zoom" ? "Zoom" : "Google Meet";
  const isLocked = gatedAfter?.meetingStatus === "scheduled";
  const payload = {
    bookingId: booking._id,
    meetingPlatform: booking.meetingPlatform,
    meetingUrl: gatedAfter.meetingUrl,
    calendarUrl: booking.calendarUrl,
    meetingStatus: gatedAfter.meetingStatus,
    canJoin: gatedAfter.canJoin,
    meetingProviderNote: gatedAfter.meetingProviderNote,
  };

  if (booking.clientUser) {
    emitToUser(booking.clientUser, "meeting_updated", payload);
    createNotification({
      user: booking.clientUser,
      type: "meeting_reminder",
      audience: "both",
      title: `${platLabel} Link Updated: ${consultant?.name || "Consultant"}`,
      message: isLocked
        ? `Your meeting link has been saved and will unlock automatically 5 minutes before start.`
        : `Your shared meeting link has been updated. Open My Meetings or Chat to join.`,
      link: `/client-panel?tab=meetings`,
      meta: { bookingId: String(booking._id), tag: `meeting-${booking._id}` },
    }).catch(() => {});
  }
  emitToBooking(booking._id, "meeting_updated", payload);

  if (isZohoEmailConfigured() && !isLocked) {
    const recipients = [
      booking.clientEmail && { email: booking.clientEmail, name: booking.clientName },
      consultant?.email && { email: consultant.email, name: consultant.name },
    ].filter(Boolean);
    if (recipients.length) {
      sendZohoEmail({
        to: recipients,
        title: `Updated ${platLabel} Link: ${consultant?.name || "Expert"} × ${booking.clientName}`,
        message: [
          `Your ${platLabel} link has been updated and synced to both dashboards.`,
          booking.slotDate ? `Scheduled: ${booking.slotDate} (${booking.slotStart}–${booking.slotEnd} IST)` : "",
          `Join Meeting: ${booking.meetingUrl}`,
          `Google Calendar: ${booking.calendarUrl}`,
        ].filter(Boolean).join("\n\n"),
        link: booking.meetingUrl,
      }).catch(() => {});
    }
  }

  res.json({
    success: true,
    message: isLocked
      ? `${platLabel} link saved! It stays locked until 5 min before start and then unlocks for both sides.`
      : `${platLabel} link saved & synced to both sides!`,
    data: { booking: gatedAfter },
  });
};

exports.sendBookingMessage = async (req, res) => {
  const text = String(req.body?.text || "").trim();
  if (!text) {
    return res.status(400).json({ success: false, message: "Please type a message." });
  }
  if (text.length > 2000) {
    return res.status(400).json({ success: false, message: "Message must be under 2,000 characters." });
  }

  const access = await resolveBookingAccess(req.params.bookingId, req.user);
  if (access.error) {
    return res.status(access.status).json({ success: false, message: access.error });
  }

  const msg = await ConsultancyMessage.create({
    booking: access.booking._id,
    consultant: access.consultant._id,
    sender: req.user._id,
    senderName: req.user.name || (access.senderRole === "consultant" ? access.consultant?.name : "Client"),
    senderRole: access.senderRole,
    text,
    isRead: false,
  });

  // Live Socket.IO delivery to the open chat room immediately (both sides)
  emitToBooking(access.booking._id, "consultancy_message", msg);

  if (access.recipientUserId && String(access.recipientUserId) !== String(req.user._id)) {
    const recipientLink =
      access.senderRole === "consultant"
        ? `/client-panel?tab=chat&booking=${access.booking._id}`
        : `/consultancy-panel?tab=chat&booking=${access.booking._id}`;
    emitToUser(access.recipientUserId, "consultancy_message", msg);
    createNotification({
      user: access.recipientUserId,
      type: "chat_message",
      audience: "both",
      title: `New message from ${msg.senderName}`,
      message: text.slice(0, 140),
      link: recipientLink,
      meta: {
        bookingId: String(access.booking._id),
        senderRole: access.senderRole,
        tag: `chat-${access.booking._id}`,
      },
    }).catch(() => {});
  }

  // Also deliver consultation chat message to receiver's email via Zoho ZeptoMail
  const receiverEmail =
    access.senderRole === "consultant"
      ? access.booking.clientEmail
      : access.consultant?.email;
  const receiverName =
    access.senderRole === "consultant"
      ? access.booking.clientName
      : access.consultant?.name;
  if (receiverEmail && isZohoEmailConfigured()) {
    const deepLink =
      access.senderRole === "consultant"
        ? `https://www.investorally.cv/client-panel?tab=chat&booking=${access.booking._id}`
        : `https://www.investorally.cv/consultancy-panel?tab=chat&booking=${access.booking._id}`;
    sendZohoEmail({
      to: { email: receiverEmail, name: receiverName || "User" },
      title: `New message from ${msg.senderName} on Investor Ally`,
      message: [
        `Hi ${receiverName || "there"},`,
        "",
        `${msg.senderName} sent you a consultation message:`,
        "",
        text,
      ].join("\n"),
      link: deepLink,
    }).catch(() => {});
  }

  res.status(201).json({ success: true, data: { message: msg } });
};

// Admin endpoints
exports.adminList = async (req, res) => {
  const [consultants, bookings, revenueAgg] = await Promise.all([
    Consultant.find().sort({ createdAt: -1 }).limit(200).lean(),
    ConsultancyBooking.find({ status: { $in: ["paid", "completed"] } })
      .populate("consultant", "name domain hourlyFeeInr")
      .sort({ paidAt: -1 })
      .limit(100)
      .lean(),
    ConsultancyBooking.aggregate([
      { $match: { status: { $in: ["paid", "completed"] } } },
      { $group: { _id: null, totalRevenue: { $sum: "$totalAmountInr" }, count: { $sum: 1 } } },
    ]),
  ]);

  res.json({
    success: true,
    data: {
      consultants,
      bookings,
      stats: {
        total: consultants.length,
        pending: consultants.filter((c) => c.status === "pending").length,
        published: consultants.filter((c) => c.status === "published").length,
        paidBookings: revenueAgg[0]?.count || 0,
        totalRevenueInr: revenueAgg[0]?.totalRevenue || 0,
      },
    },
  });
};

exports.adminUpdateStatus = async (req, res) => {
  const updates = {};
  if (["pending", "published", "rejected", "paused"].includes(req.body?.status)) {
    updates.status = req.body.status;
  }
  if (req.body?.isVerified !== undefined) {
    updates.isVerified = Boolean(req.body.isVerified);
  }
  const consultant = await Consultant.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true });
  if (!consultant) return res.status(404).json({ success: false, message: "Consultant not found." });

  if (updates.status === "published" && consultant.user) {
    createNotification({
      user: consultant.user,
      type: "system",
      audience: "both",
      title: "Your Consultant Profile is Live!",
      message: "Admin approved your consultancy profile. Clients can now discover you and pay to unlock your contact details.",
      link: `/consultancy/${consultant._id}`,
    }).catch(() => {});
  }

  res.json({ success: true, message: "Consultant updated.", data: { consultant } });
};

exports.adminDelete = async (req, res) => {
  const deleted = await Consultant.findByIdAndDelete(req.params.id);
  if (!deleted) return res.status(404).json({ success: false, message: "Consultant not found." });
  res.json({ success: true, message: "Consultant removed." });
};
