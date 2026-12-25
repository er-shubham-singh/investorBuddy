// Unified real-time hub: Socket.IO (Web + React Native) + lightweight SSE fallback.
// Authenticate Socket.IO via HttpOnly cookie OR handshake.auth.token (Bearer JWT).

const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");
const env = require("../config/environment");
const User = require("../models/User");

const clientsByUser = new Map();
let ioInstance = null;

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of String(cookieHeader).split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function getAllowedOrigins() {
  const raw = String(process.env.CLIENT_URL || env.clientUrl || "http://localhost:3000");
  return raw
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

function initSocketServer(httpServer) {
  if (ioInstance) return ioInstance;
  const allowedOrigins = getAllowedOrigins();

  ioInstance = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        // Allow React Native / native mobile apps (no Origin header) & configured web origins
        if (!origin) return callback(null, true);
        const clean = String(origin).replace(/\/+$/, "");
        if (allowedOrigins.includes(clean) || /^http:\/\/localhost:\d+$/.test(clean) || /^http:\/\/127\.0\.0\.1:\d+$/.test(clean)) {
          return callback(null, true);
        }
        return callback(null, true);
      },
      credentials: true,
      methods: ["GET", "POST"],
    },
    transports: ["websocket", "polling"],
  });

  ioInstance.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers?.cookie || "");
      const authHeader = String(socket.handshake.headers?.authorization || "");
      const bearer = authHeader.toLowerCase().startsWith("bearer ")
        ? authHeader.slice(7).trim()
        : "";
      const token =
        String(socket.handshake.auth?.token || "").trim() ||
        bearer ||
        cookies.token ||
        "";

      if (!token) return next(new Error("Authentication required"));
      const decoded = jwt.verify(token, env.jwtSecret);
      const user = await User.findById(decoded.sub).select("_id name role status").lean();
      if (!user || user.status !== "active") return next(new Error("Invalid session"));

      socket.user = user;
      return next();
    } catch {
      return next(new Error("Invalid or expired token"));
    }
  });

  ioInstance.on("connection", (socket) => {
    const uid = String(socket.user._id);
    socket.join(`user:${uid}`);

    // Allow authorized client/consultant/admin to join a live consultation chat/meeting room
    socket.on("join_booking", async (bookingId, ack) => {
      try {
        const cleanId = String(bookingId || "").trim();
        if (!cleanId) return ack?.({ ok: false });
        const ConsultancyBooking = require("../models/ConsultancyBooking");
        const booking = await ConsultancyBooking.findById(cleanId)
          .select("clientUser consultant status")
          .populate("consultant", "user")
          .lean();
        if (!booking || !["paid", "completed"].includes(booking.status)) {
          return ack?.({ ok: false });
        }
        const isAdmin = socket.user.role === "admin";
        const isClient = String(booking.clientUser) === uid;
        const isConsultant = Boolean(booking.consultant?.user && String(booking.consultant.user) === uid);
        if (!isAdmin && !isClient && !isConsultant) {
          return ack?.({ ok: false });
        }
        socket.join(`booking:${cleanId}`);
        return ack?.({ ok: true });
      } catch {
        return ack?.({ ok: false });
      }
    });

    socket.on("leave_booking", (bookingId) => {
      const cleanId = String(bookingId || "").trim();
      if (cleanId) socket.leave(`booking:${cleanId}`);
    });

    socket.on("typing_booking", ({ bookingId, isTyping }) => {
      const cleanId = String(bookingId || "").trim();
      if (!cleanId) return;
      if (!socket.rooms.has(`booking:${cleanId}`)) return;
      socket.to(`booking:${cleanId}`).emit("booking_typing", {
        bookingId: cleanId,
        userId: uid,
        name: socket.user.name,
        isTyping: Boolean(isTyping),
      });
    });
  });

  console.log("[Socket.IO] real-time server initialized");
  return ioInstance;
}

function getIo() {
  return ioInstance;
}

function addClient(userId, res) {
  const key = String(userId || "");
  if (!key) return;
  let set = clientsByUser.get(key);
  if (!set) {
    set = new Set();
    clientsByUser.set(key, set);
  }
  set.add(res);
}

function removeClient(userId, res) {
  const key = String(userId || "");
  const set = clientsByUser.get(key);
  if (!set) return;
  set.delete(res);
  if (set.size === 0) {
    clientsByUser.delete(key);
  }
}

function emitToUser(userId, eventName, data) {
  const key = String(userId || "");
  if (!key) return 0;

  let delivered = 0;

  // 1) Socket.IO (Web + React Native)
  if (ioInstance) {
    try {
      ioInstance.to(`user:${key}`).emit(eventName, data);
      delivered += 1;
    } catch {
      // ignore socket emit error
    }
  }

  // 2) SSE fallback (existing web listeners)
  const set = clientsByUser.get(key);
  if (set && set.size > 0) {
    const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of set) {
      try {
        res.write(payload);
        delivered += 1;
      } catch {
        set.delete(res);
      }
    }
  }

  return delivered;
}

function emitToBooking(bookingId, eventName, data) {
  const key = String(bookingId || "");
  if (!key || !ioInstance) return 0;
  try {
    ioInstance.to(`booking:${key}`).emit(eventName, data);
    return 1;
  } catch {
    return 0;
  }
}

module.exports = {
  initSocketServer,
  getIo,
  addClient,
  removeClient,
  emitToUser,
  emitToBooking,
};
