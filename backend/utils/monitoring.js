const AnalyticsEvent = require("../models/AnalyticsEvent");

function logEvent(payload) {
  try {
    if (!payload?.type) return;
    AnalyticsEvent.create(payload).catch(() => {});
  } catch {
    // Monitoring must never interrupt user requests
  }
}

function logRegistration(user, provider = "email") {
  if (!user?._id) return;
  logEvent({
    type: "registration",
    eventName: "user_registered",
    user: user._id,
    role: user.role || "user",
    meta: { provider },
  });
}

function logConversion(eventName, { user = null, role = "", path = "", meta = {} } = {}) {
  if (!eventName) return;
  logEvent({
    type: "conversion",
    eventName: String(eventName).slice(0, 80),
    path: String(path || "").slice(0, 300),
    user: user?._id || user || null,
    role: role || user?.role || "",
    meta,
  });
}

function logServerError(err, req, statusCode = 500) {
  logEvent({
    type: "error",
    eventName: "server_error",
    source: "server",
    path: String(req?.originalUrl || "").slice(0, 300),
    statusCode: Number(statusCode || 500),
    message: String(err?.message || "Internal server error").slice(0, 1200),
    user: req?.user?._id || null,
    role: req?.user?.role || "",
    meta: { method: req?.method || "" },
  });
}

module.exports = {
  logEvent,
  logRegistration,
  logConversion,
  logServerError,
};
