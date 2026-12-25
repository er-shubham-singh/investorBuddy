const router = require("express").Router();
const EmailPreference = require("../models/EmailPreference");
const { verifyUnsubscribeToken } = require("../utils/zohoEmail");

function normalizeEmail(raw) {
  return String(raw || "").trim().toLowerCase();
}

function validateRequest(req, res) {
  const email = normalizeEmail(req.method === "GET" ? req.query.email : req.body?.email);
  const token = String(req.method === "GET" ? req.query.token : req.body?.token || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !token) {
    res.status(400).json({ success: false, message: "Invalid unsubscribe link." });
    return null;
  }
  if (!verifyUnsubscribeToken(email, token)) {
    res.status(403).json({ success: false, message: "This unsubscribe link is invalid or expired." });
    return null;
  }
  return { email, token };
}

router.get("/status", async (req, res) => {
  const valid = validateRequest(req, res);
  if (!valid) return;
  const pref = await EmailPreference.findOne({ email: valid.email }).lean();
  res.json({
    success: true,
    data: {
      email: valid.email,
      unsubscribed: Boolean(pref?.unsubscribed),
      unsubscribedAt: pref?.unsubscribedAt || null,
    },
  });
});

router.post("/unsubscribe", async (req, res) => {
  const valid = validateRequest(req, res);
  if (!valid) return;
  const reason = String(req.body?.reason || "").trim().slice(0, 300);
  const doc = await EmailPreference.findOneAndUpdate(
    { email: valid.email },
    {
      $set: {
        email: valid.email,
        unsubscribed: true,
        unsubscribedAt: new Date(),
        ...(reason ? { reason } : {}),
      },
    },
    { upsert: true, returnDocument: "after" },
  );
  res.json({
    success: true,
    message: "You have been unsubscribed from emails.",
    data: {
      email: doc.email,
      unsubscribed: Boolean(doc.unsubscribed),
      unsubscribedAt: doc.unsubscribedAt,
    },
  });
});

router.post("/resubscribe", async (req, res) => {
  const valid = validateRequest(req, res);
  if (!valid) return;
  const doc = await EmailPreference.findOneAndUpdate(
    { email: valid.email },
    {
      $set: {
        email: valid.email,
        unsubscribed: false,
        resubscribedAt: new Date(),
      },
    },
    { upsert: true, returnDocument: "after" },
  );
  res.json({
    success: true,
    message: "You have been re-subscribed to emails.",
    data: {
      email: doc.email,
      unsubscribed: Boolean(doc.unsubscribed),
      resubscribedAt: doc.resubscribedAt,
    },
  });
});

module.exports = router;
