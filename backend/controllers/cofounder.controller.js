const Cofounder = require("../models/Cofounder");
const User = require("../models/User");

exports.list = async (req, res) => {
  const filter = { status: "published" };
  if (req.query.availability) filter.availability = req.query.availability;
  if (req.query.industry) filter.industries = req.query.industry;
  if (req.query.search) {
    const regex = new RegExp(req.query.search, "i");
    filter.$or = [{ name: regex }, { skills: regex }, { experience: regex }, { location: regex }];
  }
  const rows = await Cofounder.find(filter)
    .populate("user", "email isEmailVerified")
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  const cofounders = rows.map((cf) => {
    const linked = cf.user && typeof cf.user === "object" ? cf.user : null;
    const isEmailVerified = Boolean(linked && linked.isEmailVerified);
    return {
      ...cf,
      user: linked ? linked._id : cf.user || null,
      canChat: isEmailVerified,
      hasEmail: Boolean(linked?.email),
    };
  });
  res.json({ success: true, data: { cofounders } });
};

exports.getMine = async (req, res) => {
  const cofounder = await Cofounder.findOne({ user: req.user._id });
  res.json({ success: true, data: { cofounder } });
};

exports.upsertMine = async (req, res) => {
  const cleanName = String(req.body.name || req.user.name || "").trim();
  if (!cleanName) {
    return res.status(400).json({ success: false, message: "Full name is required." });
  }
  const payload = {
    user: req.user._id,
    name: cleanName,
    skills: Array.isArray(req.body.skills) ? req.body.skills : [],
    experience: req.body.experience || "",
    industries: Array.isArray(req.body.industries) ? req.body.industries : [],
    location: req.body.location || "",
    startupInterests: Array.isArray(req.body.startupInterests) ? req.body.startupInterests : [],
    availability: ["Full-time", "Part-time", "Advisory"].includes(req.body.availability) ? req.body.availability : "Full-time",
    status: req.user.role === "admin" ? req.body.status || "published" : "published",
  };
  const cofounder = await Cofounder.findOneAndUpdate(
    { user: req.user._id },
    payload,
    { upsert: true, new: true, runValidators: true },
  );
  if (!String(req.user.name || "").trim() || req.body.name) {
    await User.findByIdAndUpdate(req.user._id, { $set: { name: cleanName } }).catch(() => {});
  }
  res.json({ success: true, message: "Co-founder profile saved", data: { cofounder } });
};

exports.adminList = async (req, res) => {
  const cofounders = await Cofounder.find().sort({ createdAt: -1 }).limit(100);
  res.json({ success: true, data: { cofounders } });
};

exports.setStatus = async (req, res) => {
  const allowed = ["draft", "pending", "published", "rejected"];
  if (!allowed.includes(req.body.status)) {
    return res.status(400).json({ success: false, message: "Invalid co-founder status" });
  }
  const cofounder = await Cofounder.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true });
  if (!cofounder) return res.status(404).json({ success: false, message: "Co-founder profile not found" });
  res.json({ success: true, message: "Co-founder status updated", data: { cofounder } });
};
