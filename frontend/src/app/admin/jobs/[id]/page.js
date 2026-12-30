"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  Briefcase,
  CalendarDays,
  Clock,
  Download,
  GraduationCap,
  IndianRupee,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";
import {
  APPLICATION_STAGES,
  ATTRIBUTE_CHIP_STYLES,
  formatShortDate,
  getJobStatusMeta,
  getResumeDownloadUrl,
  getStageMeta,
} from "@/lib/jobs";

export default function AdminJobDetailApplicantsPage() {
  const params = useParams();
  const jobId = params?.id;

  const [job, setJob] = useState(null);
  const [applications, setApplications] = useState([]);
  const [statusCounts, setStatusCounts] = useState({ all: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showFiltersDrawer, setShowFiltersDrawer] = useState(false);

  async function loadJobDetail(silent = false) {
    if (!jobId) return;
    if (!silent) setLoading(true);
    try {
      const r = await fetch(`${API_URL}/admin/jobs/${jobId}`, { credentials: "include" });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to load job details.");
      setJob(p.data?.job || null);
      const apps = p.data?.applications || [];
      setApplications(apps);
      setStatusCounts(p.data?.statusCounts || { all: apps.length });
    } catch (err) {
      toast.error(err.message || "Could not load job.");
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    loadJobDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId]);

  async function handleDeleteCandidate(app) {
    const ok = window.confirm(`Remove application from ${app.name}?`);
    if (!ok) return;
    try {
      const r = await fetch(`${API_URL}/admin/jobs/applications/${app._id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!r.ok) throw new Error("Failed to remove application.");
      toast.success("Application removed.");
      await loadJobDetail(true);
    } catch (err) {
      toast.error(err.message);
    }
  }

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications.filter((a) => {
      if (statusFilter !== "all" && a.status !== statusFilter) return false;
      if (!q) return true;
      return `${a.name || ""} ${a.email || ""} ${a.phone || ""} ${a.degree || ""} ${a.college || ""} ${a.designation || ""} ${a.currentCompany || ""} ${a.location || ""} ${a.experience || ""} ${a.noticePeriod || ""} ${(a.skills || []).join(" ")} ${a.coverLetter || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [applications, search, statusFilter]);

  if (loading) {
    return (
      <PageLoader
        title="Loading Job Applicants"
        subtitle="Fetching role details & candidate cards..."
        fullScreen={false}
      />
    );
  }

  if (!job) {
    return (
      <div className="space-y-4 p-6">
        <Link
          href="/admin/jobs?tab=jobs"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d5744] hover:underline"
        >
          <ArrowLeft size={14} /> Back to Job Listings
        </Link>
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Briefcase size={28} className="mx-auto text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-900">Job not found</p>
        </div>
      </div>
    );
  }

  const jMeta = getJobStatusMeta(job.jobStatus);

  return (
    <div className="space-y-5 p-4 sm:p-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/jobs?tab=jobs"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-[#1d5744] hover:text-[#0a2e24]"
        >
          <ArrowLeft size={14} /> Back to Job Listings
        </Link>

        <div className="flex items-center gap-2">
          <div className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5">
            <Link
              href="/admin"
              className="inline-flex h-8 items-center rounded-md px-3 text-xs font-semibold text-slate-700 hover:bg-white"
            >
              Admin
            </Link>
            <span className="inline-flex h-8 items-center gap-1 rounded-md bg-[#0a2e24] px-3 text-xs font-semibold text-white">
              <Briefcase size={12} /> Jobs
            </span>
          </div>
          <button
            type="button"
            onClick={() => loadJobDetail()}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-950"
            title="Refresh"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Job Summary Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
                {job.title}
              </h1>
              <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${jMeta.chip}`}>
                {jMeta.label}
              </span>
            </div>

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
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-900">
                  <IndianRupee size={10} /> {job.compensation}
                </span>
              )}
            </div>
          </div>

          <div className="shrink-0 rounded-xl border border-emerald-200 bg-emerald-50/70 px-5 py-2.5 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-800">Applicants</p>
            <p className="text-2xl font-bold text-[#0a2e24] tabular-nums">{applications.length}</p>
          </div>
        </div>
      </div>

      {/* Compact Search + Right-Side Filter Button */}
      <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3">
            <Search size={14} className="text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search applicants by name, email, degree, designation, location, or skills..."
              className="h-10 min-w-0 flex-1 bg-transparent text-xs outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-900"
              >
                Clear
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowFiltersDrawer(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 transition hover:border-[#1d5744] hover:bg-[#f4f8f1]"
            aria-label="Open status filter drawer"
          >
            <SlidersHorizontal size={14} className="text-[#1d5744]" />
            <span>Filters</span>
            {statusFilter !== "all" && (
              <span className="rounded-full bg-[#0a2e24] px-1.5 py-0.5 text-[10px] font-bold text-white">
                1
              </span>
            )}
          </button>
        </div>

        {statusFilter !== "all" && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Active Filter:
            </span>
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${getStageMeta(statusFilter).chip}`}
            >
              {getStageMeta(statusFilter).label} <X size={11} />
            </button>
          </div>
        )}
      </div>

      {/* Small Compact Candidate Cards Grid */}
      {filteredApps.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Users size={28} className="mx-auto text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-900">
            {applications.length === 0
              ? "No candidates have applied to this job yet"
              : "No candidates match your current filter"}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredApps.map((app) => {
            const stMeta = getStageMeta(app.status);
            const detailHref = `/admin/jobs/${jobId}/applicants/${app._id}`;
            const resumeDownloadUrl = getResumeDownloadUrl(app.portfolio || "");

            return (
              <article
                key={app._id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition hover:border-[#1d5744]/60 hover:shadow-md"
              >
                <div className="space-y-2.5">
                  {/* Name Button Feel + Status Badge */}
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={detailHref}
                      className="group/name inline-flex min-w-0 items-center gap-1 rounded-lg border border-[#cfe0c9] bg-[#f4f8f1] px-2.5 py-1 text-sm font-bold text-[#0a2e24] transition hover:border-[#0a2e24] hover:bg-[#e5efe0]"
                    >
                      <span className="truncate">{app.name}</span>
                      <ArrowUpRight
                        size={13}
                        className="shrink-0 text-[#1d5744] transition group-hover/name:translate-x-0.5 group-hover/name:-translate-y-0.5"
                      />
                    </Link>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${stMeta.chip}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${stMeta.dot}`} />
                      {stMeta.label}
                    </span>
                  </div>

                  {/* Contact Info */}
                  <div className="space-y-0.5 text-[11px] text-slate-500">
                    <p className="flex items-center gap-1.5 truncate">
                      <Mail size={11} className="shrink-0 text-slate-400" />
                      <span className="truncate">{app.email}</span>
                    </p>
                    {app.phone && (
                      <p className="flex items-center gap-1.5">
                        <Phone size={11} className="shrink-0 text-slate-400" />
                        <span>{app.phone}</span>
                      </p>
                    )}
                  </div>

                  {/* Compact Color Chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {app.degree && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${ATTRIBUTE_CHIP_STYLES.degree}`}
                      >
                        <GraduationCap size={10} /> {app.degree}
                      </span>
                    )}
                    {app.designation && (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${ATTRIBUTE_CHIP_STYLES.designation}`}
                      >
                        {app.designation}
                      </span>
                    )}
                    {app.experience && (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${ATTRIBUTE_CHIP_STYLES.experience}`}
                      >
                        {app.experience}
                      </span>
                    )}
                    {app.location && (
                      <span
                        className={`inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${ATTRIBUTE_CHIP_STYLES.location}`}
                      >
                        <MapPin size={9} /> {app.location}
                      </span>
                    )}
                    {app.noticePeriod && (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${ATTRIBUTE_CHIP_STYLES.notice}`}
                      >
                        {app.noticePeriod}
                      </span>
                    )}
                    {app.expectedCtc && (
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        {app.expectedCtc}
                      </span>
                    )}
                    {app.interviewDate && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${ATTRIBUTE_CHIP_STYLES.interview}`}
                      >
                        <CalendarDays size={9} /> {formatShortDate(app.interviewDate)}
                      </span>
                    )}
                  </div>

                  {/* Rating + Applied date */}
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>Applied {formatShortDate(app.appliedDate || app.createdAt)}</span>
                    {app.rating > 0 && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-1.5 py-0.5 font-bold text-amber-700">
                        <Star size={10} fill="currentColor" /> {app.rating}/5
                      </span>
                    )}
                  </div>
                </div>

                {/* Compact Footer Actions */}
                <div className="flex items-center gap-2 border-t border-slate-100 pt-2.5">
                  <Link
                    href={detailHref}
                    className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-[#0a2e24] px-3 text-[11px] font-semibold text-white transition hover:opacity-90"
                  >
                    Open Details <ArrowUpRight size={12} />
                  </Link>

                  {resumeDownloadUrl && (
                    <a
                      href={resumeDownloadUrl}
                      download
                      target="_blank"
                      rel="noreferrer"
                      title="Download Resume"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#0a2e24] transition hover:border-[#1d5744] hover:bg-[#eef3e8]"
                    >
                      <Download size={13} />
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDeleteCandidate(app)}
                    title="Delete application"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-100"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Right-Side Slide-Over Status Filter Drawer (bottom sheet on mobile) */}
      {showFiltersDrawer && (
        <div
          className="fixed inset-0 z-[160] flex items-end justify-center bg-slate-950/45 backdrop-blur-xs md:items-stretch md:justify-end"
          onClick={() => setShowFiltersDrawer(false)}
        >
          <div
            className="flex max-h-[82vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl md:h-full md:max-h-none md:max-w-sm md:rounded-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-sm font-bold text-slate-950">Filter by Stage</h2>
                <p className="text-[11px] text-slate-500">Pick a hiring round or status</p>
              </div>
              <button
                type="button"
                onClick={() => setShowFiltersDrawer(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:text-slate-900"
                aria-label="Close filter drawer"
              >
                <X size={15} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter("all");
                    setShowFiltersDrawer(false);
                  }}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition ${
                    statusFilter === "all"
                      ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#1d5744]"
                  }`}
                >
                  All <span>{statusCounts.all || 0}</span>
                </button>
                {APPLICATION_STAGES.map((st) => {
                  const active = statusFilter === st.value;
                  return (
                    <button
                      key={st.value}
                      type="button"
                      onClick={() => {
                        setStatusFilter(st.value);
                        setShowFiltersDrawer(false);
                      }}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition ${
                        active ? "ring-2 ring-[#0a2e24] ring-offset-1 " + st.chip : st.chip + " opacity-90 hover:opacity-100"
                      }`}
                    >
                      <span className={`h-2 w-2 rounded-full ${st.dot}`} />
                      <span>{st.label}</span>
                      <span className="rounded-full bg-black/10 px-1.5 text-[10px]">
                        {statusCounts[st.value] || 0}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2 border-t border-slate-200 p-4">
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("all");
                  setShowFiltersDrawer(false);
                }}
                className="h-10 flex-1 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:border-slate-400"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setShowFiltersDrawer(false)}
                className="h-10 flex-1 rounded-xl bg-[#0a2e24] text-xs font-semibold text-white hover:opacity-90"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
