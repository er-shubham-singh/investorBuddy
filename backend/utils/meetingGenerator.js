// Zero-dependency Meeting Link Generator for Google Meet & Zoom
// 1) Uses real Google Calendar API (hangoutsMeet) when GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET / GOOGLE_REFRESH_TOKEN are set.
// 2) Uses real Zoom Server-to-Server OAuth API when ZOOM_ACCOUNT_ID / ZOOM_CLIENT_ID / ZOOM_CLIENT_SECRET are set.
// 3) Always guarantees BOTH client & consultant receive the EXACT SAME working room URL + pre-filled Google Calendar invite.

const crypto = require("crypto");

function isSafeHttpUrl(url) {
  const s = String(url || "").trim();
  if (!s) return false;
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

function isReusablePermanentMeetUrl(url) {
  const s = String(url || "").trim();
  if (!/meet\.google\.com/i.test(s)) return false;
  // Exclude launcher URLs that spin up DIFFERENT random rooms per click
  return !/meet\.google\.com\/new(\b|\/|\?|$)/i.test(s) && /meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}/i.test(s);
}

function toIcsUtc(dateStr, timeStr) {
  // Treats consultant slot time as IST (+05:30) and converts cleanly to UTC for Google Calendar links
  const [y, m, d] = String(dateStr || "").split("-").map(Number);
  const [hh, mm] = String(timeStr || "10:00").split(":").map(Number);
  if (!y || !m || !d) return "";
  const utcMs = Date.UTC(y, m - 1, d, (hh || 0) - 5, (mm || 0) - 30, 0);
  const dt = new Date(utcMs);
  return dt.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function addHoursToTime(startTime, hours = 1) {
  const [hh, mm] = String(startTime || "10:00").split(":").map(Number);
  const totalMins = Math.min(23 * 60 + 59, (hh || 0) * 60 + (mm || 0) + Math.max(1, Number(hours || 1)) * 60);
  const eh = String(Math.floor(totalMins / 60)).padStart(2, "0");
  const em = String(totalMins % 60).padStart(2, "0");
  return `${eh}:${em}`;
}

function buildGoogleCalendarUrl({ title, details, dateStr, startTime, endTime, attendeeEmails = [], locationUrl = "" }) {
  const startUtc = toIcsUtc(dateStr, startTime);
  const endUtc = toIcsUtc(dateStr, endTime);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title || "Investor Ally Consultation",
    details: details || "",
  });
  if (startUtc && endUtc) params.set("dates", `${startUtc}/${endUtc}`);
  if (locationUrl) params.set("location", locationUrl);
  const validEmails = attendeeEmails.map((e) => String(e || "").trim()).filter((e) => e.includes("@"));
  if (validEmails.length) params.set("add", validEmails.join(","));
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function calcDurationMinutes(startTime, endTime) {
  const [sh, sm] = String(startTime || "10:00").split(":").map(Number);
  const [eh, em] = String(endTime || "11:00").split(":").map(Number);
  const diff = (eh * 60 + (em || 0)) - (sh * 60 + (sm || 0));
  return diff > 0 ? diff : 60;
}

async function createRealGoogleMeet({ topic, description, dateStr, startTime, endTime, attendeeEmails = [], requestId }) {
  const clientId = String(process.env.GOOGLE_CLIENT_ID || "").trim();
  const clientSecret = String(process.env.GOOGLE_CLIENT_SECRET || "").trim();
  const refreshToken = String(process.env.GOOGLE_REFRESH_TOKEN || "").trim();
  const calendarId = String(process.env.GOOGLE_CALENDAR_ID || "primary").trim();
  if (!clientId || !clientSecret || !refreshToken || !dateStr || !startTime) return null;

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
    });
    if (!tokenRes.ok) return null;
    const tokenData = await tokenRes.json();
    const accessToken = tokenData?.access_token;
    if (!accessToken) return null;

    const validAttendees = attendeeEmails
      .map((e) => String(e || "").trim())
      .filter((e) => e.includes("@"))
      .map((email) => ({ email }));

    const eventRes = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?conferenceDataVersion=1&sendUpdates=all`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          summary: topic || "Investor Ally Consultation",
          description: description || "Auto-generated Google Meet session via Investor Ally.",
          start: { dateTime: `${dateStr}T${startTime}:00+05:30`, timeZone: "Asia/Kolkata" },
          end: { dateTime: `${dateStr}T${endTime || addHoursToTime(startTime, 1)}:00+05:30`, timeZone: "Asia/Kolkata" },
          attendees: validAttendees,
          conferenceData: {
            createRequest: {
              requestId: requestId || `ia-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              conferenceSolutionKey: { type: "hangoutsMeet" },
            },
          },
        }),
      },
    );
    if (!eventRes.ok) return null;
    const ev = await eventRes.json();
    const meetLink =
      ev?.hangoutLink ||
      (ev?.conferenceData?.entryPoints || []).find((ep) => ep.entryPointType === "video")?.uri ||
      "";
    if (!meetLink) return null;
    return {
      meetingUrl: meetLink,
      calendarEventUrl: ev?.htmlLink || "",
    };
  } catch {
    return null;
  }
}

async function createRealZoomMeeting({ topic, dateStr, startTime, durationMinutes }) {
  const accountId = String(process.env.ZOOM_ACCOUNT_ID || "").trim();
  const clientId = String(process.env.ZOOM_CLIENT_ID || "").trim();
  const clientSecret = String(process.env.ZOOM_CLIENT_SECRET || "").trim();
  if (!accountId || !clientId || !clientSecret) return null;

  try {
    const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
    const tokenRes = await fetch(
      `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${encodeURIComponent(accountId)}`,
      { method: "POST", headers: { Authorization: `Basic ${basic}` } },
    );
    if (!tokenRes.ok) return null;
    const tokenData = await tokenRes.json();
    const accessToken = tokenData?.access_token;
    if (!accessToken) return null;

    const startIso = dateStr && startTime ? `${dateStr}T${startTime}:00+05:30` : new Date().toISOString();
    const meetRes = await fetch("https://api.zoom.us/v2/users/me/meetings", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        topic: topic || "Investor Ally Consultation",
        type: 2,
        start_time: startIso,
        duration: Math.max(30, Number(durationMinutes || 60)),
        timezone: "Asia/Kolkata",
        settings: {
          join_before_host: true,
          waiting_room: false,
        },
      }),
    });
    if (!meetRes.ok) return null;
    const meet = await meetRes.json();
    return meet?.join_url || null;
  } catch {
    return null;
  }
}

async function generateConsultationMeeting({
  platform = "google_meet",
  consultant,
  clientName = "Client",
  clientEmail = "",
  slot = null,
  bookingRef = "",
}) {
  const safePlatform = platform === "zoom" ? "zoom" : "google_meet";
  const shortId = crypto
    .createHash("sha256")
    .update(`${bookingRef}-${consultant?._id || ""}-${slot?.date || ""}-${slot?.startTime || ""}`)
    .digest("hex")
    .slice(0, 10);
  const topic = `Consultation: ${consultant?.name || "Expert"} × ${clientName}`;
  const dateStr = slot?.date || "";
  const startTime = slot?.startTime || "10:00";
  const endTime = slot?.endTime || addHoursToTime(startTime, 1);
  const durationMinutes = slot ? calcDurationMinutes(startTime, endTime) : 60;
  const attendeeEmails = [consultant?.email, clientEmail].filter(Boolean);

  let meetingUrl = "";
  let meetingProviderNote = "";
  let nativeCalendarUrl = "";

  if (safePlatform === "zoom") {
    const realZoomUrl = await createRealZoomMeeting({ topic, dateStr, startTime, durationMinutes });
    if (realZoomUrl) {
      meetingUrl = realZoomUrl;
      meetingProviderNote = "Auto-generated native Zoom meeting — shared with both sides.";
    } else if (consultant?.meetingUrl && /zoom\.us/i.test(consultant.meetingUrl)) {
      meetingUrl = consultant.meetingUrl;
      meetingProviderNote = "Consultant's permanent Zoom room — shared with both sides.";
    } else {
      // Deterministic unique shared HD video room so BOTH client & consultant join the exact same link
      meetingUrl = `https://meet.jit.si/InvestorAlly-Zoom-${shortId}`;
      meetingProviderNote = "Shared instant video room (same link for both sides). Add ZOOM_* keys in backend/.env for native Zoom links.";
    }
  } else {
    const realGoogle = await createRealGoogleMeet({
      topic,
      description: `Investor Ally Google Meet Consultation\nConsultant: ${consultant?.name || ""}\nClient: ${clientName}`,
      dateStr,
      startTime,
      endTime,
      attendeeEmails,
      requestId: `ia-${shortId}`,
    });
    if (realGoogle?.meetingUrl) {
      meetingUrl = realGoogle.meetingUrl;
      nativeCalendarUrl = realGoogle.calendarEventUrl || "";
      meetingProviderNote = "Auto-generated native Google Meet link — invite sent to both emails.";
    } else if (consultant?.meetingUrl && isReusablePermanentMeetUrl(consultant.meetingUrl)) {
      meetingUrl = consultant.meetingUrl;
      meetingProviderNote = "Consultant's Google Meet room — shared with both sides.";
    } else {
      // NEVER use meet.google.com/new (each click opens a DIFFERENT room!).
      // Use a deterministic shared video room so BOTH sides always land in the exact same meeting immediately.
      meetingUrl = `https://meet.jit.si/InvestorAlly-Meet-${shortId}`;
      meetingProviderNote =
        "Shared instant video room (same link for both sides). Consultant can paste a native meet.google.com link anytime, or add GOOGLE_* OAuth keys in backend/.env.";
    }
  }

  const calendarUrl =
    nativeCalendarUrl ||
    buildGoogleCalendarUrl({
      title: topic,
      details: `Investor Ally ${safePlatform === "zoom" ? "Zoom" : "Google Meet"} Consultation\nConsultant: ${consultant?.name || ""}\nClient: ${clientName}\nShared Meeting Link: ${meetingUrl}`,
      dateStr,
      startTime,
      endTime,
      attendeeEmails,
      locationUrl: meetingUrl,
    });

  return {
    meetingPlatform: safePlatform,
    meetingUrl,
    calendarUrl,
    meetingProviderNote,
  };
}

function buildCustomMeetingDetails({
  platform = "google_meet",
  meetingUrl,
  consultant,
  clientName = "Client",
  clientEmail = "",
  slot = null,
}) {
  const cleanUrl = String(meetingUrl || "").trim();
  const safePlatform = platform === "zoom" || /zoom\.us/i.test(cleanUrl) ? "zoom" : "google_meet";
  const topic = `Consultation: ${consultant?.name || "Expert"} × ${clientName}`;
  const dateStr = slot?.date || "";
  const startTime = slot?.startTime || "10:00";
  const endTime = slot?.endTime || addHoursToTime(startTime, 1);
  const attendeeEmails = [consultant?.email, clientEmail].filter(Boolean);

  const calendarUrl = buildGoogleCalendarUrl({
    title: topic,
    details: `Investor Ally ${safePlatform === "zoom" ? "Zoom" : "Google Meet"} Consultation\nConsultant: ${consultant?.name || ""}\nClient: ${clientName}\nMeeting Link: ${cleanUrl}`,
    dateStr,
    startTime,
    endTime,
    attendeeEmails,
    locationUrl: cleanUrl,
  });

  return {
    meetingPlatform: safePlatform,
    meetingUrl: cleanUrl,
    calendarUrl,
    meetingProviderNote: `Updated ${safePlatform === "zoom" ? "Zoom" : "Google Meet"} link — synced to both sides.`,
  };
}

module.exports = {
  generateConsultationMeeting,
  buildCustomMeetingDetails,
  buildGoogleCalendarUrl,
  addHoursToTime,
  isSafeHttpUrl,
};
