"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  CalendarDays,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Send,
  Star,
  Trash2,
  Video,
  XCircle,
} from "lucide-react";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";
import {
  APPLICATION_STAGES,
  ATTRIBUTE_CHIP_STYLES,
  formatShortDate,
  getResumeDownloadUrl,
  getStageMeta,
} from "@/lib/jobs";

export default function AdminApplicantDetailPage() {
  const params = useParams();
  const router = useRouter();
  const jobId = params?.id;
  const appId = params?.appId;

  const [application, setApplication] = useState(null);
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    status: "new",
    currentRound: "Application Review",
    interviewDate: "",
    interviewTime: "",
    interviewMode: "",
    interviewLink: "",
    interviewerName: "",
    rating: 0,
    stageNote: "",
    adminNotes: "",
    sendEmail: true,
  });

  async function loadCandidate(silent = false) {
    if (!appId) return;
    if (!silent) setLoading(true);
    try {
      const r = await fetch(`${API_URL}/admin/jobs/applications/${appId}`, {
        credentials: "include",
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to load candidate.");
      const a = p.data?.application || null;
      setApplication(a);
      setJob(p.data?.job || null);
      if (a) {
        setForm({
          status: a.status || "new",
          currentRound: a.currentRound || "Application Review",
          interviewDate: a.interviewDate ? new Date(a.interviewDate).toISOString().slice(0, 10) : "",
          interviewTime: a.interviewTime || "",
          interviewMode: a.interviewMode || "",
          interviewLink: a.interviewLink || "",
          interviewerName: a.interviewerName || "",
          rating: Number(a.rating || 0),
          stageNote: "",
          adminNotes: a.adminNotes || "",
          sendEmail: true,
        });
      }
    } catch (err) {
      toast.error(err.message || "Failed to load candidate details.");
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    loadCandidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appId]);

  async function handleSave(e) {
    e?.preventDefault?.();
    if (!application) return;
    if (form.status === "rejected" && !form.stageNote.trim()) {
      const ok = window.confirm(
        `Reject ${application.name} without writing a rejection message?\n\nClick OK to reject anyway, or Cancel to write a message first.`,
      );
      if (!ok) return;
    }
    setSaving(true);
    try {
      const r = await fetch(`${API_URL}/admin/jobs/applications/${application._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          status: form.status,
          currentRound: form.currentRound,
          interviewDate: form.interviewDate || null,
          interviewTime: form.interviewTime,
          interviewMode: form.interviewMode,
          interviewLink: form.interviewLink,
          interviewerName: form.interviewerName,
          rating: form.rating,
          stageNote: form.stageNote,
          adminNotes: form.adminNotes,
          sendEmail: form.sendEmail,
        }),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to update status.");
      toast.success(p.message || "Candidate status updated!");
      await loadCandidate(true);
    } catch (err) {
      toast.error(err.message || "Update failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!application) return;
    const ok = window.confirm(`Permanently delete application from ${application.name}?`);
    if (!ok) return;
    try {
      const r = await fetch(`${API_URL}/admin/jobs/applications/${application._id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!r.ok) throw new Error("Delete failed.");
      toast.success("Application removed.");
      router.push(`/admin/jobs/${jobId}`);
    } catch (err) {
      toast.error(err.message);
    }
  }

  if (loading) {
    return (
      <PageLoader
        title="Loading Candidate Profile"
        subtitle="Fetching application details & timeline..."
        fullScreen={false}
      />
    );
  }

  if (!application) {
    return (
      <div className="space-y-4 p-6">
        <Link
          href={`/admin/jobs/${jobId}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d5744] hover:underline"
        >
          <ArrowLeft size={14} /> Back to Applicants
        </Link>
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-600">
          Candidate application not found.
        </div>
      </div>
    );
  }

  const stMeta = getStageMeta(application.status);
  const resumeViewUrl = application.portfolio || "";
  const resumeDownloadUrl = getResumeDownloadUrl(resumeViewUrl);
  const isRejectSelected = form.status === "rejected";

  return (
    <div className="space-y-6 p-4 sm:p-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/admin/jobs/${jobId}`}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-[#1d5744] hover:text-[#0a2e24]"
        >
          <ArrowLeft size={14} /> Back to {job?.title || "Applicants"}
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
            onClick={() => loadCandidate()}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-950"
            title="Refresh"
          >
            <RefreshCw size={14} />
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            <Trash2 size={13} /> Delete
          </button>
        </div>
      </div>

      {/* Candidate Header Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="min-w-0 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-950">
                {application.name}
              </h1>
              <span className={`inline-flex items-center gap-1 rounded-full border px-3 py-0.5 text-xs font-bold ${stMeta.chip}`}>
                <span className={`h-2 w-2 rounded-full ${stMeta.dot}`} />
                {stMeta.label}
              </span>
              {application.rating > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700">
                  <Star size={12} fill="currentColor" /> {application.rating}/5
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
              <a href={`mailto:${application.email}`} className="inline-flex items-center gap-1 hover:text-[#0a2e24] hover:underline">
                <Mail size={13} /> {application.email}
              </a>
              {application.phone && (
                <a href={`tel:${application.phone}`} className="inline-flex items-center gap-1 hover:text-[#0a2e24] hover:underline">
                  <Phone size={13} /> {application.phone}
                </a>
              )}
              <span>Applied {formatShortDate(application.appliedDate || application.createdAt)}</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${ATTRIBUTE_CHIP_STYLES.role}`}>
                <Briefcase size={11} /> Role: {application.jobTitle}
              </span>
              {application.degree && (
                <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${ATTRIBUTE_CHIP_STYLES.degree}`}>
                  <GraduationCap size={11} /> {application.degree}
                </span>
              )}
              {application.designation && (
                <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${ATTRIBUTE_CHIP_STYLES.designation}`}>
                  {application.designation}
                </span>
              )}
              {application.location && (
                <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${ATTRIBUTE_CHIP_STYLES.location}`}>
                  <MapPin size={11} /> {application.location}
                </span>
              )}
              {application.noticePeriod && (
                <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${ATTRIBUTE_CHIP_STYLES.notice}`}>
                  Notice: {application.noticePeriod}
                </span>
              )}
              {application.interviewDate && (
                <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${ATTRIBUTE_CHIP_STYLES.interview}`}>
                  <CalendarDays size={11} /> Interview: {formatShortDate(application.interviewDate)}
                  {application.interviewTime ? ` · ${application.interviewTime}` : ""}
                </span>
              )}
            </div>
          </div>

          {/* Resume & Direct Actions */}
          <div className="flex shrink-0 flex-wrap gap-2">
            {resumeViewUrl && (
              <>
                <a
                  href={resumeDownloadUrl}
                  download
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#0a2e24] px-4 text-xs font-semibold text-white transition hover:opacity-90"
                >
                  <Download size={14} />{" "}
                  {application.resumeFileName
                    ? `Download (${application.resumeFileName})`
                    : "Download Resume"}
                </a>
                <a
                  href={resumeViewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:border-[#1d5744]"
                >
                  View Resume <ExternalLink size={12} />
                </a>
              </>
            )}
            {application.linkedin && (
              <a
                href={application.linkedin}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
              >
                LinkedIn <ExternalLink size={12} />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Main 2-Column Content */}
      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        {/* Left: All Filled Application Details + History */}
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 text-sm font-bold text-slate-950">All Applied Details</h2>
            <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Highest Degree</p>
                <p className="mt-1 font-bold text-slate-900">{application.degree || "—"}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">College / University</p>
                <p className="mt-1 font-bold text-slate-900">{application.college || "—"}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Current Designation</p>
                <p className="mt-1 font-bold text-slate-900">{application.designation || "—"}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Current Company</p>
                <p className="mt-1 inline-flex items-center gap-1 font-bold text-slate-900">
                  <Building2 size={12} className="text-slate-400" /> {application.currentCompany || "—"}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Total Experience</p>
                <p className="mt-1 font-bold text-slate-900">{application.experience || "—"}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Notice Period</p>
                <p className="mt-1 font-bold text-slate-900">{application.noticePeriod || "—"}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Current CTC</p>
                <p className="mt-1 font-bold text-slate-900">{application.currentCtc || "—"}</p>
              </div>
              <div className="rounded-xl bg-emerald-50/70 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">Expected CTC</p>
                <p className="mt-1 font-bold text-emerald-900">{application.expectedCtc || "—"}</p>
              </div>
            </div>

            {application.skills?.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Skills</p>
                <div className="flex flex-wrap gap-1.5">
                  {application.skills.map((sk) => (
                    <span key={sk} className={`rounded-md border px-2.5 py-1 text-xs font-medium ${ATTRIBUTE_CHIP_STYLES.skill}`}>
                      {sk}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs leading-relaxed text-slate-700">
              <p className="mb-1.5 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <FileText size={12} /> Cover Letter / Candidate Note
              </p>
              <p className="whitespace-pre-line">{application.coverLetter || "No cover letter provided."}</p>
            </div>
          </section>

          {/* Hiring Timeline */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="mb-3 text-sm font-bold text-slate-950">Hiring Timeline</h2>
            {!application.stageHistory?.length ? (
              <p className="text-xs text-slate-500">No stage transitions logged yet.</p>
            ) : (
              <div className="space-y-2.5">
                {[...application.stageHistory].reverse().map((h, idx) => (
                  <div
                    key={`${h.status}-${idx}`}
                    className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                  >
                    <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${getStageMeta(h.status).dot}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap justify-between gap-2">
                        <span className="font-bold text-slate-950">
                          {getStageMeta(h.status).label}
                          {h.round ? ` · ${h.round}` : ""}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {formatShortDate(h.updatedAt)}
                        </span>
                      </div>
                      {h.interviewDate && (
                        <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700">
                          <CalendarDays size={11} /> Interview: {formatShortDate(h.interviewDate)}{" "}
                          {h.interviewTime || ""}
                        </p>
                      )}
                      {h.note && <p className="mt-1 text-slate-600">{h.note}</p>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right: Manage Status (All 11 steps incl. Reject w/ Message) + Interview Scheduler */}
        <form
          onSubmit={handleSave}
          className={`h-fit space-y-4 rounded-2xl border p-5 sm:p-6 ${
            isRejectSelected
              ? "border-rose-200 bg-rose-50/40"
              : "border-slate-200 bg-white"
          }`}
        >
          <div>
            <h2 className="text-sm font-bold text-slate-950">
              Manage Status, Next Round &amp; Reject
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Update hiring round, schedule interview date/time, or reject with a custom message.
            </p>
          </div>

          {/* Star Rating */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-700">Rating:</span>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setForm({ ...form, rating: form.rating === n ? 0 : n })}
                  className={`p-1 ${n <= form.rating ? "text-amber-500" : "text-slate-300"}`}
                >
                  <Star size={17} fill={n <= form.rating ? "currentColor" : "none"} />
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-700">
              Stage / Status
              <select
                value={form.status}
                onChange={(e) => {
                  const nextSt = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    status: nextSt,
                    stageNote:
                      nextSt === "rejected" && !prev.stageNote
                        ? "Thank you for your time and interest. Unfortunately, we are not moving forward with your application for this role at this time."
                        : prev.stageNote,
                  }));
                }}
                className={`mt-1 h-10 w-full rounded-lg border bg-white px-3 text-xs font-bold outline-none ${
                  isRejectSelected ? "border-rose-300 text-rose-800" : "border-slate-200 text-slate-900"
                }`}
              >
                {APPLICATION_STAGES.map((st) => (
                  <option key={st.value} value={st.value}>{st.label}</option>
                ))}
              </select>
            </label>

            <label className="text-xs font-semibold text-slate-700">
              Round Label
              <input
                value={form.currentRound}
                onChange={(e) => setForm({ ...form, currentRound: e.target.value })}
                placeholder="e.g., Round 2 — Technical"
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#1d5744]"
              />
            </label>
          </div>

          {!isRejectSelected && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-700">
                Interview Date
                <input
                  type="date"
                  value={form.interviewDate}
                  onChange={(e) => setForm({ ...form, interviewDate: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none"
                />
              </label>

              <label className="text-xs font-semibold text-slate-700">
                Interview Time
                <input
                  type="time"
                  value={form.interviewTime}
                  onChange={(e) => setForm({ ...form, interviewTime: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none"
                />
              </label>

              <label className="text-xs font-semibold text-slate-700">
                Interview Mode
                <select
                  value={form.interviewMode}
                  onChange={(e) => setForm({ ...form, interviewMode: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none"
                >
                  <option value="">Not Set</option>
                  <option value="online">Online (Meet / Zoom)</option>
                  <option value="phone">Phone Call</option>
                  <option value="in_person">In-Person</option>
                </select>
              </label>

              <label className="text-xs font-semibold text-slate-700">
                Interviewer Name
                <input
                  value={form.interviewerName}
                  onChange={(e) => setForm({ ...form, interviewerName: e.target.value })}
                  placeholder="e.g., Shubham Singh"
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none"
                />
              </label>

              <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                Meeting Link
                <div className="mt-1 flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3">
                  <Video size={13} className="text-indigo-500" />
                  <input
                    value={form.interviewLink}
                    onChange={(e) => setForm({ ...form, interviewLink: e.target.value })}
                    placeholder="https://meet.google.com/..."
                    className="h-9 flex-1 bg-transparent text-xs outline-none"
                  />
                </div>
              </label>
            </div>
          )}

          <label className="block text-xs font-semibold text-slate-700">
            {isRejectSelected
              ? "Rejection Message / Reason (sent to candidate)"
              : "Message to Candidate (logged in timeline & emailed)"}
            <textarea
              rows={3}
              value={form.stageNote}
              onChange={(e) => setForm({ ...form, stageNote: e.target.value })}
              placeholder={
                isRejectSelected
                  ? "Share polite feedback or reason for rejection..."
                  : "e.g., Congrats! You have moved to the next round. Please join 5 minutes early..."
              }
              className={`mt-1 w-full rounded-lg border bg-white p-3 text-xs outline-none ${
                isRejectSelected
                  ? "border-rose-300 focus:border-rose-500"
                  : "border-slate-200 focus:border-[#1d5744]"
              }`}
            />
          </label>

          <label className="block text-xs font-semibold text-slate-700">
            Internal Admin Notes <span className="font-normal text-slate-400">(private)</span>
            <textarea
              rows={2}
              value={form.adminNotes}
              onChange={(e) => setForm({ ...form, adminNotes: e.target.value })}
              placeholder="Private feedback, salary notes, strengths..."
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-3 text-xs outline-none focus:border-[#1d5744]"
            />
          </label>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-[#0a2e24]">
            <input
              type="checkbox"
              checked={form.sendEmail}
              onChange={(e) => setForm({ ...form, sendEmail: e.target.checked })}
            />
            Send email update to {application.email}
          </label>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className={`inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-5 text-xs font-semibold text-white transition disabled:opacity-60 ${
                isRejectSelected
                  ? "bg-rose-600 hover:bg-rose-700"
                  : "bg-[#0a2e24] hover:opacity-90"
              }`}
            >
              {saving ? (
                <ButtonLoader label="Saving..." />
              ) : isRejectSelected ? (
                <>
                  <XCircle size={14} /> Confirm Reject &amp; Send
                </>
              ) : (
                <>
                  <Send size={13} /> Save Status Update
                </>
              )}
            </button>

            {!isRejectSelected && (
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    status: "rejected",
                    stageNote:
                      prev.stageNote ||
                      "Thank you for your time and interest. Unfortunately, we are not moving forward with your application for this role at this time.",
                  }))
                }
                className="inline-flex h-10 items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-4 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <XCircle size={13} /> Reject
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
