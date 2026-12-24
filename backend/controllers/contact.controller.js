const ContactInquiry = require("../models/ContactInquiry");
const { logConversion } = require("../utils/monitoring");

const ALLOWED_STATUSES = ["new", "in_review", "resolved"];

exports.submit = async (req, res) => {
  const { name, email, inquiryType, organization, message } = req.body;
  if (!name || !email || !message) {
    return res.status(400).json({ success: false, message: "Name, email, and message are required" });
  }
  const inquiry = await ContactInquiry.create({
    name,
    email,
    inquiryType: inquiryType || "General",
    organization: organization || "",
    message,
  });
  logConversion("contact_inquiry", { path: "/contact", meta: { inquiryType: inquiry.inquiryType } });
  res.status(201).json({
    success: true,
    message: "Thank you for reaching out. Our Investor Ally team will respond shortly.",
    data: { inquiry },
  });
};

exports.listInquiries = async (req, res) => {
  const { status, search } = req.query;
  const query = {};
  if (status && ALLOWED_STATUSES.includes(status)) {
    query.status = status;
  }
  if (search && String(search).trim()) {
    const safe = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(safe, "i");
    query.$or = [
      { name: rx },
      { email: rx },
      { organization: rx },
      { inquiryType: rx },
      { message: rx },
    ];
  }

  const [inquiries, totalAll, totalNew, totalInReview, totalResolved] = await Promise.all([
    ContactInquiry.find(query).sort({ createdAt: -1 }).limit(200),
    ContactInquiry.countDocuments(),
    ContactInquiry.countDocuments({ status: "new" }),
    ContactInquiry.countDocuments({ status: "in_review" }),
    ContactInquiry.countDocuments({ status: "resolved" }),
  ]);

  res.json({
    success: true,
    data: {
      inquiries,
      counts: {
        all: totalAll,
        new: totalNew,
        in_review: totalInReview,
        resolved: totalResolved,
      },
    },
  });
};

exports.updateStatus = async (req, res) => {
  const { status } = req.body || {};
  if (!ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({ success: false, message: "Invalid inquiry status" });
  }
  const inquiry = await ContactInquiry.findByIdAndUpdate(
    req.params.id,
    { $set: { status } },
    { new: true, runValidators: true },
  );
  if (!inquiry) {
    return res.status(404).json({ success: false, message: "Inquiry not found" });
  }
  res.json({
    success: true,
    message: "Inquiry status updated",
    data: { inquiry },
  });
};

exports.deleteInquiry = async (req, res) => {
  const inquiry = await ContactInquiry.findByIdAndDelete(req.params.id);
  if (!inquiry) {
    return res.status(404).json({ success: false, message: "Inquiry not found" });
  }
  res.json({
    success: true,
    message: "Inquiry deleted",
  });
};
