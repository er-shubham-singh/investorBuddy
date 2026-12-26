const crypto = require("crypto");
const path = require("path");
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const Course = require("../models/Course");
const CourseEnrollment = require("../models/CourseEnrollment");
const { CourseQuestion, CourseNote, CourseReview } = require("../models/CourseLearning");
const Coupon = require("../models/Coupon");
const { evaluateCoupon } = require("./coupon.controller");
const { createNotification, broadcastToAllUsers } = require("../utils/notifications");

function getRazorpayCreds() {
  dotenv.config({ path: path.resolve(__dirname, "../.env"), override: true });
  return {
    keyId: String(process.env.RAZORPAY_KEY_ID || "").trim(),
    keySecret: String(process.env.RAZORPAY_KEY_SECRET || "").trim(),
  };
}

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
}

async function generateUniqueSlug(title, excludeId = null) {
  const base = slugify(title) || `course-${Date.now()}`;
  let slug = base;
  let counter = 1;
  while (true) {
    const query = { slug };
    if (excludeId) query._id = { $ne: excludeId };
    const exists = await Course.exists(query);
    if (!exists) return slug;
    counter += 1;
    slug = `${base}-${counter}`;
  }
}

function computeCourseStats(course) {
  let lessonsCount = 0;
  let totalMinutes = 0;
  let previewCount = 0;
  for (const section of course.sections || []) {
    for (const lesson of section.lessons || []) {
      lessonsCount += 1;
      totalMinutes += Number(lesson.durationMinutes || 0);
      if (lesson.isPreview) previewCount += 1;
    }
  }
  return { lessonsCount, totalMinutes, previewCount };
}

/**
 * Safe course serializer:
 * Strips videoUrl & resourcePdfUrl from non-preview lessons whenever user is NOT enrolled/admin.
 */
function serializeCourse(courseDoc, { includeLockedVideos = false, enrolled = false } = {}) {
  const c = typeof courseDoc.toObject === "function" ? courseDoc.toObject() : { ...courseDoc };
  const stats = computeCourseStats(c);
  const canWatchAll = Boolean(includeLockedVideos || enrolled);

  const sections = (c.sections || []).map((sec) => ({
    _id: sec._id,
    title: sec.title,
    lessons: (sec.lessons || []).map((les) => {
      const unlocked = canWatchAll || Boolean(les.isPreview);
      return {
        _id: les._id,
        title: les.title,
        durationMinutes: Number(les.durationMinutes || 0),
        description: les.description || "",
        isPreview: Boolean(les.isPreview),
        isLocked: !unlocked,
        videoUrl: unlocked ? les.videoUrl || "" : "",
        resourcePdfUrl: unlocked ? les.resourcePdfUrl || "" : "",
      };
    }),
  }));

  return {
    ...c,
    sections,
    stats,
    isEnrolled: Boolean(enrolled),
  };
}

function sanitizeSectionsInput(rawSections) {
  if (!Array.isArray(rawSections)) return [];
  return rawSections
    .map((sec) => {
      const title = String(sec?.title || "").trim();
      if (!title) return null;
      const lessons = Array.isArray(sec?.lessons)
        ? sec.lessons
            .map((les) => {
              const lTitle = String(les?.title || "").trim();
              if (!lTitle) return null;
              return {
                title: lTitle,
                durationMinutes: Math.max(0, Number(les?.durationMinutes || 0)),
                videoUrl: String(les?.videoUrl || "").trim(),
                description: String(les?.description || "").trim(),
                resourcePdfUrl: String(les?.resourcePdfUrl || "").trim(),
                isPreview: Boolean(les?.isPreview),
              };
            })
            .filter(Boolean)
        : [];
      return { title, lessons };
    })
    .filter(Boolean);
}

exports.listPublic = async (req, res) => {
  const q = String(req.query.q || "").trim();
  const category = String(req.query.category || "").trim();
  const level = String(req.query.level || "").trim();

  const filter = { isPublished: true };
  if (category && category !== "All") filter.category = category;
  if (level && level !== "All") filter.level = level;
  if (q) {
    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { title: new RegExp(safe, "i") },
      { subtitle: new RegExp(safe, "i") },
      { instructorName: new RegExp(safe, "i") },
      { category: new RegExp(safe, "i") },
    ];
  }

  const courses = await Course.find(filter)
    .sort({ isFeatured: -1, createdAt: -1 })
    .lean();

  let enrolledSet = new Set();
  if (req.user?._id) {
    const enrollments = await CourseEnrollment.find({ user: req.user._id })
      .select("course")
      .lean();
    enrolledSet = new Set(enrollments.map((e) => String(e.course)));
  }

  const categoriesRaw = await Course.distinct("category", { isPublished: true });
  const isAdmin = req.user?.role === "admin";

  res.json({
    success: true,
    data: {
      courses: courses.map((c) => {
        const enrolled = isAdmin || enrolledSet.has(String(c._id));
        return serializeCourse(c, { includeLockedVideos: isAdmin, enrolled });
      }),
      categories: ["All", ...categoriesRaw.filter(Boolean).sort()],
    },
  });
};

exports.getBySlugOrId = async (req, res) => {
  const key = String(req.params.slugOrId || "").trim();
  const isObjId = mongoose.Types.ObjectId.isValid(key);
  const course = await Course.findOne(isObjId ? { $or: [{ _id: key }, { slug: key }] } : { slug: key }).lean();
  if (!course || (!course.isPublished && req.user?.role !== "admin")) {
    return res.status(404).json({ success: false, message: "Course not found." });
  }

  let enrollment = null;
  if (req.user?._id) {
    enrollment = await CourseEnrollment.findOne({ course: course._id, user: req.user._id }).lean();
  }
  const isAdmin = req.user?.role === "admin";
  const enrolled = Boolean(enrollment || isAdmin);

  res.json({
    success: true,
    data: {
      course: serializeCourse(course, { includeLockedVideos: isAdmin, enrolled }),
      enrollment: enrollment
        ? {
            _id: enrollment._id,
            enrolledAt: enrollment.enrolledAt,
            paymentStatus: enrollment.paymentStatus,
            completedLessonIds: enrollment.completedLessonIds || [],
          }
        : null,
    },
  });
};

exports.downloadSyllabus = async (req, res) => {
  const key = String(req.params.id || "").trim();
  const isObjId = mongoose.Types.ObjectId.isValid(key);
  const course = await Course.findOne(isObjId ? { _id: key } : { slug: key })
    .select("title syllabusPdfUrl isPublished")
    .lean();
  if (!course || !course.syllabusPdfUrl) {
    return res.status(404).json({ success: false, message: "Syllabus PDF is not available for this course." });
  }
  if (!/^https?:\/\//i.test(course.syllabusPdfUrl)) {
    return res.status(400).json({ success: false, message: "Invalid syllabus URL." });
  }
  return res.redirect(course.syllabusPdfUrl);
};

exports.listMyEnrollments = async (req, res) => {
  const rows = await CourseEnrollment.find({ user: req.user._id })
    .populate("course", "title slug subtitle thumbnail instructorName category level sections syllabusPdfUrl priceInr")
    .sort({ enrolledAt: -1 })
    .lean();

  const items = rows
    .filter((r) => r.course)
    .map((r) => {
      const stats = computeCourseStats(r.course);
      const completed = (r.completedLessonIds || []).length;
      const progressPercent =
        stats.lessonsCount > 0 ? Math.min(100, Math.round((completed / stats.lessonsCount) * 100)) : 0;
      return {
        _id: r._id,
        enrolledAt: r.enrolledAt,
        amountInr: r.amountInr,
        paymentStatus: r.paymentStatus,
        completedLessonIds: r.completedLessonIds || [],
        progressPercent,
        course: {
          _id: r.course._id,
          title: r.course.title,
          slug: r.course.slug,
          subtitle: r.course.subtitle,
          thumbnail: r.course.thumbnail,
          instructorName: r.course.instructorName,
          category: r.course.category,
          level: r.course.level,
          syllabusPdfUrl: r.course.syllabusPdfUrl,
          stats,
        },
      };
    });

  res.json({ success: true, data: { enrollments: items } });
};

exports.createOrder = async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course || !course.isPublished) {
    return res.status(404).json({ success: false, message: "Course not found." });
  }

  const existing = await CourseEnrollment.findOne({ course: course._id, user: req.user._id }).lean();
  if (existing) {
    return res.json({
      success: true,
      message: "You are already enrolled in this course.",
      data: { alreadyEnrolled: true, freeUnlock: true },
    });
  }

  const originalAmountInr = Math.max(0, Math.round(Number(course.priceInr || 0)));
  let discountAmountInr = 0;
  let finalAmountInr = originalAmountInr;
  let appliedCoupon = null;
  const rawCoupon = String(req.body?.couponCode || "").trim();

  if (rawCoupon && originalAmountInr > 0) {
    const evalResult = await evaluateCoupon(rawCoupon, originalAmountInr);
    if (!evalResult.valid) {
      return res.status(400).json({ success: false, message: evalResult.message });
    }
    appliedCoupon = evalResult.coupon;
    discountAmountInr = evalResult.discountAmount;
    finalAmountInr = evalResult.finalAmount;
  }

  // Free course OR 100% coupon unlock
  if (finalAmountInr <= 0) {
    const enrollment = await CourseEnrollment.create({
      course: course._id,
      user: req.user._id,
      amountInr: 0,
      paymentStatus: appliedCoupon ? "coupon" : "free",
      couponCode: appliedCoupon ? appliedCoupon.code : "",
    });
    await Course.findByIdAndUpdate(course._id, { $inc: { studentsCount: 1 } }).catch(() => {});
    if (appliedCoupon) {
      await Coupon.findByIdAndUpdate(appliedCoupon._id, { $inc: { usedCount: 1 } }).catch(() => {});
    }
    createNotification({
      user: req.user._id,
      type: "system",
      audience: "both",
      title: `Enrolled: ${course.title}`,
      message: "All video lectures and syllabus resources are now unlocked.",
      link: `/courses/${course.slug}`,
    }).catch(() => {});

    return res.json({
      success: true,
      message: `Enrolled in ${course.title}! All videos are now unlocked.`,
      data: { freeUnlock: true, enrollment },
    });
  }

  const { keyId, keySecret } = getRazorpayCreds();
  if (!keyId || !keySecret) {
    return res.status(503).json({
      success: false,
      message: "Payment gateway (Razorpay) is not configured yet.",
    });
  }

  const amountPaise = Math.round(finalAmountInr * 100);
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: "INR",
      receipt: `crs_${String(course._id).slice(-6)}_${Date.now().toString().slice(-8)}`,
      notes: {
        purpose: "course_enrollment",
        courseId: String(course._id),
        userId: String(req.user._id),
        couponCode: appliedCoupon ? appliedCoupon.code : "",
      },
    }),
  });
  const rzpOrder = await rzpRes.json();
  if (!rzpRes.ok || !rzpOrder?.id) {
    return res.status(502).json({
      success: false,
      message: rzpOrder?.error?.description || "Unable to create Razorpay order.",
    });
  }

  res.json({
    success: true,
    data: {
      keyId,
      orderId: rzpOrder.id,
      amountPaise,
      currency: "INR",
      courseTitle: course.title,
      originalAmountInr,
      discountAmountInr,
      finalAmountInr,
      couponCode: appliedCoupon ? appliedCoupon.code : "",
      prefill: {
        name: req.user.name || "",
        email: req.user.email || "",
        contact: req.user.phone || req.user.whatsappNumber || "",
      },
    },
  });
};

exports.verifyPayment = async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, couponCode } = req.body || {};
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ success: false, message: "Missing payment verification fields." });
  }

  const course = await Course.findById(req.params.id);
  if (!course) {
    return res.status(404).json({ success: false, message: "Course not found." });
  }

  const { keySecret } = getRazorpayCreds();
  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  const valid =
    expected.length === String(razorpay_signature).length &&
    crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(String(razorpay_signature)));

  if (!valid) {
    return res.status(400).json({ success: false, message: "Invalid payment signature." });
  }

  const existing = await CourseEnrollment.findOne({ course: course._id, user: req.user._id });
  if (existing) {
    return res.json({
      success: true,
      message: "You are already enrolled in this course.",
      data: { enrollment: existing },
    });
  }

  let amountInr = Number(course.priceInr || 0);
  if (couponCode) {
    const evalResult = await evaluateCoupon(couponCode, amountInr);
    if (evalResult.valid) {
      amountInr = evalResult.finalAmount;
      await Coupon.findByIdAndUpdate(evalResult.coupon._id, { $inc: { usedCount: 1 } }).catch(() => {});
    }
  }

  const enrollment = await CourseEnrollment.create({
    course: course._id,
    user: req.user._id,
    amountInr,
    paymentStatus: "paid",
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
    couponCode: String(couponCode || "").trim(),
  });

  await Course.findByIdAndUpdate(course._id, { $inc: { studentsCount: 1 } }).catch(() => {});
  createNotification({
    user: req.user._id,
    type: "system",
    audience: "both",
    title: `Course Unlocked: ${course.title}`,
    message: "Payment confirmed! Enjoy full lifetime access to all video lectures.",
    link: `/courses/${course.slug}`,
  }).catch(() => {});

  res.json({
    success: true,
    message: `Payment confirmed! All videos in ${course.title} are now unlocked.`,
    data: { enrollment },
  });
};

exports.toggleLessonProgress = async (req, res) => {
  const { lessonId } = req.body || {};
  const cleanId = String(lessonId || "").trim();
  if (!cleanId) {
    return res.status(400).json({ success: false, message: "lessonId is required." });
  }

  const enrollment = await CourseEnrollment.findOne({ course: req.params.id, user: req.user._id });
  if (!enrollment) {
    return res.status(403).json({ success: false, message: "Please enroll in this course first." });
  }

  const set = new Set(enrollment.completedLessonIds || []);
  let completed = false;
  if (set.has(cleanId)) {
    set.delete(cleanId);
    completed = false;
  } else {
    set.add(cleanId);
    completed = true;
  }
  enrollment.completedLessonIds = Array.from(set);
  await enrollment.save();

  res.json({
    success: true,
    data: {
      completed,
      completedLessonIds: enrollment.completedLessonIds,
    },
  });
};

// ===== ADMIN HANDLERS =====

exports.adminList = async (req, res) => {
  const courses = await Course.find().sort({ createdAt: -1 }).lean();
  const enrollStats = await CourseEnrollment.aggregate([
    {
      $group: {
        _id: "$course",
        count: { $sum: 1 },
        revenue: { $sum: "$amountInr" },
      },
    },
  ]);
  const statMap = new Map(enrollStats.map((s) => [String(s._id), s]));

  res.json({
    success: true,
    data: {
      courses: courses.map((c) => {
        const s = statMap.get(String(c._id)) || { count: 0, revenue: 0 };
        return {
          ...serializeCourse(c, { includeLockedVideos: true, enrolled: true }),
          enrollmentsCount: s.count,
          revenueInr: s.revenue,
        };
      }),
    },
  });
};

exports.adminCreate = async (req, res) => {
  const body = req.body || {};
  const title = String(body.title || "").trim();
  if (!title) {
    return res.status(400).json({ success: false, message: "Course title is required." });
  }
  const slug = await generateUniqueSlug(body.slug || title);
  const course = await Course.create({
    title,
    slug,
    subtitle: String(body.subtitle || "").trim(),
    description: String(body.description || "").trim(),
    instructorName: String(body.instructorName || "Investor Ally Faculty").trim(),
    instructorTitle: String(body.instructorTitle || "").trim(),
    category: String(body.category || "Fundraising").trim(),
    level: ["Beginner", "Intermediate", "Advanced", "All Levels"].includes(body.level)
      ? body.level
      : "All Levels",
    language: String(body.language || "English / Hinglish").trim(),
    thumbnail: String(body.thumbnail || "").trim(),
    syllabusPdfUrl: String(body.syllabusPdfUrl || "").trim(),
    priceInr: Math.max(0, Number(body.priceInr ?? 999)),
    originalPriceInr: Math.max(0, Number(body.originalPriceInr ?? 2999)),
    rating: Math.min(5, Math.max(0, Number(body.rating ?? 4.8))),
    ratingCount: Math.max(0, Number(body.ratingCount ?? 0)),
    whatYouWillLearn: Array.isArray(body.whatYouWillLearn)
      ? body.whatYouWillLearn.map((v) => String(v).trim()).filter(Boolean)
      : [],
    requirements: Array.isArray(body.requirements)
      ? body.requirements.map((v) => String(v).trim()).filter(Boolean)
      : [],
    sections: sanitizeSectionsInput(body.sections),
    isFeatured: Boolean(body.isFeatured),
    isPublished: body.isPublished !== false,
    createdBy: req.user._id,
  });

  const notifyCategories = Array.isArray(body.notifyCategories) ? body.notifyCategories : ["all"];
  const shouldNotify = course.isPublished && !notifyCategories.includes("none") && notifyCategories.length > 0;
  if (shouldNotify) {
    broadcastToAllUsers({
      title: `New Course: ${course.title}`,
      message: `${course.subtitle || `Learn from ${course.instructorName}.`} Download the free syllabus PDF and start learning!`,
      link: `/courses/${course.slug}`,
      targetCategories: notifyCategories,
      meta: { kind: "new_course", courseId: String(course._id), tag: `course-${course._id}` },
    }).catch(() => {});
  }

  res.status(201).json({
    success: true,
    message: shouldNotify
      ? `Course created & notification queued for ${notifyCategories.includes("all") ? "all users" : notifyCategories.join(", ")}.`
      : course.isPublished
        ? "Course created (no notifications sent)."
        : "Course saved as draft.",
    data: { course: serializeCourse(course, { includeLockedVideos: true, enrolled: true }) },
  });
};

exports.adminUpdate = async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) {
    return res.status(404).json({ success: false, message: "Course not found." });
  }
  const wasPublished = Boolean(course.isPublished);
  const body = req.body || {};
  if (body.title !== undefined) {
    const title = String(body.title).trim();
    if (!title) return res.status(400).json({ success: false, message: "Course title cannot be empty." });
    course.title = title;
  }
  if (body.slug !== undefined && String(body.slug).trim()) {
    course.slug = await generateUniqueSlug(body.slug, course._id);
  }
  if (body.subtitle !== undefined) course.subtitle = String(body.subtitle).trim();
  if (body.description !== undefined) course.description = String(body.description).trim();
  if (body.instructorName !== undefined) course.instructorName = String(body.instructorName).trim();
  if (body.instructorTitle !== undefined) course.instructorTitle = String(body.instructorTitle).trim();
  if (body.category !== undefined) course.category = String(body.category).trim();
  if (body.level !== undefined && ["Beginner", "Intermediate", "Advanced", "All Levels"].includes(body.level)) {
    course.level = body.level;
  }
  if (body.language !== undefined) course.language = String(body.language).trim();
  if (body.thumbnail !== undefined) course.thumbnail = String(body.thumbnail).trim();
  if (body.syllabusPdfUrl !== undefined) course.syllabusPdfUrl = String(body.syllabusPdfUrl).trim();
  if (body.priceInr !== undefined) course.priceInr = Math.max(0, Number(body.priceInr));
  if (body.originalPriceInr !== undefined) course.originalPriceInr = Math.max(0, Number(body.originalPriceInr));
  if (body.rating !== undefined) course.rating = Math.min(5, Math.max(0, Number(body.rating)));
  if (body.ratingCount !== undefined) course.ratingCount = Math.max(0, Number(body.ratingCount));
  if (Array.isArray(body.whatYouWillLearn)) {
    course.whatYouWillLearn = body.whatYouWillLearn.map((v) => String(v).trim()).filter(Boolean);
  }
  if (Array.isArray(body.requirements)) {
    course.requirements = body.requirements.map((v) => String(v).trim()).filter(Boolean);
  }
  if (Array.isArray(body.sections)) {
    course.sections = sanitizeSectionsInput(body.sections);
  }
  if (body.isFeatured !== undefined) course.isFeatured = Boolean(body.isFeatured);
  if (body.isPublished !== undefined) course.isPublished = Boolean(body.isPublished);

  await course.save();

  const notifyCategories = Array.isArray(body.notifyCategories) ? body.notifyCategories : ["all"];
  const shouldNotify = !wasPublished && course.isPublished && !notifyCategories.includes("none") && notifyCategories.length > 0;
  if (shouldNotify) {
    broadcastToAllUsers({
      title: `New Course: ${course.title}`,
      message: `${course.subtitle || `Learn from ${course.instructorName}.`} Download the free syllabus PDF and start learning!`,
      link: `/courses/${course.slug}`,
      targetCategories: notifyCategories,
      meta: { kind: "new_course", courseId: String(course._id), tag: `course-${course._id}` },
    }).catch(() => {});
  }

  res.json({
    success: true,
    message: shouldNotify
      ? `Course published & notification queued for ${notifyCategories.includes("all") ? "all users" : notifyCategories.join(", ")}.`
      : "Course updated successfully.",
    data: { course: serializeCourse(course, { includeLockedVideos: true, enrolled: true }) },
  });
};

exports.adminDelete = async (req, res) => {
  const course = await Course.findByIdAndDelete(req.params.id);
  if (!course) {
    return res.status(404).json({ success: false, message: "Course not found." });
  }
  await CourseEnrollment.deleteMany({ course: course._id }).catch(() => {});
  res.json({ success: true, message: "Course deleted." });
};

exports.adminEnrollments = async (req, res) => {
  const filter = {};
  if (req.query.courseId && mongoose.Types.ObjectId.isValid(req.query.courseId)) {
    filter.course = req.query.courseId;
  }
  const enrollments = await CourseEnrollment.find(filter)
    .populate("course", "title slug priceInr")
    .populate("user", "name email phone role")
    .sort({ enrolledAt: -1 })
    .limit(200)
    .lean();

  res.json({ success: true, data: { enrollments } });
};

// ===== UDEMY-STYLE INTERACTIVE LEARNING: Q&A, NOTES, REVIEWS, ANNOUNCEMENTS =====

exports.listQuestions = async (req, res) => {
  const filter = { course: req.params.id };
  const lessonId = String(req.query.lessonId || "").trim();
  const q = String(req.query.q || "").trim();
  if (lessonId) filter.lessonId = lessonId;
  if (q) {
    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [{ title: new RegExp(safe, "i") }, { body: new RegExp(safe, "i") }];
  }
  const questions = await CourseQuestion.find(filter).sort({ createdAt: -1 }).limit(100).lean();
  res.json({ success: true, data: { questions } });
};

exports.createQuestion = async (req, res) => {
  const title = String(req.body?.title || "").trim();
  const body = String(req.body?.body || "").trim();
  if (!title) return res.status(400).json({ success: false, message: "Question title is required." });

  const question = await CourseQuestion.create({
    course: req.params.id,
    lessonId: String(req.body?.lessonId || "").trim(),
    lessonTitle: String(req.body?.lessonTitle || "").trim(),
    user: req.user._id,
    userName: req.user.name || "Learner",
    userRole: req.user.role || "user",
    title,
    body,
  });
  res.status(201).json({ success: true, message: "Question posted!", data: { question } });
};

exports.replyQuestion = async (req, res) => {
  const body = String(req.body?.body || "").trim();
  if (!body) return res.status(400).json({ success: false, message: "Reply message is required." });

  const question = await CourseQuestion.findOneAndUpdate(
    { _id: req.params.questionId, course: req.params.id },
    {
      $push: {
        replies: {
          user: req.user._id,
          userName: req.user.name || "Member",
          isInstructor: req.user.role === "admin" || req.user.role === "consultant",
          body,
          createdAt: new Date(),
        },
      },
    },
    { returnDocument: "after" },
  );
  if (!question) return res.status(404).json({ success: false, message: "Question not found." });
  res.json({ success: true, message: "Reply added!", data: { question } });
};

exports.listNotes = async (req, res) => {
  const filter = { course: req.params.id, user: req.user._id };
  const lessonId = String(req.query.lessonId || "").trim();
  if (lessonId) filter.lessonId = lessonId;
  const notes = await CourseNote.find(filter).sort({ createdAt: -1 }).limit(150).lean();
  res.json({ success: true, data: { notes } });
};

exports.createNote = async (req, res) => {
  const body = String(req.body?.body || "").trim();
  if (!body) return res.status(400).json({ success: false, message: "Note text is required." });
  const note = await CourseNote.create({
    course: req.params.id,
    lessonId: String(req.body?.lessonId || "").trim(),
    lessonTitle: String(req.body?.lessonTitle || "").trim(),
    user: req.user._id,
    body,
    timestampLabel: String(req.body?.timestampLabel || "").trim().slice(0, 20),
  });
  res.status(201).json({ success: true, message: "Note saved!", data: { note } });
};

exports.deleteNote = async (req, res) => {
  const deleted = await CourseNote.findOneAndDelete({
    _id: req.params.noteId,
    course: req.params.id,
    user: req.user._id,
  });
  if (!deleted) return res.status(404).json({ success: false, message: "Note not found." });
  res.json({ success: true, message: "Note deleted." });
};

exports.listReviews = async (req, res) => {
  const reviews = await CourseReview.find({ course: req.params.id }).sort({ createdAt: -1 }).limit(100).lean();
  const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let sum = 0;
  for (const r of reviews) {
    const star = Math.min(5, Math.max(1, Math.round(Number(r.rating || 5))));
    counts[star] = (counts[star] || 0) + 1;
    sum += star;
  }
  const average = reviews.length ? Number((sum / reviews.length).toFixed(1)) : 0;
  res.json({
    success: true,
    data: { reviews, breakdown: counts, average, total: reviews.length },
  });
};

exports.upsertReview = async (req, res) => {
  const rating = Math.min(5, Math.max(1, Math.round(Number(req.body?.rating || 0))));
  const comment = String(req.body?.comment || "").trim();
  if (!rating) return res.status(400).json({ success: false, message: "Please select a rating between 1 and 5." });

  const review = await CourseReview.findOneAndUpdate(
    { course: req.params.id, user: req.user._id },
    { $set: { userName: req.user.name || "Learner", rating, comment } },
    { upsert: true, returnDocument: "after" },
  );

  const agg = await CourseReview.aggregate([
    { $match: { course: review.course } },
    { $group: { _id: "$course", avg: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);
  if (agg[0]) {
    await Course.findByIdAndUpdate(review.course, {
      $set: { rating: Number(agg[0].avg.toFixed(1)), ratingCount: agg[0].count },
    }).catch(() => {});
  }

  res.json({ success: true, message: "Review submitted! Thank you.", data: { review } });
};

exports.addAnnouncement = async (req, res) => {
  const title = String(req.body?.title || "").trim();
  const body = String(req.body?.body || "").trim();
  if (!title || !body) {
    return res.status(400).json({ success: false, message: "Title and message are required." });
  }
  const course = await Course.findByIdAndUpdate(
    req.params.id,
    { $push: { announcements: { $each: [{ title, body, createdAt: new Date() }], $position: 0 } } },
    { returnDocument: "after" },
  );
  if (!course) return res.status(404).json({ success: false, message: "Course not found." });
  res.status(201).json({ success: true, message: "Announcement posted!", data: { announcements: course.announcements } });
};
