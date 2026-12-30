const mongoose = require("mongoose");
const CmsItem = require("../models/CmsItem");
const JobApplication = require("../models/JobApplication");
const { APPLICATION_STATUSES } = require("../models/JobApplication");
const User = require("../models/User");
const Notification = require("../models/Notification");
const { emitToUser } = require("../utils/realtime");
const { broadcastToAllUsers } = require("../utils/notifications");
const { isZohoEmailConfigured, sendZohoEmail } = require("../utils/zohoEmail");
const { isCloudinaryConfigured, uploadRawToCloudinary } = require("../config/cloudinary");

const STATUS_LABELS = {
  new: "New Applied",
  screening: "Screening",
  shortlisted: "Shortlisted",
  next_round: "Next Round",
  interview: "Interview Scheduled",
  technical_round: "Technical Round",
  hr_round: "HR Round",
  offer: "Offer Extended",
  hired: "Hired",
  on_hold: "On Hold",
  rejected: "Rejected",
};

function makeSlug(text) {
  const base = String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `job-${Date.now()}`;
}

function safeRegex(q) {
  const escaped = String(q || "").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(escaped, "i");
}

function parseSkills(raw) {
  if (Array.isArray(raw)) {
    return raw.map((s) => String(s || "").trim()).filter(Boolean).slice(0, 25);
  }
  return String(raw || "")
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 25);
}

function buildJobResponse(item, appStats = null) {
  const meta = item.metadata && typeof item.metadata === "object" ? item.metadata : {};
  return {
    _id: item._id,
    title: item.title,
    slug: item.slug,
    category: item.category || meta.department || "General",
    subtitle: item.subtitle || "",
    description: item.description || "",
    content: item.content || "",
    image: item.image || "",
    linkUrl: item.linkUrl || "",
    isPublished: item.isPublished !== false,
    isFeatured: Boolean(item.isFeatured),
    order: item.order || 0,
    company: meta.company || "Investor Ally",
    department: item.category || meta.department || "General",
    jobType: meta.jobType || "Full-Time",
    workMode: meta.workMode || "Remote",
    location: meta.location || "India / Remote",
    experience: meta.experience || "Any",
    degreeRequired: meta.degreeRequired || "Any Graduate",
    compensation: meta.compensation || "",
    openings: Number(meta.openings || 1),
    skills: Array.isArray(meta.skills) ? meta.skills : [],
    requirements: meta.requirements || "",
    responsibilities: meta.responsibilities || "",
    postedDate: meta.postedDate || (item.createdAt ? new Date(item.createdAt).toISOString().slice(0, 10) : ""),
    applicationDeadline: meta.applicationDeadline || "",
    jobStatus: meta.jobStatus || (item.isPublished === false ? "closed" : "open"),
    notifyCategories: Array.isArray(item.notifyCategories) ? item.notifyCategories : [],
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    applicantCount: appStats?.total || 0,
    pipeline: appStats || null,
  };
}

function countByField(docs, field) {
  const counts = {};
  for (const doc of docs) {
    const val = String(doc[field] || "").trim();
    if (!val) continue;
    counts[val] = (counts[val] || 0) + 1;
  }
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 40)
    .map(([value, count]) => ({ value, count }));
}

function getEmptyStatusCounts() {
  const counts = { all: 0 };
  for (const st of APPLICATION_STATUSES) counts[st] = 0;
  return counts;
}

// ── Public Job Endpoints ──────────────────────────────────────────────────────

exports.uploadResume = async (req, res) => {
  try {
    if (!req.file?.buffer) {
      return res.status(400).json({ success: false, message: "Please select a resume file (PDF, DOC, or DOCX)." });
    }
    if (!isCloudinaryConfigured()) {
      return res.status(503).json({
        success: false,
        message: "File upload storage is not configured right now. Please paste a Google Drive or portfolio URL instead.",
      });
    }
    const result = await uploadRawToCloudinary({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype || "application/pdf",
      fileName: req.file.originalname || "resume.pdf",
      folder: "investors-buddy/resumes",
    });
    res.status(201).json({
      success: true,
      message: "Resume uploaded successfully!",
      data: {
        url: result.secure_url,
        fileName: req.file.originalname || "resume.pdf",
        bytes: result.bytes,
      },
    });
  } catch (error) {
    console.error("Resume upload error:", error?.message);
    res.status(500).json({
      success: false,
      message: error?.message || "Failed to upload resume. Please try pasting a link instead.",
    });
  }
};

exports.listPublicJobs = async (req, res) => {
  const { search, department, category, jobType, workMode, degree, location } = req.query || {};

  const query = {
    collectionType: "career",
    isPublished: true,
    $and: [
      {
        $or: [
          { "metadata.jobStatus": { $exists: false } },
          { "metadata.jobStatus": { $ne: "closed" } },
        ],
      },
    ],
  };

  const dept = String(department || category || "").trim();
  if (dept && dept !== "all") {
    query.category = safeRegex(dept);
  }
  if (jobType && jobType !== "all") {
    query["metadata.jobType"] = safeRegex(jobType);
  }
  if (workMode && workMode !== "all") {
    query["metadata.workMode"] = safeRegex(workMode);
  }
  if (degree && degree !== "all") {
    query["metadata.degreeRequired"] = safeRegex(degree);
  }
  if (location && location !== "all") {
    query["metadata.location"] = safeRegex(location);
  }
  if (search && String(search).trim()) {
    const rx = safeRegex(search);
    query.$and.push({
      $or: [
        { title: rx },
        { category: rx },
        { description: rx },
        { "metadata.company": rx },
        { "metadata.location": rx },
        { "metadata.jobType": rx },
        { "metadata.workMode": rx },
        { "metadata.degreeRequired": rx },
        { "metadata.experience": rx },
        { "metadata.skills": rx },
      ],
    });
  }

  const [items, allPublished] = await Promise.all([
    CmsItem.find(query).sort({ isFeatured: -1, order: 1, createdAt: -1 }).limit(150).lean(),
    CmsItem.find({ collectionType: "career", isPublished: true }).select("category metadata").lean(),
  ]);

  const jobs = items.map((item) => buildJobResponse(item));

  const departmentSet = new Set();
  const jobTypeSet = new Set();
  const workModeSet = new Set();
  const degreeSet = new Set();
  const locationSet = new Set();
  for (const row of allPublished) {
    const m = row.metadata || {};
    if (m.jobStatus === "closed") continue;
    if (row.category) departmentSet.add(row.category);
    if (m.jobType) jobTypeSet.add(m.jobType);
    if (m.workMode) workModeSet.add(m.workMode);
    if (m.degreeRequired) degreeSet.add(m.degreeRequired);
    if (m.location) locationSet.add(m.location);
  }

  res.json({
    success: true,
    data: {
      jobs,
      total: jobs.length,
      facets: {
        departments: Array.from(departmentSet).sort(),
        jobTypes: Array.from(jobTypeSet).sort(),
        workModes: Array.from(workModeSet).sort(),
        degrees: Array.from(degreeSet).sort(),
        locations: Array.from(locationSet).sort(),
      },
    },
  });
};

exports.getPublicJobById = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ success: false, message: "Job not found" });
  }
  const item = await CmsItem.findOne({
    _id: req.params.id,
    collectionType: "career",
    isPublished: true,
  }).lean();
  if (!item) {
    return res.status(404).json({ success: false, message: "Job not found" });
  }
  res.json({ success: true, data: { job: buildJobResponse(item) } });
};

exports.applyToJob = async (req, res) => {
  const jobIdParam = req.params.id;
  let jobDoc = null;
  if (jobIdParam && jobIdParam !== "general" && mongoose.Types.ObjectId.isValid(jobIdParam)) {
    jobDoc = await CmsItem.findOne({ _id: jobIdParam, collectionType: "career" }).lean();
    if (!jobDoc) {
      return res.status(404).json({ success: false, message: "Job posting not found." });
    }
    if (jobDoc.metadata?.jobStatus === "closed") {
      return res.status(400).json({ success: false, message: "This role is closed for new applications." });
    }
    if (jobDoc.metadata?.jobStatus === "paused") {
      return res.status(400).json({ success: false, message: "This role is temporarily paused." });
    }
  }

  const {
    jobTitle,
    name,
    email,
    phone,
    degree,
    college,
    designation,
    currentCompany,
    location,
    skills,
    experience,
    experienceType,
    totalExperienceYears,
    totalExperienceMonths,
    workExperiences,
    educations,
    certifications,
    currentCtc,
    expectedCtc,
    noticePeriod,
    linkedin,
    portfolio,
    resumeFileName,
    coverLetter,
  } = req.body || {};

  const resolvedTitle = String(jobDoc?.title || jobTitle || "General Application").trim();
  const cleanName = String(name || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();

  if (!cleanName || !cleanEmail) {
    return res.status(400).json({
      success: false,
      message: "Full name and email address are required to apply.",
    });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ success: false, message: "Please enter a valid email address." });
  }

  // Prevent duplicate active applications to the same job by same email
  if (jobDoc) {
    const existing = await JobApplication.findOne({
      job: jobDoc._id,
      email: cleanEmail,
    })
      .select("_id status")
      .lean();
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "You have already applied for this role with this email address.",
      });
    }
  }

  const cleanExpType = experienceType === "experienced" ? "experienced" : "fresher";
  const expYears = Math.min(Math.max(Number(totalExperienceYears || 0) || 0, 0), 60);
  const expMonths = Math.min(Math.max(Number(totalExperienceMonths || 0) || 0, 0), 11);

  const cleanWorkExps = (Array.isArray(workExperiences) ? workExperiences : [])
    .map((w) => ({
      companyName: String(w?.companyName || "").trim(),
      designation: String(w?.designation || "").trim(),
      startDate: String(w?.startDate || "").trim(),
      endDate: w?.currentlyWorking ? "" : String(w?.endDate || "").trim(),
      currentlyWorking: Boolean(w?.currentlyWorking),
      description: String(w?.description || "").trim().slice(0, 1000),
    }))
    .filter((w) => w.companyName || w.designation);

  const cleanEducations = (Array.isArray(educations) ? educations : [])
    .map((ed) => ({
      collegeName: String(ed?.collegeName || "").trim(),
      degree: String(ed?.degree || "").trim(),
      duration: String(ed?.duration || "").trim(),
      status: ed?.status === "pursuing" ? "pursuing" : "completed",
    }))
    .filter((ed) => ed.collegeName || ed.degree);

  const cleanCertifications = (Array.isArray(certifications) ? certifications : [])
    .map((ct) => ({
      name: String(ct?.name || "").trim(),
      issuer: String(ct?.issuer || "").trim(),
      date: String(ct?.date || "").trim(),
      credentialUrl: String(ct?.credentialUrl || "").trim(),
    }))
    .filter((ct) => ct.name);

  // Auto-populate summary fields for compatibility with existing search, cards & filters
  let summaryExperience = String(experience || "").trim();
  if (!summaryExperience) {
    if (cleanExpType === "experienced") {
      const parts = [];
      if (expYears > 0) parts.push(`${expYears} yr${expYears === 1 ? "" : "s"}`);
      if (expMonths > 0) parts.push(`${expMonths} mo${expMonths === 1 ? "" : "s"}`);
      summaryExperience = parts.join(" ") || "Experienced";
    } else {
      summaryExperience = "Fresher";
    }
  }
  const primaryEdu = cleanEducations[0] || {};
  const primaryWork = cleanWorkExps[0] || {};

  const application = await JobApplication.create({
    job: jobDoc?._id || null,
    applicantUser: req.user?._id || null,
    jobTitle: resolvedTitle,
    company: jobDoc?.metadata?.company || "Investor Ally",
    department: jobDoc?.category || "General",
    name: cleanName,
    email: cleanEmail,
    phone: String(phone || "").trim(),
    experienceType: cleanExpType,
    totalExperienceYears: cleanExpType === "experienced" ? expYears : 0,
    totalExperienceMonths: cleanExpType === "experienced" ? expMonths : 0,
    workExperiences: cleanExpType === "experienced" ? cleanWorkExps : [],
    educations: cleanEducations,
    certifications: cleanCertifications,
    degree: String(degree || primaryEdu.degree || "").trim(),
    college: String(college || primaryEdu.collegeName || "").trim(),
    designation: String(designation || primaryWork.designation || (cleanExpType === "fresher" ? "Fresher" : "")).trim(),
    currentCompany: String(currentCompany || primaryWork.companyName || "").trim(),
    location: String(location || "").trim(),
    skills: parseSkills(skills),
    experience: summaryExperience,
    currentCtc: String(currentCtc || "").trim(),
    expectedCtc: String(expectedCtc || "").trim(),
    noticePeriod: String(noticePeriod || "").trim(),
    linkedin: String(linkedin || "").trim(),
    portfolio: String(portfolio || "").trim(),
    resumeFileName: String(resumeFileName || "").trim(),
    coverLetter: String(coverLetter || "").trim().slice(0, 3000),
    appliedDate: new Date(),
    status: "new",
    currentRound: "Application Review",
    stageHistory: [
      {
        status: "new",
        round: "Application Review",
        note: "Application submitted via Investor Ally Jobs Portal.",
        updatedAt: new Date(),
      },
    ],
  });

  // Send confirmation email to the entered email address via Zoho
  let confirmationEmailSent = false;
  if (isZohoEmailConfigured()) {
    try {
      const mailRes = await sendZohoEmail({
        to: { email: cleanEmail, name: cleanName },
        title: `Application Received — ${resolvedTitle}`,
        message: `Hi ${cleanName},\n\nThank you for applying for "${resolvedTitle}" at ${application.company}.\n\nWe have received your application${application.resumeFileName ? ` along with your resume (${application.resumeFileName})` : ""}. Our hiring team will review your profile and notify you on this email (${cleanEmail}) for any shortlist, next round, interview schedule, or status update.`,
        link: "/jobs?tab=applied",
        ignoreUnsubscribe: true,
      });
      confirmationEmailSent = Number(mailRes?.sent || 0) > 0;
    } catch (err) {
      console.error("Job confirmation email failed:", err?.message);
    }
  }

  res.status(201).json({
    success: true,
    message: confirmationEmailSent
      ? `Application submitted! Confirmation email sent to ${cleanEmail}.`
      : `Application submitted for ${resolvedTitle}!`,
    data: { application, confirmationEmailSent },
  });
};

exports.listMyApplications = async (req, res) => {
  const email = String(req.user?.email || "").trim().toLowerCase();
  const query = email
    ? { $or: [{ applicantUser: req.user._id }, { email }] }
    : { applicantUser: req.user._id };

  const applications = await JobApplication.find(query)
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  res.json({
    success: true,
    data: { applications },
  });
};

// ── Admin Job Endpoints ───────────────────────────────────────────────────────

exports.adminDashboard = async (_req, res) => {
  const [jobDocs, appDocs] = await Promise.all([
    CmsItem.find({ collectionType: "career" }).sort({ createdAt: -1 }).lean(),
    JobApplication.find().sort({ createdAt: -1 }).limit(1000).lean(),
  ]);

  const statusCounts = getEmptyStatusCounts();
  statusCounts.all = appDocs.length;

  const jobAppCounts = {};
  for (const app of appDocs) {
    const st = APPLICATION_STATUSES.includes(app.status) ? app.status : "new";
    statusCounts[st] = (statusCounts[st] || 0) + 1;
    const jKey = app.job ? String(app.job) : app.jobTitle;
    jobAppCounts[jKey] = (jobAppCounts[jKey] || 0) + 1;
  }

  let openJobs = 0;
  let pausedJobs = 0;
  let closedJobs = 0;
  for (const j of jobDocs) {
    const st = j.metadata?.jobStatus || (j.isPublished === false ? "closed" : "open");
    if (st === "paused") pausedJobs += 1;
    else if (st === "closed" || j.isPublished === false) closedJobs += 1;
    else openJobs += 1;
  }

  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const upcomingInterviews = appDocs
    .filter((a) => a.interviewDate && new Date(a.interviewDate) >= now && a.status !== "rejected")
    .sort((a, b) => new Date(a.interviewDate) - new Date(b.interviewDate))
    .slice(0, 12);

  const topJobs = jobDocs
    .map((j) => ({
      _id: j._id,
      title: j.title,
      department: j.category || j.metadata?.department || "General",
      jobType: j.metadata?.jobType || "Full-Time",
      jobStatus: j.metadata?.jobStatus || (j.isPublished === false ? "closed" : "open"),
      deadline: j.metadata?.applicationDeadline || "",
      applicantCount: jobAppCounts[String(j._id)] || 0,
    }))
    .sort((a, b) => b.applicantCount - a.applicantCount)
    .slice(0, 8);

  res.json({
    success: true,
    data: {
      summary: {
        totalJobs: jobDocs.length,
        openJobs,
        pausedJobs,
        closedJobs,
        totalApplications: appDocs.length,
        upcomingInterviewsCount: upcomingInterviews.length,
      },
      statusCounts,
      upcomingInterviews,
      recentApplications: appDocs.slice(0, 8),
      topJobs,
    },
  });
};

exports.adminListJobs = async (req, res) => {
  const { search, status, department } = req.query || {};
  const [jobDocs, appAgg] = await Promise.all([
    CmsItem.find({ collectionType: "career" }).sort({ isFeatured: -1, createdAt: -1 }).limit(300).lean(),
    JobApplication.aggregate([
      {
        $group: {
          _id: { job: "$job", status: "$status" },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const statsMap = {};
  for (const row of appAgg) {
    const key = row._id?.job ? String(row._id.job) : null;
    if (!key) continue;
    if (!statsMap[key]) statsMap[key] = { total: 0, new: 0, shortlisted: 0, next_round: 0, interview: 0, hired: 0, rejected: 0 };
    statsMap[key].total += row.count;
    if (statsMap[key][row._id.status] !== undefined) {
      statsMap[key][row._id.status] += row.count;
    }
  }

  let jobs = jobDocs.map((j) => buildJobResponse(j, statsMap[String(j._id)] || { total: 0 }));

  if (status && status !== "all") {
    jobs = jobs.filter((j) => j.jobStatus === status);
  }
  if (department && department !== "all") {
    const rx = safeRegex(department);
    jobs = jobs.filter((j) => rx.test(j.department));
  }
  if (search && String(search).trim()) {
    const rx = safeRegex(search);
    jobs = jobs.filter((j) =>
      rx.test(
        `${j.title} ${j.company} ${j.department} ${j.jobType} ${j.workMode} ${j.location} ${j.degreeRequired} ${j.experience} ${(j.skills || []).join(" ")}`,
      ),
    );
  }

  res.json({
    success: true,
    data: { jobs, total: jobs.length },
  });
};

exports.adminGetJobById = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid job ID" });
  }
  const item = await CmsItem.findOne({ _id: req.params.id, collectionType: "career" }).lean();
  if (!item) {
    return res.status(404).json({ success: false, message: "Job not found" });
  }
  const applications = await JobApplication.find({ job: item._id }).sort({ createdAt: -1 }).lean();
  const statusCounts = getEmptyStatusCounts();
  statusCounts.all = applications.length;
  for (const app of applications) {
    const st = APPLICATION_STATUSES.includes(app.status) ? app.status : "new";
    statusCounts[st] = (statusCounts[st] || 0) + 1;
  }
  res.json({
    success: true,
    data: {
      job: buildJobResponse(item, { total: applications.length, ...statusCounts }),
      applications,
      statusCounts,
    },
  });
};

exports.adminCreateJob = async (req, res) => {
  const body = req.body || {};
  const title = String(body.title || "").trim();
  if (!title) {
    return res.status(400).json({ success: false, message: "Job title is required." });
  }

  const jobStatus = ["open", "paused", "closed"].includes(body.jobStatus) ? body.jobStatus : "open";
  const department = String(body.department || body.category || "General").trim();
  const postedDate = body.postedDate ? String(body.postedDate).slice(0, 10) : new Date().toISOString().slice(0, 10);
  const applicationDeadline = body.applicationDeadline ? String(body.applicationDeadline).slice(0, 10) : "";
  const notifyCategories = Array.isArray(body.notifyCategories) ? body.notifyCategories : [];

  let slug = makeSlug(title);
  const conflict = await CmsItem.findOne({ collectionType: "career", slug }).select("_id").lean();
  if (conflict) slug = `${slug}-${Date.now().toString().slice(-4)}`;

  const metadata = {
    company: String(body.company || "Investor Ally").trim(),
    department,
    jobType: String(body.jobType || "Full-Time").trim(),
    workMode: String(body.workMode || "Remote").trim(),
    location: String(body.location || "India / Remote").trim(),
    experience: String(body.experience || "0–2 years").trim(),
    degreeRequired: String(body.degreeRequired || "Any Graduate").trim(),
    compensation: String(body.compensation || "").trim(),
    openings: Math.max(Number(body.openings || 1), 1),
    skills: parseSkills(body.skills),
    requirements: String(body.requirements || "").trim(),
    responsibilities: String(body.responsibilities || "").trim(),
    postedDate,
    applicationDeadline,
    jobStatus,
  };

  const doc = await CmsItem.create({
    collectionType: "career",
    title,
    slug,
    category: department,
    subtitle: String(body.subtitle || `${metadata.jobType} · ${metadata.workMode} · ${metadata.location}`).trim(),
    description: String(body.description || "").trim(),
    content: String(body.responsibilities || body.description || "").trim(),
    isPublished: body.isPublished !== false && jobStatus !== "closed",
    isFeatured: Boolean(body.isFeatured),
    notifyOnPublish: Boolean(body.notifyOnPublish),
    notifyCategories,
    metadata,
    createdBy: req.user._id,
    updatedBy: req.user._id,
  });

  if (body.notifyOnPublish && doc.isPublished && !notifyCategories.includes("none")) {
    broadcastToAllUsers({
      title: `New Job Opening: ${doc.title}`,
      message: `${metadata.company} is hiring (${metadata.jobType}, ${metadata.location}). Apply now on Investor Ally!`,
      link: "/jobs",
      targetCategories: notifyCategories.length ? notifyCategories : ["all"],
      meta: { kind: "new_job", jobId: String(doc._id), tag: `job-${doc._id}` },
    }).catch(() => {});
  }

  res.status(201).json({
    success: true,
    message: `Job "${doc.title}" posted successfully!`,
    data: { job: buildJobResponse(doc) },
  });
};

exports.adminUpdateJob = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid job ID" });
  }
  const existing = await CmsItem.findOne({ _id: req.params.id, collectionType: "career" });
  if (!existing) {
    return res.status(404).json({ success: false, message: "Job not found" });
  }

  const body = req.body || {};
  const meta = { ...(existing.metadata || {}) };

  const metaFields = [
    "company",
    "department",
    "jobType",
    "workMode",
    "location",
    "experience",
    "degreeRequired",
    "compensation",
    "requirements",
    "responsibilities",
  ];
  for (const field of metaFields) {
    if (body[field] !== undefined) meta[field] = String(body[field] || "").trim();
  }
  if (body.category !== undefined) {
    meta.department = String(body.category || "").trim();
  }
  if (body.openings !== undefined) meta.openings = Math.max(Number(body.openings || 1), 1);
  if (body.skills !== undefined) meta.skills = parseSkills(body.skills);
  if (body.postedDate !== undefined) meta.postedDate = String(body.postedDate || "").slice(0, 10);
  if (body.applicationDeadline !== undefined) meta.applicationDeadline = String(body.applicationDeadline || "").slice(0, 10);
  if (body.jobStatus !== undefined && ["open", "paused", "closed"].includes(body.jobStatus)) {
    meta.jobStatus = body.jobStatus;
  }

  const updates = {
    metadata: meta,
    updatedBy: req.user._id,
  };
  if (body.title !== undefined && String(body.title).trim()) updates.title = String(body.title).trim();
  if (body.department !== undefined || body.category !== undefined) {
    updates.category = meta.department || existing.category;
  }
  if (body.subtitle !== undefined) updates.subtitle = String(body.subtitle || "").trim();
  if (body.description !== undefined) updates.description = String(body.description || "").trim();
  if (body.responsibilities !== undefined) updates.content = String(body.responsibilities || "").trim();
  if (body.isFeatured !== undefined) updates.isFeatured = Boolean(body.isFeatured);
  if (body.isPublished !== undefined) {
    updates.isPublished = Boolean(body.isPublished);
  } else if (body.jobStatus !== undefined) {
    updates.isPublished = body.jobStatus !== "closed";
  }

  const updated = await CmsItem.findByIdAndUpdate(
    req.params.id,
    { $set: updates },
    { new: true },
  ).lean();

  res.json({
    success: true,
    message: "Job updated successfully.",
    data: { job: buildJobResponse(updated) },
  });
};

exports.adminDeleteJob = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid job ID" });
  }
  const deleted = await CmsItem.findOneAndDelete({ _id: req.params.id, collectionType: "career" });
  if (!deleted) {
    return res.status(404).json({ success: false, message: "Job not found" });
  }
  res.json({ success: true, message: "Job deleted." });
};

exports.adminListApplications = async (req, res) => {
  const { search, status, jobId, role, degree, designation, location, noticePeriod, interview } = req.query || {};

  const query = {};
  if (status && status !== "all" && APPLICATION_STATUSES.includes(status)) {
    query.status = status;
  }
  if (jobId && jobId !== "all" && mongoose.Types.ObjectId.isValid(jobId)) {
    query.job = jobId;
  }
  if (role && role !== "all") {
    query.jobTitle = safeRegex(role);
  }
  if (degree && degree !== "all") {
    query.degree = safeRegex(degree);
  }
  if (designation && designation !== "all") {
    query.designation = safeRegex(designation);
  }
  if (location && location !== "all") {
    query.location = safeRegex(location);
  }
  if (noticePeriod && noticePeriod !== "all") {
    query.noticePeriod = safeRegex(noticePeriod);
  }
  if (interview === "scheduled") {
    query.interviewDate = { $ne: null };
  } else if (interview === "upcoming") {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    query.interviewDate = { $gte: startOfToday };
    if (!query.status) query.status = { $ne: "rejected" };
  }

  if (search && String(search).trim()) {
    const rx = safeRegex(search);
    query.$or = [
      { name: rx },
      { email: rx },
      { phone: rx },
      { jobTitle: rx },
      { company: rx },
      { department: rx },
      { degree: rx },
      { college: rx },
      { designation: rx },
      { currentCompany: rx },
      { location: rx },
      { experience: rx },
      { noticePeriod: rx },
      { skills: rx },
      { currentRound: rx },
      { interviewerName: rx },
      { "workExperiences.companyName": rx },
      { "workExperiences.designation": rx },
      { "educations.degree": rx },
      { "educations.collegeName": rx },
      { "certifications.name": rx },
      { "certifications.issuer": rx },
    ];
  }

  const [applications, allForFacets] = await Promise.all([
    JobApplication.find(query).sort({ createdAt: -1 }).limit(300).lean(),
    JobApplication.find()
      .select("status jobTitle degree designation location noticePeriod")
      .limit(1500)
      .lean(),
  ]);

  const statusCounts = getEmptyStatusCounts();
  statusCounts.all = allForFacets.length;
  for (const a of allForFacets) {
    const st = APPLICATION_STATUSES.includes(a.status) ? a.status : "new";
    statusCounts[st] = (statusCounts[st] || 0) + 1;
  }

  res.json({
    success: true,
    data: {
      applications,
      total: applications.length,
      statusCounts,
      facets: {
        roles: countByField(allForFacets, "jobTitle"),
        degrees: countByField(allForFacets, "degree"),
        designations: countByField(allForFacets, "designation"),
        locations: countByField(allForFacets, "location"),
        noticePeriods: countByField(allForFacets, "noticePeriod"),
      },
    },
  });
};

exports.adminGetApplicationById = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid application ID" });
  }
  const application = await JobApplication.findById(req.params.id).lean();
  if (!application) {
    return res.status(404).json({ success: false, message: "Application not found" });
  }
  let job = null;
  if (application.job) {
    const jobItem = await CmsItem.findOne({ _id: application.job, collectionType: "career" }).lean();
    if (jobItem) job = buildJobResponse(jobItem);
  }
  res.json({
    success: true,
    data: { application, job },
  });
};

exports.adminUpdateApplication = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid application ID" });
  }
  const existing = await JobApplication.findById(req.params.id);
  if (!existing) {
    return res.status(404).json({ success: false, message: "Application not found" });
  }

  const body = req.body || {};
  const updates = {};

  if (body.status !== undefined) {
    if (!APPLICATION_STATUSES.includes(body.status)) {
      return res.status(400).json({ success: false, message: "Invalid application status." });
    }
    updates.status = body.status;
  }
  if (body.currentRound !== undefined) updates.currentRound = String(body.currentRound || "").trim();
  if (body.interviewDate !== undefined) {
    updates.interviewDate = body.interviewDate ? new Date(body.interviewDate) : null;
  }
  if (body.interviewTime !== undefined) updates.interviewTime = String(body.interviewTime || "").trim();
  if (body.interviewMode !== undefined && ["", "online", "phone", "in_person"].includes(body.interviewMode)) {
    updates.interviewMode = body.interviewMode;
  }
  if (body.interviewLink !== undefined) updates.interviewLink = String(body.interviewLink || "").trim();
  if (body.interviewerName !== undefined) updates.interviewerName = String(body.interviewerName || "").trim();
  if (body.rating !== undefined) updates.rating = Math.min(Math.max(Number(body.rating || 0), 0), 5);
  if (body.adminNotes !== undefined) updates.adminNotes = String(body.adminNotes || "").trim().slice(0, 3000);

  const historyEntry = {
    status: updates.status || existing.status,
    round: updates.currentRound !== undefined ? updates.currentRound : existing.currentRound,
    note: String(body.stageNote || "").trim(),
    interviewDate: updates.interviewDate !== undefined ? updates.interviewDate : existing.interviewDate,
    interviewTime: updates.interviewTime !== undefined ? updates.interviewTime : existing.interviewTime,
    updatedBy: req.user._id,
    updatedAt: new Date(),
  };

  const shouldLogHistory =
    body.status !== undefined ||
    body.currentRound !== undefined ||
    body.interviewDate !== undefined ||
    Boolean(body.stageNote);

  const updateOp = { $set: updates };
  if (shouldLogHistory) {
    updateOp.$push = { stageHistory: historyEntry };
  }

  const updated = await JobApplication.findByIdAndUpdate(req.params.id, updateOp, { new: true }).lean();

  // Send candidate status/action email via Zoho (enabled by default unless explicitly unchecked)
  const statusLabel = STATUS_LABELS[updated.status] || updated.status;
  const shouldSendEmail = body.sendEmail !== false;
  let emailSent = false;
  let emailError = "";
  if (shouldSendEmail && isZohoEmailConfigured()) {
    const interviewLine = updated.interviewDate
      ? `\n\nInterview Details:\nDate: ${new Date(updated.interviewDate).toLocaleDateString("en-IN", { dateStyle: "medium" })}${updated.interviewTime ? ` at ${updated.interviewTime}` : ""}${updated.interviewMode ? `\nMode: ${updated.interviewMode.replace("_", " ").toUpperCase()}` : ""}${updated.interviewerName ? `\nInterviewer: ${updated.interviewerName}` : ""}${updated.interviewLink ? `\nMeeting Link: ${updated.interviewLink}` : ""}`
      : "";
    const noteLine = body.stageNote ? `\n\nMessage from Hiring Team:\n${String(body.stageNote).trim()}` : "";
    try {
      const resMail = await sendZohoEmail({
        to: { email: updated.email, name: updated.name },
        title: `Application Update: ${statusLabel} — ${updated.jobTitle}`,
        message: `Hi ${updated.name},\n\nYour application for "${updated.jobTitle}" has been updated to: ${statusLabel}${updated.currentRound ? ` (${updated.currentRound})` : ""}.${interviewLine}${noteLine}\n\nThank you for your interest in ${updated.company || "Investor Ally"}.`,
        link: updated.interviewLink || "/jobs?tab=applied",
        ignoreUnsubscribe: true,
      });
      emailSent = Number(resMail?.sent || 0) > 0;
      if (!emailSent && resMail?.lastError) emailError = resMail.lastError;
    } catch (err) {
      emailError = err?.message || "Email delivery failed";
    }
  }

  // Notify registered applicant in-app (non-blocking)
  const targetUserId =
    updated.applicantUser ||
    (await User.findOne({ email: updated.email }).select("_id").lean())?._id ||
    null;
  if (targetUserId && shouldLogHistory) {
    Notification.create({
      user: targetUserId,
      type: "system",
      audience: "user",
      title: `Job Update: ${statusLabel}`,
      message: `Your application for "${updated.jobTitle}" moved to ${statusLabel}${updated.interviewDate ? ` · Interview on ${new Date(updated.interviewDate).toLocaleDateString("en-IN")}` : ""}.`,
      link: "/jobs?tab=applied",
      meta: { kind: "job_application", applicationId: String(updated._id) },
    })
      .then((doc) => emitToUser(targetUserId, "notification", doc))
      .catch(() => {});
  }

  res.json({
    success: true,
    message: emailSent
      ? `Candidate moved to ${statusLabel} & email sent to ${updated.email}!`
      : emailError
        ? `Candidate updated to ${statusLabel} (email issue: ${emailError}).`
        : `Candidate updated to ${statusLabel}.`,
    data: { application: updated, emailSent, emailError },
  });
};

exports.adminDeleteApplication = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid application ID" });
  }
  const deleted = await JobApplication.findByIdAndDelete(req.params.id);
  if (!deleted) {
    return res.status(404).json({ success: false, message: "Application not found" });
  }
  res.json({ success: true, message: "Application deleted." });
};
