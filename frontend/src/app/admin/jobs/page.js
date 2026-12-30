"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  GraduationCap,
  LayoutDashboard,
  Link2,
  Mail,
  MapPin,
  PauseCircle,
  Pencil,
  Phone,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Users,
  Video,
  X,
} from "lucide-react";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import CandidateBackgroundSummary from "@/components/jobs/CandidateBackgroundSummary";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";
import {
  APPLICATION_STAGES,
  ATTRIBUTE_CHIP_STYLES,
  DEPARTMENTS,
  JOB_STATUS_OPTIONS,
  JOB_TYPES,
  WORK_MODES,
  formatShortDate,
  getJobStatusMeta,
  getStageMeta,
} from "@/lib/jobs";

const EMPTY_JOB_FORM = {
  title: "",
  company: "Investor Ally",
  department: "Engineering",
  jobType: "Full-Time",
  workMode: "Remote",
  location: "India / Remote",
  experience: "0–2 years",
  degreeRequired: "Any Graduate",
  compensation: "",
  openings: 1,
  skillsText: "",
  postedDate: new Date().toISOString().slice(0, 10),
  applicationDeadline: "",
  jobStatus: "open",
  description: "",
  requirements: "",
  responsibilities: "",
  isFeatured: false,
  isPublished: true,
  notifyOnPublish: false,
  notifyCategories: ["all"],
};

const NOTIFY_ROLE_OPTIONS = [
  { id: "all", label: "All Users" },
  { id: "startup", label: "Startups" },
  { id: "investor", label: "Investors" },
  { id: "founder", label: "Founders" },
  { id: "cofounder", label: "Co-Founders" },
];

export default function AdminJobsPage() {
  const [activeTab, setActiveTab] = useState("dashboard"); // dashboard | jobs | applicants | post
  const [loading, setLoading] = useState(true);

  // Dashboard
  const [dashboard, setDashboard] = useState({
    summary: {
      totalJobs: 0,
      openJobs: 0,
      pausedJobs: 0,
      closedJobs: 0,
      totalApplications: 0,
      upcomingInterviewsCount: 0,
    },
    statusCounts: { all: 0 },
    upcomingInterviews: [],
    recentApplications: [],
    topJobs: [],
  });

  // Jobs list
  const [jobs, setJobs] = useState([]);
  const [jobSearch, setJobSearch] = useState("");
  const [jobStatusFilter, setJobStatusFilter] = useState("all");

  // Applicants list + filters
  const [applications, setApplications] = useState([]);
  const [appStatusCounts, setAppStatusCounts] = useState({ all: 0 });
  const [facets, setFacets] = useState({
    roles: [],
    degrees: [],
    designations: [],
    locations: [],
    noticePeriods: [],
  });
  const [appSearch, setAppSearch] = useState("");
  const [appStatus, setAppStatus] = useState("all");
  const [appJobId, setAppJobId] = useState("all");
  const [appRole, setAppRole] = useState("all");
  const [appDegree, setAppDegree] = useState("all");
  const [appDesignation, setAppDesignation] = useState("all");
  const [appLocation, setAppLocation] = useState("all");
  const [appNotice, setAppNotice] = useState("all");
  const [appInterview, setAppInterview] = useState("all");
  const [loadingApps, setLoadingApps] = useState(false);
  const [showFiltersDrawer, setShowFiltersDrawer] = useState(false);

  // Job Form (Create / Edit)
  const [editingJobId, setEditingJobId] = useState(null);
  const [jobForm, setJobForm] = useState(EMPTY_JOB_FORM);
  const [savingJob, setSavingJob] = useState(false);

  // Candidate Review Modal
  const [activeCandidate, setActiveCandidate] = useState(null);
  const [reviewForm, setReviewForm] = useState({
    status: "new",
    currentRound: "",
    interviewDate: "",
    interviewTime: "",
    interviewMode: "",
    interviewLink: "",
    interviewerName: "",
    rating: 0,
    adminNotes: "",
    stageNote: "",
    sendEmail: true,
  });
  const [savingReview, setSavingReview] = useState(false);

  async function loadDashboard() {
    try {
      const r = await fetch(`${API_URL}/admin/jobs/dashboard`, { credentials: "include" });
      if (r.ok) {
        const d = (await r.json())?.data;
        if (d) setDashboard(d);
      }
    } catch {
      // ignore
    }
  }

  async function loadJobs(q = jobSearch, st = jobStatusFilter) {
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("search", q.trim());
      if (st !== "all") params.set("status", st);
      const r = await fetch(`${API_URL}/admin/jobs${params.toString() ? `?${params}` : ""}`, {
        credentials: "include",
      });
      if (r.ok) {
        const d = (await r.json())?.data;
        setJobs(d?.jobs || []);
      }
    } catch {
      // ignore
    }
  }

  async function loadApplications(overrides = {}) {
    setLoadingApps(true);
    try {
      const q = overrides.search !== undefined ? overrides.search : appSearch;
      const st = overrides.status !== undefined ? overrides.status : appStatus;
      const jId = overrides.jobId !== undefined ? overrides.jobId : appJobId;
      const role = overrides.role !== undefined ? overrides.role : appRole;
      const deg = overrides.degree !== undefined ? overrides.degree : appDegree;
      const des = overrides.designation !== undefined ? overrides.designation : appDesignation;
      const loc = overrides.location !== undefined ? overrides.location : appLocation;
      const notice = overrides.noticePeriod !== undefined ? overrides.noticePeriod : appNotice;
      const intr = overrides.interview !== undefined ? overrides.interview : appInterview;

      const params = new URLSearchParams();
      if (q.trim()) params.set("search", q.trim());
      if (st !== "all") params.set("status", st);
      if (jId !== "all") params.set("jobId", jId);
      if (role !== "all") params.set("role", role);
      if (deg !== "all") params.set("degree", deg);
      if (des !== "all") params.set("designation", des);
      if (loc !== "all") params.set("location", loc);
      if (notice !== "all") params.set("noticePeriod", notice);
      if (intr !== "all") params.set("interview", intr);

      const r = await fetch(
        `${API_URL}/admin/jobs/applications${params.toString() ? `?${params}` : ""}`,
        { credentials: "include" },
      );
      if (r.ok) {
        const d = (await r.json())?.data || {};
        setApplications(d.applications || []);
        if (d.statusCounts) setAppStatusCounts(d.statusCounts);
        if (d.facets) setFacets(d.facets);
      }
    } catch {
      toast.error("Unable to load job applications.");
    } finally {
      setLoadingApps(false);
    }
  }

  async function refreshAll() {
    await Promise.all([loadDashboard(), loadJobs(), loadApplications()]);
    setLoading(false);
  }

  useEffect(() => {
    refreshAll();
    const applyTabFromUrl = () => {
      const sp = new URLSearchParams(window.location.search);
      const t = sp.get("tab") || "dashboard";
      if (t === "interviews") {
        setActiveTab("applicants");
        setAppInterview("upcoming");
        loadApplications({ interview: "upcoming" });
      } else if (t === "post") {
        setEditingJobId(null);
        setJobForm({ ...EMPTY_JOB_FORM, postedDate: new Date().toISOString().slice(0, 10) });
        setActiveTab("post");
      } else if (["dashboard", "jobs", "applicants"].includes(t)) {
        setActiveTab(t);
        if (t === "applicants") {
          setAppInterview("all");
          loadApplications({ interview: "all" });
        }
      }
    };
    applyTabFromUrl();
    window.addEventListener("popstate", applyTabFromUrl);
    window.addEventListener("ia-jobs-tab-change", applyTabFromUrl);
    return () => {
      window.removeEventListener("popstate", applyTabFromUrl);
      window.removeEventListener("ia-jobs-tab-change", applyTabFromUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function switchTab(nextTab) {
    if (nextTab === "post" && !editingJobId) {
      setJobForm({ ...EMPTY_JOB_FORM, postedDate: new Date().toISOString().slice(0, 10) });
    }
    setActiveTab(nextTab);
    window.history.pushState({}, "", `/admin/jobs?tab=${nextTab}`);
    window.dispatchEvent(new CustomEvent("ia-jobs-tab-change", { detail: nextTab }));
  }

  function openNewJobTab() {
    setEditingJobId(null);
    setJobForm({
      ...EMPTY_JOB_FORM,
      postedDate: new Date().toISOString().slice(0, 10),
    });
    setActiveTab("post");
    window.history.pushState({}, "", "/admin/jobs?tab=post");
    window.dispatchEvent(new CustomEvent("ia-jobs-tab-change", { detail: "post" }));
  }

  function openEditJob(job) {
    setEditingJobId(job._id);
    setJobForm({
      title: job.title || "",
      company: job.company || "Investor Ally",
      department: job.department || "Engineering",
      jobType: job.jobType || "Full-Time",
      workMode: job.workMode || "Remote",
      location: job.location || "",
      experience: job.experience || "",
      degreeRequired: job.degreeRequired || "",
      compensation: job.compensation || "",
      openings: job.openings || 1,
      skillsText: Array.isArray(job.skills) ? job.skills.join(", ") : "",
      postedDate: job.postedDate || new Date().toISOString().slice(0, 10),
      applicationDeadline: job.applicationDeadline || "",
      jobStatus: job.jobStatus || "open",
      description: job.description || "",
      requirements: job.requirements || "",
      responsibilities: job.responsibilities || "",
      isFeatured: Boolean(job.isFeatured),
      isPublished: job.isPublished !== false,
      notifyOnPublish: false,
      notifyCategories: Array.isArray(job.notifyCategories) && job.notifyCategories.length
        ? job.notifyCategories
        : ["all"],
    });
    setActiveTab("post");
  }

  function openCandidateReview(app) {
    setActiveCandidate(app);
    setReviewForm({
      status: app.status || "new",
      currentRound: app.currentRound || "Application Review",
      interviewDate: app.interviewDate ? new Date(app.interviewDate).toISOString().slice(0, 10) : "",
      interviewTime: app.interviewTime || "",
      interviewMode: app.interviewMode || "",
      interviewLink: app.interviewLink || "",
      interviewerName: app.interviewerName || "",
      rating: Number(app.rating || 0),
      adminNotes: app.adminNotes || "",
      stageNote: "",
      sendEmail: true,
    });
  }

  async function handleSaveJob(e) {
    e.preventDefault();
    if (!jobForm.title.trim()) {
      toast.error("Please enter a Job Title.");
      return;
    }
    setSavingJob(true);
    try {
      const payload = {
        ...jobForm,
        title: jobForm.title.trim(),
        openings: Number(jobForm.openings || 1),
        skills: jobForm.skillsText
          .split(/[,;\n]+/)
          .map((s) => s.trim())
          .filter(Boolean),
      };
      const url = editingJobId
        ? `${API_URL}/admin/jobs/${editingJobId}`
        : `${API_URL}/admin/jobs`;
      const method = editingJobId ? "PATCH" : "POST";
      const r = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const resData = await r.json();
      if (!r.ok) throw new Error(resData.message || "Failed to save job.");
      toast.success(resData.message || (editingJobId ? "Job updated!" : "Job posted!"));
      setEditingJobId(null);
      setJobForm(EMPTY_JOB_FORM);
      await Promise.all([loadDashboard(), loadJobs()]);
      setActiveTab("jobs");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingJob(false);
    }
  }

  async function handleJobStatusChange(job, nextStatus) {
    try {
      const r = await fetch(`${API_URL}/admin/jobs/${job._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          jobStatus: nextStatus,
          isPublished: nextStatus !== "closed",
        }),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to update status");
      toast.success(`"${job.title}" marked as ${nextStatus}.`);
      await Promise.all([loadDashboard(), loadJobs()]);
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleDeleteJob(job) {
    const ok = window.confirm(`Delete job posting "${job.title}"? Existing applications will stay in Applicants.`);
    if (!ok) return;
    try {
      const r = await fetch(`${API_URL}/admin/jobs/${job._id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!r.ok) throw new Error("Delete failed");
      toast.success("Job posting deleted.");
      await Promise.all([loadDashboard(), loadJobs()]);
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleSaveReview(e) {
    e.preventDefault();
    if (!activeCandidate) return;
    setSavingReview(true);
    try {
      const r = await fetch(`${API_URL}/admin/jobs/applications/${activeCandidate._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          status: reviewForm.status,
          currentRound: reviewForm.currentRound,
          interviewDate: reviewForm.interviewDate || null,
          interviewTime: reviewForm.interviewTime,
          interviewMode: reviewForm.interviewMode,
          interviewLink: reviewForm.interviewLink,
          interviewerName: reviewForm.interviewerName,
          rating: reviewForm.rating,
          adminNotes: reviewForm.adminNotes,
          stageNote: reviewForm.stageNote,
          sendEmail: reviewForm.sendEmail,
        }),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Failed to update candidate.");
      toast.success(p.message || "Candidate updated!");
      setActiveCandidate(p.data?.application || null);
      await Promise.all([loadDashboard(), loadJobs(), loadApplications()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingReview(false);
    }
  }

  async function handleDeleteApplication(app) {
    const ok = window.confirm(`Remove application from ${app.name} (${app.jobTitle})?`);
    if (!ok) return;
    try {
      const r = await fetch(`${API_URL}/admin/jobs/applications/${app._id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!r.ok) throw new Error("Failed to remove application.");
      toast.success("Application removed.");
      if (activeCandidate?._id === app._id) setActiveCandidate(null);
      await Promise.all([loadDashboard(), loadJobs(), loadApplications()]);
    } catch (err) {
      toast.error(err.message);
    }
  }

  function clearAppFilters() {
    setAppSearch("");
    setAppStatus("all");
    setAppJobId("all");
    setAppRole("all");
    setAppDegree("all");
    setAppDesignation("all");
    setAppLocation("all");
    setAppNotice("all");
    setAppInterview("all");
    loadApplications({
      search: "",
      status: "all",
      jobId: "all",
      role: "all",
      degree: "all",
      designation: "all",
      location: "all",
      noticePeriod: "all",
      interview: "all",
    });
  }

  const activeFilterChips = useMemo(() => {
    const list = [];
    if (appStatus !== "all") {
      list.push({
        key: "status",
        label: `Status: ${getStageMeta(appStatus).label}`,
        chip: getStageMeta(appStatus).chip,
        clear: () => {
          setAppStatus("all");
          loadApplications({ status: "all" });
        },
      });
    }
    if (appJobId !== "all") {
      const job = jobs.find((j) => j._id === appJobId);
      list.push({
        key: "jobId",
        label: `Job: ${job?.title || "Selected"}`,
        chip: ATTRIBUTE_CHIP_STYLES.role,
        clear: () => {
          setAppJobId("all");
          loadApplications({ jobId: "all" });
        },
      });
    }
    if (appRole !== "all") {
      list.push({
        key: "role",
        label: `Role: ${appRole}`,
        chip: ATTRIBUTE_CHIP_STYLES.role,
        clear: () => {
          setAppRole("all");
          loadApplications({ role: "all" });
        },
      });
    }
    if (appDegree !== "all") {
      list.push({
        key: "degree",
        label: `Degree: ${appDegree}`,
        chip: ATTRIBUTE_CHIP_STYLES.degree,
        clear: () => {
          setAppDegree("all");
          loadApplications({ degree: "all" });
        },
      });
    }
    if (appDesignation !== "all") {
      list.push({
        key: "designation",
        label: `Designation: ${appDesignation}`,
        chip: ATTRIBUTE_CHIP_STYLES.designation,
        clear: () => {
          setAppDesignation("all");
          loadApplications({ designation: "all" });
        },
      });
    }
    if (appLocation !== "all") {
      list.push({
        key: "location",
        label: `Location: ${appLocation}`,
        chip: ATTRIBUTE_CHIP_STYLES.location,
        clear: () => {
          setAppLocation("all");
          loadApplications({ location: "all" });
        },
      });
    }
    if (appNotice !== "all") {
      list.push({
        key: "notice",
        label: `Notice: ${appNotice}`,
        chip: ATTRIBUTE_CHIP_STYLES.notice,
        clear: () => {
          setAppNotice("all");
          loadApplications({ noticePeriod: "all" });
        },
      });
    }
    if (appInterview !== "all") {
      list.push({
        key: "interview",
        label: appInterview === "upcoming" ? "Upcoming Interviews" : "Has Interview Date",
        chip: ATTRIBUTE_CHIP_STYLES.interview,
        clear: () => {
          setAppInterview("all");
          loadApplications({ interview: "all" });
        },
      });
    }
    if (appSearch.trim()) {
      list.push({
        key: "search",
        label: `Search: "${appSearch.trim()}"`,
        chip: "bg-slate-900 text-white border-slate-900",
        clear: () => {
          setAppSearch("");
          loadApplications({ search: "" });
        },
      });
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appStatus, appJobId, appRole, appDegree, appDesignation, appLocation, appNotice, appInterview, appSearch, jobs]);

  if (loading) {
    return (
      <PageLoader
        title="Loading Jobs & Hiring"
        subtitle="Fetching job listings, applicants & interviews..."
        fullScreen={false}
      />
    );
  }

  const { summary, statusCounts, upcomingInterviews, recentApplications, topJobs } = dashboard;

  return (
    <div className="space-y-6 p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1d5744]">
            <Briefcase size={13} /> Talent &amp; Recruitment Console
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
            Jobs &amp; Hiring Management
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Post roles, manage deadlines &amp; status, filter applicants by role/degree/designation, and schedule next rounds &amp; interviews.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Admin / Jobs Mode Toggle */}
          <div className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5">
            <Link
              href="/admin"
              className="inline-flex h-8 items-center gap-1 rounded-md px-3 text-xs font-semibold text-slate-700 transition hover:bg-white hover:text-slate-950"
            >
              Admin
            </Link>
            <span className="inline-flex h-8 items-center gap-1 rounded-md bg-[#0a2e24] px-3 text-xs font-semibold text-white">
              <Briefcase size={12} /> Jobs
            </span>
          </div>

          <Link
            href="/jobs"
            target="_blank"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-[#1d5744] hover:text-[#0a2e24]"
          >
            Public Job Board <ExternalLink size={12} />
          </Link>
          <button
            type="button"
            onClick={refreshAll}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-950"
            title="Refresh"
          >
            <RefreshCw size={14} />
          </button>
          <button
            type="button"
            onClick={openNewJobTab}
            className="vuronix-gradient-btn inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white"
          >
            <Plus size={14} /> Post New Job
          </button>
        </div>
      </div>

      {/* Tab Switch Bar */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
          { id: "jobs", label: `Job Listings (${summary.totalJobs})`, icon: Briefcase },
          { id: "applicants", label: `Applicants (${summary.totalApplications})`, icon: Users },
          { id: "post", label: editingJobId ? "Edit Job" : "Post New Job", icon: Plus },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              if (id === "post" && !editingJobId) {
                openNewJobTab();
              } else {
                switchTab(id);
              }
            }}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition ${
              activeTab === id
                ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-[#1d5744]"
            }`}
          >
            <Icon size={13} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* ──────────────────── TAB 1: DASHBOARD ──────────────────── */}
      {activeTab === "dashboard" && (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] font-semibold text-slate-500">Total / Open Jobs</p>
              <p className="mt-1 text-2xl font-bold text-[#0a2e24] tabular-nums">
                {summary.openJobs} <span className="text-sm font-medium text-slate-400">/ {summary.totalJobs}</span>
              </p>
              <p className="text-[10px] text-slate-400">
                {summary.pausedJobs} paused · {summary.closedJobs} closed
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] font-semibold text-slate-500">Total Applicants</p>
              <p className="mt-1 text-2xl font-bold text-slate-950 tabular-nums">
                {summary.totalApplications}
              </p>
              <p className="text-[10px] text-sky-700 font-semibold">
                {statusCounts.new || 0} new awaiting review
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] font-semibold text-slate-500">Next Round / Interviews</p>
              <p className="mt-1 text-2xl font-bold text-indigo-700 tabular-nums">
                {(statusCounts.next_round || 0) + (statusCounts.interview || 0) + (statusCounts.technical_round || 0) + (statusCounts.hr_round || 0)}
              </p>
              <p className="text-[10px] text-indigo-600 font-semibold">
                {summary.upcomingInterviewsCount} upcoming scheduled
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
              <p className="text-[11px] font-semibold text-emerald-800">Offers &amp; Hired</p>
              <p className="mt-1 text-2xl font-bold text-[#0a2e24] tabular-nums">
                {(statusCounts.offer || 0) + (statusCounts.hired || 0)}
              </p>
              <p className="text-[10px] text-emerald-700">
                {statusCounts.offer || 0} offers · {statusCounts.hired || 0} hired
              </p>
            </div>
          </div>

          {/* Upcoming Interviews & Top Jobs */}
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Upcoming Interviews */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="inline-flex items-center gap-2 text-sm font-bold text-slate-950">
                  <CalendarDays size={15} className="text-indigo-600" /> Upcoming Interviews
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setAppInterview("upcoming");
                    setActiveTab("applicants");
                    loadApplications({ interview: "upcoming" });
                  }}
                  className="text-xs font-semibold text-[#1d5744] hover:underline"
                >
                  View all →
                </button>
              </div>
              {upcomingInterviews.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  No upcoming interviews scheduled yet. Open any applicant to set a date &amp; time.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {upcomingInterviews.map((item) => {
                    const stMeta = getStageMeta(item.status);
                    return (
                      <div key={item._id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openCandidateReview(item)}
                              className="truncate text-xs font-bold text-slate-950 hover:text-[#1d5744] hover:underline"
                            >
                              {item.name}
                            </button>
                            <span className={`rounded-full border px-2 py-0.5 text-[9px] font-bold ${stMeta.chip}`}>
                              {stMeta.label}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500">
                            {item.jobTitle} {item.currentRound ? `· ${item.currentRound}` : ""}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-xs font-bold text-indigo-700">
                            {formatShortDate(item.interviewDate)}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {item.interviewTime || item.interviewMode || "Time TBD"}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Top Roles by Applicants */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="inline-flex items-center gap-2 text-sm font-bold text-slate-950">
                  <Briefcase size={15} className="text-[#1d5744]" /> Top Job Openings
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab("jobs")}
                  className="text-xs font-semibold text-[#1d5744] hover:underline"
                >
                  Manage jobs →
                </button>
              </div>
              {topJobs.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  No jobs posted yet. Click &quot;Post New Job&quot; to publish your first role.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {topJobs.map((job) => {
                    const jMeta = getJobStatusMeta(job.jobStatus);
                    return (
                      <div key={job._id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <Link
                          href={`/admin/jobs/${job._id}`}
                          className="group/title inline-flex min-w-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-[#f6f9f4] px-2.5 py-1 text-xs font-bold text-[#0a2e24] transition hover:border-[#1d5744] hover:bg-[#eef3e8]"
                        >
                          <span className="truncate">{job.title}</span>
                          <ArrowUpRight size={12} className="shrink-0 text-[#1d5744] transition group-hover/title:translate-x-0.5 group-hover/title:-translate-y-0.5" />
                        </Link>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className={`rounded-full border px-1.5 py-0.5 text-[9px] font-bold ${ATTRIBUTE_CHIP_STYLES.role}`}>
                              {job.department}
                            </span>
                            <span className={`rounded-full border px-1.5 py-0.5 text-[9px] font-bold ${jMeta.chip}`}>
                              {jMeta.label}
                            </span>
                            {job.deadline && (
                              <span className="text-[10px] text-slate-400">
                                Due {formatShortDate(job.deadline)}
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setAppJobId(job._id);
                            setActiveTab("applicants");
                            loadApplications({ jobId: job._id });
                          }}
                          className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-[#0a2e24] hover:border-[#1d5744]"
                        >
                          {job.applicantCount} applied
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Recent Applicants */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-950">Recent Applications</h2>
              <button
                type="button"
                onClick={() => setActiveTab("applicants")}
                className="text-xs font-semibold text-[#1d5744] hover:underline"
              >
                Open full applicant list →
              </button>
            </div>
            {recentApplications.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">No applications received yet.</p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {recentApplications.map((app) => {
                  const stMeta = getStageMeta(app.status);
                  return (
                    <button
                      key={app._id}
                      type="button"
                      onClick={() => openCandidateReview(app)}
                      className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3.5 text-left transition hover:border-[#1d5744] hover:bg-[#fafcf8]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-slate-950">{app.name}</p>
                          <p className="truncate text-[11px] text-slate-500">{app.email}</p>
                        </div>
                        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${stMeta.chip}`}>
                          {stMeta.label}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${ATTRIBUTE_CHIP_STYLES.role}`}>
                          {app.jobTitle}
                        </span>
                        {app.degree && (
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${ATTRIBUTE_CHIP_STYLES.degree}`}>
                            {app.degree}
                          </span>
                        )}
                        {app.designation && (
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${ATTRIBUTE_CHIP_STYLES.designation}`}>
                            {app.designation}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ──────────────────── TAB 2: JOB LISTINGS ──────────────────── */}
      {activeTab === "jobs" && (
        <div className="space-y-4">
          {/* Search & Status Filter */}
          <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadJobs(jobSearch, jobStatusFilter);
              }}
              className="flex flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3"
            >
              <Search size={14} className="text-slate-400" />
              <input
                value={jobSearch}
                onChange={(e) => setJobSearch(e.target.value)}
                placeholder="Search jobs by title, department, skill, degree, location..."
                className="h-9 min-w-0 flex-1 bg-transparent text-xs outline-none"
              />
              <button type="submit" className="text-xs font-bold text-[#1d5744]">
                Search
              </button>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {[
                ["all", "All"],
                ["open", "Open"],
                ["paused", "Paused"],
                ["closed", "Closed"],
              ].map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setJobStatusFilter(val);
                    loadJobs(jobSearch, val);
                  }}
                  className={`h-9 rounded-lg border px-3 text-xs font-semibold transition ${
                    jobStatusFilter === val
                      ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-[#1d5744]"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {jobs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <Briefcase size={28} className="mx-auto text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-900">No job postings found</p>
              <p className="mt-1 text-xs text-slate-500">Create your first job opening to start receiving candidates.</p>
              <button
                type="button"
                onClick={openNewJobTab}
                className="vuronix-gradient-btn mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white"
              >
                <Plus size={14} /> Post New Job
              </button>
            </div>
          ) : (
            <div className="grid gap-4">
              {jobs.map((job) => {
                const stMeta = getJobStatusMeta(job.jobStatus);
                return (
                  <div
                    key={job._id}
                    className="rounded-xl border border-slate-200 bg-white p-5 transition hover:border-[#1d5744]/50"
                  >
                    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                      <div className="min-w-0 flex-1 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/admin/jobs/${job._id}`}
                            className="group/job inline-flex items-center gap-1.5 rounded-xl border border-[#cfe0c9] bg-[#f4f8f1] px-3 py-1.5 text-base font-bold text-[#0a2e24] shadow-[0_1px_2px_rgba(10,46,36,0.06)] transition hover:border-[#0a2e24] hover:bg-[#e7f0e1]"
                          >
                            <span>{job.title}</span>
                            <ArrowUpRight
                              size={15}
                              className="shrink-0 text-[#1d5744] transition group-hover/job:translate-x-0.5 group-hover/job:-translate-y-0.5"
                            />
                          </Link>
                          <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${stMeta.chip}`}>
                            {stMeta.label}
                          </span>
                          {job.isFeatured && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              <Sparkles size={10} /> Featured
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-slate-600 line-clamp-2">{job.description || "No summary provided."}</p>

                        {/* Distinct Colored Chips */}
                        <div className="flex flex-wrap gap-1.5">
                          <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${ATTRIBUTE_CHIP_STYLES.role}`}>
                            {job.department}
                          </span>
                          <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${ATTRIBUTE_CHIP_STYLES.jobType}`}>
                            {job.jobType}
                          </span>
                          <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${ATTRIBUTE_CHIP_STYLES.workMode}`}>
                            {job.workMode}
                          </span>
                          {job.location && (
                            <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${ATTRIBUTE_CHIP_STYLES.location}`}>
                              <MapPin size={10} /> {job.location}
                            </span>
                          )}
                          {job.degreeRequired && (
                            <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${ATTRIBUTE_CHIP_STYLES.degree}`}>
                              <GraduationCap size={10} /> {job.degreeRequired}
                            </span>
                          )}
                          {job.experience && (
                            <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${ATTRIBUTE_CHIP_STYLES.experience}`}>
                              <Clock size={10} /> {job.experience}
                            </span>
                          )}
                          {job.compensation && (
                            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-900">
                              {job.compensation}
                            </span>
                          )}
                          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            {job.openings} Opening{job.openings === 1 ? "" : "s"}
                          </span>
                        </div>

                        {job.skills?.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {job.skills.slice(0, 8).map((skill) => (
                              <span
                                key={skill}
                                className={`rounded-md border px-2 py-0.5 text-[10px] font-medium ${ATTRIBUTE_CHIP_STYLES.skill}`}
                              >
                                {skill}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500">
                          {job.postedDate && <span>Posted: <strong>{formatShortDate(job.postedDate)}</strong></span>}
                          {job.applicationDeadline && (
                            <span>
                              Deadline: <strong className="text-rose-700">{formatShortDate(job.applicationDeadline)}</strong>
                            </span>
                          )}
                          <span>Company: <strong>{job.company}</strong></span>
                        </div>
                      </div>

                      {/* Right Actions */}
                      <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-col lg:items-end">
                        <Link
                          href={`/admin/jobs/${job._id}`}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0a2e24] px-3.5 text-xs font-semibold text-white hover:opacity-90"
                        >
                          <Users size={13} /> View Applicants ({job.applicantCount || 0})
                        </Link>

                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditJob(job)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:border-[#1d5744]"
                          >
                            <Pencil size={12} /> Edit
                          </button>

                          {job.jobStatus === "open" ? (
                            <button
                              type="button"
                              onClick={() => handleJobStatusChange(job, "paused")}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                            >
                              <PauseCircle size={12} /> Pause
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleJobStatusChange(job, "open")}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                            >
                              <PlayCircle size={12} /> Reopen
                            </button>
                          )}

                          {job.jobStatus !== "closed" && (
                            <button
                              type="button"
                              onClick={() => handleJobStatusChange(job, "closed")}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-semibold text-slate-600 hover:border-rose-300 hover:text-rose-700"
                            >
                              Close
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleDeleteJob(job)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                            title="Delete job"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ──────────────────── TAB 3: APPLICANTS ──────────────────── */}
      {activeTab === "applicants" && (
        <div className="space-y-4">
          {/* Compact Search + Right-Side Filter Button */}
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadApplications();
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3">
                <Search size={14} className="text-slate-400" />
                <input
                  value={appSearch}
                  onChange={(e) => setAppSearch(e.target.value)}
                  placeholder="Search by name, role, degree, designation, company, skills..."
                  className="h-10 min-w-0 flex-1 bg-transparent text-xs outline-none"
                />
              </div>
              <button
                type="submit"
                className="h-10 rounded-lg bg-[#0a2e24] px-4 text-xs font-semibold text-white hover:opacity-90"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setShowFiltersDrawer(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 transition hover:border-[#1d5744] hover:bg-[#f4f8f1]"
                aria-label="Open applicant filters"
              >
                <SlidersHorizontal size={14} className="text-[#1d5744]" />
                <span>Filters</span>
                {activeFilterChips.length > 0 && (
                  <span className="rounded-full bg-[#0a2e24] px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                    {activeFilterChips.length}
                  </span>
                )}
              </button>
              {activeFilterChips.length > 0 && (
                <button
                  type="button"
                  onClick={clearAppFilters}
                  className="h-10 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  Clear All
                </button>
              )}
            </form>

            {/* Active Colored Filter Chips (only shown when a filter is applied) */}
            {activeFilterChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Active:
                </span>
                {activeFilterChips.map((fc) => (
                  <button
                    key={fc.key}
                    type="button"
                    onClick={fc.clear}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${fc.chip}`}
                  >
                    {fc.label} <X size={11} />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Applicant Cards */}
          {loadingApps ? (
            <p className="py-12 text-center text-xs text-slate-500">Loading applicants...</p>
          ) : applications.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <Users size={26} className="mx-auto text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-900">No matching applicants found</p>
              <p className="mt-1 text-xs text-slate-500">Try clearing a filter chip or searching another keyword.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {applications.map((app) => {
                const stMeta = getStageMeta(app.status);
                return (
                  <div
                    key={app._id}
                    className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-[#1d5744]/50"
                  >
                    <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-start">
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openCandidateReview(app)}
                            className="text-sm font-bold text-slate-950 hover:text-[#1d5744] hover:underline"
                          >
                            {app.name}
                          </button>
                          <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${stMeta.chip}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${stMeta.dot}`} />
                            {stMeta.label}
                          </span>
                          {app.rating > 0 && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                              <Star size={10} fill="currentColor" /> {app.rating}/5
                            </span>
                          )}
                          {app.currentRound && (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                              Round: {app.currentRound}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Mail size={11} /> {app.email}
                          </span>
                          {app.phone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone size={11} /> {app.phone}
                            </span>
                          )}
                          <span>Applied {formatShortDate(app.appliedDate || app.createdAt)}</span>
                        </div>

                        {/* Color-coded Found Attribute Chips */}
                        <div className="flex flex-wrap gap-1.5">
                          <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${ATTRIBUTE_CHIP_STYLES.role}`}>
                            <Briefcase size={10} /> Role: {app.jobTitle}
                          </span>
                          {app.degree && (
                            <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${ATTRIBUTE_CHIP_STYLES.degree}`}>
                              <GraduationCap size={10} /> {app.degree}
                            </span>
                          )}
                          {app.designation && (
                            <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${ATTRIBUTE_CHIP_STYLES.designation}`}>
                              {app.designation}
                              {app.currentCompany ? ` @ ${app.currentCompany}` : ""}
                            </span>
                          )}
                          {app.experience && (
                            <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${ATTRIBUTE_CHIP_STYLES.experience}`}>
                              {app.experience}
                            </span>
                          )}
                          {app.location && (
                            <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${ATTRIBUTE_CHIP_STYLES.location}`}>
                              <MapPin size={10} /> {app.location}
                            </span>
                          )}
                          {app.noticePeriod && (
                            <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${ATTRIBUTE_CHIP_STYLES.notice}`}>
                              Notice: {app.noticePeriod}
                            </span>
                          )}
                          {app.expectedCtc && (
                            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                              Exp: {app.expectedCtc}
                            </span>
                          )}
                          {app.interviewDate && (
                            <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${ATTRIBUTE_CHIP_STYLES.interview}`}>
                              <CalendarDays size={10} /> Interview: {formatShortDate(app.interviewDate)}
                              {app.interviewTime ? ` · ${app.interviewTime}` : ""}
                            </span>
                          )}
                        </div>

                        {app.skills?.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {app.skills.slice(0, 8).map((sk) => (
                              <span key={sk} className={`rounded-md border px-1.5 py-0.5 text-[10px] ${ATTRIBUTE_CHIP_STYLES.skill}`}>
                                {sk}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-col lg:items-end">
                        <button
                          type="button"
                          onClick={() => openCandidateReview(app)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0a2e24] px-3.5 text-xs font-semibold text-white hover:opacity-90"
                        >
                          Manage / Schedule
                        </button>
                        <div className="flex flex-wrap gap-1.5">
                          {app.portfolio && (
                            <a
                              href={app.portfolio}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[11px] font-semibold text-slate-700 hover:border-[#1d5744]"
                            >
                              Resume <ExternalLink size={10} />
                            </a>
                          )}
                          {app.linkedin && (
                            <a
                              href={app.linkedin}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[11px] font-semibold text-slate-700 hover:border-[#1d5744]"
                            >
                              LinkedIn <ExternalLink size={10} />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteApplication(app)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                            title="Delete application"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ──────────────────── TAB 4: POST / EDIT JOB ──────────────────── */}
      {activeTab === "post" && (
        <form onSubmit={handleSaveJob} className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-950">
                {editingJobId ? "Edit Job Posting" : "Post a New Job / Internship"}
              </h2>
              <p className="text-xs text-slate-500">Fill all required details so candidates can discover and apply easily.</p>
            </div>
            {editingJobId && (
              <button
                type="button"
                onClick={openNewJobTab}
                className="text-xs font-semibold text-slate-600 hover:underline"
              >
                Cancel Edit &amp; Create New
              </button>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
              Job Title / Role *
              <input
                required
                value={jobForm.title}
                onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
                placeholder="e.g., Senior Full-Stack Engineer (Next.js + Node)"
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
              />
            </label>

            <label className="text-xs font-semibold text-slate-700">
              Company / Team Name *
              <input
                required
                value={jobForm.company}
                onChange={(e) => setJobForm({ ...jobForm, company: e.target.value })}
                placeholder="Investor Ally"
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
              />
            </label>

            <label className="text-xs font-semibold text-slate-700">
              Department / Category *
              <select
                value={jobForm.department}
                onChange={(e) => setJobForm({ ...jobForm, department: e.target.value })}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </label>

            <label className="text-xs font-semibold text-slate-700">
              Job Type *
              <select
                value={jobForm.jobType}
                onChange={(e) => setJobForm({ ...jobForm, jobType: e.target.value })}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
              >
                {JOB_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </label>

            <label className="text-xs font-semibold text-slate-700">
              Work Mode *
              <select
                value={jobForm.workMode}
                onChange={(e) => setJobForm({ ...jobForm, workMode: e.target.value })}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
              >
                {WORK_MODES.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </label>

            <label className="text-xs font-semibold text-slate-700">
              Location *
              <input
                required
                value={jobForm.location}
                onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })}
                placeholder="Bengaluru / Remote"
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
              />
            </label>

            <label className="text-xs font-semibold text-slate-700">
              Experience Required *
              <input
                required
                value={jobForm.experience}
                onChange={(e) => setJobForm({ ...jobForm, experience: e.target.value })}
                placeholder="e.g., 1–3 years / Fresher"
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
              />
            </label>

            <label className="text-xs font-semibold text-slate-700">
              Degree / Qualification Required *
              <input
                required
                value={jobForm.degreeRequired}
                onChange={(e) => setJobForm({ ...jobForm, degreeRequired: e.target.value })}
                placeholder="e.g., B.Tech / BCA / MBA / Any Graduate"
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
              />
            </label>

            <label className="text-xs font-semibold text-slate-700">
              Salary / Stipend (₹)
              <input
                value={jobForm.compensation}
                onChange={(e) => setJobForm({ ...jobForm, compensation: e.target.value })}
                placeholder="e.g., ₹8–14 LPA or ₹25,000/mo"
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
              />
            </label>

            <label className="text-xs font-semibold text-slate-700">
              Number of Openings
              <input
                type="number"
                min={1}
                value={jobForm.openings}
                onChange={(e) => setJobForm({ ...jobForm, openings: e.target.value })}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
              />
            </label>

            <label className="text-xs font-semibold text-slate-700">
              Job Status
              <select
                value={jobForm.jobStatus}
                onChange={(e) => setJobForm({ ...jobForm, jobStatus: e.target.value })}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
              >
                {JOB_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </label>

            <label className="text-xs font-semibold text-slate-700">
              Posted Date *
              <input
                type="date"
                required
                value={jobForm.postedDate}
                onChange={(e) => setJobForm({ ...jobForm, postedDate: e.target.value })}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
              />
            </label>

            <label className="text-xs font-semibold text-slate-700">
              Application Deadline Date
              <input
                type="date"
                value={jobForm.applicationDeadline}
                onChange={(e) => setJobForm({ ...jobForm, applicationDeadline: e.target.value })}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
              />
            </label>

            <label className="text-xs font-semibold text-slate-700 sm:col-span-2 lg:col-span-1">
              Required Skills <span className="font-normal text-slate-400">(comma-separated)</span>
              <input
                value={jobForm.skillsText}
                onChange={(e) => setJobForm({ ...jobForm, skillsText: e.target.value })}
                placeholder="React, Node.js, MongoDB, SQL"
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
              />
            </label>
          </div>

          <label className="block text-xs font-semibold text-slate-700">
            Job Overview / Short Description *
            <textarea
              required
              rows={3}
              value={jobForm.description}
              onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })}
              placeholder="Summarize the role, mission, and team impact..."
              className="mt-1.5 w-full rounded-lg border border-slate-200 p-3 text-sm font-normal outline-none focus:border-[#1d5744]"
            />
          </label>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-700">
              Key Responsibilities
              <textarea
                rows={4}
                value={jobForm.responsibilities}
                onChange={(e) => setJobForm({ ...jobForm, responsibilities: e.target.value })}
                placeholder="• Build and ship scalable features&#10;• Collaborate with founders and product leads..."
                className="mt-1.5 w-full rounded-lg border border-slate-200 p-3 text-sm font-normal outline-none focus:border-[#1d5744]"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-700">
              Requirements &amp; Qualifications
              <textarea
                rows={4}
                value={jobForm.requirements}
                onChange={(e) => setJobForm({ ...jobForm, requirements: e.target.value })}
                placeholder="• Strong experience with React/Node.js&#10;• Excellent communication skills..."
                className="mt-1.5 w-full rounded-lg border border-slate-200 p-3 text-sm font-normal outline-none focus:border-[#1d5744]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={jobForm.isPublished}
                onChange={(e) => setJobForm({ ...jobForm, isPublished: e.target.checked })}
              />
              Publish on public Job Board
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={jobForm.isFeatured}
                onChange={(e) => setJobForm({ ...jobForm, isFeatured: e.target.checked })}
              />
              Mark as Featured role
            </label>
            {!editingJobId && (
              <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-[#0a2e24]">
                <input
                  type="checkbox"
                  checked={jobForm.notifyOnPublish}
                  onChange={(e) => setJobForm({ ...jobForm, notifyOnPublish: e.target.checked })}
                />
                Notify users on publish
              </label>
            )}
          </div>

          {!editingJobId && jobForm.notifyOnPublish && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
              <p className="mb-2 text-xs font-bold text-[#0a2e24]">Select audience to notify:</p>
              <div className="flex flex-wrap gap-2">
                {NOTIFY_ROLE_OPTIONS.map((opt) => {
                  const selected = jobForm.notifyCategories.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setJobForm((prev) => {
                          if (opt.id === "all") return { ...prev, notifyCategories: ["all"] };
                          const clean = prev.notifyCategories.filter((c) => c !== "all");
                          const next = clean.includes(opt.id)
                            ? clean.filter((c) => c !== opt.id)
                            : [...clean, opt.id];
                          return { ...prev, notifyCategories: next.length ? next : ["all"] };
                        });
                      }}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                        selected
                          ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                          : "border-slate-300 bg-white text-slate-700"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={savingJob}
              className="vuronix-gradient-btn inline-flex h-11 items-center gap-2 rounded-xl px-6 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingJob ? (
                <ButtonLoader label={editingJobId ? "Saving..." : "Publishing..."} />
              ) : (
                <>
                  <CheckCircle2 size={15} /> {editingJobId ? "Save Changes" : "Publish Job Posting"}
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("jobs")}
              className="h-11 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 hover:border-slate-400"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* ──────────────────── CANDIDATE REVIEW & INTERVIEW MODAL ──────────────────── */}
      {activeCandidate && (
        <div className="fixed inset-0 z-[150] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-[24px] border border-slate-200 bg-white p-6 shadow-2xl sm:rounded-2xl">
            <button
              type="button"
              onClick={() => setActiveCandidate(null)}
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:text-slate-900"
              aria-label="Close modal"
            >
              <X size={16} />
            </button>

            <div className="pr-8">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-slate-950">{activeCandidate.name}</h2>
                <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${getStageMeta(activeCandidate.status).chip}`}>
                  {getStageMeta(activeCandidate.status).label}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {activeCandidate.email} {activeCandidate.phone ? `· ${activeCandidate.phone}` : ""}
              </p>

              {/* Colored attribute chips */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${ATTRIBUTE_CHIP_STYLES.role}`}>
                  Role: {activeCandidate.jobTitle}
                </span>
                {activeCandidate.degree && (
                  <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${ATTRIBUTE_CHIP_STYLES.degree}`}>
                    {activeCandidate.degree}{activeCandidate.college ? ` · ${activeCandidate.college}` : ""}
                  </span>
                )}
                {activeCandidate.designation && (
                  <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${ATTRIBUTE_CHIP_STYLES.designation}`}>
                    {activeCandidate.designation}{activeCandidate.currentCompany ? ` @ ${activeCandidate.currentCompany}` : ""}
                  </span>
                )}
                {activeCandidate.experience && (
                  <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${ATTRIBUTE_CHIP_STYLES.experience}`}>
                    {activeCandidate.experience}
                  </span>
                )}
                {activeCandidate.location && (
                  <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${ATTRIBUTE_CHIP_STYLES.location}`}>
                    {activeCandidate.location}
                  </span>
                )}
                {activeCandidate.noticePeriod && (
                  <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${ATTRIBUTE_CHIP_STYLES.notice}`}>
                    Notice: {activeCandidate.noticePeriod}
                  </span>
                )}
                {activeCandidate.currentCtc && (
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700">
                    Current: {activeCandidate.currentCtc}
                  </span>
                )}
                {activeCandidate.expectedCtc && (
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                    Expected: {activeCandidate.expectedCtc}
                  </span>
                )}
              </div>

              {(activeCandidate.portfolio || activeCandidate.linkedin) && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {activeCandidate.portfolio && (
                    <a
                      href={activeCandidate.portfolio}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-[#0a2e24] hover:border-[#1d5744]"
                    >
                      <Link2 size={12} /> Resume / Portfolio <ExternalLink size={10} />
                    </a>
                  )}
                  {activeCandidate.linkedin && (
                    <a
                      href={activeCandidate.linkedin}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-[#0a2e24] hover:border-[#1d5744]"
                    >
                      LinkedIn <ExternalLink size={10} />
                    </a>
                  )}
                </div>
              )}

              <div className="mt-4">
                <CandidateBackgroundSummary application={activeCandidate} />
              </div>

              {activeCandidate.coverLetter && (
                <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Cover Note</p>
                  {activeCandidate.coverLetter}
                </div>
              )}
            </div>

            {/* Stage + Interview Scheduler Form */}
            <form onSubmit={handleSaveReview} className="mt-5 space-y-4 border-t border-slate-100 pt-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#1d5744]">
                Update Stage, Next Round &amp; Interview Schedule
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-semibold text-slate-700">
                  Candidate Status
                  <select
                    value={reviewForm.status}
                    onChange={(e) => setReviewForm({ ...reviewForm, status: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold outline-none focus:border-[#1d5744]"
                  >
                    {APPLICATION_STAGES.map((st) => (
                      <option key={st.value} value={st.value}>{st.label}</option>
                    ))}
                  </select>
                </label>

                <label className="text-xs font-semibold text-slate-700">
                  Round Name
                  <input
                    value={reviewForm.currentRound}
                    onChange={(e) => setReviewForm({ ...reviewForm, currentRound: e.target.value })}
                    placeholder="e.g., Round 2 — Technical / Founder Call"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                  />
                </label>

                <label className="text-xs font-semibold text-slate-700">
                  Interview Date
                  <input
                    type="date"
                    value={reviewForm.interviewDate}
                    onChange={(e) => setReviewForm({ ...reviewForm, interviewDate: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                  />
                </label>

                <label className="text-xs font-semibold text-slate-700">
                  Interview Time
                  <input
                    type="time"
                    value={reviewForm.interviewTime}
                    onChange={(e) => setReviewForm({ ...reviewForm, interviewTime: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                  />
                </label>

                <label className="text-xs font-semibold text-slate-700">
                  Interview Mode
                  <select
                    value={reviewForm.interviewMode}
                    onChange={(e) => setReviewForm({ ...reviewForm, interviewMode: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#1d5744]"
                  >
                    <option value="">Not Set</option>
                    <option value="online">Online (Google Meet / Zoom)</option>
                    <option value="phone">Phone Call</option>
                    <option value="in_person">In-Person</option>
                  </select>
                </label>

                <label className="text-xs font-semibold text-slate-700">
                  Interviewer Name
                  <input
                    value={reviewForm.interviewerName}
                    onChange={(e) => setReviewForm({ ...reviewForm, interviewerName: e.target.value })}
                    placeholder="e.g., Shubham Singh"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                  />
                </label>
              </div>

              <label className="block text-xs font-semibold text-slate-700">
                Meeting Link <span className="font-normal text-slate-400">(Google Meet / Zoom / Location)</span>
                <div className="mt-1 flex items-center gap-2 rounded-lg border border-slate-200 px-3">
                  <Video size={13} className="text-indigo-500" />
                  <input
                    value={reviewForm.interviewLink}
                    onChange={(e) => setReviewForm({ ...reviewForm, interviewLink: e.target.value })}
                    placeholder="https://meet.google.com/..."
                    className="h-9 flex-1 bg-transparent text-xs outline-none"
                  />
                </div>
              </label>

              {/* Star Rating */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-700">Candidate Rating:</span>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setReviewForm({ ...reviewForm, rating: reviewForm.rating === n ? 0 : n })}
                      className={`p-1 ${n <= reviewForm.rating ? "text-amber-500" : "text-slate-300"}`}
                    >
                      <Star size={16} fill={n <= reviewForm.rating ? "currentColor" : "none"} />
                    </button>
                  ))}
                </div>
              </div>

              <label className="block text-xs font-semibold text-slate-700">
                Message to Candidate (optional — logged in timeline &amp; email)
                <textarea
                  rows={2}
                  value={reviewForm.stageNote}
                  onChange={(e) => setReviewForm({ ...reviewForm, stageNote: e.target.value })}
                  placeholder="e.g., Congrats! You've moved to Round 2. Please join 5 minutes early..."
                  className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-xs outline-none focus:border-[#1d5744]"
                />
              </label>

              <label className="block text-xs font-semibold text-slate-700">
                Internal Admin Notes <span className="font-normal text-slate-400">(private)</span>
                <textarea
                  rows={2}
                  value={reviewForm.adminNotes}
                  onChange={(e) => setReviewForm({ ...reviewForm, adminNotes: e.target.value })}
                  placeholder="Interview feedback, strengths, salary thoughts..."
                  className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-xs outline-none focus:border-[#1d5744]"
                />
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-[#0a2e24]">
                <input
                  type="checkbox"
                  checked={reviewForm.sendEmail}
                  onChange={(e) => setReviewForm({ ...reviewForm, sendEmail: e.target.checked })}
                />
                Send status / interview schedule email to {activeCandidate.email}
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={savingReview}
                  className="vuronix-gradient-btn inline-flex h-10 items-center gap-1.5 rounded-xl px-5 text-xs font-semibold text-white disabled:opacity-60"
                >
                  {savingReview ? <ButtonLoader label="Saving..." /> : "Save & Update Candidate"}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveCandidate(null)}
                  className="h-10 rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-700"
                >
                  Close
                </button>
              </div>
            </form>

            {/* Stage History Timeline */}
            {activeCandidate.stageHistory?.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Hiring Timeline
                </p>
                <div className="space-y-2">
                  {[...activeCandidate.stageHistory].reverse().map((h, idx) => (
                    <div key={`${h.status}-${idx}`} className="flex items-start gap-2.5 rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-[11px]">
                      <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${getStageMeta(h.status).dot}`} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">
                            {getStageMeta(h.status).label}
                            {h.round ? ` · ${h.round}` : ""}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {formatShortDate(h.updatedAt)}
                          </span>
                        </div>
                        {h.interviewDate && (
                          <p className="mt-0.5 text-[10px] font-semibold text-indigo-700">
                            Interview: {formatShortDate(h.interviewDate)} {h.interviewTime || ""}
                          </p>
                        )}
                        {h.note && <p className="mt-0.5 text-slate-600">{h.note}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Right-Side Slide-Over Filter Drawer (bottom sheet on mobile) */}
      {showFiltersDrawer && (
        <div
          className="fixed inset-0 z-[160] flex items-end justify-center bg-slate-950/45 backdrop-blur-xs md:items-stretch md:justify-end"
          onClick={() => setShowFiltersDrawer(false)}
        >
          <div
            className="flex max-h-[88vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl md:h-full md:max-h-none md:max-w-md md:rounded-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-sm font-bold text-slate-950">Filter Applicants</h2>
                <p className="text-[11px] text-slate-500">Filter by stage, role, degree, designation &amp; more</p>
              </div>
              <button
                type="button"
                onClick={() => setShowFiltersDrawer(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:text-slate-900"
                aria-label="Close filters"
              >
                <X size={15} />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {/* Pipeline Stages */}
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Hiring Stage
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAppStatus("all");
                      loadApplications({ status: "all" });
                    }}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold transition ${
                      appStatus === "all"
                        ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#1d5744]"
                    }`}
                  >
                    All <span>{appStatusCounts.all || 0}</span>
                  </button>
                  {APPLICATION_STAGES.map((st) => {
                    const active = appStatus === st.value;
                    return (
                      <button
                        key={st.value}
                        type="button"
                        onClick={() => {
                          setAppStatus(st.value);
                          loadApplications({ status: st.value });
                        }}
                        className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold transition ${
                          active ? "ring-2 ring-[#0a2e24] ring-offset-1 " + st.chip : st.chip + " opacity-90 hover:opacity-100"
                        }`}
                      >
                        <span>{st.label}</span>
                        <span className="rounded-full bg-black/10 px-1.5 text-[10px]">
                          {appStatusCounts[st.value] || 0}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Attribute Dropdowns */}
              <div className="grid gap-3">
                <label className="text-xs font-semibold text-slate-700">
                  Role / Job Title
                  <select
                    value={appRole}
                    onChange={(e) => {
                      setAppRole(e.target.value);
                      loadApplications({ role: e.target.value });
                    }}
                    className="mt-1 h-10 w-full rounded-lg border border-[#cfe0c9] bg-[#f4f8f1] px-3 text-xs font-semibold text-[#0a2e24] outline-none"
                  >
                    <option value="all">All Roles</option>
                    {facets.roles.map((f) => (
                      <option key={f.value} value={f.value}>{f.value} ({f.count})</option>
                    ))}
                  </select>
                </label>

                <label className="text-xs font-semibold text-slate-700">
                  Degree / Qualification
                  <select
                    value={appDegree}
                    onChange={(e) => {
                      setAppDegree(e.target.value);
                      loadApplications({ degree: e.target.value });
                    }}
                    className="mt-1 h-10 w-full rounded-lg border border-violet-200 bg-violet-50/70 px-3 text-xs font-semibold text-violet-900 outline-none"
                  >
                    <option value="all">All Degrees</option>
                    {facets.degrees.map((f) => (
                      <option key={f.value} value={f.value}>{f.value} ({f.count})</option>
                    ))}
                  </select>
                </label>

                <label className="text-xs font-semibold text-slate-700">
                  Designation
                  <select
                    value={appDesignation}
                    onChange={(e) => {
                      setAppDesignation(e.target.value);
                      loadApplications({ designation: e.target.value });
                    }}
                    className="mt-1 h-10 w-full rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-xs font-semibold text-blue-900 outline-none"
                  >
                    <option value="all">All Designations</option>
                    {facets.designations.map((f) => (
                      <option key={f.value} value={f.value}>{f.value} ({f.count})</option>
                    ))}
                  </select>
                </label>

                <label className="text-xs font-semibold text-slate-700">
                  Location
                  <select
                    value={appLocation}
                    onChange={(e) => {
                      setAppLocation(e.target.value);
                      loadApplications({ location: e.target.value });
                    }}
                    className="mt-1 h-10 w-full rounded-lg border border-teal-200 bg-teal-50/70 px-3 text-xs font-semibold text-teal-900 outline-none"
                  >
                    <option value="all">All Locations</option>
                    {facets.locations.map((f) => (
                      <option key={f.value} value={f.value}>{f.value} ({f.count})</option>
                    ))}
                  </select>
                </label>

                <label className="text-xs font-semibold text-slate-700">
                  Notice Period
                  <select
                    value={appNotice}
                    onChange={(e) => {
                      setAppNotice(e.target.value);
                      loadApplications({ noticePeriod: e.target.value });
                    }}
                    className="mt-1 h-10 w-full rounded-lg border border-fuchsia-200 bg-fuchsia-50/70 px-3 text-xs font-semibold text-fuchsia-900 outline-none"
                  >
                    <option value="all">Any Notice Period</option>
                    {facets.noticePeriods.map((f) => (
                      <option key={f.value} value={f.value}>{f.value} ({f.count})</option>
                    ))}
                  </select>
                </label>

                <label className="text-xs font-semibold text-slate-700">
                  Interview Status
                  <select
                    value={appInterview}
                    onChange={(e) => {
                      setAppInterview(e.target.value);
                      loadApplications({ interview: e.target.value });
                    }}
                    className="mt-1 h-10 w-full rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 text-xs font-semibold text-indigo-900 outline-none"
                  >
                    <option value="all">All Interviews</option>
                    <option value="upcoming">Upcoming Interviews</option>
                    <option value="scheduled">Any Scheduled Date</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="flex items-center gap-2 border-t border-slate-200 p-4">
              <button
                type="button"
                onClick={clearAppFilters}
                className="h-10 flex-1 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:border-slate-400"
              >
                Reset All
              </button>
              <button
                type="button"
                onClick={() => setShowFiltersDrawer(false)}
                className="h-10 flex-1 rounded-xl bg-[#0a2e24] text-xs font-semibold text-white hover:opacity-90"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
