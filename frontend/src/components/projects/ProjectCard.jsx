"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import TiltIcon from "@/components/ui/TiltIcon";
import TiltCard3D from "@/components/ui/TiltCard3D";
import ExpressInterestModal from "@/components/projects/ExpressInterestModal";
import {
  formatBidderCount,
  formatCurrency,
  getBidStatusMeta,
  getFundingPercent,
  getStageBadgeStyle,
} from "@/lib/format";

export default function ProjectCard({ project }) {
  const [bidCount, setBidCount] = useState(Number(project.bidCount ?? project.interestsCount ?? 0));
  const [totalBidAmount, setTotalBidAmount] = useState(Number(project.totalBidAmount || 0));

  const pct = getFundingPercent(project.fundingRaised, project.fundingRequired);
  const stageLabel = project.stage || "Pre-Seed";
  const bidType = project.bidType || "Equity";
  const bidStatus = project.bidStatus || "open";
  const statusMeta = getBidStatusMeta(bidStatus);

  return (
    <TiltCard3D
      as="article"
      intensity={8}
      lift={-6}
      className="group flex w-full min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm hover:border-emerald-300 hover:shadow-2xl hover:shadow-emerald-950/10"
    >
      <div className="min-w-0">
        <div className="project-card-art relative flex h-40 w-full items-center justify-center overflow-hidden rounded-none bg-gradient-to-br from-slate-100 via-white to-emerald-50 sm:h-48">
          {project.coverImage ? (
            <img
              src={project.coverImage}
              alt={project.name}
              className="h-full w-full rounded-none object-cover transition duration-700 group-hover:scale-105"
            />
          ) : (
            <>
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_25%,rgba(16,185,129,.22),transparent_38%),radial-gradient(circle_at_80%_75%,rgba(59,130,246,.16),transparent_34%)]" />
              <span className="card-3d-depth relative flex h-14 w-14 items-center justify-center rounded-2xl icon-3d-orb text-lg font-bold text-emerald-400 transition duration-500 group-hover:rotate-[-8deg] group-hover:scale-110">
                {project.name?.charAt(0)}
              </span>
            </>
          )}

          {project.isVerified && (
            <span className="card-3d-depth-sm absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 shadow">
              <TiltIcon iconName="BadgeCheck" size={13} /> Verified
            </span>
          )}

          <div className="card-3d-depth-sm absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
            <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold shadow-sm ${getStageBadgeStyle(stageLabel)}`}>
              <TiltIcon iconName="Layers" size={11} /> {stageLabel}
            </span>
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold shadow-sm ${statusMeta.badgeClass}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
              {statusMeta.label}
            </span>
          </div>
        </div>

        <div className="card-3d-depth-sm min-w-0 px-3.5 pt-3.5 sm:px-5 sm:pt-4">
          <div className="flex min-w-0 items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <Link
                href={`/startups/${project.slug}`}
                title={`Open ${project.name} details`}
                className="group/name -mx-1 inline-flex max-w-full items-center gap-1 rounded-md px-1 py-0.5 text-left transition hover:bg-[#eef3e8] focus:outline-none focus:ring-2 focus:ring-[#1d5744]/40"
              >
                <h3 className="truncate text-base font-semibold text-slate-950 underline decoration-slate-300 decoration-dotted underline-offset-4 transition group-hover/name:text-[#0a2e24] group-hover/name:decoration-[#1d5744] sm:text-lg">
                  {project.name}
                </h3>
                <ArrowUpRight
                  size={15}
                  className="shrink-0 text-slate-400 transition group-hover/name:-translate-y-0.5 group-hover/name:translate-x-0.5 group-hover/name:text-[#1d5744]"
                />
              </Link>
              <p className="truncate text-xs font-medium text-slate-400">
                {project.industry || "Technology"} · {bidType} Bid
              </p>
            </div>
            {project.traction?.monthlyRevenue && (
              <span className="max-w-[42%] shrink-0 truncate rounded-xl bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700 shadow-xs sm:px-2.5 sm:text-[11px]">
                {project.traction.monthlyRevenue}
              </span>
            )}
          </div>

          {(project.shortDescription || project.tagline) && (
            <p className="mt-2.5 line-clamp-2 min-h-10 text-sm leading-5 text-slate-600">
              {project.shortDescription || project.tagline}
            </p>
          )}

          {project.tags?.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {project.tags.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-emerald-200/80 bg-emerald-50/70 px-2 py-0.5 text-[10px] font-semibold text-emerald-700"
                >
                  #{tag}
                </span>
              ))}
              {project.tags.length > 3 && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                  +{project.tags.length - 3}
                </span>
              )}
            </div>
          )}

          {/* Bid Activity Summary Box */}
          <div className="mt-3.5 flex min-w-0 flex-wrap items-center justify-between gap-1.5 rounded-xl border border-indigo-100 bg-indigo-50/50 px-3 py-2 text-[11px] sm:mt-4 sm:rounded-2xl sm:py-2.5 sm:text-xs">
            <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-slate-800">
              <TiltIcon iconName="Users" size={13} className="shrink-0 text-indigo-600" />
              <span className="truncate">{formatBidderCount(bidCount)}</span>
            </span>
            <span className="shrink-0 font-bold text-indigo-700">
              {totalBidAmount > 0 ? `${formatCurrency(totalBidAmount)} bid` : `Min ${formatCurrency(project.minBidAmount || project.minTicketSize || 10000)}`}
            </span>
          </div>

          <div className="mt-2 min-w-0 rounded-xl border border-slate-100 bg-slate-50/80 p-2.5 sm:mt-2.5 sm:rounded-2xl sm:p-3">
            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] sm:text-xs">
              <span className="font-medium text-slate-500">
                Raised <strong className="text-slate-900">{formatCurrency(project.fundingRaised)}</strong>
              </span>
              <span className="font-semibold text-emerald-700">
                Target {formatCurrency(project.fundingRequired)}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="card-3d-depth-sm mt-3.5 flex min-w-0 flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-3.5 pb-3.5 pt-3 sm:mt-4 sm:px-5 sm:pb-4 sm:pt-3.5">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Link
            href={`/startups/${project.slug}`}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-slate-700 transition hover:text-emerald-700"
          >
            Deal room <TiltIcon iconName="ArrowUpRight" size={13} />
          </Link>
          {project.website && (
            <a
              href={/^https?:\/\//i.test(project.website) ? project.website : `https://${project.website}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-semibold text-indigo-700 transition hover:border-indigo-300 hover:bg-indigo-50 sm:px-2.5 sm:text-[11px]"
              title={`Visit ${project.name} website`}
            >
              Website <TiltIcon iconName="ExternalLink" size={11} />
            </a>
          )}
        </div>

        <ExpressInterestModal
          projectId={project._id}
          projectName={project.name}
          projectSlug={project.slug}
          stage={stageLabel}
          bidType={bidType}
          bidStatus={bidStatus}
          bidCount={bidCount}
          totalBidAmount={totalBidAmount}
          minTicketSize={project.minBidAmount || project.minTicketSize || 10000}
          triggerLabel="Place Bid"
          triggerVariant="card"
          onBidSuccess={(stats) => {
            if (stats?.bidCount !== undefined) setBidCount(stats.bidCount);
            if (stats?.totalBidAmount !== undefined) setTotalBidAmount(stats.totalBidAmount);
          }}
        />
      </div>
    </TiltCard3D>
  );
}
