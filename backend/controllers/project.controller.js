const Project = require("../models/Project");
const User = require("../models/User");
const CreditTransaction = require("../models/CreditTransaction");
const { emitToUser } = require("../utils/realtime");
const Investor = require("../models/Investor");
const InvestmentInterest = require("../models/InvestmentInterest");
const slugify = require("../utils/slugGenerator");
const { syncProjectBidStats } = require("../utils/bidStats");
const { computeProjectChanges } = require("../utils/projectDiff");
const { createNotification, computeProfileCompletion } = require("../utils/notifications");
const { logConversion } = require("../utils/monitoring");
const { isCloudinaryConfigured, uploadImageToCloudinary } = require("../config/cloudinary");
const { validateCompanyEmail } = require("../utils/companyEmail");

const ALLOWED_STAGES = ["Idea", "MVP", "Pre-Seed", "Seed", "Series A", "Series B", "Growth"];
const ALLOWED_BID_STATUSES = ["open", "closing_soon", "closed"];
const ALLOWED_BID_TYPES = ["Equity", "SAFE", "Convertible Note", "Debt", "Revenue Share"];

function normalizeProjectPayload(body, userRole, existingProject) {
  const payload = { ...body };

  if (Array.isArray(payload.fundingRounds)) {
    payload.fundingRounds = payload.fundingRounds
      .filter((r) => r && (r.roundName || r.stage || r.amountRaised))
      .map((r) => ({
        roundName: r.roundName || r.stage || "Funding Round",
        stage: r.stage || "",
        amountRaised: Number(r.amountRaised || 0),
        valuation: Number(r.valuation || 0),
        date: r.date || "",
        leadInvestors: Array.isArray(r.leadInvestors)
          ? r.leadInvestors.filter(Boolean)
          : typeof r.leadInvestors === "string"
            ? r.leadInvestors.split(",").map((s) => s.trim()).filter(Boolean)
            : [],
        notes: r.notes || "",
      }));

    if (payload.roundsRaisedCount === undefined || payload.roundsRaisedCount === "") {
      payload.roundsRaisedCount = payload.fundingRounds.length;
    }
  }

  if (Array.isArray(payload.team)) {
    payload.team = payload.team
      .filter((m) => m && String(m.name || "").trim() && String(m.role || "").trim())
      .map((m) => {
        let linkedin = m.linkedin ? String(m.linkedin).trim().slice(0, 300) : "";
        if (linkedin && !/^https?:\/\//i.test(linkedin)) {
          linkedin = `https://${linkedin}`;
        }
        return {
          name: String(m.name).trim().slice(0, 120),
          role: String(m.role).trim().slice(0, 80),
          email: m.email ? String(m.email).trim().toLowerCase().slice(0, 160) : "",
          linkedin,
          bio: m.bio ? String(m.bio).trim().slice(0, 300) : "",
          photo: m.photo ? String(m.photo).trim() : "",
        };
      });
  }

  if (payload.tags !== undefined) {
    const rawTags = Array.isArray(payload.tags)
      ? payload.tags
      : typeof payload.tags === "string"
        ? payload.tags.split(",")
        : [];
    const seen = new Set();
    payload.tags = rawTags
      .map((t) => String(t || "").trim().replace(/^#+/, "").slice(0, 32))
      .filter((t) => {
        if (!t) return false;
        const key = t.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 15);
  }

  if (payload.roundsRaisedCount !== undefined) {
    payload.roundsRaisedCount = Math.max(0, Number(payload.roundsRaisedCount || 0));
  }

  if (payload.minBidAmount !== undefined && payload.minBidAmount !== "") {
    const minBid = Math.max(0, Number(payload.minBidAmount || 0));
    payload.minBidAmount = minBid;
    if (payload.minTicketSize === undefined || payload.minTicketSize === "") {
      payload.minTicketSize = minBid;
    }
  } else if (payload.minTicketSize !== undefined && payload.minTicketSize !== "") {
    payload.minBidAmount = Math.max(0, Number(payload.minTicketSize || 0));
  }

  if (payload.bidStatus && !ALLOWED_BID_STATUSES.includes(payload.bidStatus)) {
    delete payload.bidStatus;
  }
  if (payload.bidType && !ALLOWED_BID_TYPES.includes(payload.bidType)) {
    delete payload.bidType;
  }
  if (payload.stage && !ALLOWED_STAGES.includes(payload.stage)) {
    delete payload.stage;
  }

  if (payload.adminBidAdjustCount !== undefined && payload.adminBidAdjustCount !== "") {
    payload.adminBidAdjustCount = Math.max(0, Number(payload.adminBidAdjustCount || 0));
  }
  if (payload.adminBidAdjustAmount !== undefined && payload.adminBidAdjustAmount !== "") {
    payload.adminBidAdjustAmount = Math.max(0, Number(payload.adminBidAdjustAmount || 0));
  }

  if (!payload.lifecycleStage && payload.stage) {
    if (["Idea", "MVP"].includes(payload.stage)) payload.lifecycleStage = "MVP";
    else if (["Series A", "Series B", "Growth"].includes(payload.stage) || (payload.roundsRaisedCount || 0) >= 2) {
      payload.lifecycleStage = "Multi-Round Funded";
    } else {
      payload.lifecycleStage = "In-Market";
    }
  }

  if (!payload.coverImage && (payload.thumbnailUrl || payload.thumbnailImage)) {
    payload.coverImage = payload.thumbnailUrl || payload.thumbnailImage;
  }
  delete payload.thumbnailUrl;
  delete payload.thumbnailImage;

  if (typeof payload.website === "string") {
    const trimmed = payload.website.trim();
    if (trimmed && !/^https?:\/\//i.test(trimmed)) {
      payload.website = `https://${trimmed}`;
    } else {
      payload.website = trimmed;
    }
  }

  if (userRole !== "admin") {
    const requestedStatus = payload.status;
    if (existingProject) {
      // Owner edits ALWAYS require Admin re-approval before going live again
      if (requestedStatus === "draft") {
        payload.status = "draft";
        payload.hasPendingChanges = false;
        payload.reviewStatus = "none";
      } else {
        payload.status = "pending";
        payload.isVerified = false;
        payload.hasPendingChanges = true;
        payload.reviewStatus = "updated_pending";
        payload.submittedForReviewAt = new Date();
      }
    } else {
      payload.status = requestedStatus === "draft" ? "draft" : "pending";
      payload.isVerified = false;
      payload.hasPendingChanges = payload.status === "pending";
      payload.reviewStatus = payload.status === "pending" ? "new_submission" : "none";
      if (payload.status === "pending") payload.submittedForReviewAt = new Date();
    }
    delete payload.isFeatured;
    delete payload.isVerified;
    delete payload.adminBidAdjustCount;
    delete payload.adminBidAdjustAmount;
    delete payload.bidCount;
    delete payload.totalBidAmount;
    if (existingProject) {
      payload.isVerified = false;
    }
  } else if (payload.status === "published") {
    payload.hasPendingChanges = false;
    payload.reviewStatus = "none";
  }

  // Short elevator pitch is optional
  if (payload.shortDescription === undefined || payload.shortDescription === null) {
    if (!existingProject) payload.shortDescription = "";
  } else {
    payload.shortDescription = String(payload.shortDescription).trim().slice(0, 280);
  }
  if (!payload.currency) payload.currency = "INR";

  // Never allow direct client override of computed initialBids list
  delete payload.initialBids;

  if (!existingProject && payload.name && !payload.slug) {
    payload.slug = slugify(payload.name);
  } else if (payload.slug) {
    payload.slug = slugify(payload.slug);
  }

  return payload;
}

async function attachLiveBidFallback(projects) {
  if (!Array.isArray(projects) || projects.length === 0) return projects;
  const ids = projects.map((p) => p._id);
  const aggs = await InvestmentInterest.aggregate([
    { $match: { project: { $in: ids }, status: { $ne: "declined" } } },
    {
      $group: {
        _id: "$project",
        liveBidCount: { $sum: 1 },
        liveBidAmount: { $sum: "$ticketAmount" },
      },
    },
  ]);
  const map = new Map(aggs.map((a) => [String(a._id), a]));

  return projects.map((doc) => {
    const obj = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
    const agg = map.get(String(obj._id));
    const liveBidCount = agg?.liveBidCount || 0;
    const liveBidAmount = agg?.liveBidAmount || 0;
    const baseCount = Math.max(0, Number(obj.adminBidAdjustCount || 0));
    const baseAmount = Math.max(0, Number(obj.adminBidAdjustAmount || 0));
    obj.liveBidCount = liveBidCount;
    obj.liveBidAmount = liveBidAmount;
    obj.bidCount = baseCount + liveBidCount;
    obj.totalBidAmount = baseAmount + liveBidAmount;
    obj.bidType = obj.bidType || "Equity";
    obj.bidStatus = obj.bidStatus || "open";
    obj.minBidAmount = obj.minBidAmount || obj.minTicketSize || 10000;
    return obj;
  });
}

exports.listPublic = async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 50);
  const filter = { status: "published" };

  if (req.query.industry) filter.industry = req.query.industry;
  if (req.query.stage) filter.stage = req.query.stage;
  if (req.query.lifecycleStage) filter.lifecycleStage = req.query.lifecycleStage;
  if (req.query.originType && ["recoz", "external"].includes(req.query.originType)) {
    filter.originType = req.query.originType;
  }
  if (req.query.featured === "true") filter.isFeatured = true;
  if (req.query.verified === "true") filter.isVerified = true;
  if (req.query.minRounds) filter.roundsRaisedCount = { $gte: Number(req.query.minRounds) };
  if (req.query.search) filter.$text = { $search: req.query.search };

  const sortMap = {
    featured: { isFeatured: -1, createdAt: -1, _id: -1 },
    newest: { createdAt: -1, _id: -1 },
    mostFunded: { fundingRaised: -1, createdAt: -1, _id: -1 },
    mostRounds: { roundsRaisedCount: -1, fundingRaised: -1, _id: -1 },
    mostBidded: { bidCount: -1, totalBidAmount: -1, _id: -1 },
  };
  const sort = sortMap[req.query.sort] || sortMap.featured;

  const [rawProjects, total, recozCount, externalCount, mvpCount, inMarketCount, multiRoundCount] = await Promise.all([
    Project.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).select("-documents"),
    Project.countDocuments(filter),
    Project.countDocuments({ status: "published", originType: "recoz" }),
    Project.countDocuments({ status: "published", originType: "external" }),
    Project.countDocuments({ status: "published", lifecycleStage: "MVP" }),
    Project.countDocuments({ status: "published", lifecycleStage: "In-Market" }),
    Project.countDocuments({ status: "published", lifecycleStage: "Multi-Round Funded" }),
  ]);

  const projects = await attachLiveBidFallback(rawProjects);

  res.json({
    success: true,
    data: {
      projects,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      facets: { recozCount, externalCount, mvpCount, inMarketCount, multiRoundCount },
    },
  });
};

exports.statsOverview = async (req, res) => {
  const [
    publishedCount,
    recozCount,
    externalCount,
    mvpCount,
    inMarketCount,
    multiRoundCount,
    investorsCount,
    fundingAgg,
  ] = await Promise.all([
    Project.countDocuments({ status: "published" }),
    Project.countDocuments({ status: "published", originType: "recoz" }),
    Project.countDocuments({ status: "published", originType: "external" }),
    Project.countDocuments({ status: "published", lifecycleStage: "MVP" }),
    Project.countDocuments({ status: "published", lifecycleStage: "In-Market" }),
    Project.countDocuments({ status: "published", lifecycleStage: "Multi-Round Funded" }),
    Investor.countDocuments(),
    Project.aggregate([
      { $match: { status: "published" } },
      { $group: { _id: null, totalRaised: { $sum: "$fundingRaised" }, totalRequired: { $sum: "$fundingRequired" } } },
    ]),
  ]);

  res.json({
    success: true,
    data: {
      publishedCount,
      recozCount,
      externalCount,
      mvpCount,
      inMarketCount,
      multiRoundCount,
      investorsCount,
      totalRaised: fundingAgg[0]?.totalRaised || 0,
      totalRequired: fundingAgg[0]?.totalRequired || 0,
    },
  });
};

exports.getBySlug = async (req, res) => {
  const project = await Project.findOne({ slug: req.params.slug }).populate("category", "name slug");
  if (!project) return res.status(404).json({ success: false, message: "Project not found" });

  const userEmailLower = req.user?.email ? String(req.user.email).trim().toLowerCase() : "";
  const isTeamMember =
    Boolean(userEmailLower) &&
    Array.isArray(project.team) &&
    project.team.some((m) => String(m.email || "").trim().toLowerCase() === userEmailLower);

  const isOwnerOrAdmin =
    req.user &&
    (req.user.role === "admin" ||
      (project.createdBy && String(project.createdBy) === String(req.user._id)) ||
      isTeamMember);

  if (project.status !== "published" && !isOwnerOrAdmin) {
    return res.status(404).json({ success: false, message: "Project not found" });
  }

  Project.updateOne({ _id: project._id }, { $inc: { viewsCount: 1 } }).catch(() => {});

  const [publicProject] = await attachLiveBidFallback([project]);
  if (!isOwnerOrAdmin) {
    publicProject.documents = publicProject.documents?.filter((document) => !document.restricted) || [];
  }
  const recentBids = await InvestmentInterest.find({
    project: project._id,
    status: { $ne: "declined" },
  })
    .sort({ createdAt: -1 })
    .limit(12)
    .select("investorName investorType organization ticketAmount equityPercent bidType status source createdAt");
  publicProject.recentBids = recentBids;
  if (project.createdBy) {
    const owner = await User.findById(project.createdBy).select("name email isEmailVerified").lean();
    const verifiedOwner = Boolean(owner && owner.isEmailVerified);
    publicProject.ownerUserId = owner ? String(owner._id) : "";
    publicProject.ownerName = owner?.name || project.name;
    publicProject.ownerCanChat = verifiedOwner;
    publicProject.ownerHasEmail = Boolean(owner?.email);
  } else {
    publicProject.ownerCanChat = false;
    publicProject.ownerHasEmail = false;
  }
  res.json({ success: true, data: { project: publicProject } });
};

exports.listMine = async (req, res) => {
  const userEmailLower = String(req.user.email || "").trim().toLowerCase();
  const filter = userEmailLower
    ? { $or: [{ createdBy: req.user._id }, { "team.email": userEmailLower }] }
    : { createdBy: req.user._id };

  const rawProjects = await Project.find(filter).sort({ updatedAt: -1 });
  const hydrated = await attachLiveBidFallback(rawProjects);

  const projects = hydrated.map((p) => {
    const isOwner = p.createdBy && String(p.createdBy) === String(req.user._id);
    const matchingTeam =
      !isOwner && userEmailLower && Array.isArray(p.team)
        ? p.team.find((m) => String(m.email || "").trim().toLowerCase() === userEmailLower)
        : null;
    return {
      ...p,
      accessRole: req.user.role === "admin" ? "admin" : isOwner ? "owner" : "team",
      teamRole: matchingTeam?.role || "",
    };
  });

  res.json({ success: true, data: { projects } });
};

exports.getMineById = async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) return res.status(404).json({ success: false, message: "Project not found" });

  const isOwner = project.createdBy && String(project.createdBy) === String(req.user._id);
  if (req.user.role !== "admin" && !isOwner) {
    return res.status(403).json({ success: false, message: "You do not have permission to view/edit this project" });
  }

  const [hydrated] = await attachLiveBidFallback([project]);
  res.json({ success: true, data: { project: hydrated } });
};

exports.ownerSetStatus = async (req, res) => {
  const existing = await Project.findById(req.params.id);
  if (!existing) return res.status(404).json({ success: false, message: "Project not found" });

  const isOwner = existing.createdBy && String(existing.createdBy) === String(req.user._id);
  if (req.user.role !== "admin" && !isOwner) {
    return res.status(403).json({ success: false, message: "Permission denied" });
  }

  const requestedStatus = req.body.status;
  const requestedStage = req.body.stage;
  const updates = { lastUpdatedBy: req.user._id };

  if (requestedStage && ALLOWED_STAGES.includes(requestedStage)) {
    updates.stage = requestedStage;
  }

  if (req.user.role === "admin") {
    if (requestedStatus && ["draft", "pending", "published", "rejected", "archived"].includes(requestedStatus)) {
      updates.status = requestedStatus;
      if (requestedStatus === "published") {
        updates.hasPendingChanges = false;
        updates.reviewStatus = "none";
      }
    }
  } else {
    // Non-admin status/stage updates require admin verification before appearing publicly
    if (requestedStatus === "draft") {
      updates.status = "draft";
      updates.hasPendingChanges = false;
      updates.reviewStatus = "none";
      updates.changedFields = [];
    } else {
      const diff = computeProjectChanges(existing, updates);
      updates.status = "pending";
      updates.isVerified = false;
      updates.hasPendingChanges = true;
      updates.reviewStatus = existing.status === "draft" ? "new_submission" : "updated_pending";
      updates.submittedForReviewAt = new Date();
      if (diff.length > 0) {
        const mergedMap = new Map(
          (Array.isArray(existing.changedFields) ? existing.changedFields : []).map((c) => [c.field, c]),
        );
        for (const item of diff) {
          if (mergedMap.has(item.field)) {
            mergedMap.set(item.field, { ...item, oldValue: mergedMap.get(item.field).oldValue });
          } else {
            mergedMap.set(item.field, item);
          }
        }
        updates.changedFields = Array.from(mergedMap.values());
      }
    }
  }

  await Project.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true, runValidators: true });
  const refreshed = await Project.findById(req.params.id);
  const [hydrated] = await attachLiveBidFallback([refreshed]);

  res.json({
    success: true,
    message: req.user.role === "admin"
      ? "Project status updated."
      : "Update submitted for Admin approval before appearing publicly.",
    data: { project: hydrated },
  });
};

exports.adminList = async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.stage) filter.stage = req.query.stage;
  if (req.query.bidStatus) filter.bidStatus = req.query.bidStatus;
  if (req.query.originType) filter.originType = req.query.originType;
  if (req.query.lifecycleStage) filter.lifecycleStage = req.query.lifecycleStage;
  if (req.query.search) filter.$text = { $search: req.query.search };

  const [rawProjects, total] = await Promise.all([
    Project.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit),
    Project.countDocuments(filter),
  ]);
  const projects = await attachLiveBidFallback(rawProjects);
  res.json({ success: true, data: { projects, pagination: { page, limit, total, pages: Math.ceil(total / limit) } } });
};

exports.create = async (req, res) => {
  if (req.user.role !== "admin") {
    const completion = computeProfileCompletion(req.user);
    if (completion.percentage < 100) {
      return res.status(403).json({
        success: false,
        message: `Please complete your profile (100%) before adding a project. Currently ${completion.percentage}% complete.`,
        data: {
          code: "PROFILE_INCOMPLETE",
          profileCompletion: completion.percentage,
          missingFields: completion.missingFields,
        },
      });
    }
  }

  const initialBids = Array.isArray(req.body.initialBids) ? req.body.initialBids : [];
  const payload = normalizeProjectPayload(req.body, req.user.role, null);

  // Require a company/work email for new Startup project creations (does not affect older existing projects)
  if (req.user.role !== "admin") {
    const check = validateCompanyEmail(payload.companyEmail);
    if (!check.valid) {
      return res.status(400).json({ success: false, message: check.message });
    }
    payload.companyEmail = check.email;
  } else if (payload.companyEmail) {
    payload.companyEmail = String(payload.companyEmail).trim().toLowerCase();
  }

  payload.createdBy = req.user._id;
  if (!payload.slug) return res.status(400).json({ success: false, message: "Startup name is required" });

  if (payload.coverImage && payload.coverImage.startsWith("data:image/") && isCloudinaryConfigured()) {
    try {
      const uploaded = await uploadImageToCloudinary({
        dataUrl: payload.coverImage,
        folder: "investors-buddy/projects",
      });
      payload.coverImage = uploaded.secure_url;
    } catch (err) {
      console.error("Cloudinary upload failed on create:", err.message);
    }
  }

  if (await Project.findOne({ slug: payload.slug })) {
    payload.slug = `${payload.slug}-${Date.now().toString(36).slice(-4)}`;
  }

  // If non-admin has a prepaid Startup plan project slot (₹3k/₹7k/₹10k), consume 1 slot atomically!
  let usedProjectSlot = false;
  let updatedSlotUser = null;
  if (req.user.role !== "admin") {
    const slotUser = await User.findOneAndUpdate(
      { _id: req.user._id, projectCredits: { $gte: 1 } },
      { $inc: { projectCredits: -1 } },
      { new: true },
    );
    if (slotUser) {
      usedProjectSlot = true;
      updatedSlotUser = slotUser;
      payload.paymentStatus = "paid";
      payload.paymentMethod = "plan_slot";
      payload.paidAt = new Date();
    }
  }

  const project = await Project.create(payload);

  if (usedProjectSlot && updatedSlotUser) {
    await CreditTransaction.create({
      user: req.user._id,
      type: "project_slot",
      amount: 0,
      balanceAfter: Number(updatedSlotUser.creditBalance || 0),
      projectSlotsDelta: -1,
      description: `Used 1 project listing slot for "${project.name}"`,
      meta: { projectId: String(project._id) },
    }).catch(() => {});
    emitToUser(req.user._id, "credits_updated", {
      creditBalance: Number(updatedSlotUser.creditBalance || 0),
      projectCredits: Number(updatedSlotUser.projectCredits || 0),
      activePlanId: updatedSlotUser.activePlanId || "",
      activePlanName: updatedSlotUser.activePlanName || "",
    });
  }
  logConversion("project_submitted", { user: req.user, path: "/submit-startup", meta: { projectId: String(project._id), stage: project.stage } });

  // If admin included individual initial bid records during project creation, insert them and sync totals
  if (req.user.role === "admin" && initialBids.length > 0) {
    const validBidTypes = ["Equity", "SAFE", "Convertible Note", "Debt", "Revenue Share"];
    const validStatuses = ["pending", "reviewed", "connected", "invested", "declined"];
    const docs = initialBids
      .filter((b) => b && b.investorName && Number(b.ticketAmount || 0) > 0)
      .map((b) => {
        const name = String(b.investorName).trim();
        const status = validStatuses.includes(b.status) ? b.status : "pending";
        return {
          project: project._id,
          investorName: name,
          investorEmail: String(b.investorEmail || `${name.toLowerCase().replace(/[^a-z0-9]+/g, ".")}@bidder.local`).trim(),
          investorType: b.investorType || "Angel Investor",
          organization: b.organization || "",
          ticketAmount: Math.max(0, Number(b.ticketAmount || 0)),
          equityPercent: Math.max(0, Number(b.equityPercent || 0)),
          bidType: validBidTypes.includes(b.bidType) ? b.bidType : project.bidType || "Equity",
          stageInterest: project.stage,
          message: b.message || "Initial bid added by Admin",
          source: "admin",
          status,
          investedAt: status === "invested" ? new Date() : undefined,
        };
      });
    if (docs.length > 0) {
      await InvestmentInterest.insertMany(docs);
    }
  }

  await syncProjectBidStats(project._id);
  const refreshed = await Project.findById(project._id);
  const [hydrated] = await attachLiveBidFallback([refreshed]);

  // Notify startup owner + admins via in-app, push & Zoho email
  if (req.user.role !== "admin") {
    createNotification({
      user: req.user._id,
      type: "system",
      audience: "user",
      title: `Project submitted: ${project.name}`,
      message: `Your startup project "${project.name}" has been submitted successfully and is now pending Admin verification. You'll receive an email once it is approved or if updates are requested.`,
      link: "/my-projects",
      project: project._id,
    }).catch(() => {});

    User.find({ role: "admin", status: "active" })
      .select("_id")
      .lean()
      .then((admins) => {
        for (const admin of admins) {
          createNotification({
            user: admin._id,
            type: "system",
            audience: "user",
            title: `New project pending review: ${project.name}`,
            message: `${req.user.name || "A founder"} submitted "${project.name}" (${project.stage || "Startup"}) for approval.`,
            link: "/admin/approvals",
            project: project._id,
          }).catch(() => {});
        }
      })
      .catch(() => {});
  }

  res.status(201).json({ success: true, message: "Project created successfully", data: { project: hydrated } });
};

exports.update = async (req, res) => {
  const existing = await Project.findById(req.params.id);
  if (!existing) return res.status(404).json({ success: false, message: "Project not found" });

  const isOwner = existing.createdBy && String(existing.createdBy) === String(req.user._id);
  if (req.user.role !== "admin" && !isOwner) {
    return res.status(403).json({ success: false, message: "You do not have permission to edit this startup" });
  }

  const payload = normalizeProjectPayload(req.body, req.user.role, existing);
  payload.lastUpdatedBy = req.user._id;

  if (payload.coverImage && payload.coverImage.startsWith("data:image/") && isCloudinaryConfigured()) {
    try {
      const uploaded = await uploadImageToCloudinary({
        dataUrl: payload.coverImage,
        folder: "investors-buddy/projects",
      });
      payload.coverImage = uploaded.secure_url;
    } catch (err) {
      console.error("Cloudinary upload failed on update:", err.message);
    }
  }
  // Record exact field-level diff so Admin can see every single update clearly before approving
  if (req.user.role !== "admin") {
    const newChanges = computeProjectChanges(existing, payload);
    if (payload.status === "pending") {
      const existingChanges = Array.isArray(existing.changedFields) ? existing.changedFields : [];
      const mergedMap = new Map(existingChanges.map((c) => [c.field, c]));
      for (const item of newChanges) {
        if (mergedMap.has(item.field)) {
          mergedMap.set(item.field, { ...item, oldValue: mergedMap.get(item.field).oldValue });
        } else {
          mergedMap.set(item.field, item);
        }
      }
      payload.changedFields = Array.from(mergedMap.values());
    } else if (payload.status === "draft") {
      payload.changedFields = [];
    }
  } else if (payload.status === "published") {
    payload.changedFields = [];
  }

  await Project.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
  await syncProjectBidStats(req.params.id);
  const refreshed = await Project.findById(req.params.id);
  const [hydrated] = await attachLiveBidFallback([refreshed]);
  res.json({
    success: true,
    message: req.user.role === "admin"
      ? "Project updated"
      : "Project updated and sent for Admin approval before going live.",
    data: { project: hydrated },
  });
};

exports.updateStageAndBidMeta = async (req, res) => {
  const existing = await Project.findById(req.params.id);
  if (!existing) return res.status(404).json({ success: false, message: "Project not found" });

  const updates = {};
  if (req.body.stage && ALLOWED_STAGES.includes(req.body.stage)) {
    updates.stage = req.body.stage;
  }
  if (req.body.lifecycleStage && ["MVP", "In-Market", "Multi-Round Funded"].includes(req.body.lifecycleStage)) {
    updates.lifecycleStage = req.body.lifecycleStage;
  }
  if (req.body.status && ["draft", "pending", "published", "rejected", "archived"].includes(req.body.status)) {
    updates.status = req.body.status;
    if (req.body.status === "published") {
      updates.hasPendingChanges = false;
      updates.reviewStatus = "none";
      updates.changedFields = [];
    }
  }
  if (req.body.bidStatus && ALLOWED_BID_STATUSES.includes(req.body.bidStatus)) {
    updates.bidStatus = req.body.bidStatus;
  }
  if (req.body.bidType && ALLOWED_BID_TYPES.includes(req.body.bidType)) {
    updates.bidType = req.body.bidType;
  }
  if (req.body.minBidAmount !== undefined && req.body.minBidAmount !== "") {
    const minBid = Math.max(0, Number(req.body.minBidAmount || 0));
    updates.minBidAmount = minBid;
    updates.minTicketSize = minBid;
  }
  if (req.body.fundingRequired !== undefined && req.body.fundingRequired !== "") {
    updates.fundingRequired = Math.max(0, Number(req.body.fundingRequired || 0));
  }
  if (req.body.fundingRaised !== undefined && req.body.fundingRaised !== "") {
    updates.fundingRaised = Math.max(0, Number(req.body.fundingRaised || 0));
  }
  if (req.body.adminBidAdjustCount !== undefined && req.body.adminBidAdjustCount !== "") {
    updates.adminBidAdjustCount = Math.max(0, Number(req.body.adminBidAdjustCount || 0));
  }
  if (req.body.adminBidAdjustAmount !== undefined && req.body.adminBidAdjustAmount !== "") {
    updates.adminBidAdjustAmount = Math.max(0, Number(req.body.adminBidAdjustAmount || 0));
  }

  await Project.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true, runValidators: true });
  await syncProjectBidStats(req.params.id);
  const refreshed = await Project.findById(req.params.id);
  const [hydrated] = await attachLiveBidFallback([refreshed]);

  if (existing.createdBy && updates.status && updates.status !== existing.status && (updates.status === "published" || updates.status === "rejected")) {
    createNotification({
      user: existing.createdBy,
      type: updates.status === "published" ? "project_approved" : "project_rejected",
      audience: "user",
      title: updates.status === "published" ? `${refreshed.name} is now live!` : `${refreshed.name} needs updates`,
      message:
        updates.status === "published"
          ? `Admin approved your project ${refreshed.name}. It is now visible to investors on the main website.`
          : `Admin reviewed ${refreshed.name} and requested changes before publishing.`,
      link: updates.status === "published" ? `/startups/${refreshed.slug}` : "/my-projects",
      project: refreshed._id,
    }).catch(() => {});
  }

  res.json({ success: true, message: "Project stage & bid settings updated", data: { project: hydrated } });
};

exports.remove = async (req, res) => {
  const project = await Project.findByIdAndDelete(req.params.id);
  if (!project) return res.status(404).json({ success: false, message: "Project not found" });
  res.json({ success: true, message: "Project deleted" });
};

exports.setStatus = async (req, res) => {
  const allowed = ["draft", "pending", "published", "rejected", "archived"];
  if (!allowed.includes(req.body.status)) return res.status(400).json({ success: false, message: "Invalid status" });
  const updates = { status: req.body.status };
  if (req.body.status === "published") {
    updates.hasPendingChanges = false;
    updates.reviewStatus = "none";
    updates.changedFields = [];
    updates.flaggedFields = [];
  }
  if (typeof req.body.adminReviewNote === "string") {
    updates.adminReviewNote = req.body.adminReviewNote.trim();
  }
  const project = await Project.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true, runValidators: true });
  if (!project) return res.status(404).json({ success: false, message: "Project not found" });

  if (project.createdBy && (req.body.status === "published" || req.body.status === "rejected")) {
    createNotification({
      user: project.createdBy,
      type: req.body.status === "published" ? "project_approved" : "project_rejected",
      audience: "user",
      title: req.body.status === "published" ? `${project.name} is now live!` : `${project.name} needs updates`,
      message:
        req.body.status === "published"
          ? `Admin approved your project ${project.name}. It is now visible to investors on the main website.`
          : `Admin reviewed ${project.name} and requested changes before publishing.${updates.adminReviewNote ? ` Note: ${updates.adminReviewNote}` : ""}`,
      link: req.body.status === "published" ? `/startups/${project.slug}` : "/my-projects",
      project: project._id,
    }).catch(() => {});
  }

  res.json({ success: true, message: "Project status updated", data: { project } });
};

exports.setFeatured = async (req, res) => {
  const project = await Project.findByIdAndUpdate(req.params.id, { isFeatured: Boolean(req.body.isFeatured) }, { new: true });
  if (!project) return res.status(404).json({ success: false, message: "Project not found" });
  res.json({ success: true, message: "Featured status updated", data: { project } });
};

exports.setVerified = async (req, res) => {
  const project = await Project.findByIdAndUpdate(req.params.id, { isVerified: Boolean(req.body.isVerified) }, { new: true });
  if (!project) return res.status(404).json({ success: false, message: "Project not found" });
  res.json({ success: true, message: "Verification status updated", data: { project } });
};

exports.sendReviewComment = async (req, res) => {
  const comment = String(req.body?.comment || "").trim();
  if (!comment) {
    return res.status(400).json({ success: false, message: "Please write a feedback comment for the startup." });
  }
  const flaggedFields = Array.isArray(req.body?.flaggedFields)
    ? req.body.flaggedFields.map((f) => String(f || "").trim()).filter(Boolean).slice(0, 15)
    : [];
  const markNeedsChanges = req.body?.markNeedsChanges !== false;

  const project = await Project.findById(req.params.id);
  if (!project) {
    return res.status(404).json({ success: false, message: "Project not found" });
  }

  project.adminReviewNote = comment;
  project.flaggedFields = flaggedFields;
  if (markNeedsChanges) {
    project.status = "rejected";
    project.isVerified = false;
  }
  project.reviewComments = Array.isArray(project.reviewComments) ? project.reviewComments : [];
  project.reviewComments.unshift({
    message: comment,
    flaggedFields,
    sentBy: req.user._id,
    sentByName: req.user.name || "Admin",
    sentAt: new Date(),
  });
  await project.save();

  const fieldsSummary = flaggedFields.length ? ` [Check: ${flaggedFields.join(", ")}]` : "";
  const notifMessage = `${comment}${fieldsSummary}`;

  if (project.createdBy) {
    await createNotification({
      user: project.createdBy,
      type: "project_rejected",
      audience: "user",
      title: `Action needed on ${project.name}`,
      message: notifMessage,
      link: `/submit-startup?edit=${project._id}`,
      project: project._id,
      meta: { adminComment: comment, flaggedFields, markNeedsChanges },
    });
  }

  res.json({
    success: true,
    message: project.createdBy
      ? "Feedback comment sent — startup owner alerted & notified!"
      : "Feedback saved on project.",
    data: { project },
  });
};
