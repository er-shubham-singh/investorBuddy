"use client";

import {
  BadgeCheck,
  Briefcase,
  ExternalLink,
  Globe,
  Layers,
  MapPin,
  Sparkles,
  Wallet,
} from "lucide-react";
import CreditOutreachButtons from "@/components/credits/CreditOutreachButtons";
import ProfileDetailTrigger from "@/components/directory/ProfileDetailTrigger";
import { formatCurrency } from "@/lib/format";

export default function InvestorCard({ investor }) {
  const isAngel = /angel/i.test(String(investor?.type || ""));
  const ticketText =
    investor?.ticketSize?.min || investor?.ticketSize?.max
      ? `${formatCurrency(investor.ticketSize.min || 0)} – ${formatCurrency(investor.ticketSize.max || 0)}`
      : "Flexible";

  const focusStage = investor?.focusLifecycleStages?.[0] || investor?.stages?.[0] || "";
  const topSector = investor?.industries?.[0] || "";
  const locationText = investor?.location ? String(investor.location).split(",")[0].trim() : "Global";
  const dealsCount = Number(investor?.dealsCompleted || 0);
  const avatarSrc = investor?.photo || investor?.companyLogo || "";

  return (
    <article className="group relative flex h-full w-full min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_2px_10px_-4px_rgba(10,46,36,0.08)] transition duration-200 hover:-translate-y-0.5 hover:border-[#1d5744]/50 hover:shadow-[0_14px_30px_-14px_rgba(10,46,36,0.2)] sm:p-5">
      {/* Subtle corner wash using neutral site bg theme color */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-gradient-to-br from-[#f0f3ee] via-[#f5f7f3]/70 to-transparent"
      />

      <div className="relative flex min-w-0 flex-1 flex-col">
        {/* Top Row: Avatar + Type + Verified / Deals Badge */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl text-sm font-bold text-white shadow-xs ${
                isAngel
                  ? "bg-gradient-to-br from-[#0e5a4d] to-[#0a2e24]"
                  : "bg-gradient-to-br from-[#1d5744] to-[#0a2e24]"
              }`}
            >
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={investor?.name || "Investor"}
                  className="h-full w-full object-cover"
                />
              ) : (
                (investor?.name || "I").charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <span className="block truncate text-[11px] font-bold tracking-tight text-[#155a36]">
                {investor?.type || "Investor"}
              </span>
              {investor?.firm && investor.firm !== investor.name && (
                <span className="block truncate text-[10px] font-medium text-slate-500">
                  {investor.firm}
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {investor?.isVerified ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#d6e8d2] bg-[#edf6ea] px-2.5 py-0.5 text-[10px] font-bold text-[#155a36]">
                <BadgeCheck size={11} className="shrink-0" /> Verified
              </span>
            ) : isAngel ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#cdebe5] bg-[#eaf8f5] px-2.5 py-0.5 text-[10px] font-bold text-[#0e6b5e]">
                <Sparkles size={10} className="shrink-0" /> Angel
              </span>
            ) : null}
          </div>
        </div>

        {/* Clickable Investor / Angel Name (tactile button feel -> full detail modal) */}
        <div className="mt-3 min-w-0">
          <ProfileDetailTrigger
            name={investor?.name}
            subtitle={investor?.type}
            photo={avatarSrc}
            isVerified={Boolean(investor?.isVerified)}
            kind="investor"
            profile={{
              ...investor,
              recipientType: "investor",
              recipientId: investor?._id,
            }}
            className="text-[1.08rem] font-bold tracking-tight text-slate-950"
          />
        </div>

        {/* Fixed 2-line Thesis Summary for uniform card heights */}
        <p className="mt-1.5 line-clamp-2 min-h-[2.6rem] break-words text-[12.5px] leading-relaxed text-slate-600">
          {investor?.thesis ||
            investor?.bio ||
            "Open full profile to view investment focus, sectors, ticket range, and portfolio details."}
        </p>

        {/* Single-Row Clean Soft Pastel Chips (max 3 for even height) */}
        <div className="mt-3.5 flex flex-nowrap items-center gap-1.5 overflow-hidden">
          {focusStage && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#d9ebd4] bg-[#eef6ea] px-2.5 py-1 text-[10.5px] font-semibold text-[#155a36]">
              <Layers size={10} className="shrink-0" />
              <span className="max-w-[90px] truncate">{focusStage}</span>
            </span>
          )}
          {topSector && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#cdebe5] bg-[#eaf8f5] px-2.5 py-1 text-[10.5px] font-semibold text-[#0e6b5e]">
              <Briefcase size={10} className="shrink-0" />
              <span className="max-w-[100px] truncate">{topSector}</span>
            </span>
          )}
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#f5e3be] bg-[#fdf4df] px-2.5 py-1 text-[10.5px] font-semibold text-[#9a630d]">
            <MapPin size={10} className="shrink-0" />
            <span className="max-w-[90px] truncate">{locationText}</span>
          </span>
        </div>

        {/* Ticket Range Strip */}
        <div className="mt-3.5 flex items-center justify-between gap-2 rounded-xl border border-[#e0ebdb] bg-[#f4f8f1] px-3 py-2 text-[11px]">
          <span className="inline-flex shrink-0 items-center gap-1 font-medium text-slate-600">
            <Wallet size={12} className="text-[#1d5744]" />
            Ticket
          </span>
          <strong className="truncate font-bold text-[#0a2e24] tabular-nums">
            {ticketText}
          </strong>
        </div>

        {dealsCount > 0 && (
          <p className="mt-2 text-[10.5px] font-semibold text-slate-500">
            {dealsCount} recorded deal{dealsCount === 1 ? "" : "s"}
          </p>
        )}
      </div>

      {/* Footer Actions: Outreach (Email / Verified Chat) + External Links */}
      <div className="relative mt-4 flex min-w-0 flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <div className="flex min-w-0 items-center gap-1.5">
          <CreditOutreachButtons
            recipientType="investor"
            recipientId={investor?._id}
            recipientName={investor?.name}
            hasEmail={Boolean(investor?.hasEmail ?? investor?.email)}
            canChat={Boolean(investor?.canChat)}
          />
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {investor?.website && (
            <a
              href={
                /^https?:\/\//i.test(investor.website)
                  ? investor.website
                  : `https://${investor.website}`
              }
              target="_blank"
              rel="noreferrer"
              title="Visit website"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-[#1d5744] hover:bg-[#f4f8f1] hover:text-[#0a2e24]"
            >
              <Globe size={13} />
            </a>
          )}
          {investor?.linkedin && (
            <a
              href={investor.linkedin}
              target="_blank"
              rel="noreferrer"
              title="Open LinkedIn"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-[#1d5744] hover:bg-[#f4f8f1] hover:text-[#0a2e24]"
            >
              <ExternalLink size={12} />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
