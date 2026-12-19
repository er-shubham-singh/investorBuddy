const ContactInquiry = require("../models/ContactInquiry");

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
  res.status(201).json({
    success: true,
    message: "Thank you for reaching out. Our Recoz & Investors Buddy team will respond shortly.",
    data: { inquiry },
  });
};
