const User = require("../models/User");
const generateToken = require("../utils/generateToken");

function setTokenCookie(res, token) {
  res.cookie("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

exports.register = async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password) return res.status(400).json({ success: false, message: "Name, email and password are required" });
  if (await User.findOne({ email })) return res.status(409).json({ success: false, message: "Email is already registered" });
  const safeRole = ["founder", "investor", "cofounder"].includes(role) ? role : "founder";
  const user = await User.create({ name, email, password, role: safeRole });
  const token = generateToken(user);
  setTokenCookie(res, token);
  res.status(201).json({ success: true, message: "Account created", data: { user: { id: user._id, name: user.name, email: user.email, role: user.role }, token } });
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ success: false, message: "Email and password are required" });
  const user = await User.findOne({ email }).select("+password");
  if (!user || !(await user.comparePassword(password))) return res.status(401).json({ success: false, message: "Invalid email or password" });
  if (user.status !== "active") return res.status(403).json({ success: false, message: "Account is not active" });
  const token = generateToken(user);
  setTokenCookie(res, token);
  res.json({ success: true, message: "Logged in", data: { user: { id: user._id, name: user.name, email: user.email, role: user.role }, token } });
};

exports.logout = (req, res) => {
  res.clearCookie("token");
  res.json({ success: true, message: "Logged out" });
};

exports.me = (req, res) => {
  res.json({ success: true, data: { user: req.user } });
};
