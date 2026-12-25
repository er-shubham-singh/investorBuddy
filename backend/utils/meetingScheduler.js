// Cron scheduler & strict 5-minute join window gate for consultancy meetings.
// Zero extra npm packages: runs an overlap-guarded interval every 30 seconds in server.js.

const Consultant = require("../models/Consultant");
const ConsultancyBooking = require("../models/ConsultancyBooking");
const {
  generateConsultationMeeting,
  buildGoogleCalendarUrl,
  addHoursToTime,
} = require("./meetingGenerator");
const { createNotification } = require("./notifications");
const { emitToUser, emitToBooking } = require("./realtime");
const { isZohoEmailConfigured, sendZohoEmail } = require("./zohoEmail");

const JOIN_LEAD_MS = 5 * 60 * 1000; // Unlock & auto-generate EXACTLY 5 minutes before start
const REMINDER_1_MS = 1 * 60 * 1000; // Urgent reminder EXACTLY 1 minute before start
const SESSION_GRACE_MS = 30 * 60 * 1000; // Keep room active up to 30 minutes past scheduled end

let cronTimer = null;
let tickRunning = false;

function computeSlotWindow(slotDate, slotStart, slotEnd = "", hours = 1) {
  const dateStr = String(slotDate || "").trim();
  const startStr = String(slotStart || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !/^\d{2}:\d{2}$/.test(startStr)) {
    return null;
  }

  const slotStartAt = new Date(`${dateStr}T${startStr}:00+05:30`);
  if (Number.isNaN(slotStartAt.getTime())) return null;

  const endStr = /^\d{2}:\d{2}$/.test(String(slotEnd || "").trim())
    ? String(slotEnd).trim()
    : addHoursToTime(startStr, hours);
  let slotEndAt = new Date(`${dateStr}T${endStr}:00+05:30`);
  if (Number.isNaN(slotEndAt.getTime()) || slotEndAt <= slotStartAt) {
    slotEndAt = new Date(slotStartAt.getTime() + Math.max(1, Number(hours || 1)) * 60 * 60 * 1000);
  }

  const joinOpensAt = new Date(slotStartAt.getTime() - JOIN_LEAD_MS);
  const sessionClosesAt = new Date(slotEndAt.getTime() + SESSION_GRACE_MS);

  return {
    slotDate: dateStr,
    slotStart: startStr,
    slotEnd: endStr,
    slotStartAt,
    slotEndAt,
    joinOpensAt,
    sessionClosesAt,
  };
}

function getBookingWindow(booking) {
  if (booking?.slotDate && booking?.slotStart) {
    return computeSlotWindow(booking.slotDate, booking.slotStart, booking.slotEnd, booking.hours || 1);
  }
  if (booking?.slotStartAt) {
    const start = new Date(booking.slotStartAt);
    const end = booking.slotEndAt
      ? new Date(booking.slotEndAt)
      : new Date(start.getTime() + Math.max(1, Number(booking.hours || 1)) * 60 * 60 * 1000);
    return {
      slotStartAt: start,
      slotEndAt: end,
      joinOpensAt: booking.joinOpensAt ? new Date(booking.joinOpensAt) : new Date(start.getTime() - JOIN_LEAD_MS),
      sessionClosesAt: new Date(end.getTime() + SESSION_GRACE_MS),
    };
  }
  return null;
}

function buildPendingCalendarUrl({ consultant, booking, platform }) {
  const platLabel = platform === "zoom" ? "Zoom" : "Google Meet";
  return buildGoogleCalendarUrl({
    title: `Consultation: ${consultant?.name || "Expert"} × ${booking.clientName || "Client"}`,
    details: [
      `Investor Ally ${platLabel} Consultation`,
      `Consultant: ${consultant?.name || ""}`,
      `Client: ${booking.clientName || "Client"}`,
      `Your shared ${platLabel} link auto-generates 5 minutes before start and unlocks on both dashboards.`,
      booking.topic ? `Topic: ${booking.topic}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
    dateStr: booking.slotDate,
    startTime: booking.slotStart,
    endTime: booking.slotEnd,
    attendeeEmails: [consultant?.email, booking.clientEmail].filter(Boolean),
    locationUrl: "",
  });
}

/**
 * Authoritative server-side meeting gate.
 * Masks `meetingUrl` until T - 5 min so neither side can inspect network JSON or join early.
 */
function serializeBookingWithMeetingGate(rawBooking, now = new Date()) {
  if (!rawBooking) return null;
  const b = typeof rawBooking.toObject === "function" ? rawBooking.toObject() : { ...rawBooking };
  const window = getBookingWindow(b);

  if (!window) {
    const ended = b.status === "completed";
    const canJoin = !ended && b.status === "paid" && Boolean(b.meetingUrl);
    return {
      ...b,
      meetingStatus: ended ? "ended" : canJoin ? "ready" : "scheduled",
      canJoin,
      meetingUrl: ended ? "" : b.meetingUrl || "",
      joinOpensAt: null,
      slotStartAt: null,
      slotEndAt: null,
      countdownMs: 0,
      serverNow: now.toISOString(),
    };
  }

  const nowMs = now.getTime();
  const opensMs = window.joinOpensAt.getTime();
  const startMs = window.slotStartAt.getTime();
  const endMs = window.slotEndAt.getTime();
  const closesMs = window.sessionClosesAt.getTime();

  let meetingStatus = "scheduled";
  let canJoin = false;
  let visibleMeetingUrl = "";
  let visibleNote = b.meetingProviderNote || "";

  if (b.status === "completed" || nowMs > closesMs) {
    meetingStatus = "ended";
    canJoin = false;
    visibleMeetingUrl = "";
    visibleNote = "This session has ended. To meet again, please book a new session and complete payment.";
  } else if (nowMs < opensMs) {
    meetingStatus = "scheduled";
    canJoin = false;
    visibleMeetingUrl = "";
    visibleNote = "Meeting link auto-generates and unlocks for both sides 5 minutes before the scheduled start time.";
  } else {
    meetingStatus = nowMs >= startMs && nowMs <= endMs ? "live" : "ready";
    canJoin = Boolean(b.meetingUrl);
    visibleMeetingUrl = b.meetingUrl || "";
  }

  return {
    ...b,
    meetingStatus,
    canJoin,
    meetingUrl: visibleMeetingUrl,
    meetingProviderNote: visibleNote,
    slotStartAt: window.slotStartAt.toISOString(),
    slotEndAt: window.slotEndAt.toISOString(),
    joinOpensAt: window.joinOpensAt.toISOString(),
    sessionClosesAt: window.sessionClosesAt.toISOString(),
    countdownMs: Math.max(0, opensMs - nowMs),
    serverNow: now.toISOString(),
  };
}

function serializeSlotWithMeetingGate(rawSlot, isOwner = false, now = new Date()) {
  const s = typeof rawSlot.toObject === "function" ? rawSlot.toObject() : { ...rawSlot };
  if (!isOwner) {
    return {
      _id: s._id,
      date: s.date,
      startTime: s.startTime,
      endTime: s.endTime,
      allowedPlatform: s.allowedPlatform || "both",
      isBooked: Boolean(s.isBooked),
    };
  }
  if (!s.isBooked) {
    return { ...s, canJoin: false, meetingStatus: "open", meetingUrl: "" };
  }
  const window = computeSlotWindow(s.date, s.startTime, s.endTime, 1);
  if (!window) {
    return { ...s, canJoin: Boolean(s.meetingUrl), meetingStatus: s.meetingUrl ? "ready" : "scheduled" };
  }
  const nowMs = now.getTime();
  if (nowMs > window.sessionClosesAt.getTime()) {
    return {
      ...s,
      canJoin: false,
      meetingStatus: "ended",
      meetingUrl: "",
      joinOpensAt: window.joinOpensAt.toISOString(),
      slotStartAt: window.slotStartAt.toISOString(),
      countdownMs: 0,
    };
  }
  if (nowMs < window.joinOpensAt.getTime()) {
    return {
      ...s,
      canJoin: false,
      meetingStatus: "scheduled",
      meetingUrl: "",
      joinOpensAt: window.joinOpensAt.toISOString(),
      slotStartAt: window.slotStartAt.toISOString(),
      countdownMs: Math.max(0, window.joinOpensAt.getTime() - nowMs),
    };
  }
  return {
    ...s,
    canJoin: Boolean(s.meetingUrl),
    meetingStatus: nowMs >= window.slotStartAt.getTime() && nowMs <= window.slotEndAt.getTime() ? "live" : "ready",
    joinOpensAt: window.joinOpensAt.toISOString(),
    slotStartAt: window.slotStartAt.toISOString(),
    countdownMs: 0,
  };
}

async function generateAndBroadcastMeeting(booking, consultant, now = new Date()) {
  const chosenPlatform = booking.meetingPlatform === "zoom" ? "zoom" : "google_meet";
  const slotObj = booking.slotDate
    ? { date: booking.slotDate, startTime: booking.slotStart, endTime: booking.slotEnd }
    : null;

  const meeting = await generateConsultationMeeting({
    platform: chosenPlatform,
    consultant,
    clientName: booking.clientName || "Client",
    clientEmail: booking.clientEmail || "",
    slot: slotObj,
    bookingRef: booking.razorpayPaymentId || booking.razorpayOrderId || String(booking._id),
  });

  const window = getBookingWindow(booking);
  booking.meetingPlatform = meeting.meetingPlatform;
  booking.meetingUrl = meeting.meetingUrl;
  booking.calendarUrl = meeting.calendarUrl;
  booking.meetingProviderNote = meeting.meetingProviderNote;
  booking.meetingGeneratedAt = now;
  booking.meetingStatus =
    window && now.getTime() >= window.slotStartAt.getTime() ? "live" : "ready";
  if (window) {
    booking.slotStartAt = window.slotStartAt;
    booking.slotEndAt = window.slotEndAt;
    booking.joinOpensAt = window.joinOpensAt;
  }
  await booking.save();

  if (booking.slotId && consultant) {
    const slotDoc = (consultant.timeSlots || []).id(booking.slotId);
    if (slotDoc) {
      slotDoc.meetingPlatform = meeting.meetingPlatform;
      slotDoc.meetingUrl = meeting.meetingUrl;
      slotDoc.calendarUrl = meeting.calendarUrl;
      await consultant.save();
    }
  }

  const platLabel = meeting.meetingPlatform === "zoom" ? "Zoom" : "Google Meet";
  const slotText = booking.slotDate
    ? `${booking.slotDate} (${booking.slotStart}–${booking.slotEnd} IST)`
    : `${booking.hours} hr session`;

  const eventPayload = {
    bookingId: String(booking._id),
    meetingPlatform: booking.meetingPlatform,
    meetingUrl: booking.meetingUrl,
    calendarUrl: booking.calendarUrl,
    meetingStatus: booking.meetingStatus,
    canJoin: true,
  };

  emitToBooking(booking._id, "meeting_ready", eventPayload);

  if (booking.clientUser) {
    emitToUser(booking.clientUser, "meeting_ready", eventPayload);
    createNotification({
      user: booking.clientUser,
      type: "meeting_reminder",
      audience: "both",
      title: `${platLabel} Ready — Join Now!`,
      message: `Your session with ${consultant?.name || "your consultant"} (${slotText}) opens now. Click to join!`,
      link: "/client-panel?tab=meetings",
      meta: { bookingId: String(booking._id), tag: `meeting-ready-${booking._id}` },
    }).catch(() => {});
  }

  if (consultant?.user) {
    emitToUser(consultant.user, "meeting_ready", eventPayload);
    createNotification({
      user: consultant.user,
      type: "meeting_reminder",
      audience: "both",
      title: `${platLabel} Ready — Join Now!`,
      message: `Your session with ${booking.clientName || "client"} (${slotText}) opens now. Click to join!`,
      link: "/consultancy-panel?tab=subscribers",
      meta: { bookingId: String(booking._id), tag: `meeting-ready-${booking._id}` },
    }).catch(() => {});
  }

  if (isZohoEmailConfigured()) {
    const recipients = [
      booking.clientEmail && { email: booking.clientEmail, name: booking.clientName },
      consultant?.email && { email: consultant.email, name: consultant.name },
    ].filter(Boolean);
    if (recipients.length) {
      sendZohoEmail({
        to: recipients,
        title: `${platLabel} Link Ready — Join Now: ${consultant?.name || "Expert"} × ${booking.clientName}`,
        message: [
          `Your scheduled ${platLabel} session starts in 5 minutes!`,
          `Scheduled: ${slotText}`,
          `Join Meeting: ${meeting.meetingUrl}`,
          `Add to Google Calendar: ${meeting.calendarUrl}`,
          booking.topic ? `Topic: ${booking.topic}` : "",
        ]
          .filter(Boolean)
          .join("\n\n"),
        link: meeting.meetingUrl,
      }).catch(() => {});
    }
  }

  return meeting;
}

async function sendMeetingReminder({ booking, consultant, stage, sendEmail = true, now = new Date() }) {
  const platLabel = booking.meetingPlatform === "zoom" ? "Zoom" : "Google Meet";
  const isOneMin = stage === "1min";
  const minsLabel = isOneMin ? "1 minute" : "5 minutes";
  const slotText = booking.slotDate
    ? `${booking.slotDate} (${booking.slotStart}–${booking.slotEnd} IST)`
    : `${booking.hours} hr session`;

  const basePayload = {
    bookingId: String(booking._id),
    stage,
    startsInMinutes: isOneMin ? 1 : 5,
    slotDate: booking.slotDate,
    slotStart: booking.slotStart,
    slotEnd: booking.slotEnd,
    slotStartAt: booking.slotStartAt ? new Date(booking.slotStartAt).toISOString() : null,
    meetingPlatform: booking.meetingPlatform || "google_meet",
    meetingUrl: booking.meetingUrl || "",
    calendarUrl: booking.calendarUrl || "",
    meetingStatus: booking.meetingStatus || "ready",
    canJoin: Boolean(booking.meetingUrl),
  };

  emitToBooking(booking._id, "meeting_reminder", basePayload);

  if (booking.clientUser) {
    emitToUser(booking.clientUser, "meeting_reminder", {
      ...basePayload,
      otherPartyName: consultant?.name || "Consultant",
    });
    createNotification({
      user: booking.clientUser,
      type: "meeting_reminder",
      audience: "both",
      title: isOneMin
        ? `Starting in 1 min! Join ${consultant?.name || "Consultant"}`
        : `Meeting in 5 min: ${consultant?.name || "Consultant"}`,
      message: `Your ${platLabel} session (${slotText}) starts in ${minsLabel}. Open your User Panel to join now.`,
      link: `/client-panel?tab=meetings`,
      meta: { bookingId: String(booking._id), stage, tag: `meeting-${stage}-${booking._id}` },
    }).catch(() => {});
  }

  if (consultant?.user) {
    emitToUser(consultant.user, "meeting_reminder", {
      ...basePayload,
      otherPartyName: booking.clientName || "Client",
    });
    createNotification({
      user: consultant.user,
      type: "meeting_reminder",
      audience: "both",
      title: isOneMin
        ? `Starting in 1 min! Join ${booking.clientName || "Client"}`
        : `Meeting in 5 min: ${booking.clientName || "Client"}`,
      message: `Your ${platLabel} session (${slotText}) starts in ${minsLabel}. Open Consultants Dashboard to join now.`,
      link: `/consultancy-panel?tab=subscribers`,
      meta: { bookingId: String(booking._id), stage, tag: `meeting-${stage}-${booking._id}` },
    }).catch(() => {});
  }

  if (sendEmail && isZohoEmailConfigured()) {
    const recipients = [
      booking.clientEmail && { email: booking.clientEmail, name: booking.clientName },
      consultant?.email && { email: consultant.email, name: consultant.name },
    ].filter(Boolean);
    if (recipients.length) {
      sendZohoEmail({
        to: recipients,
        title: isOneMin
          ? `Starting in 1 Minute! ${platLabel}: ${consultant?.name || "Expert"} × ${booking.clientName}`
          : `Reminder (5 min left) — ${platLabel}: ${consultant?.name || "Expert"} × ${booking.clientName}`,
        message: [
          `Your ${platLabel} session starts in ${minsLabel}!`,
          `Scheduled: ${slotText}`,
          booking.meetingUrl ? `Join Meeting: ${booking.meetingUrl}` : "",
          booking.calendarUrl ? `Google Calendar: ${booking.calendarUrl}` : "",
          booking.topic ? `Topic: ${booking.topic}` : "",
        ]
          .filter(Boolean)
          .join("\n\n"),
        link: booking.meetingUrl || booking.calendarUrl || "",
      }).catch(() => {});
    }
  }

  if (isOneMin) booking.reminder1SentAt = now;
  else booking.reminder5SentAt = now;
  await booking.save();
}

/**
 * Overlap-guarded cron tick:
 * 1) Auto-generates & broadcasts meeting links at [T - 5 min, slotEnd + 30 min].
 * 2) Sends idempotent 5-min and 1-min reminders to BOTH client & consultant (SSE + Notification/FCM + Email).
 * 3) Auto-completes/closes bookings past slotEnd + 30 min so one payment cannot be reused.
 */
async function runMeetingCronTick() {
  if (tickRunning) return;
  tickRunning = true;
  const now = new Date();
  let generated = 0;
  let reminded5 = 0;
  let reminded1 = 0;
  let completed = 0;

  try {
    const activeBookings = await ConsultancyBooking.find({
      status: "paid",
      slotDate: { $ne: "" },
      slotStart: { $ne: "" },
    }).populate("consultant");

    for (const booking of activeBookings) {
      const window = getBookingWindow(booking);
      if (!window) continue;

      const nowMs = now.getTime();
      const startMs = window.slotStartAt.getTime();
      const endMs = window.slotEndAt.getTime();
      const opensMs = window.joinOpensAt.getTime();
      const reminder1Ms = startMs - REMINDER_1_MS;

      if (nowMs > window.sessionClosesAt.getTime()) {
        booking.status = "completed";
        booking.meetingStatus = "ended";
        booking.completedAt = now;
        await booking.save();
        const endedPayload = { bookingId: String(booking._id), meetingStatus: "ended", canJoin: false };
        emitToBooking(booking._id, "meeting_ended", endedPayload);
        if (booking.clientUser) emitToUser(booking.clientUser, "meeting_ended", endedPayload);
        if (booking.consultant?.user) emitToUser(booking.consultant.user, "meeting_ended", endedPayload);
        completed += 1;
        continue;
      }

      let justGenerated = false;
      if (nowMs >= opensMs && (!booking.meetingUrl || !booking.meetingGeneratedAt)) {
        await generateAndBroadcastMeeting(booking, booking.consultant, now);
        generated += 1;
        justGenerated = true;
      } else if (nowMs >= startMs && booking.meetingStatus !== "live" && booking.meetingUrl) {
        booking.meetingStatus = "live";
        await booking.save();
      }

      // 5-minute reminder (both Client & Consultant)
      if (nowMs >= opensMs && nowMs < startMs && !booking.reminder5SentAt) {
        // Avoid double email if generateAndBroadcastMeeting just emailed the link in this same tick
        await sendMeetingReminder({
          booking,
          consultant: booking.consultant,
          stage: "5min",
          sendEmail: !justGenerated,
          now,
        });
        reminded5 += 1;
      }

      // 1-minute urgent reminder (both Client & Consultant)
      if (nowMs >= reminder1Ms && nowMs < endMs && !booking.reminder1SentAt) {
        await sendMeetingReminder({
          booking,
          consultant: booking.consultant,
          stage: "1min",
          sendEmail: true,
          now,
        });
        reminded1 += 1;
      }
    }

    if (generated > 0 || reminded5 > 0 || reminded1 > 0 || completed > 0) {
      console.log(
        `[MeetingCron] generated=${generated} reminded5=${reminded5} reminded1=${reminded1} completed=${completed}`,
      );
    }
  } catch (err) {
    console.error("[MeetingCron] error:", err.message);
  } finally {
    tickRunning = false;
  }
}

function startMeetingCron(intervalMs = 15 * 1000) {
  if (cronTimer) return;
  // Run once immediately on boot, then every 15s
  runMeetingCronTick();
  cronTimer = setInterval(runMeetingCronTick, intervalMs);
  if (typeof cronTimer.unref === "function") cronTimer.unref();
  console.log(`[MeetingCron] started (checking every ${Math.round(intervalMs / 1000)}s)`);
}

function stopMeetingCron() {
  if (cronTimer) {
    clearInterval(cronTimer);
    cronTimer = null;
  }
}

module.exports = {
  JOIN_LEAD_MS,
  REMINDER_1_MS,
  SESSION_GRACE_MS,
  computeSlotWindow,
  getBookingWindow,
  buildPendingCalendarUrl,
  serializeBookingWithMeetingGate,
  serializeSlotWithMeetingGate,
  generateAndBroadcastMeeting,
  sendMeetingReminder,
  runMeetingCronTick,
  startMeetingCron,
  stopMeetingCron,
};
