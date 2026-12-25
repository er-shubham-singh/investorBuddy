// Zero-dependency Meeting Link Generator for Google Meet & Zoom
// Uses real Zoom Server-to-Server OAuth API when ZOOM_ACCOUNT_ID / ZOOM_CLIENT_ID / ZOOM_CLIENT_SECRET are set.
// Always falls back cleanly to real, working URLs (Google Calendar Meet invite / Jitsi instant room).

const crypto = require("crypto");

function toIcsUtc(dateStr, timeStr) {
  // Treats consultant slot time as IST (+05:30) and converts cleanly to UTC for Google Calendar links
  const [y, m, d] = String(dateStr || "").split("-").map(Number);
  const [hh, mm] = String(timeStr || "10:00").split(":").map(Number);
  if (!y || !m || !d) return "";
  const utcMs = Date.UTC(y, m - 1, d, (hh || 0) - 5, (mm || 0) - 30, 0);
  const dt = new Date(utcMs);
  return dt.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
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

function calcDurationMinutes(startTime, endTime) {
  const [sh, sm] = String(startTime || "10:00").split(":").map(Number);
  const [eh, em] = String(endTime || "11:00").split(":").map(Number);
  const diff = (eh * 60 + (em || 0)) - (sh * 60 + (sm || 0));
  return diff > 0 ? diff : 60;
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
  const shortId = crypto.createHash("sha256").update(`${bookingRef}-${Date.now()}-${Math.random()}`).digest("hex").slice(0, 8);
  const topic = `Consultation: ${consultant?.name || "Expert"} × ${clientName}`;
  const dateStr = slot?.date || "";
  const startTime = slot?.startTime || "10:00";
  const endTime = slot?.endTime || "11:00";
  const durationMinutes = slot ? calcDurationMinutes(startTime, endTime) : 60;
  const attendeeEmails = [consultant?.email, clientEmail].filter(Boolean);

  let meetingUrl = "";
  let meetingProviderNote = "";

  if (safePlatform === "zoom") {
    const realZoomUrl = await createRealZoomMeeting({ topic, dateStr, startTime, durationMinutes });
    if (realZoomUrl) {
      meetingUrl = realZoomUrl;
      meetingProviderNote = "Auto-generated Zoom Meeting";
    } else if (consultant?.meetingUrl && /zoom\.us/i.test(consultant.meetingUrl)) {
      meetingUrl = consultant.meetingUrl;
      meetingProviderNote = "Consultant Zoom Room";
    } else {
      // Always working, zero-login instant HD video room fallback
      meetingUrl = `https://meet.jit.si/InvestorAlly-Zoom-${shortId}`;
      meetingProviderNote = "Instant Video Room (add ZOOM_* keys in backend/.env for native Zoom API links)";
    }
  } else {
    if (consultant?.meetingUrl && /meet\.google\.com/i.test(consultant.meetingUrl)) {
      meetingUrl = consultant.meetingUrl;
      meetingProviderNote = "Consultant Google Meet Room";
    } else {
      meetingUrl = `https://meet.google.com/new`;
      meetingProviderNote = "Instant Google Meet launcher (use Add to Google Calendar to create & invite both emails)";
    }
  }

  const calendarUrl = buildGoogleCalendarUrl({
    title: topic,
    details: `Investor Ally ${safePlatform === "zoom" ? "Zoom" : "Google Meet"} Consultation\nConsultant: ${consultant?.name || ""}\nClient: ${clientName}\nMeeting Link: ${meetingUrl}`,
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

module.exports = {
  generateConsultationMeeting,
  buildGoogleCalendarUrl,
};
