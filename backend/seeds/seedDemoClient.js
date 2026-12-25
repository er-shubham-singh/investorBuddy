const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const mongoose = require("mongoose");
const User = require("../models/User");
const Consultant = require("../models/Consultant");
const ConsultancyBooking = require("../models/ConsultancyBooking");
const ConsultancyMessage = require("../models/ConsultancyMessage");
const Notification = require("../models/Notification");
const { generateConsultationMeeting } = require("../utils/meetingGenerator");
const { computeSlotWindow, buildPendingCalendarUrl } = require("../utils/meetingScheduler");

function addDaysIso(days) {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

async function run() {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is missing in backend/.env");
  await mongoose.connect(process.env.MONGO_URI);

  const clientEmail = "aarav.client.demo@investorally.cv";
  let client = await User.findOne({ email: clientEmail });
  if (!client) {
    client = await User.create({
      name: "Aarav Sharma",
      email: clientEmail,
      phone: "+91 98100 55443",
      whatsappNumber: "+91 98100 55443",
      location: "Bengaluru, India",
      password: "Client123!",
      role: "client",
      status: "active",
      authProvider: "local",
      isEmailVerified: true,
    });
  } else {
    client.role = "client";
    client.password = "Client123!";
    client.isEmailVerified = true;
    await client.save();
  }

  const vikram = await Consultant.findOne({ email: "vikram.joshi.demo@investorally.cv" });
  const priya = await Consultant.findOne({ email: "priya.nair.demo@investorally.cv" });
  if (!vikram || !priya) {
    throw new Error("Run seedConsultantsAndInvestors.js first.");
  }

  // Booking 1: CA Vikram Joshi (Google Meet) — scheduled TOMORROW (> 5 min away) so Join is LOCKED until T-5 min!
  const slot1Date = addDaysIso(1);
  const win1 = computeSlotWindow(slot1Date, "11:00", "13:00", 2);
  const pendingCal1 = buildPendingCalendarUrl({
    consultant: vikram,
    booking: {
      clientName: client.name,
      clientEmail: client.email,
      topic: "Startup valuation, GST registration & Seed round compliance checklist",
      slotDate: slot1Date,
      slotStart: "11:00",
      slotEnd: "13:00",
    },
    platform: "google_meet",
  });

  const booking1 = await ConsultancyBooking.findOneAndUpdate(
    { razorpayOrderId: "demo_client_order_vikram" },
    {
      $set: {
        consultant: vikram._id,
        clientUser: client._id,
        clientName: client.name,
        clientEmail: client.email,
        clientPhone: client.phone,
        topic: "Startup valuation, GST registration & Seed round compliance checklist",
        hours: 2,
        hourlyFeeInr: 2500,
        originalAmountInr: 5000,
        discountAmountInr: 0,
        totalAmountInr: 5000,
        platformFeePercent: 10,
        platformFeeInr: 500,
        consultantNetInr: 4500,
        amountPaise: 500000,
        paymentMethod: "razorpay",
        razorpayPaymentId: "pay_demo_client_vikram",
        status: "paid",
        slotDate: slot1Date,
        slotStart: "11:00",
        slotEnd: "13:00",
        slotStartAt: win1?.slotStartAt || null,
        slotEndAt: win1?.slotEndAt || null,
        joinOpensAt: win1?.joinOpensAt || null,
        meetingPlatform: "google_meet",
        meetingStatus: "scheduled",
        meetingUrl: "",
        meetingGeneratedAt: null,
        calendarUrl: pendingCal1,
        meetingProviderNote:
          "Meeting link will auto-generate and unlock for both sides 5 minutes before the scheduled start time.",
        paidAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      },
    },
    { upsert: true, returnDocument: "after" },
  );

  // Booking 2: Priya Nair (Zoom) — scheduled RIGHT NOW (within 5-min window) so Join is READY & CLICKABLE!
  const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const slot2Date = istNow.toISOString().slice(0, 10);
  const slot2StartDt = new Date(istNow.getTime() + 2 * 60 * 1000);
  const slot2EndDt = new Date(slot2StartDt.getTime() + 60 * 60 * 1000);
  const fmtHm = (dt) => dt.toISOString().slice(11, 16);
  const slot2Start = fmtHm(slot2StartDt);
  const slot2End = fmtHm(slot2EndDt);
  const win2 = computeSlotWindow(slot2Date, slot2Start, slot2End, 1);

  const meet2 = await generateConsultationMeeting({
    platform: "zoom",
    consultant: priya,
    clientName: client.name,
    clientEmail: client.email,
    slot: { date: slot2Date, startTime: slot2Start, endTime: slot2End },
    bookingRef: "demo_client_priya_02",
  });

  const booking2 = await ConsultancyBooking.findOneAndUpdate(
    { razorpayOrderId: "demo_client_order_priya" },
    {
      $set: {
        consultant: priya._id,
        clientUser: client._id,
        clientName: client.name,
        clientEmail: client.email,
        clientPhone: client.phone,
        topic: "Pitch deck storytelling & Pre-Seed investor outreach strategy",
        hours: 1,
        hourlyFeeInr: 3500,
        originalAmountInr: 3500,
        discountAmountInr: 0,
        totalAmountInr: 3500,
        platformFeePercent: 10,
        platformFeeInr: 350,
        consultantNetInr: 3150,
        amountPaise: 350000,
        paymentMethod: "razorpay",
        razorpayPaymentId: "pay_demo_client_priya",
        status: "paid",
        slotDate: slot2Date,
        slotStart: slot2Start,
        slotEnd: slot2End,
        slotStartAt: win2?.slotStartAt || null,
        slotEndAt: win2?.slotEndAt || null,
        joinOpensAt: win2?.joinOpensAt || null,
        meetingPlatform: meet2.meetingPlatform,
        meetingStatus: "ready",
        meetingUrl: meet2.meetingUrl,
        meetingGeneratedAt: new Date(),
        calendarUrl: meet2.calendarUrl,
        meetingProviderNote: meet2.meetingProviderNote,
        paidAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      },
    },
    { upsert: true, returnDocument: "after" },
  );

  // Seed chat messages for Booking 1 (Client ↔ CA Vikram Joshi)
  const existingMsgs1 = await ConsultancyMessage.countDocuments({ booking: booking1._id });
  if (existingMsgs1 === 0) {
    await ConsultancyMessage.insertMany([
      {
        booking: booking1._id,
        consultant: vikram._id,
        sender: client._id,
        senderName: client.name,
        senderRole: "client",
        text: "Hi Vikram! Looking forward to our session tomorrow. Should I keep our incorporation docs and last 6 months P&L ready?",
        createdAt: new Date(Date.now() - 6 * 60 * 60 * 1000),
      },
      {
        booking: booking1._id,
        consultant: vikram._id,
        sender: vikram.user || client._id,
        senderName: vikram.name,
        senderRole: "consultant",
        text: "Hi Aarav! Yes please — keep your COI, cap table, and rough 12-month revenue projection handy. We'll walk through valuation & GST compliance step-by-step.",
        createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000),
      },
      {
        booking: booking1._id,
        consultant: vikram._id,
        sender: client._id,
        senderName: client.name,
        senderRole: "client",
        text: "Perfect, I have everything organized. Also want to ask about ESOP pool sizing before our seed round.",
        createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000),
      },
      {
        booking: booking1._id,
        consultant: vikram._id,
        sender: vikram.user || client._id,
        senderName: vikram.name,
        senderRole: "consultant",
        text: "Great question — we'll definitely cover a clean 10–12% ESOP pool structure. See you on Google Meet!",
        createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
      },
    ]);
  }

  // Seed chat messages for Booking 2 (Client ↔ Priya Nair)
  const existingMsgs2 = await ConsultancyMessage.countDocuments({ booking: booking2._id });
  if (existingMsgs2 === 0) {
    await ConsultancyMessage.insertMany([
      {
        booking: booking2._id,
        consultant: priya._id,
        sender: client._id,
        senderName: client.name,
        senderRole: "client",
        text: "Hi Priya, excited to get your feedback on our 12-slide pitch deck ahead of reaching out to micro VCs.",
        createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
      },
      {
        booking: booking2._id,
        consultant: priya._id,
        sender: priya.user || client._id,
        senderName: priya.name,
        senderRole: "consultant",
        text: "Hey Aarav! Share any specific investor types you're targeting and we'll sharpen your problem/traction slides during our Zoom call.",
        createdAt: new Date(Date.now() - 1 * 60 * 60 * 1000),
      },
    ]);
  }

  // Seed 2 unread notifications inside the Client Panel
  const notifCount = await Notification.countDocuments({ user: client._id });
  if (notifCount === 0) {
    await Notification.insertMany([
      {
        user: client._id,
        type: "payment_success",
        audience: "both",
        title: `Google Meet Ready: ${vikram.name}`,
        message: `Booked for ${slot1Date} (11:00–13:00 IST). Your meeting link and direct chat are now unlocked!`,
        link: "/client-panel?tab=meetings",
        isRead: false,
      },
      {
        user: client._id,
        type: "system",
        audience: "both",
        title: `New message from ${vikram.name}`,
        message: "Great question — we'll definitely cover a clean 10–12% ESOP pool structure. See you on Google Meet!",
        link: `/client-panel?tab=chat&booking=${booking1._id}`,
        isRead: false,
      },
    ]);
  }

  console.log("Seeded demo client account successfully!");
  console.log("Email:", clientEmail);
  console.log("Password:", "Client123!");
  console.log("Bookings created:", 2, "| Messages seeded:", 6, "| Notifications:", 2);
}

run()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
