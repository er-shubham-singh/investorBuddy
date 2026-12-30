"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  Briefcase,
  Clock,
  Eye,
  Laptop,
  Layers,
  Send,
  Sparkles,
} from "lucide-react";

export default function JobCardCompact({ job, onQuickApply = null }) {
  const detailHref = `/jobs/${job._id}`;
  const openingsCount = Number(job.openings || 1);
  const companyName = job.company || "Investor Ally";
  const isPaused = job.jobStatus === "paused";

  return (
    <article className="group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-[0_2px_10px_-4px_rgba(10,46,36,0.08)] transition duration-200 hover:-translate-y-0.5 hover:border-[#1d5744]/50 hover:shadow-[0_12px_28px_-12px_rgba(10,46,36,0.18)] sm:p-5">
      {/* Subtle corner wash using neutral site bg theme color */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-gradient-to-br from-[#f0f3ee] via-[#f5f7f3]/70 to-transparent"
      />

      <div className="relative flex flex-1 flex-col">
        {/* Top Row: Written Brand Wordmark + Openings Badge */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="shrink-0 text-[13px] font-bold tracking-tight text-[#0a2e24]">
              Investor Ally
            </span>
            {companyName && companyName.toLowerCase() !== "investor ally" && (
              <>
                <span className="h-3.5 w-px shrink-0 bg-slate-200" />
                <span className="truncate text-xs font-semibold text-slate-600">
                  {companyName}
                </span>
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {job.isFeatured && (
              <span className="inline-flex items-center gap-0.5 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                <Sparkles size={10} /> Hot
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d6e8d2] bg-[#edf6ea] px-2.5 py-1 text-[11px] font-bold text-[#155a36]">
              <Briefcase size={11} className="shrink-0" />
              <span>
                {openingsCount} Opening{openingsCount === 1 ? "" : "s"}
              </span>
            </span>
          </div>
        </div>

        {/* Clickable Designation / Job Title with Arrow */}
        <Link
          href={detailHref}
          className="group/title mt-3.5 inline-flex w-fit max-w-full items-center gap-1.5 rounded-lg px-1 py-0.5 -mx-1 transition hover:bg-[#edf6ea]/70"
        >
          <h3 className="truncate text-[1.15rem] font-bold leading-snug tracking-tight text-slate-950 transition group-hover/title:text-[#0a2e24]">
            {job.title}
          </h3>
          <ArrowUpRight
            size={18}
            strokeWidth={2.2}
            className="shrink-0 text-[#1d7a47] transition group-hover/title:translate-x-0.5 group-hover/title:-translate-y-0.5"
          />
        </Link>

        {/* Fixed 2-line Description with ellipsis dots so all cards match height */}
        <p className="mt-2 line-clamp-2 min-h-[2.65rem] text-[13px] leading-relaxed text-slate-600">
          {job.description ||
            "Open role details to view full responsibilities, requirements, and submit your application."}
        </p>

        {/* Single-line row with only 3 concise chips for uniform card size */}
        <div className="mt-4 flex flex-nowrap items-center gap-1.5 overflow-hidden">
          {job.department && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#d9ebd4] bg-[#eef6ea] px-2.5 py-1 text-[11px] font-semibold text-[#155a36]">
              <Layers size={11} className="shrink-0" />
              <span className="max-w-[110px] truncate">{job.department}</span>
            </span>
          )}
          {job.jobType && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#cdebe5] bg-[#eaf8f5] px-2.5 py-1 text-[11px] font-semibold text-[#0e6b5e]">
              <Clock size={11} className="shrink-0" />
              {job.jobType}
            </span>
          )}
          {job.workMode && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#f5e3be] bg-[#fdf4df] px-2.5 py-1 text-[11px] font-semibold text-[#9a630d]">
              <Laptop size={11} className="shrink-0" />
              {job.workMode}
            </span>
          )}
        </div>
      </div>

      {/* Bottom Action Buttons (icon-only View Details on mobile) */}
      <div className="relative mt-5 flex items-center gap-2.5 border-t border-slate-100 pt-4 sm:grid sm:grid-cols-2">
        <Link
          href={detailHref}
          aria-label="View Details"
          title="View Details"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-0 text-[13px] font-semibold text-slate-900 transition hover:border-[#0a2e24] hover:bg-[#f4f8f1] hover:text-[#0a2e24] sm:w-auto sm:px-3"
        >
          <Eye size={16} className="shrink-0 sm:h-3.5 sm:w-3.5" />
          <span className="hidden sm:inline">View Details</span>
        </Link>

        {onQuickApply ? (
          <button
            type="button"
            disabled={isPaused}
            onClick={() => onQuickApply(job)}
            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0a2e24] px-3 text-[13px] font-semibold text-white transition hover:bg-[#124536] disabled:opacity-50"
          >
            <Send size={13} className="shrink-0" />
            <span>{isPaused ? "Paused" : "Apply Now"}</span>
          </button>
        ) : (
          <Link
            href={`${detailHref}#apply`}
            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0a2e24] px-3 text-[13px] font-semibold text-white transition hover:bg-[#124536]"
          >
            <Send size={13} className="shrink-0" />
            <span>Apply Now</span>
          </Link>
        )}
      </div>
    </article>
  );
}
