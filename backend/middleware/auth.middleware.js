const jwt = require("jsonwebtoken");
const env = require("../config/environment");
const User = require("../models/User");

async function resolveUserFromRequest(req) {
  const authHeader = req.headers.authorization || "";
  const bearerToken = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const token = bearerToken || req.cookies?.token || "";
  if (!token) return null;
  const decoded = jwt.verify(token, env.jwtSecret);
  const user = await User.findById(decoded.sub).select("-password");
  if (!user || user.status !== "active") return null;
  return user;
}

async function protect(req, res, next) {
  try {
    const user = await resolveUserFromRequest(req);
    if (!user) return res.status(401).json({ success: false, message: "Authentication required" });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ success: false, message: "Invalid or expired token" });
  }
}

async function optionalAuth(req, res, next) {
  try {
    const user = await resolveUserFromRequest(req);
    if (user) req.user = user;
  } catch {
    // Ignore invalid optional tokens on public routes
  }
  next();
}

protect.optionalAuth = optionalAuth;
module.exports = protect;
