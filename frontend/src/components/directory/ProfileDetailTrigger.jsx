"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  ArrowUpRight,
  BadgeCheck,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  Sparkles,
  X,
} from "lucide-react";
import CreditOutreachButtons from "@/components/credits/CreditOutreachButtons";
import CreditsModal from "@/components/credits/CreditsModal";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";
import { formatCurrency } from "@/lib/format";

/**
 * Turns a card's name into an interactive button that opens a full detail
 * drawer/modal (bottom sheet on mobile, centered modal on desktop) displaying
 * all available details for Founders, Co-Founders, Investors, and AI Angels.
 */
export default function ProfileDetailTrigger({
  name,
  subtitle = "",
  photo = "",
  isVerified = false,
  kind = "founder", // "founder" | "cofounder" | "investor"
  profile = {},
  className = "",
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockedLocal, setUnlockedLocal] = useState(false);
  const [creditsModalOpen, setCreditsModalOpen] = useState(false);
  const [lockReason, setLockReason] = useState("");
  const [lockRequired, setLockRequired] = useState(0);
  const [currentBalance, setCurrentBalance] = useState(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const titleText = String(name || profile?.name || "Profile").trim();
  const displaySubtitle =
    subtitle ||
    profile?.designation ||
    profile?.jobTitle ||
    profile?.type ||
    profile?.availability ||
    "";

  const companyName = profile?.startupName || profile?.company || "";
  const fullBio =
    profile?.bio ||
    profile?.thesis ||
    profile?.description ||
    profile?.experience ||
    "";
  const thesisText =
    kind === "investor" && profile?.thesis && profile?.thesis !== profile?.bio
      ? profile.thesis
      : "";

  const industries = Array.isArray(profile?.industries)
    ? profile.industries.filter(Boolean)
    : profile?.industry
      ? [profile.industry]
      : [];
  const skills = Array.isArray(profile?.skills) ? profile.skills.filter(Boolean) : [];
  const stages = Array.isArray(profile?.stages) ? profile.stages.filter(Boolean) : [];
  const lifecycleStages = Array.isArray(profile?.focusLifecycleStages)
    ? profile.focusLifecycleStages.filter(Boolean)
    : [];
  const portfolio = Array.isArray(profile?.portfolio) ? profile.portfolio.filter(Boolean) : [];
  const regions = Array.isArray(profile?.geographicPreferences)
    ? profile.geographicPreferences.filter(Boolean)
    : [];
  const startupInterests = Array.isArray(profile?.startupInterests)
    ? profile.startupInterests.filter(Boolean)
    : [];
  const categories = Array.isArray(profile?.categories) ? profile.categories.filter(Boolean) : [];

  const recipientType =
    profile?.recipientType ||
    (kind === "investor" ? "investor" : kind === "cofounder" ? "cofounder" : "founder");
  const recipientId = profile?.recipientId || profile?._id;
  const hasEmail = Boolean(profile?.hasEmail ?? profile?.email);
  const canChat = Boolean(profile?.canChat);

  const ticketMin = Number(profile?.ticketSize?.min || 0);
  const ticketMax = Number(profile?.ticketSize?.max || 0);

  const modal =
    open && mounted
      ? createPortal(
          <div
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[160] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs md:items-center md:p-5"
            role="dialog"
            aria-modal="true"
            aria-label={`${titleText} details`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl md:max-w-xl md:rounded-2xl"
            >
              {/* Drag indicator on mobile */}
              <div className="mx-auto mt-2.5 h-1.5 w-12 shrink-0 rounded-full bg-slate-300 md:hidden" />

              {/* Header */}
              <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 bg-[#f0f3ee] px-5 py-4">
                <div className="flex min-w-0 items-center gap-3.5">
                  {photo || profile?.photo ? (
                    <img
                      src={photo || profile.photo}
                      alt={titleText}
                      className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 bg-white object-cover"
                    />
                  ) : (
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#0a2e24] text-lg font-bold text-[#dce4c9]">
                      {titleText.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h2 className="truncate text-lg font-bold text-slate-950">{titleText}</h2>
                      {isVerified && (
                        <BadgeCheck size={17} className="shrink-0 text-[#1d6f42]" />
                      )}
                    </div>
                    {displaySubtitle && (
                      <p className="truncate text-xs font-semibold text-[#1d5744]">
                        {displaySubtitle}
                      </p>
                    )}
                    {companyName && (
                      <p className="mt-0.5 inline-flex items-center gap-1 truncate text-xs text-slate-600">
                        <Building2 size={12} className="shrink-0 text-slate-400" />
                        <span className="truncate">{companyName}</span>
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close profile details"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"
                >
                  <X size={15} />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
                {/* Badge / Stage / Verification Pills */}
                <div className="flex flex-wrap gap-1.5">
                  {profile?.badge && (
                    <span className="rounded-md bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                      {profile.badge}
                    </span>
                  )}
                  {profile?.stage && (
                    <span className="rounded-md bg-[#eef3e8] px-2.5 py-1 text-[11px] font-bold text-[#0a2e24]">
                      {profile.stage}
                    </span>
                  )}
                  {profile?.availability && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                      <Clock size={11} /> {profile.availability}
                    </span>
                  )}
                  {profile?.dealsCompleted > 0 && (
                    <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                      {profile.dealsCompleted} deals completed
                    </span>
                  )}
                  {profile?.source && (
                    <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-500">
                      {profile.source}
                    </span>
                  )}
                </div>

                {/* Key Metadata Cards */}
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Location
                    </p>
                    <p className="mt-1 inline-flex items-center gap-1 font-semibold text-slate-800">
                      <MapPin size={12} className="text-[#1d5744]" />
                      {profile?.location || (regions.length ? regions.join(", ") : "Global")}
                    </p>
                  </div>

                  {kind === "investor" ? (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Ticket Range
                      </p>
                      <p className="mt-1 font-semibold text-slate-900">
                        {ticketMin || ticketMax
                          ? `${formatCurrency(ticketMin)} – ${formatCurrency(ticketMax)}`
                          : "Flexible"}
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Outreach Availability
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 font-semibold">
                        <span className={`inline-flex items-center gap-1 ${hasEmail ? "text-emerald-700" : "text-slate-400"}`}>
                          <Mail size={12} /> {hasEmail ? "Email Ready" : "No Email"}
                        </span>
                        <span className={`inline-flex items-center gap-1 ${canChat ? "text-emerald-700" : "text-amber-700"}`}>
                          <MessageCircle size={12} /> {canChat ? "Chat Verified" : "Unverified"}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Full About / Bio / Experience */}
                {fullBio && (
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {kind === "cofounder"
                        ? "Experience & Background"
                        : kind === "investor"
                          ? "About / Bio"
                          : "About"}
                    </p>
                    <p className="whitespace-pre-line rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 text-sm leading-6 text-slate-700">
                      {fullBio}
                    </p>
                  </div>
                )}

                {thesisText && (
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Investment Thesis
                    </p>
                    <p className="whitespace-pre-line rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-3.5 text-sm leading-6 text-slate-800">
                      {thesisText}
                    </p>
                  </div>
                )}

                {/* Industries / Sectors */}
                {industries.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Sectors / Industries
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {industries.map((ind) => (
                        <span
                          key={ind}
                          className="rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800"
                        >
                          {ind}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Stages & Lifecycle Focus */}
                {(stages.length > 0 || lifecycleStages.length > 0) && (
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Investment Stages
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from(new Set([...lifecycleStages, ...stages])).map((st) => (
                        <span
                          key={st}
                          className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
                        >
                          {st}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Skills */}
                {skills.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Skills
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {skills.map((sk) => (
                        <span
                          key={sk}
                          className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Startup Interests */}
                {startupInterests.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Startup Interests
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {startupInterests.map((si) => (
                        <span
                          key={si}
                          className="rounded-md border border-[#1d5744]/20 bg-[#eef3e8] px-2.5 py-1 text-xs font-medium text-[#0a2e24]"
                        >
                          {si}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Portfolio */}
                {portfolio.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Portfolio Companies ({portfolio.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {portfolio.map((pf) => (
                        <span
                          key={pf}
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800"
                        >
                          <Briefcase size={11} className="text-[#1d5744]" /> {pf}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Categories */}
                {categories.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Categories
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {categories.map((cat) => (
                        <span
                          key={cat}
                          className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600"
                        >
                          <Sparkles size={10} /> {cat}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* External Links */}
                {(profile?.website || profile?.linkedin || profile?.slug) && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {profile?.slug && (
                      <Link
                        href={`/startups/${profile.slug}`}
                        onClick={() => setOpen(false)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#1d5744] bg-[#eef3e8] px-4 text-xs font-semibold text-[#0a2e24] hover:bg-[#dce4c9]"
                      >
                        View Startup Pitch <ArrowUpRight size={13} />
                      </Link>
                    )}
                    {profile?.website && (
                      <a
                        href={profile.website}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:border-[#1d5744]"
                      >
                        <Globe size={13} /> Website <ExternalLink size={11} />
                      </a>
                    )}
                    {profile?.linkedin && (
                      <a
                        href={profile.linkedin}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:border-[#1d5744]"
                      >
                        <Building2 size={13} /> LinkedIn <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                )}
              </div>

              {/* Sticky Footer: Outreach Actions + Close */}
              <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
                <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
                  {canChat ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <CheckCircle2 size={13} /> Verified · Chat &amp; Mail Ready
                    </span>
                  ) : hasEmail ? (
                    <span>Email Outreach Available</span>
                  ) : (
                    <span>Profile View</span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <CreditOutreachButtons
                    recipientType={recipientType}
                    recipientId={recipientId}
                    recipientName={titleText}
                    hasEmail={hasEmail}
                    canChat={canChat}
                  />
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="inline-flex h-8 items-center rounded-full border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  async function handleOpen(e) {
    e?.stopPropagation();
    if (unlockedLocal || !recipientType || !recipientId) {
      setOpen(true);
      return;
    }
    setUnlocking(true);
    try {
      const r = await fetch(`${API_URL}/credits/unlock-view`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ recipientType, recipientId }),
      });
      if (r.status === 401) {
        toast.info("Please sign in to view full details (new accounts get 60 free credits).");
        window.location.href = `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
        return;
      }
      const payload = await r.json();
      if (r.status === 402 || payload.code === "LOW_CREDITS") {
        setCurrentBalance(Number(payload.balance ?? 0));
        setLockRequired(Number(payload.required || 2));
        setLockReason(
          payload.message || `Viewing ${titleText} requires credits once (free to reopen after).`,
        );
        setCreditsModalOpen(true);
        return;
      }
      if (!r.ok) throw new Error(payload.message || "Unable to open profile details.");
      setUnlockedLocal(true);
      const used = Number(payload.data?.creditsUsed || 0);
      if (used > 0) {
        toast.success(`Unlocked ${titleText} (-${used} credits · free to view again)`, {
          title: "Profile Unlocked",
        });
      }
      setOpen(true);
    } catch (err) {
      toast.error(err.message || "Could not unlock profile details.");
    } finally {
      setUnlocking(false);
    }
  }

  return (
    <>
      <button
        type="button"
        disabled={unlocking}
        onClick={handleOpen}
        title={`View full details for ${titleText}`}
        className={`group/name inline-flex min-w-0 max-w-full cursor-pointer items-center gap-1 rounded-md px-1 -mx-1 py-0.5 text-left font-semibold text-slate-950 transition hover:bg-[#eef3e8] hover:text-[#0a2e24] focus:outline-none focus:ring-2 focus:ring-[#1d5744]/40 disabled:opacity-60 ${className}`}
      >
        <span className="min-w-0 truncate underline decoration-slate-300 decoration-dotted underline-offset-2 group-hover/name:decoration-[#1d5744]">
          {unlocking ? `Unlocking...` : titleText}
        </span>
        <ArrowUpRight
          size={13}
          className="shrink-0 text-slate-400 transition group-hover/name:-translate-y-0.5 group-hover/name:translate-x-0.5 group-hover/name:text-[#1d5744]"
        />
      </button>
      {modal}
      <CreditsModal
        open={creditsModalOpen}
        onClose={() => setCreditsModalOpen(false)}
        reason={lockReason}
        requiredCredits={lockRequired}
        currentBalance={currentBalance}
        onSuccess={() => {
          setCreditsModalOpen(false);
          handleOpen();
        }}
      />
    </>
  );
}
