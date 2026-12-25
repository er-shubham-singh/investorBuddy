const Consultant = require("../models/Consultant");
const ConsultancyBooking = require("../models/ConsultancyBooking");
const Payment = require("../models/Payment");
const Payout = require("../models/Payout");
const User = require("../models/User");
const { createNotification } = require("../utils/notifications");
const {
  serializeBookingWithMeetingGate,
  serializeSlotWithMeetingGate,
} = require("../utils/meetingScheduler");

function getCommissionPercent() {
  const n = Number(process.env.CONSULTANCY_COMMISSION_PERCENT ?? 10);
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), 50) : 10;
}

function getCurrentWeekLabel() {
  const now = new Date();
  const day = now.getDay();
  const diffToMon = (day === 0 ? -6 : 1) - day;
  const mon = new Date(now);
  mon.setDate(now.getDate() + diffToMon);
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  const fmt = (d) => d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
  return `Week of ${fmt(mon)} – ${fmt(sun)} ${sun.getFullYear()}`;
}

function calcBookingSplit(booking, defaultCommission) {
  const gross = Number(booking.totalAmountInr || 0);
  const pct = booking.platformFeePercent !== undefined ? Number(booking.platformFeePercent) : defaultCommission;
  const fee =
    booking.platformFeeInr > 0 || booking.totalAmountInr === 0
      ? Number(booking.platformFeeInr || 0)
      : Math.round((gross * pct) / 100);
  const net =
    booking.consultantNetInr > 0 || booking.totalAmountInr === 0
      ? Number(booking.consultantNetInr || 0)
      : Math.max(0, gross - fee);
  return { gross, fee, net, pct };
}

async function computeConsultantWallet(consultantId, recipientUserId) {
  const commissionPercent = getCommissionPercent();
  const bookings = consultantId
    ? await ConsultancyBooking.find({
        consultant: consultantId,
        status: { $in: ["paid", "completed"] },
      }).lean()
    : [];

  let grossEarnedInr = 0;
  let platformFeeInr = 0;
  let netEarnedInr = 0;
  let totalHours = 0;
  const subscriberSet = new Set();

  for (const b of bookings) {
    const split = calcBookingSplit(b, commissionPercent);
    grossEarnedInr += split.gross;
    platformFeeInr += split.fee;
    netEarnedInr += split.net;
    totalHours += Number(b.hours || 0);
    if (b.clientUser) subscriberSet.add(String(b.clientUser));
    else if (b.clientEmail) subscriberSet.add(b.clientEmail);
  }

  const payouts = recipientUserId
    ? await Payout.find({ recipientUser: recipientUserId, recipientType: "consultant" }).lean()
    : [];

  let paidOutInr = 0;
  let pendingInr = 0;
  for (const p of payouts) {
    if (p.status === "paid") paidOutInr += Number(p.amountInr || 0);
    else if (p.status === "pending" || p.status === "processing") pendingInr += Number(p.amountInr || 0);
  }

  const availableBalanceInr = Math.max(0, netEarnedInr - paidOutInr - pendingInr);

  return {
    commissionPercent,
    grossEarnedInr,
    platformFeeInr,
    netEarnedInr,
    paidOutInr,
    pendingInr,
    availableBalanceInr,
    totalHours,
    totalSubscribers: subscriberSet.size,
    totalBookings: bookings.length,
    bookings,
    payouts,
  };
}

exports.getMyConsultancyDashboard = async (req, res) => {
  const user = await User.findById(req.user._id).select("name email phone whatsappNumber payoutDetails role").lean();
  const consultant = await Consultant.findOne({ user: req.user._id }).lean();
  const wallet = await computeConsultantWallet(consultant?._id, req.user._id);

  // Build 14-day earnings & subscribers chart series
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(today.getTime() - 13 * 24 * 60 * 60 * 1000);
  const dayMap = new Map();
  for (let i = 0; i < 14; i += 1) {
    const d = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    dayMap.set(key, {
      date: key,
      label: d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
      gross: 0,
      net: 0,
      subscribers: 0,
    });
  }
  for (const b of wallet.bookings) {
    const d = new Date(b.paidAt || b.createdAt);
    const key = d.toISOString().slice(0, 10);
    const entry = dayMap.get(key);
    if (!entry) continue;
    const split = calcBookingSplit(b, wallet.commissionPercent);
    entry.gross += split.gross;
    entry.net += split.net;
    entry.subscribers += 1;
  }

  const myBookings = await ConsultancyBooking.find({
    clientUser: req.user._id,
    status: { $in: ["paid", "completed"] },
  })
    .populate("consultant", "name headline domain hourlyFeeInr photo email phone whatsappNumber linkedin meetingUrl")
    .sort({ paidAt: -1 })
    .lean();

  const sortedIncoming = [...wallet.bookings]
    .sort((a, b) => new Date(b.paidAt || b.createdAt) - new Date(a.paidAt || a.createdAt))
    .map((b) => {
      const split = calcBookingSplit(b, wallet.commissionPercent);
      const gated = serializeBookingWithMeetingGate(b);
      return {
        ...gated,
        platformFeeInr: split.fee,
        consultantNetInr: split.net,
        platformFeePercent: split.pct,
      };
    });

  const safeConsultant = consultant
    ? {
        ...consultant,
        timeSlots: (consultant.timeSlots || []).map((s) => serializeSlotWithMeetingGate(s, true)),
      }
    : null;

  const sortedPayouts = [...wallet.payouts].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  );

  res.json({
    success: true,
    data: {
      consultant: safeConsultant,
      payoutDetails: user?.payoutDetails || {},
      currentWeekLabel: getCurrentWeekLabel(),
      wallet: {
        commissionPercent: wallet.commissionPercent,
        grossEarnedInr: wallet.grossEarnedInr,
        platformFeeInr: wallet.platformFeeInr,
        netEarnedInr: wallet.netEarnedInr,
        paidOutInr: wallet.paidOutInr,
        pendingInr: wallet.pendingInr,
        availableBalanceInr: wallet.availableBalanceInr,
        totalHours: wallet.totalHours,
        totalSubscribers: wallet.totalSubscribers,
        totalBookings: wallet.totalBookings,
      },
      chartSeries: Array.from(dayMap.values()),
      incomingBookings: sortedIncoming,
      myBookings: myBookings.map((b) => serializeBookingWithMeetingGate(b)),
      payouts: sortedPayouts,
    },
  });
};

exports.saveMyPayoutDetails = async (req, res) => {
  const b = req.body || {};
  const payoutDetails = {
    upiId: String(b.upiId || "").trim(),
    accountHolder: String(b.accountHolder || "").trim(),
    accountNumber: String(b.accountNumber || "").trim(),
    ifscCode: String(b.ifscCode || "").trim().toUpperCase(),
    bankName: String(b.bankName || "").trim(),
  };

  if (!payoutDetails.upiId && (!payoutDetails.accountNumber || !payoutDetails.ifscCode)) {
    return res.status(400).json({
      success: false,
      message: "Please provide either a UPI ID or Bank Account Number + IFSC Code.",
    });
  }

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $set: { payoutDetails } },
    { new: true },
  ).select("payoutDetails");

  res.json({
    success: true,
    message: "Weekly payout details saved successfully!",
    data: { payoutDetails: user.payoutDetails },
  });
};

exports.requestWithdrawal = async (req, res) => {
  const user = await User.findById(req.user._id).select("name email payoutDetails role").lean();
  const consultant = await Consultant.findOne({ user: req.user._id }).lean();
  const isInvestor = req.user.role === "investor" && !consultant;

  const pd = user?.payoutDetails || {};
  if (!pd.upiId && (!pd.accountNumber || !pd.ifscCode)) {
    return res.status(400).json({
      success: false,
      message: "Please save your UPI ID or Bank Account details first before requesting a withdrawal.",
    });
  }

  let amountInr = Math.round(Number(req.body?.amountInr || 0));
  if (!isInvestor) {
    const wallet = await computeConsultantWallet(consultant?._id, req.user._id);
    if (!amountInr) amountInr = wallet.availableBalanceInr;
    if (amountInr < 100) {
      return res.status(400).json({ success: false, message: "Minimum withdrawal amount is ₹100." });
    }
    if (amountInr > wallet.availableBalanceInr) {
      return res.status(400).json({
        success: false,
        message: `Insufficient available balance (₹${wallet.availableBalanceInr.toLocaleString("en-IN")} available).`,
      });
    }
  } else if (amountInr < 100) {
    return res.status(400).json({ success: false, message: "Minimum withdrawal request is ₹100." });
  }

  const payout = await Payout.create({
    recipientUser: req.user._id,
    recipientType: isInvestor ? "investor" : "consultant",
    recipientName: user?.name || req.user.name,
    recipientEmail: user?.email || "",
    consultant: consultant?._id || null,
    amountInr,
    periodLabel: getCurrentWeekLabel(),
    payoutMethod: pd.upiId ? "upi" : "bank",
    payoutDetails: pd,
    status: "pending",
    notes: String(req.body?.notes || "Weekly withdrawal request").trim().slice(0, 500),
    requestedAt: new Date(),
  });

  createNotification({
    user: req.user._id,
    type: "system",
    audience: "both",
    title: `Withdrawal requested: ₹${amountInr.toLocaleString("en-IN")}`,
    message: `Your weekly payout request for ${payout.periodLabel} is submitted. Admin will process it soon.`,
    link: isInvestor ? "/investor-panel" : "/consultancy-panel",
  }).catch(() => {});

  res.status(201).json({
    success: true,
    message: `Weekly withdrawal request of ₹${amountInr.toLocaleString("en-IN")} submitted to Admin!`,
    data: { payout },
  });
};

// ADMIN: Complete Revenue Source Ledger & Weekly Payout Console
exports.adminOverview = async (req, res) => {
  const commissionPercent = getCommissionPercent();

  const [payments, bookings, payouts, consultants, investors] = await Promise.all([
    Payment.find({ status: "paid" })
      .populate("user", "name email phone role")
      .populate("project", "name slug")
      .sort({ paidAt: -1, createdAt: -1 })
      .limit(200)
      .lean(),
    ConsultancyBooking.find({ status: { $in: ["paid", "completed"] } })
      .populate("consultant", "name domain hourlyFeeInr user")
      .sort({ paidAt: -1, createdAt: -1 })
      .limit(200)
      .lean(),
    Payout.find().sort({ createdAt: -1 }).limit(200).lean(),
    Consultant.find().populate("user", "name email phone payoutDetails").sort({ createdAt: -1 }).lean(),
    User.find({ role: "investor" }).select("name email phone payoutDetails createdAt").sort({ createdAt: -1 }).limit(100).lean(),
  ]);

  let startupRevenueInr = 0;
  let consultancyGrossInr = 0;
  let platformFeeEarnedInr = 0;
  let totalNetPayableInr = 0;

  const incomingLedger = [];

  for (const p of payments) {
    const amt = Number(p.amountInr || 0);
    startupRevenueInr += amt;
    incomingLedger.push({
      _id: `pay_${p._id}`,
      source: "startup_listing",
      sourceLabel: "Startup Listing",
      payerName: p.user?.name || "Startup User",
      payerEmail: p.user?.email || "",
      itemLabel: `${p.project?.name || "Project"} · ${p.planName}`,
      grossInr: amt,
      platformFeeInr: amt,
      netPayableInr: 0,
      paymentMethod: p.paymentMethod || "razorpay",
      referenceId: p.razorpayPaymentId || p.couponCode || p.razorpayOrderId,
      paidAt: p.paidAt || p.createdAt,
    });
  }

  for (const b of bookings) {
    const split = calcBookingSplit(b, commissionPercent);
    consultancyGrossInr += split.gross;
    platformFeeEarnedInr += split.fee;
    totalNetPayableInr += split.net;
    incomingLedger.push({
      _id: `cns_${b._id}`,
      source: "consultancy",
      sourceLabel: "Consultancy Unlock",
      payerName: b.clientName || "Client",
      payerEmail: b.clientEmail || "",
      itemLabel: `${b.consultant?.name || "Consultant"} (${b.hours} hr)`,
      grossInr: split.gross,
      platformFeeInr: split.fee,
      netPayableInr: split.net,
      paymentMethod: b.paymentMethod || "razorpay",
      referenceId: b.razorpayPaymentId || b.couponCode || b.razorpayOrderId,
      paidAt: b.paidAt || b.createdAt,
    });
  }

  incomingLedger.sort((a, b) => new Date(b.paidAt) - new Date(a.paidAt));

  // Payout totals
  let totalPaidOutInr = 0;
  let pendingPayoutsInr = 0;
  for (const p of payouts) {
    if (p.status === "paid") totalPaidOutInr += Number(p.amountInr || 0);
    else if (p.status === "pending" || p.status === "processing") pendingPayoutsInr += Number(p.amountInr || 0);
  }

  // Revenue trend last 14 days
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(today.getTime() - 13 * 24 * 60 * 60 * 1000);
  const dayMap = new Map();
  for (let i = 0; i < 14; i += 1) {
    const d = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    dayMap.set(key, {
      date: key,
      label: d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
      startupListings: 0,
      consultancy: 0,
    });
  }
  for (const item of incomingLedger) {
    const key = new Date(item.paidAt).toISOString().slice(0, 10);
    const entry = dayMap.get(key);
    if (!entry) continue;
    if (item.source === "startup_listing") entry.startupListings += item.grossInr;
    else entry.consultancy += item.grossInr;
  }

  // Consultant wallet list
  const consultantWallets = [];
  for (const c of consultants) {
    const cBookings = bookings.filter((b) => String(b.consultant?._id || b.consultant) === String(c._id));
    let gross = 0;
    let fee = 0;
    let net = 0;
    for (const b of cBookings) {
      const split = calcBookingSplit(b, commissionPercent);
      gross += split.gross;
      fee += split.fee;
      net += split.net;
    }
    const uid = c.user?._id ? String(c.user._id) : null;
    const cPayouts = uid ? payouts.filter((p) => String(p.recipientUser) === uid) : [];
    const paidOut = cPayouts.filter((p) => p.status === "paid").reduce((s, p) => s + Number(p.amountInr || 0), 0);
    const pending = cPayouts
      .filter((p) => p.status === "pending" || p.status === "processing")
      .reduce((s, p) => s + Number(p.amountInr || 0), 0);

    consultantWallets.push({
      consultantId: c._id,
      userId: uid,
      name: c.name,
      domain: c.domain,
      email: c.email || c.user?.email || "",
      hourlyFeeInr: c.hourlyFeeInr,
      bookingsCount: cBookings.length,
      grossEarnedInr: gross,
      platformFeeInr: fee,
      netEarnedInr: net,
      paidOutInr: paidOut,
      pendingInr: pending,
      availableBalanceInr: Math.max(0, net - paidOut - pending),
      payoutDetails: c.user?.payoutDetails || {},
    });
  }

  const investorAccounts = investors.map((inv) => {
    const iPayouts = payouts.filter((p) => String(p.recipientUser) === String(inv._id));
    const paidOut = iPayouts.filter((p) => p.status === "paid").reduce((s, p) => s + Number(p.amountInr || 0), 0);
    const pending = iPayouts
      .filter((p) => p.status === "pending" || p.status === "processing")
      .reduce((s, p) => s + Number(p.amountInr || 0), 0);
    return {
      userId: inv._id,
      name: inv.name,
      email: inv.email || "",
      phone: inv.phone || "",
      payoutDetails: inv.payoutDetails || {},
      paidOutInr: paidOut,
      pendingInr: pending,
    };
  });

  const totalReceivedInr = startupRevenueInr + consultancyGrossInr;

  res.json({
    success: true,
    data: {
      currentWeekLabel: getCurrentWeekLabel(),
      summary: {
        commissionPercent,
        totalReceivedInr,
        startupRevenueInr,
        consultancyGrossInr,
        platformFeeEarnedInr,
        adminRetainedInr: startupRevenueInr + platformFeeEarnedInr,
        totalNetPayableInr,
        totalPaidOutInr,
        pendingPayoutsInr,
        outstandingPayableInr: Math.max(0, totalNetPayableInr - totalPaidOutInr),
      },
      revenueBySource: [
        { name: "Consultancy Bookings", value: consultancyGrossInr },
        { name: "Startup Listings", value: startupRevenueInr },
      ],
      revenueTrend: Array.from(dayMap.values()),
      incomingLedger: incomingLedger.slice(0, 100),
      consultantWallets,
      investorAccounts,
      payouts,
    },
  });
};

exports.adminCreatePayout = async (req, res) => {
  const { recipientUserId, recipientType, amountInr, periodLabel, referenceId, notes, markPaid } = req.body || {};
  const amt = Math.round(Number(amountInr || 0));
  if (!recipientUserId || !["consultant", "investor"].includes(recipientType)) {
    return res.status(400).json({ success: false, message: "Valid recipient and type are required." });
  }
  if (!Number.isFinite(amt) || amt < 1) {
    return res.status(400).json({ success: false, message: "Enter a valid payout amount." });
  }

  const user = await User.findById(recipientUserId).select("name email payoutDetails").lean();
  if (!user) return res.status(404).json({ success: false, message: "Recipient user not found." });

  const consultant = recipientType === "consultant" ? await Consultant.findOne({ user: user._id }).lean() : null;
  const pd = user.payoutDetails || {};
  const status = markPaid ? "paid" : "pending";

  const payout = await Payout.create({
    recipientUser: user._id,
    recipientType,
    recipientName: user.name,
    recipientEmail: user.email || "",
    consultant: consultant?._id || null,
    amountInr: amt,
    periodLabel: String(periodLabel || getCurrentWeekLabel()).trim(),
    payoutMethod: pd.upiId ? "upi" : pd.accountNumber ? "bank" : "manual",
    payoutDetails: pd,
    status,
    referenceId: String(referenceId || "").trim(),
    notes: String(notes || "").trim().slice(0, 500),
    paidAt: markPaid ? new Date() : null,
    processedBy: req.user._id,
  });

  createNotification({
    user: user._id,
    type: "payment_success",
    audience: "both",
    title: markPaid
      ? `Weekly payout sent: ₹${amt.toLocaleString("en-IN")}`
      : `Weekly payout scheduled: ₹${amt.toLocaleString("en-IN")}`,
    message: `${payout.periodLabel}${referenceId ? ` · Ref/UTR: ${referenceId}` : ""}`,
    link: recipientType === "consultant" ? "/consultancy-panel" : "/investor-panel",
  }).catch(() => {});

  res.status(201).json({
    success: true,
    message: markPaid ? "Weekly payout recorded as Paid!" : "Weekly payout created.",
    data: { payout },
  });
};

exports.adminProcessPayout = async (req, res) => {
  const { status, referenceId, notes } = req.body || {};
  if (!["pending", "processing", "paid", "rejected"].includes(status)) {
    return res.status(400).json({ success: false, message: "Invalid payout status." });
  }

  const updates = { status, processedBy: req.user._id };
  if (referenceId !== undefined) updates.referenceId = String(referenceId || "").trim();
  if (notes !== undefined) updates.notes = String(notes || "").trim().slice(0, 500);
  if (status === "paid") updates.paidAt = new Date();

  const payout = await Payout.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true });
  if (!payout) return res.status(404).json({ success: false, message: "Payout record not found." });

  if (status === "paid" || status === "rejected") {
    createNotification({
      user: payout.recipientUser,
      type: status === "paid" ? "payment_success" : "system",
      audience: "both",
      title:
        status === "paid"
          ? `Payout completed: ₹${payout.amountInr.toLocaleString("en-IN")}`
          : `Payout request rejected: ₹${payout.amountInr.toLocaleString("en-IN")}`,
      message:
        status === "paid"
          ? `Sent for ${payout.periodLabel}${payout.referenceId ? ` · Ref/UTR: ${payout.referenceId}` : ""}.`
          : payout.notes || "Please review your bank/UPI details and retry.",
      link: payout.recipientType === "consultant" ? "/consultancy-panel" : "/investor-panel",
    }).catch(() => {});
  }

  res.json({ success: true, message: `Payout marked as ${status}.`, data: { payout } });
};
