"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  IndianRupee,
  Mail,
  MapPin,
  Send,
  Sparkles,
  Upload,
  Users,
} from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";
import { ATTRIBUTE_CHIP_STYLES, NOTICE_PERIODS, formatShortDate } from "@/lib/jobs";

export default function JobDetailPage() {
  const params = useParams();
  const jobId = params?.id;

  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const [formState, setFormState] = useState({
    name: "",
    email: "",
    phone: "",
    degree: "",
    college: "",
    designation: "",
    currentCompany: "",
    experience: "",
    location: "",
    noticePeriod: "Immediate",
    currentCtc: "",
    expectedCtc: "",
    skills: "",
    linkedin: "",
    portfolio: "",
    resumeFileName: "",
    coverLetter: "",
  });

  useEffect(() => {
    if (!jobId) return;
    setLoading(true);
    fetch(`${API_URL}/jobs/${jobId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => setJob(p?.data?.job || null))
      .catch(() => {})
      .finally(() => setLoading(false));

    fetch(`${API_URL}/auth/me`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => {
        const u = p?.data?.user;
        if (u) {
          setFormState((prev) => ({
            ...prev,
            name: prev.name || u.name || "",
            email: prev.email || u.email || "",
            phone: prev.phone || u.phone || "",
            designation: prev.designation || u.designation || "",
            currentCompany: prev.currentCompany || u.company || "",
            location: prev.location || u.location || "",
            linkedin: prev.linkedin || u.linkedin || "",
          }));
        }
      })
      .catch(() => {});
  }, [jobId]);

  async function handleResumeFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Resume file must be 10 MB or smaller.");
      e.target.value = "";
      return;
    }
    setUploadingResume(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const r = await fetch(`${API_URL}/jobs/upload-resume`, { method: "POST", body: fd });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to upload resume.");
      setFormState((prev) => ({
        ...prev,
        portfolio: p.data?.url || "",
        resumeFileName: p.data?.fileName || file.name,
      }));
      toast.success(`Uploaded "${p.data?.fileName || file.name}"!`);
    } catch (err) {
      toast.error(err.message || "Resume upload failed.");
    } finally {
      setUploadingResume(false);
      e.target.value = "";
    }
  }

  async function handleApply(e) {
    e.preventDefault();
    if (!job) return;
    if (uploadingResume) {
      toast.warning("Please wait for your resume upload to finish.");
      return;
    }
    setSubmitting(true);
    try {
      const r = await fetch(`${API_URL}/jobs/${job._id}/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ ...formState, jobTitle: job.title }),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to submit application.");
      setSubmitted(true);
      toast.success(p.message || "Application submitted!", { title: "Application Received" });
    } catch (err) {
      toast.error(err.message || "Application failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f5f7f3]">
      <PublicNav />

      <div className="mx-auto max-w-6xl px-5 py-8 md:px-8">
        <Link
          href="/jobs"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-[#1d5744] hover:text-[#0a2e24]"
        >
          <ArrowLeft size={14} /> Back to All Jobs
        </Link>

        {loading ? (
          <div className="mt-6">
            <PageLoader title="Loading Job Details" subtitle="Fetching role requirements..." fullScreen={false} />
          </div>
        ) : !job ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center">
            <Briefcase size={30} className="mx-auto text-slate-300" />
            <p className="mt-3 text-base font-bold text-slate-900">Job opening not found</p>
            <p className="mt-1 text-xs text-slate-500">This role may have been closed or removed.</p>
            <Link
              href="/jobs"
              className="vuronix-gradient-btn mt-5 inline-flex h-10 items-center rounded-full px-5 text-xs font-semibold text-white"
            >
              Browse Open Jobs
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
            {/* Left: Complete Job Details */}
            <div className="space-y-5">
              <section className="rounded-2xl border border-slate-200 bg-white p-6">
                <div className="flex flex-wrap items-center gap-2">
                  {job.isFeatured && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                      <Sparkles size={10} /> Featured Role
                    </span>
                  )}
                  {job.jobStatus === "paused" && (
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                      Applications Paused
                    </span>
                  )}
                </div>

                <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                  {job.title}
                </h1>
                <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1d5744]">
                  <Building2 size={14} /> {job.company || "Investor Ally"}
                </p>

                {/* Color-coded Chips */}
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {job.department && (
                    <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${ATTRIBUTE_CHIP_STYLES.role}`}>
                      {job.department}
                    </span>
                  )}
                  {job.jobType && (
                    <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${ATTRIBUTE_CHIP_STYLES.jobType}`}>
                      {job.jobType}
                    </span>
                  )}
                  {job.workMode && (
                    <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${ATTRIBUTE_CHIP_STYLES.workMode}`}>
                      {job.workMode}
                    </span>
                  )}
                  {job.location && (
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${ATTRIBUTE_CHIP_STYLES.location}`}>
                      <MapPin size={11} /> {job.location}
                    </span>
                  )}
                  {job.degreeRequired && (
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${ATTRIBUTE_CHIP_STYLES.degree}`}>
                      <GraduationCap size={11} /> {job.degreeRequired}
                    </span>
                  )}
                  {job.experience && (
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${ATTRIBUTE_CHIP_STYLES.experience}`}>
                      <Clock size={11} /> {job.experience}
                    </span>
                  )}
                  {job.compensation && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-900">
                      <IndianRupee size={11} /> {job.compensation}
                    </span>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 border-t border-slate-100 pt-4 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Users size={13} /> {job.openings || 1} Opening{(job.openings || 1) === 1 ? "" : "s"}
                  </span>
                  {job.postedDate && (
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays size={13} /> Posted {formatShortDate(job.postedDate)}
                    </span>
                  )}
                  {job.applicationDeadline && (
                    <span className="inline-flex items-center gap-1 font-semibold text-rose-700">
                      <CalendarDays size={13} /> Apply by {formatShortDate(job.applicationDeadline)}
                    </span>
                  )}
                </div>
              </section>

              <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6">
                <div>
                  <h2 className="text-base font-bold text-slate-950">About the Role</h2>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                    {job.description || "Join our growing team and help build Investor Ally."}
                  </p>
                </div>

                {job.responsibilities && (
                  <div className="border-t border-slate-100 pt-4">
                    <h2 className="text-base font-bold text-slate-950">Key Responsibilities</h2>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                      {job.responsibilities}
                    </p>
                  </div>
                )}

                {job.requirements && (
                  <div className="border-t border-slate-100 pt-4">
                    <h2 className="text-base font-bold text-slate-950">Requirements &amp; Qualifications</h2>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                      {job.requirements}
                    </p>
                  </div>
                )}

                {job.skills?.length > 0 && (
                  <div className="border-t border-slate-100 pt-4">
                    <h2 className="text-base font-bold text-slate-950">Skills</h2>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {job.skills.map((s) => (
                        <span
                          key={s}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${ATTRIBUTE_CHIP_STYLES.skill}`}
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            </div>

            {/* Right: Apply Form */}
            <section id="apply" className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:sticky lg:top-20">
              {submitted ? (
                <div className="py-10 text-center">
                  <CheckCircle2 size={38} className="mx-auto text-emerald-600" />
                  <h2 className="mt-3 text-lg font-bold text-slate-950">Application Submitted!</h2>
                  <p className="mt-1.5 text-xs text-slate-600">
                    We sent a confirmation to <strong>{formState.email}</strong>. You will receive all hiring round and interview updates there.
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-2">
                    <Link
                      href="/jobs?tab=applied"
                      className="vuronix-gradient-btn inline-flex h-10 items-center rounded-full px-5 text-xs font-semibold text-white"
                    >
                      Track My Applications
                    </Link>
                    <Link
                      href="/jobs"
                      className="inline-flex h-10 items-center rounded-full border border-slate-200 px-5 text-xs font-semibold text-slate-700"
                    >
                      Browse More Jobs
                    </Link>
                  </div>
                </div>
              ) : job.jobStatus === "paused" || job.jobStatus === "closed" ? (
                <div className="py-10 text-center">
                  <Briefcase size={30} className="mx-auto text-slate-300" />
                  <h2 className="mt-2 text-base font-bold text-slate-900">
                    Applications {job.jobStatus === "closed" ? "Closed" : "Paused"}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Explore other live openings on our jobs board.
                  </p>
                  <Link
                    href="/jobs"
                    className="vuronix-gradient-btn mt-4 inline-flex h-10 items-center rounded-full px-5 text-xs font-semibold text-white"
                  >
                    See Open Jobs
                  </Link>
                </div>
              ) : (
                <>
                  <h2 className="text-lg font-bold text-slate-950">Apply for this Role</h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Upload your resume and enter a valid email for instant confirmation &amp; updates.
                  </p>

                  <form onSubmit={handleApply} className="mt-4 space-y-3">
                    <div className="rounded-xl border border-emerald-200 bg-[#f4f8f1] p-3">
                      <label className="block text-[11px] font-bold text-[#0a2e24]">
                        Email Address * <span className="font-normal text-[#1d5744]">(Required for updates)</span>
                        <div className="mt-1 flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 focus-within:border-[#0a2e24]">
                          <Mail size={14} className="shrink-0 text-[#1d5744]" />
                          <input
                            type="email"
                            required
                            value={formState.email}
                            onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                            placeholder="yourname@example.com"
                            className="h-9 min-w-0 flex-1 bg-transparent text-xs font-medium text-slate-900 outline-none"
                          />
                        </div>
                      </label>
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <input
                        required
                        value={formState.name}
                        onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                        placeholder="Full Name *"
                        className="h-10 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                      />
                      <input
                        value={formState.phone}
                        onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
                        placeholder="Mobile Number"
                        className="h-10 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                      />
                      <input
                        required
                        value={formState.degree}
                        onChange={(e) => setFormState({ ...formState, degree: e.target.value })}
                        placeholder="Highest Degree *"
                        className="h-10 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                      />
                      <input
                        value={formState.college}
                        onChange={(e) => setFormState({ ...formState, college: e.target.value })}
                        placeholder="College / University"
                        className="h-10 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                      />
                      <input
                        value={formState.designation}
                        onChange={(e) => setFormState({ ...formState, designation: e.target.value })}
                        placeholder="Current Designation"
                        className="h-10 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                      />
                      <input
                        value={formState.currentCompany}
                        onChange={(e) => setFormState({ ...formState, currentCompany: e.target.value })}
                        placeholder="Current Company"
                        className="h-10 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                      />
                      <input
                        value={formState.experience}
                        onChange={(e) => setFormState({ ...formState, experience: e.target.value })}
                        placeholder="Experience (e.g., 2 yrs)"
                        className="h-10 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                      />
                      <input
                        value={formState.location}
                        onChange={(e) => setFormState({ ...formState, location: e.target.value })}
                        placeholder="City / Location"
                        className="h-10 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                      />
                      <select
                        value={formState.noticePeriod}
                        onChange={(e) => setFormState({ ...formState, noticePeriod: e.target.value })}
                        className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#1d5744]"
                      >
                        {NOTICE_PERIODS.map((np) => (
                          <option key={np} value={np}>Notice: {np}</option>
                        ))}
                      </select>
                      <input
                        value={formState.expectedCtc}
                        onChange={(e) => setFormState({ ...formState, expectedCtc: e.target.value })}
                        placeholder="Expected CTC (₹)"
                        className="h-10 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                      />
                    </div>

                    {/* Resume Upload */}
                    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="inline-flex items-center gap-1 font-bold text-slate-800">
                          <FileText size={12} className="text-[#1d5744]" /> Resume (PDF / DOC / DOCX)
                        </span>
                        <span className="text-[10px] text-slate-400">Max 10 MB</span>
                      </div>

                      {formState.resumeFileName && formState.portfolio ? (
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                          <span className="flex min-w-0 items-center gap-1.5 font-semibold">
                            <CheckCircle2 size={13} className="shrink-0 text-emerald-600" />
                            <span className="truncate">{formState.resumeFileName}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setFormState((prev) => ({ ...prev, portfolio: "", resumeFileName: "" }))}
                            className="shrink-0 text-[11px] font-bold text-rose-600"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-[#1d5744]/40 bg-white px-3 py-2.5 text-xs font-semibold text-[#0a2e24] hover:border-[#0a2e24] hover:bg-[#f4f8f1]">
                          <input
                            type="file"
                            accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                            onChange={handleResumeFileChange}
                            disabled={uploadingResume}
                            className="hidden"
                          />
                          {uploadingResume ? (
                            <ButtonLoader label="Uploading..." />
                          ) : (
                            <>
                              <Upload size={13} className="text-[#1d5744]" />
                              <span>Click to upload resume file</span>
                            </>
                          )}
                        </label>
                      )}

                      <input
                        value={formState.portfolio}
                        onChange={(e) =>
                          setFormState({ ...formState, portfolio: e.target.value, resumeFileName: "" })
                        }
                        placeholder="Or paste Resume / Portfolio URL"
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#1d5744]"
                      />
                    </div>

                    <input
                      value={formState.skills}
                      onChange={(e) => setFormState({ ...formState, skills: e.target.value })}
                      placeholder="Key Skills (comma-separated)"
                      className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                    />
                    <input
                      value={formState.linkedin}
                      onChange={(e) => setFormState({ ...formState, linkedin: e.target.value })}
                      placeholder="LinkedIn URL"
                      className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                    />
                    <textarea
                      rows={3}
                      value={formState.coverLetter}
                      onChange={(e) => setFormState({ ...formState, coverLetter: e.target.value })}
                      placeholder="Short note / why are you a good fit?"
                      className="w-full rounded-lg border border-slate-200 p-3 text-xs outline-none focus:border-[#1d5744]"
                    />

                    <button
                      type="submit"
                      disabled={submitting || uploadingResume}
                      className="vuronix-gradient-btn inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
                    >
                      {submitting ? (
                        <ButtonLoader label="Submitting..." />
                      ) : (
                        <>
                          Submit Application <Send size={14} />
                        </>
                      )}
                    </button>
                  </form>
                </>
              )}
            </section>
          </div>
        )}
      </div>

      <PublicFooter />
    </main>
  );
}
