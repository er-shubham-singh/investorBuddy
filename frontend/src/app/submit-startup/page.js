"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import TiltIcon from "@/components/ui/TiltIcon";
import ThumbnailField from "@/components/projects/ThumbnailField";
import TeamAndTagsFields from "@/components/projects/TeamAndTagsFields";
import FirebaseAuthButton from "@/components/auth/FirebaseAuthButton";
import ProjectPaymentModal from "@/components/payments/ProjectPaymentModal";
import AdminReviewCommentBox from "@/components/admin/AdminReviewCommentBox";
import { ButtonLoader, OverlayLoader, PageLoader } from "@/components/ui/Loader";
import { API_URL, BID_TYPES, INDUSTRIES, LIFECYCLE_STAGES, STAGES } from "@/lib/config";
import { validateCompanyEmail } from "@/lib/companyEmail";

function SubmitStartupInner() {
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit");

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [loadingProject, setLoadingProject] = useState(false);
  const [user, setUser] = useState(null);
  const [editingProject, setEditingProject] = useState(null);

  const [lifecycleStage, setLifecycleStage] = useState("MVP");
  const [stage, setStage] = useState("Pre-Seed");
  const [bidType, setBidType] = useState("Equity");
  const [coverImage, setCoverImage] = useState("");
  const [website, setWebsite] = useState("");
  const [team, setTeam] = useState([]);
  const [tags, setTags] = useState([]);
  const [fundingRounds, setFundingRounds] = useState([]);
  const [submitMode, setSubmitMode] = useState("pending");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [savedResult, setSavedResult] = useState(null);
  const [payModalOpen, setPayModalOpen] = useState(false);

  const FIELD_LABELS = {
    name: "Project / Startup Name",
    location: "Location",
    companyEmail: "Company Email",
    fundingRequired: "Target Raise (₹ INR)",
    founderName: "Project Lead Name",
    website: "Project Website URL",
    pitchDeckUrl: "Pitch Deck URL",
    team: "Leadership Team",
  };

  function clearFieldError(key) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function focusField(fieldKey) {
    if (typeof document === "undefined") return;
    const el = document.querySelector(`[data-field="${fieldKey}"]`) || document.querySelector(`[name="${fieldKey}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      if (typeof el.focus === "function") {
        setTimeout(() => el.focus(), 200);
      }
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const res = await fetch(`${API_URL}/auth/me`, { credentials: "include" });
        const payload = res.ok ? await res.json() : null;
        const activeUser = payload?.data?.user || null;
        if (!active) return;
        setUser(activeUser);

        if (activeUser && editId) {
          setLoadingProject(true);
          const pRes = await fetch(`${API_URL}/projects/mine/${editId}`, { credentials: "include" });
          const pPayload = pRes.ok ? await pRes.json() : null;
          if (!active) return;
          if (!pRes.ok || !pPayload?.data?.project) {
            setError(pPayload?.message || "Project not found or you do not have permission to edit it.");
          } else {
            const p = pPayload.data.project;
            setEditingProject(p);
            setLifecycleStage(p.lifecycleStage || "MVP");
            setStage(p.stage || "Pre-Seed");
            setBidType(p.bidType || "Equity");
            setCoverImage(p.coverImage || "");
            setWebsite(p.website || "");
            setTeam(
              Array.isArray(p.team)
                ? p.team.map((m) => ({
                    name: m.name || "",
                    role: m.role || "",
                    email: m.email || "",
                    linkedin: m.linkedin || "",
                    bio: m.bio || "",
                  }))
                : [],
            );
            setTags(Array.isArray(p.tags) ? p.tags : []);
            setFundingRounds(
              (p.fundingRounds || []).map((r) => ({
                ...r,
                leadInvestors: Array.isArray(r.leadInvestors) ? r.leadInvestors.join(", ") : r.leadInvestors || "",
              })),
            );
            setSubmitMode(activeUser.role === "admin" ? p.status || "published" : "pending");
          }
          setLoadingProject(false);
        }
      } catch {
        if (active) setError("Unable to load your session. Please try again.");
      } finally {
        if (active) setCheckingAuth(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [editId]);

  function addRound() {
    setFundingRounds((prev) => [
      ...prev,
      { roundName: `Round ${prev.length + 1}`, stage: "Pre-Seed", amountRaised: "", valuation: "", date: "", leadInvestors: "" },
    ]);
  }

  function updateRound(index, field, value) {
    setFundingRounds((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  }

  function removeRound(index) {
    setFundingRounds((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!user) return;
    setError("");
    const form = new FormData(event.currentTarget);

    // Inline field-by-field validation (never show vague "all fields required" alert)
    const nextErrors = {};
    const nameVal = String(form.get("name") || "").trim();
    const locationVal = String(form.get("location") || "").trim();
    const companyEmailVal = String(form.get("companyEmail") || "").trim().toLowerCase();
    const fundingReqRaw = String(form.get("fundingRequired") || "").trim();
    const fundingReqVal = Number(fundingReqRaw);
    const founderNameVal = String(form.get("founderName") || "").trim();
    const pitchDeckVal = String(form.get("pitchDeckUrl") || "").trim();

    if (!nameVal) nextErrors.name = "Please enter your Project / Startup Name.";
    if (!locationVal) nextErrors.location = "Please enter your Location (e.g., Bangalore, India).";
    if (!editingProject && user.role !== "admin") {
      const check = validateCompanyEmail(companyEmailVal);
      if (!check.valid) nextErrors.companyEmail = check.message;
    } else if (companyEmailVal) {
      const check = validateCompanyEmail(companyEmailVal);
      if (!check.valid) nextErrors.companyEmail = check.message;
    }
    if (fundingReqRaw === "" || Number.isNaN(fundingReqVal) || fundingReqVal <= 0) {
      nextErrors.fundingRequired = "Please enter a valid Target Raise amount (₹ INR) greater than ₹0.";
    }
    if (!founderNameVal) nextErrors.founderName = "Please enter the Project Lead Name.";

    if (website.trim()) {
      const normalizedUrl = /^https?:\/\//i.test(website.trim()) ? website.trim() : `https://${website.trim()}`;
      try {
        new URL(normalizedUrl);
      } catch {
        nextErrors.website = "Please enter a valid website URL (e.g., https://example.com).";
      }
    }

    if (pitchDeckVal) {
      try {
        new URL(pitchDeckVal);
      } catch {
        nextErrors.pitchDeckUrl = "Please enter a valid Pitch Deck URL starting with https://";
      }
    }

    const incompleteTeamIdx = team.findIndex((m) => {
      const hasRole = Boolean(m.role && m.role.trim() && m.role !== "__custom__");
      const hasName = Boolean(m.name && m.name.trim());
      return (hasRole && !hasName) || (!hasRole && hasName);
    });
    if (incompleteTeamIdx !== -1) {
      nextErrors.team = `Team Member #${incompleteTeamIdx + 1} is incomplete — please enter both the role and person's name (or remove that row).`;
    } else {
      const badTeamEmailIdx = team.findIndex((m) => m.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email.trim()));
      if (badTeamEmailIdx !== -1) {
        nextErrors.team = `Team Member #${badTeamEmailIdx + 1} has an invalid email address.`;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      const firstKey = Object.keys(nextErrors)[0];
      focusField(firstKey);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const payload = {
        name: form.get("name"),
        tagline: form.get("tagline"),
        shortDescription: form.get("shortDescription"),
        fullDescription: form.get("fullDescription"),
        originType: "external",
        lifecycleStage,
        stage,
        bidType,
        industry: form.get("industry"),
        location: form.get("location"),
        companyEmail: String(form.get("companyEmail") || "").trim().toLowerCase(),
        website: website.trim(),
        coverImage: coverImage.trim(),
        foundedYear: Number(form.get("foundedYear") || new Date().getFullYear()),
        fundingRequired: Number(form.get("fundingRequired") || 0),
        fundingRaised: Number(form.get("fundingRaised") || 0),
        valuation: Number(form.get("valuation") || 0),
        minTicketSize: Number(form.get("minTicketSize") || 10000),
        minBidAmount: Number(form.get("minTicketSize") || 10000),
        equityOffered: Number(form.get("equityOffered") || 0),
        roundsRaisedCount: fundingRounds.length || Number(editingProject?.roundsRaisedCount || 0),
        fundingRounds,
        traction: {
          monthlyRevenue: form.get("monthlyRevenue") || "",
          activeUsers: form.get("activeUsers") || "",
          growthRateMoM: form.get("growthRateMoM") || "",
          keyMilestone: form.get("keyMilestone") || "",
        },
        problemStatement: form.get("problemStatement"),
        proposedSolution: form.get("proposedSolution"),
        businessModel: form.get("businessModel"),
        useOfFunds: form.get("useOfFunds"),
        pitchDeckUrl: form.get("pitchDeckUrl"),
        founder: {
          name: form.get("founderName"),
          designation: form.get("founderDesignation") || "Project Lead",
          bio: form.get("founderBio"),
        },
        team: team
          .filter((m) => m.name?.trim() && m.role?.trim() && m.role !== "__custom__")
          .map(({ name, role, email, linkedin, bio }) => ({
            name: name.trim(),
            role: role.trim(),
            email: (email || "").trim().toLowerCase(),
            linkedin: (linkedin || "").trim(),
            bio: (bio || "").trim(),
          })),
        tags,
        status: user.role === "admin" ? submitMode : submitMode === "draft" ? "draft" : "pending",
      };

      const url = editingProject ? `${API_URL}/projects/${editingProject._id}` : `${API_URL}/projects`;
      const method = editingProject ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const result = await res.json();
      if (!res.ok) {
        if (result?.data?.code === "PROFILE_INCOMPLETE") {
          setUser((prev) =>
            prev
              ? {
                  ...prev,
                  profileCompletion: result.data.profileCompletion ?? prev.profileCompletion,
                  missingProfileFields: result.data.missingFields ?? prev.missingProfileFields,
                }
              : prev,
          );
        }
        throw new Error(result.message || "Unable to save project");
      }
      setSavedResult({
        project: result.data?.project,
        message: result.message,
        isEdit: Boolean(editingProject),
        isAdmin: user.role === "admin",
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const nextUrl = editId ? `/submit-startup?edit=${encodeURIComponent(editId)}` : "/submit-startup";
  const profileCompletion = Number(user?.profileCompletion ?? 0);
  const missingProfileFields = Array.isArray(user?.missingProfileFields) ? user.missingProfileFields : [];
  const profileBlocked = Boolean(
    user && !editingProject && !editId && user.role !== "admin" && profileCompletion < 100,
  );
  const profileTargetHref = user?.role === "investor" ? "/dashboard?tab=thesis" : "/user-panel";

  return (
    <main className="min-h-screen bg-slate-50">
      <PublicNav />
      {submitting && (
        <OverlayLoader
          title={editingProject ? "Updating your project..." : "Submitting your project..."}
          subtitle={
            user?.role === "admin"
              ? "Saving changes to the marketplace"
              : "Sending your project to Admin for verification"
          }
        />
      )}

      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-4xl px-5 py-10 md:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <TiltIcon iconName="Rocket" size={13} /> {editingProject ? "Edit Project Details" : "Add Your Project / Startup"}
          </span>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
            {editingProject ? `Update ${editingProject.name}` : "Add your project to Investor Ally"}
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Add your project thumbnail, live website URL, stage (`Pre-Seed` / `Seed` / etc.), and pitch details.{" "}
            <strong className="text-slate-900">
              {user?.role === "admin"
                ? "As Admin, your changes go live immediately."
                : "Every new project or edit is verified by Admin first before appearing on the main website."}
            </strong>
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-5 py-10 md:px-8">
        {checkingAuth || loadingProject ? (
          <PageLoader
            title={loadingProject ? "Loading project details..." : "Checking your account..."}
            subtitle="One moment while we prepare the project studio"
            fullScreen={false}
          />
        ) : !user ? (
          <div className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-lg">
            <TiltIcon iconName="Lock" variant="orb" float size={24} className="mx-auto h-14 w-14 text-emerald-400" />
            <h2 className="mt-5 text-2xl font-semibold text-slate-950">Sign in to Add Your Project</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Please log in with Google (Firebase) or your email account to submit a project, add a thumbnail & website URL, and manage updates.
            </p>
            <FirebaseAuthButton
              label="Continue with Google"
              nextPath={nextUrl}
              className="mt-6 text-left"
            />
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Link
                href={`/login?next=${encodeURIComponent(nextUrl)}`}
                className="vuronix-gradient-btn inline-flex h-11 items-center justify-center rounded-xl px-5 text-sm font-semibold text-white"
              >
                Log in with Email →
              </Link>
              <Link
                href={`/register?next=${encodeURIComponent(nextUrl)}`}
                className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                Create Account
              </Link>
            </div>
          </div>
        ) : profileBlocked ? (
          <div className="mx-auto max-w-xl overflow-hidden rounded-3xl border border-amber-200 bg-white shadow-lg">
            <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 via-indigo-500 to-emerald-500" />
            <div className="p-6 text-center sm:p-9">
              <TiltIcon iconName="ShieldCheck" variant="orb" float size={24} className="mx-auto h-14 w-14 text-amber-400" />
              <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-800">
                Profile {profileCompletion}% Complete — 100% Required
              </span>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950">
                Complete your profile to add a project
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
                For investor trust and verified outreach, you must complete <strong>100%</strong> of your profile details before submitting a new project.
              </p>

              {/* Progress bar */}
              <div className="mx-auto mt-6 max-w-md text-left">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Profile Completion</span>
                  <span className="font-bold text-indigo-600 tabular-nums">{profileCompletion}% / 100%</span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 via-indigo-500 to-emerald-500 transition-all duration-500"
                    style={{ width: `${profileCompletion}%` }}
                  />
                </div>
              </div>

              {missingProfileFields.length > 0 && (
                <div className="mx-auto mt-5 max-w-md rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Missing Details ({missingProfileFields.length})
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {missingProfileFields.map((field) => (
                      <span
                        key={field.key || field.label}
                        className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700"
                      >
                        • {field.label}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                <Link
                  href={profileTargetHref}
                  className="vuronix-gradient-btn inline-flex h-11 w-full items-center justify-center rounded-full px-6 text-sm font-semibold text-white transition hover:-translate-y-0.5 sm:w-auto"
                >
                  Complete Profile Now →
                </Link>
                <Link
                  href="/my-projects"
                  className="inline-flex h-11 w-full items-center justify-center rounded-full border border-slate-300 bg-white px-6 text-sm font-semibold text-slate-800 hover:bg-slate-50 sm:w-auto"
                >
                  Back to My Projects
                </Link>
              </div>
            </div>
          </div>
        ) : savedResult ? (
          <div className="rounded-3xl border border-emerald-200 bg-white p-10 text-center shadow-sm">
            <TiltIcon iconName="CheckCircle2" variant="emerald" float size={30} className="mx-auto h-16 w-16" />
            <h2 className="mt-5 text-2xl font-semibold text-slate-950">
              {savedResult.isAdmin
                ? savedResult.isEdit
                  ? "Project Updated Live"
                  : "Project Saved Successfully"
                : savedResult.project?.status === "draft"
                  ? "Saved as Private Draft"
                  : savedResult.isEdit
                    ? "Updates Submitted for Admin Approval"
                    : "Project Submitted for Admin Verification"}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
              {savedResult.isAdmin
                ? "Your project changes are saved and reflected immediately."
                : savedResult.project?.status === "draft"
                  ? "You can continue editing it anytime from My Projects inside your Dashboard."
                  : "Once an Admin verifies and approves your project, it will automatically become visible to investors on the main website."}
            </p>
            {!savedResult.isAdmin && savedResult.project && (
              <div className="mx-auto mt-6 max-w-md rounded-2xl border border-indigo-200 bg-indigo-50/50 p-5">
                {savedResult.project.paymentStatus === "paid" ? (
                  <p className="text-sm font-bold text-emerald-700">
                    ✓ Listing Fee Paid ({savedResult.project.listingPlan || "Verified"})
                  </p>
                ) : (
                  <>
                    <p className="text-sm font-bold text-slate-950">
                      Complete Listing Payment (Min ₹10,000)
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Pay via Razorpay or apply a coupon code (100% off coupons waive the fee instantly).
                    </p>
                    <button
                      type="button"
                      onClick={() => setPayModalOpen(true)}
                      className="vuronix-gradient-btn mt-3.5 inline-flex h-10 items-center justify-center rounded-xl px-5 text-xs font-semibold text-white transition hover:-translate-y-0.5"
                    >
                      Pay Now / Apply Coupon →
                    </button>
                  </>
                )}
              </div>
            )}

            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
              <Link
                href={savedResult.isAdmin ? "/admin/projects" : "/my-projects"}
                className="inline-flex h-11 w-full items-center justify-center rounded-full bg-slate-950 px-6 text-sm font-semibold text-white hover:bg-indigo-700 sm:w-auto"
              >
                {savedResult.isAdmin ? "Open Admin Projects" : "View My Projects"}
              </Link>
              <Link
                href="/startups"
                className="inline-flex h-11 w-full items-center justify-center rounded-full border border-slate-300 px-6 text-sm font-semibold text-slate-800 sm:w-auto"
              >
                Browse Marketplace
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Admin Feedback / Flag Wrong Field Panel when Admin opens Edit */}
            {editingProject && user.role === "admin" && (
              <AdminReviewCommentBox
                project={editingProject}
                onSent={(updated) => {
                  if (updated) setEditingProject(updated);
                }}
              />
            )}

            {/* Startup sees exact Admin Feedback & Flagged Fields right when editing */}
            {editingProject && user.role !== "admin" && editingProject.adminReviewNote && (
              <div className="rounded-2xl border border-red-200 bg-red-50/70 p-5 text-sm text-red-900 shadow-xs">
                <p className="font-bold">Admin Feedback — Action Needed</p>
                <p className="mt-1 text-sm leading-relaxed text-red-800">
                  {editingProject.adminReviewNote}
                </p>
                {Array.isArray(editingProject.flaggedFields) && editingProject.flaggedFields.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-red-700">
                      Check field(s):
                    </span>
                    {editingProject.flaggedFields.map((field) => (
                      <span
                        key={field}
                        className="rounded-full border border-red-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-red-700"
                      >
                        {field}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-8">
            {editingProject && user.role !== "admin" && (
              <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
                <TiltIcon iconName="ShieldCheck" size={18} className="mt-0.5 shrink-0 text-amber-700" />
                <div>
                  <p className="font-semibold">Admin Re-Approval Required on Edits</p>
                  <p className="mt-0.5 text-xs text-amber-800">
                    When you save any update to your project details or status, it moves to <strong>Pending Approval</strong> and is hidden from the main website until an Admin reviews and approves it.
                  </p>
                </div>
              </div>
            )}

            {/* 1. Identity, Thumbnail & Website */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
              <h2 className="text-lg font-semibold text-slate-950">1. Project Identity, Thumbnail &amp; Website</h2>
              <p className="mt-1 text-xs text-slate-500">Add a crisp thumbnail image and live website URL so investors can preview and visit your project.</p>

              <div className="mt-5">
                <ThumbnailField value={coverImage} onChange={setCoverImage} />
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <label className="text-sm font-medium text-slate-800">
                  Project / Startup Name <span className="text-red-500">*</span>
                  <input
                    name="name"
                    data-field="name"
                    aria-invalid={Boolean(fieldErrors.name)}
                    defaultValue={editingProject?.name || ""}
                    onChange={() => clearFieldError("name")}
                    placeholder="e.g., NovaScale AI"
                    className={`mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm font-normal outline-none transition ${
                      fieldErrors.name
                        ? "border-red-400 bg-red-50/40 focus:border-red-500"
                        : "border-slate-200 focus:border-indigo-400"
                    }`}
                  />
                  {fieldErrors.name && (
                    <span className="mt-1 block text-xs font-medium text-red-600">{fieldErrors.name}</span>
                  )}
                </label>
                <label className="text-sm font-medium text-slate-800">
                  One-Line Tagline
                  <input
                    name="tagline"
                    defaultValue={editingProject?.tagline || ""}
                    placeholder="Autonomous supply chain intelligence"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal outline-none focus:border-indigo-400"
                  />
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Project Website URL
                  <div className="mt-1.5 flex items-center gap-2">
                    <input
                      type="text"
                      data-field="website"
                      aria-invalid={Boolean(fieldErrors.website)}
                      value={website}
                      onChange={(e) => {
                        setWebsite(e.target.value);
                        clearFieldError("website");
                      }}
                      placeholder="https://yourproject.com"
                      className={`h-11 w-full rounded-xl border px-3.5 text-sm font-normal outline-none transition ${
                        fieldErrors.website
                          ? "border-red-400 bg-red-50/40 focus:border-red-500"
                          : "border-slate-200 focus:border-indigo-400"
                      }`}
                    />
                    {website.trim() && (
                      <a
                        href={/^https?:\/\//i.test(website.trim()) ? website.trim() : `https://${website.trim()}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        Test ↗
                      </a>
                    )}
                  </div>
                  {fieldErrors.website && (
                    <span className="mt-1 block text-xs font-medium text-red-600">{fieldErrors.website}</span>
                  )}
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Industry <span className="text-red-500">*</span>
                  <select
                    name="industry"
                    defaultValue={editingProject?.industry || INDUSTRIES[0]}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"
                  >
                    {INDUSTRIES.map((ind) => (
                      <option key={ind} value={ind}>{ind}</option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Location <span className="text-red-500">*</span>
                  <input
                    name="location"
                    data-field="location"
                    aria-invalid={Boolean(fieldErrors.location)}
                    defaultValue={editingProject?.location || ""}
                    onChange={() => clearFieldError("location")}
                    placeholder="Bangalore, India / London, UK"
                    className={`mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm font-normal outline-none transition ${
                      fieldErrors.location
                        ? "border-red-400 bg-red-50/40 focus:border-red-500"
                        : "border-slate-200 focus:border-indigo-400"
                    }`}
                  />
                  {fieldErrors.location && (
                    <span className="mt-1 block text-xs font-medium text-red-600">{fieldErrors.location}</span>
                  )}
                </label>
                <label className="text-sm font-medium text-slate-800 sm:col-span-2">
                  Company Email {!editingProject && user?.role !== "admin" && <span className="text-red-500">*</span>}
                  <input
                    type="email"
                    name="companyEmail"
                    data-field="companyEmail"
                    aria-invalid={Boolean(fieldErrors.companyEmail)}
                    defaultValue={editingProject?.companyEmail || ""}
                    onChange={() => clearFieldError("companyEmail")}
                    placeholder="founder@yourcompany.com"
                    className={`mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm font-normal outline-none transition ${
                      fieldErrors.companyEmail
                        ? "border-red-400 bg-red-50/40 focus:border-red-500"
                        : "border-slate-200 focus:border-indigo-400"
                    }`}
                  />
                  {fieldErrors.companyEmail ? (
                    <span className="mt-1 block text-xs font-medium text-red-600">{fieldErrors.companyEmail}</span>
                  ) : (
                    <span className="mt-1 block text-[11px] font-normal text-slate-500">
                      Official company domain email required for new startups (personal emails like gmail.com or yahoo.com are not accepted). Existing older startups are unaffected.
                    </span>
                  )}
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Founded Year
                  <input
                    name="foundedYear"
                    type="number"
                    defaultValue={editingProject?.foundedYear || 2026}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal"
                  />
                </label>
              </div>

              <label className="mt-4 block text-sm font-medium text-slate-800">
                Short Elevator Pitch <span className="text-xs font-normal text-slate-400">(Optional, max 280 chars)</span>
                <textarea
                  name="shortDescription"
                  data-field="shortDescription"
                  maxLength={280}
                  rows="2"
                  defaultValue={editingProject?.shortDescription || ""}
                  placeholder="Optional concise summary shown on marketplace cards..."
                  className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal outline-none transition focus:border-indigo-400"
                />
              </label>
            </div>

            {/* 2. Stage & Multi-Round Funding */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
              <h2 className="text-lg font-semibold text-slate-950">2. Stage, Bid Type & Funding Target</h2>
              <p className="mt-1 text-xs text-slate-500">
                Choose your current funding stage (Pre-Seed, Seed, etc.) and preferred bid structure.
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {LIFECYCLE_STAGES.map((item) => (
                  <button
                    type="button"
                    key={item.value}
                    onClick={() => setLifecycleStage(item.value)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      lifecycleStage === item.value
                        ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <p className="text-sm font-semibold text-slate-950">{item.label}</p>
                    <p className="mt-1 text-xs text-slate-500">{item.description}</p>
                  </button>
                ))}
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-3">
                <label className="text-sm font-medium text-slate-800">
                  Project Stage Status
                  <select value={stage} onChange={(e) => setStage(e.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal">
                    {STAGES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Bid Type
                  <select value={bidType} onChange={(e) => setBidType(e.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal">
                    {BID_TYPES.map((bt) => (
                      <option key={bt} value={bt}>{bt}</option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Target Raise (₹ INR) <span className="text-red-500">*</span>
                  <input
                    name="fundingRequired"
                    data-field="fundingRequired"
                    aria-invalid={Boolean(fieldErrors.fundingRequired)}
                    type="number"
                    min="0"
                    defaultValue={editingProject?.fundingRequired ?? ""}
                    onChange={() => clearFieldError("fundingRequired")}
                    placeholder="5000000"
                    className={`mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm font-normal outline-none transition ${
                      fieldErrors.fundingRequired
                        ? "border-red-400 bg-red-50/40 focus:border-red-500"
                        : "border-slate-200 focus:border-indigo-400"
                    }`}
                  />
                  {fieldErrors.fundingRequired && (
                    <span className="mt-1 block text-xs font-medium text-red-600">{fieldErrors.fundingRequired}</span>
                  )}
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Capital Already Raised (₹ INR)
                  <input
                    name="fundingRaised"
                    type="number"
                    min="0"
                    defaultValue={editingProject?.fundingRaised ?? 0}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal"
                  />
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Min. Bid Amount (₹ INR)
                  <input
                    name="minTicketSize"
                    type="number"
                    min="0"
                    defaultValue={editingProject?.minBidAmount ?? editingProject?.minTicketSize ?? 10000}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal"
                  />
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Equity Offered (%)
                  <input
                    name="equityOffered"
                    type="number"
                    step="0.5"
                    min="0"
                    max="100"
                    defaultValue={editingProject?.equityOffered ?? ""}
                    placeholder="10"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal"
                  />
                </label>
              </div>

              {/* Prior Funding Rounds Builder */}
              <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Previous Funding Rounds (Optional)</p>
                    <p className="text-xs text-slate-500">Add prior Pre-Seed, Seed, or Series rounds if already funded.</p>
                  </div>
                  <button
                    type="button"
                    onClick={addRound}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <TiltIcon iconName="Plus" size={14} /> Add Prior Round
                  </button>
                </div>

                {fundingRounds.length > 0 && (
                  <div className="mt-4 space-y-3">
                    {fundingRounds.map((round, idx) => (
                      <div key={idx} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-[1fr_120px_130px_1fr_auto]">
                        <input
                          placeholder="Round name (e.g., Seed)"
                          value={round.roundName || ""}
                          onChange={(e) => updateRound(idx, "roundName", e.target.value)}
                          className="h-10 rounded-lg border border-slate-200 px-3 text-xs"
                        />
                        <input
                          type="number"
                          placeholder="Amount ₹"
                          value={round.amountRaised ?? ""}
                          onChange={(e) => updateRound(idx, "amountRaised", e.target.value)}
                          className="h-10 rounded-lg border border-slate-200 px-3 text-xs"
                        />
                        <input
                          placeholder="YYYY-MM"
                          value={round.date || ""}
                          onChange={(e) => updateRound(idx, "date", e.target.value)}
                          className="h-10 rounded-lg border border-slate-200 px-3 text-xs"
                        />
                        <input
                          placeholder="Lead investors (comma separated)"
                          value={round.leadInvestors || ""}
                          onChange={(e) => updateRound(idx, "leadInvestors", e.target.value)}
                          className="h-10 rounded-lg border border-slate-200 px-3 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => removeRound(idx)}
                          className="flex h-10 w-10 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                        >
                          <TiltIcon iconName="Trash2" size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 3. Traction & Pitch Dossier */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
              <h2 className="text-lg font-semibold text-slate-950">3. Traction, Pitch & Lead Details</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <input name="monthlyRevenue" defaultValue={editingProject?.traction?.monthlyRevenue || ""} placeholder="MRR (e.g., ₹2 L MRR)" className="h-11 rounded-xl border border-slate-200 px-3 text-sm" />
                <input name="activeUsers" defaultValue={editingProject?.traction?.activeUsers || ""} placeholder="Users (e.g., 1,200 teams)" className="h-11 rounded-xl border border-slate-200 px-3 text-sm" />
                <input name="growthRateMoM" defaultValue={editingProject?.traction?.growthRateMoM || ""} placeholder="Growth (e.g., 22% MoM)" className="h-11 rounded-xl border border-slate-200 px-3 text-sm" />
                <input name="keyMilestone" defaultValue={editingProject?.traction?.keyMilestone || ""} placeholder="Key milestone achieved" className="h-11 rounded-xl border border-slate-200 px-3 text-sm" />
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <label className="text-sm font-medium text-slate-800 md:col-span-2">
                  Full Executive Summary
                  <textarea name="fullDescription" defaultValue={editingProject?.fullDescription || ""} rows="3" placeholder="Detailed overview of your product, market, and vision..." className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal" />
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Problem Statement
                  <textarea name="problemStatement" defaultValue={editingProject?.problemStatement || ""} rows="3" className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal" />
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Proposed Solution
                  <textarea name="proposedSolution" defaultValue={editingProject?.proposedSolution || ""} rows="3" className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal" />
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Business Model
                  <input name="businessModel" defaultValue={editingProject?.businessModel || ""} placeholder="B2B SaaS / Marketplace / Transaction fee" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal" />
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Pitch Deck URL (DocSend / Drive / PDF)
                  <input
                    name="pitchDeckUrl"
                    data-field="pitchDeckUrl"
                    aria-invalid={Boolean(fieldErrors.pitchDeckUrl)}
                    type="url"
                    defaultValue={editingProject?.pitchDeckUrl || ""}
                    onChange={() => clearFieldError("pitchDeckUrl")}
                    placeholder="https://..."
                    className={`mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm font-normal outline-none transition ${
                      fieldErrors.pitchDeckUrl
                        ? "border-red-400 bg-red-50/40 focus:border-red-500"
                        : "border-slate-200 focus:border-indigo-400"
                    }`}
                  />
                  {fieldErrors.pitchDeckUrl && (
                    <span className="mt-1 block text-xs font-medium text-red-600">{fieldErrors.pitchDeckUrl}</span>
                  )}
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Project Lead Name <span className="text-red-500">*</span>
                  <input
                    name="founderName"
                    data-field="founderName"
                    aria-invalid={Boolean(fieldErrors.founderName)}
                    defaultValue={editingProject?.founder?.name || user?.name || ""}
                    onChange={() => clearFieldError("founderName")}
                    placeholder="Full name"
                    className={`mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm font-normal outline-none transition ${
                      fieldErrors.founderName
                        ? "border-red-400 bg-red-50/40 focus:border-red-500"
                        : "border-slate-200 focus:border-indigo-400"
                    }`}
                  />
                  {fieldErrors.founderName && (
                    <span className="mt-1 block text-xs font-medium text-red-600">{fieldErrors.founderName}</span>
                  )}
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Designation
                  <input name="founderDesignation" defaultValue={editingProject?.founder?.designation || "Project Lead"} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal" />
                </label>
                <label className="text-sm font-medium text-slate-800 md:col-span-2">
                  Background / Bio
                  <textarea name="founderBio" defaultValue={editingProject?.founder?.bio || ""} rows="2" placeholder="Previous projects, domain expertise, engineering/GTM experience..." className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal" />
                </label>
              </div>

              <div className="mt-6" data-field="team">
                <TeamAndTagsFields
                  team={team}
                  onTeamChange={(next) => {
                    setTeam(next);
                    clearFieldError("team");
                  }}
                  tags={tags}
                  onTagsChange={setTags}
                />
                {fieldErrors.team && (
                  <p className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
                    {fieldErrors.team}
                  </p>
                )}
              </div>
            </div>

            {Object.keys(fieldErrors).length > 0 && (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800">
                <p className="font-semibold">
                  Please check these missing or invalid {Object.keys(fieldErrors).length === 1 ? "field" : "fields"}:
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {Object.entries(fieldErrors).map(([key, msg]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => focusField(key)}
                      title={msg}
                      className="rounded-full border border-red-300 bg-white px-3 py-1 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                    >
                      {FIELD_LABELS[key] || key} →
                    </button>
                  ))}
                </div>
              </div>
            )}

            {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}

            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-600 sm:flex-row sm:items-center sm:gap-2 sm:text-sm sm:font-normal">
                <span className="shrink-0">Save status:</span>
                <select
                  value={submitMode}
                  onChange={(e) => setSubmitMode(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 sm:h-10 sm:w-auto"
                >
                  {user.role === "admin" ? (
                    <>
                      <option value="published">Published (Live Now)</option>
                      <option value="pending">Pending Approval</option>
                      <option value="draft">Draft</option>
                    </>
                  ) : (
                    <>
                      <option value="pending">Submit for Admin Approval</option>
                      <option value="draft">Save as Private Draft</option>
                    </>
                  )}
                </select>
              </label>
              <button
                type="submit"
                disabled={submitting}
                className="vuronix-gradient-btn inline-flex h-12 w-full items-center justify-center gap-2 rounded-full px-8 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 disabled:opacity-65 sm:w-auto"
              >
                {submitting ? (
                  <ButtonLoader label={editingProject ? "Updating Project..." : "Submitting Project..."} />
                ) : (
                  <>
                    <TiltIcon iconName="Rocket" size={16} />
                    {editingProject
                      ? user.role === "admin"
                        ? "Save Project Changes"
                        : "Submit Update for Approval"
                      : user.role === "admin"
                        ? "Publish / Save Project"
                        : "Submit Project for Verification"}
                  </>
                )}
              </button>
            </div>
          </form>
          </div>
        )}
      </section>
      <ProjectPaymentModal
        open={payModalOpen}
        onClose={() => setPayModalOpen(false)}
        initialProject={savedResult?.project || null}
        projects={savedResult?.project ? [savedResult.project] : []}
        onPaid={(updatedProject) => {
          if (updatedProject) {
            setSavedResult((prev) => (prev ? { ...prev, project: updatedProject } : prev));
          }
        }}
      />

      <PublicFooter />
    </main>
  );
}

export default function SubmitStartupPage() {
  return (
    <Suspense fallback={<PageLoader title="Loading Project Studio" subtitle="Preparing thumbnail & form editor..." />}>
      <SubmitStartupInner />
    </Suspense>
  );
}
