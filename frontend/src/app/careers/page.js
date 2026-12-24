"use client";

import { useEffect, useState } from "react";
import { Briefcase, Clock, MapPin, Send, X } from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";

export default function CareersPage() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedJob, setSelectedJob] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch(`${API_URL}/cms/items/career`)
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => setJobs(p?.data?.items || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function handleApply(event) {
    event.preventDefault();
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      const r = await fetch(`${API_URL}/cms/careers/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: selectedJob?._id,
          jobTitle: selectedJob?.title || "General Application",
          name: form.get("name"),
          email: form.get("email"),
          phone: form.get("phone"),
          linkedin: form.get("linkedin"),
          portfolio: form.get("portfolio"),
          experience: form.get("experience"),
          coverLetter: form.get("coverLetter"),
        }),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to submit application");
      toast.success(p.message || "Application submitted!", { title: "Received" });
      setSelectedJob(null);
    } catch (err) {
      toast.error(err.message || "Application failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <PublicNav />
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-5 py-14 text-center md:px-8 md:py-20">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-700">
            <Briefcase size={13} /> Careers &amp; Internships
          </span>
          <h1 className="mx-auto mt-4 max-w-3xl text-3xl font-bold tracking-tight text-slate-950 sm:text-5xl">
            Build the future of transparent startup investing
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600 sm:text-base">
            Explore current job openings and paid internship opportunities across operations, partnerships, and engineering.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-12 md:px-8">
        {loading ? (
          <PageLoader title="Loading Openings" subtitle="Fetching live roles..." fullScreen={false} />
        ) : jobs.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-14 text-center">
            <Briefcase size={26} className="mx-auto text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-900">No open positions right now</p>
            <p className="mt-1 text-xs text-slate-500">Check back soon or send a general application.</p>
            <button
              onClick={() => setSelectedJob({ _id: null, title: "General Application" })}
              className="vuronix-gradient-btn mt-5 inline-flex h-10 items-center rounded-full px-5 text-xs font-semibold text-white"
            >
              Send General Application
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {jobs.map((job) => (
              <article
                key={job._id}
                className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-indigo-300 hover:shadow-md sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-slate-950">{job.title}</h2>
                    {job.category && (
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                        {job.category}
                      </span>
                    )}
                    {job.metadata?.jobType && (
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        {job.metadata.jobType}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm text-slate-600">{job.description}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    {job.metadata?.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={13} /> {job.metadata.location}
                      </span>
                    )}
                    {job.metadata?.experience && (
                      <span className="inline-flex items-center gap-1">
                        <Clock size={13} /> {job.metadata.experience}
                      </span>
                    )}
                    {job.metadata?.compensation && (
                      <span className="font-semibold text-slate-700">{job.metadata.compensation}</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedJob(job)}
                  className="vuronix-gradient-btn inline-flex h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-full px-5 text-xs font-semibold text-white transition hover:-translate-y-0.5 sm:w-auto"
                >
                  Apply Now <Send size={13} />
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      {selectedJob && (
        <div className="fixed inset-0 z-[130] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border border-slate-200 bg-white p-6 shadow-2xl sm:rounded-[28px]">
            <button
              type="button"
              onClick={() => setSelectedJob(null)}
              aria-label="Close application form"
              className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500"
            >
              <X size={15} />
            </button>
            <h2 className="pr-8 text-xl font-bold text-slate-950">Apply for {selectedJob.title}</h2>
            <p className="mt-1 text-xs text-slate-500">Submit your details — our hiring team reviews every application inside the Admin Panel.</p>
            <form onSubmit={handleApply} className="mt-5 space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <input name="name" required placeholder="Full Name *" className="h-11 rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-indigo-500" />
                <input name="email" type="email" required placeholder="Email Address *" className="h-11 rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-indigo-500" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input name="phone" placeholder="Mobile Number" className="h-11 rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-indigo-500" />
                <input name="experience" placeholder="Experience (e.g., 2 years)" className="h-11 rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-indigo-500" />
              </div>
              <input name="linkedin" placeholder="LinkedIn URL" className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-indigo-500" />
              <input name="portfolio" placeholder="Resume / Portfolio URL (Google Drive, GitHub, etc.)" className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-indigo-500" />
              <textarea name="coverLetter" rows="3" placeholder="Why are you a great fit for this role?" className="w-full rounded-xl border border-slate-200 p-3.5 text-sm outline-none focus:border-indigo-500" />
              <button disabled={submitting} className="vuronix-gradient-btn h-11 w-full rounded-xl text-sm font-semibold text-white disabled:opacity-65">
                {submitting ? <ButtonLoader label="Submitting..." /> : "Submit Application →"}
              </button>
            </form>
          </div>
        </div>
      )}

      <PublicFooter />
    </main>
  );
}
