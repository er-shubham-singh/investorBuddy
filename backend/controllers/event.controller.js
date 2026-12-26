const mongoose = require("mongoose");
const Event = require("../models/Event");
const EventRegistration = require("../models/EventRegistration");
const { isZohoEmailConfigured, sendZohoEmail } = require("../utils/zohoEmail");
const { broadcastToAllUsers } = require("../utils/notifications");

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
}

async function generateUniqueSlug(title, excludeId = null) {
  const base = slugify(title) || `event-${Date.now()}`;
  let slug = base;
  let counter = 1;
  while (true) {
    const query = { slug };
    if (excludeId) query._id = { $ne: excludeId };
    const exists = await Event.exists(query);
    if (!exists) return slug;
    counter += 1;
    slug = `${base}-${counter}`;
  }
}

exports.listPublic = async (req, res) => {
  const scope = String(req.query.scope || "upcoming").toLowerCase(); // upcoming | past | all
  const mode = String(req.query.mode || "").trim();
  const category = String(req.query.category || "").trim();
  const q = String(req.query.q || "").trim();

  const filter = { isPublished: true };
  const now = new Date();
  if (scope === "upcoming") {
    filter.$or = [{ endAt: { $gte: now } }, { endAt: null, startAt: { $gte: new Date(now.getTime() - 3 * 3600 * 1000) } }];
  } else if (scope === "past") {
    filter.startAt = { $lt: new Date(now.getTime() - 3 * 3600 * 1000) };
  }
  if (mode && mode !== "All") filter.mode = mode;
  if (category && category !== "All") filter.category = category;
  if (q) {
    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const textMatch = [
      { title: new RegExp(safe, "i") },
      { summary: new RegExp(safe, "i") },
      { venue: new RegExp(safe, "i") },
      { hostSpeaker: new RegExp(safe, "i") },
    ];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: textMatch }];
      delete filter.$or;
    } else {
      filter.$or = textMatch;
    }
  }

  const events = await Event.find(filter)
    .sort({ isFeatured: -1, startAt: scope === "past" ? -1 : 1 })
    .lean();

  let registeredSet = new Set();
  if (req.user?.email) {
    const regs = await EventRegistration.find({
      email: String(req.user.email).toLowerCase(),
      status: "registered",
    })
      .select("event")
      .lean();
    registeredSet = new Set(regs.map((r) => String(r.event)));
  }

  res.json({
    success: true,
    data: {
      events: events.map((ev) => ({
        ...ev,
        isRegistered: registeredSet.has(String(ev._id)),
        spotsLeft: ev.capacity > 0 ? Math.max(0, ev.capacity - Number(ev.attendeesCount || 0)) : null,
      })),
    },
  });
};

exports.getBySlugOrId = async (req, res) => {
  const key = String(req.params.slugOrId || "").trim();
  const isObjId = mongoose.Types.ObjectId.isValid(key);
  const event = await Event.findOne(isObjId ? { $or: [{ _id: key }, { slug: key }] } : { slug: key }).lean();
  if (!event || (!event.isPublished && req.user?.role !== "admin")) {
    return res.status(404).json({ success: false, message: "Event not found." });
  }

  let isRegistered = false;
  if (req.user?.email) {
    isRegistered = Boolean(
      await EventRegistration.exists({
        event: event._id,
        email: String(req.user.email).toLowerCase(),
        status: "registered",
      }),
    );
  }

  res.json({
    success: true,
    data: {
      event: {
        ...event,
        isRegistered,
        spotsLeft: event.capacity > 0 ? Math.max(0, event.capacity - Number(event.attendeesCount || 0)) : null,
      },
    },
  });
};

exports.register = async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event || !event.isPublished) {
    return res.status(404).json({ success: false, message: "Event not found." });
  }
  if (!event.registrationOpen) {
    return res.status(400).json({ success: false, message: "Registration is closed for this event." });
  }

  const name = String(req.body?.name || req.user?.name || "").trim();
  const email = String(req.body?.email || req.user?.email || "").trim().toLowerCase();
  const phone = String(req.body?.phone || req.user?.phone || "").trim();
  const company = String(req.body?.company || req.user?.company || "").trim();
  const role = String(req.body?.role || req.user?.role || "").trim();
  const note = String(req.body?.note || "").trim();

  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ success: false, message: "Please provide your full name and a valid email address." });
  }

  const existing = await EventRegistration.findOne({ event: event._id, email }).lean();
  if (existing && existing.status === "registered") {
    return res.json({
      success: true,
      message: "You are already registered for this event!",
      data: { registration: existing, alreadyRegistered: true, meetingUrl: event.meetingUrl || "" },
    });
  }

  if (event.capacity > 0 && Number(event.attendeesCount || 0) >= event.capacity) {
    return res.status(400).json({ success: false, message: "This event has reached full capacity." });
  }

  const registration = await EventRegistration.findOneAndUpdate(
    { event: event._id, email },
    {
      $set: {
        user: req.user?._id || null,
        name,
        email,
        phone,
        company,
        role,
        note,
        status: "registered",
      },
    },
    { upsert: true, returnDocument: "after" },
  );

  await Event.findByIdAndUpdate(event._id, { $inc: { attendeesCount: 1 } }).catch(() => {});

  if (isZohoEmailConfigured()) {
    const startText = event.startAt
      ? new Date(event.startAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
      : "TBA";
    sendZohoEmail({
      to: { email, name },
      title: `Seat Confirmed: ${event.title}`,
      message: [
        `Hi ${name},`,
        "",
        `Your spot is confirmed for "${event.title}".`,
        `Date & Time: ${startText} (${event.timezone || "IST"})`,
        `Mode: ${event.mode}`,
        `Venue / Details: ${event.venue || "Online"}`,
        event.meetingUrl ? `Join Link: ${event.meetingUrl}` : "",
        "",
        "We look forward to seeing you there!",
      ]
        .filter(Boolean)
        .join("\n"),
      link: `https://www.investorally.cv/events/${event.slug}`,
    }).catch(() => {});
  }

  res.status(201).json({
    success: true,
    message: `You're registered for "${event.title}"!`,
    data: {
      registration,
      attendeesCount: Number(event.attendeesCount || 0) + 1,
      meetingUrl: event.meetingUrl || "",
    },
  });
};

// ===== ADMIN HANDLERS =====

exports.adminList = async (req, res) => {
  const events = await Event.find().sort({ startAt: -1 }).lean();
  res.json({ success: true, data: { events } });
};

exports.adminCreate = async (req, res) => {
  const body = req.body || {};
  const title = String(body.title || "").trim();
  if (!title) return res.status(400).json({ success: false, message: "Event title is required." });
  const startAt = body.startAt ? new Date(body.startAt) : null;
  if (!startAt || Number.isNaN(startAt.getTime())) {
    return res.status(400).json({ success: false, message: "Valid event start date & time is required." });
  }
  const endAt = body.endAt ? new Date(body.endAt) : null;

  const slug = await generateUniqueSlug(body.slug || title);
  const event = await Event.create({
    title,
    slug,
    summary: String(body.summary || "").trim(),
    description: String(body.description || "").trim(),
    bannerImage: String(body.bannerImage || "").trim(),
    category: ["Pitch Day", "Demo Day", "Webinar", "Workshop", "Networking", "Summit", "AMA", "Other"].includes(
      body.category,
    )
      ? body.category
      : "Webinar",
    mode: ["Online", "In-Person", "Hybrid"].includes(body.mode) ? body.mode : "Online",
    venue: String(body.venue || "Online (Zoom / Google Meet)").trim(),
    meetingUrl: String(body.meetingUrl || "").trim(),
    startAt,
    endAt: endAt && !Number.isNaN(endAt.getTime()) ? endAt : null,
    timezone: String(body.timezone || "IST (UTC+5:30)").trim(),
    organizerName: String(body.organizerName || "Investor Ally").trim(),
    hostSpeaker: String(body.hostSpeaker || "").trim(),
    capacity: Math.max(0, Number(body.capacity || 0)),
    registrationOpen: body.registrationOpen !== false,
    isFeatured: Boolean(body.isFeatured),
    isPublished: body.isPublished !== false,
    createdBy: req.user._id,
  });

  const notifyCategories = Array.isArray(body.notifyCategories) ? body.notifyCategories : ["all"];
  const shouldNotify = event.isPublished && !notifyCategories.includes("none") && notifyCategories.length > 0;
  if (shouldNotify) {
    const startLabel = new Date(event.startAt).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
    broadcastToAllUsers({
      title: `New Event: ${event.title}`,
      message: `${event.summary || `${event.category} (${event.mode})`} — ${startLabel}. Open for everyone — reserve your free seat!`,
      link: `/events/${event.slug}`,
      targetCategories: notifyCategories,
      meta: { kind: "new_event", eventId: String(event._id), tag: `event-${event._id}` },
    }).catch(() => {});
  }

  res.status(201).json({
    success: true,
    message: shouldNotify
      ? `Event created & notification queued for ${notifyCategories.includes("all") ? "all users" : notifyCategories.join(", ")}.`
      : event.isPublished
        ? "Event created (no notifications sent)."
        : "Event saved as draft.",
    data: { event },
  });
};

exports.adminUpdate = async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json({ success: false, message: "Event not found." });
  const wasPublished = Boolean(event.isPublished);

  const body = req.body || {};
  if (body.title !== undefined) {
    const title = String(body.title).trim();
    if (!title) return res.status(400).json({ success: false, message: "Event title cannot be empty." });
    event.title = title;
  }
  if (body.slug !== undefined && String(body.slug).trim()) {
    event.slug = await generateUniqueSlug(body.slug, event._id);
  }
  if (body.summary !== undefined) event.summary = String(body.summary).trim();
  if (body.description !== undefined) event.description = String(body.description).trim();
  if (body.bannerImage !== undefined) event.bannerImage = String(body.bannerImage).trim();
  if (body.category !== undefined) event.category = String(body.category).trim();
  if (body.mode !== undefined && ["Online", "In-Person", "Hybrid"].includes(body.mode)) event.mode = body.mode;
  if (body.venue !== undefined) event.venue = String(body.venue).trim();
  if (body.meetingUrl !== undefined) event.meetingUrl = String(body.meetingUrl).trim();
  if (body.startAt !== undefined) {
    const d = new Date(body.startAt);
    if (!Number.isNaN(d.getTime())) event.startAt = d;
  }
  if (body.endAt !== undefined) {
    event.endAt = body.endAt ? new Date(body.endAt) : null;
  }
  if (body.timezone !== undefined) event.timezone = String(body.timezone).trim();
  if (body.organizerName !== undefined) event.organizerName = String(body.organizerName).trim();
  if (body.hostSpeaker !== undefined) event.hostSpeaker = String(body.hostSpeaker).trim();
  if (body.capacity !== undefined) event.capacity = Math.max(0, Number(body.capacity || 0));
  if (body.registrationOpen !== undefined) event.registrationOpen = Boolean(body.registrationOpen);
  if (body.isFeatured !== undefined) event.isFeatured = Boolean(body.isFeatured);
  if (body.isPublished !== undefined) event.isPublished = Boolean(body.isPublished);

  await event.save();

  const notifyCategories = Array.isArray(body.notifyCategories) ? body.notifyCategories : ["all"];
  const shouldNotify = !wasPublished && event.isPublished && !notifyCategories.includes("none") && notifyCategories.length > 0;
  if (shouldNotify) {
    const startLabel = new Date(event.startAt).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
    broadcastToAllUsers({
      title: `New Event: ${event.title}`,
      message: `${event.summary || `${event.category} (${event.mode})`} — ${startLabel}. Open for everyone — reserve your free seat!`,
      link: `/events/${event.slug}`,
      targetCategories: notifyCategories,
      meta: { kind: "new_event", eventId: String(event._id), tag: `event-${event._id}` },
    }).catch(() => {});
  }

  res.json({
    success: true,
    message: shouldNotify
      ? `Event published & notification queued for ${notifyCategories.includes("all") ? "all users" : notifyCategories.join(", ")}.`
      : "Event updated successfully.",
    data: { event },
  });
};

exports.adminDelete = async (req, res) => {
  const event = await Event.findByIdAndDelete(req.params.id);
  if (!event) return res.status(404).json({ success: false, message: "Event not found." });
  await EventRegistration.deleteMany({ event: event._id }).catch(() => {});
  res.json({ success: true, message: "Event deleted." });
};

exports.adminAttendees = async (req, res) => {
  const event = await Event.findById(req.params.id).select("title startAt venue mode").lean();
  if (!event) return res.status(404).json({ success: false, message: "Event not found." });
  const attendees = await EventRegistration.find({ event: event._id })
    .sort({ createdAt: -1 })
    .lean();
  res.json({ success: true, data: { event, attendees } });
};
