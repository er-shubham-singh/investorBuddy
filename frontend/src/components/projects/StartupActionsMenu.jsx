"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ExternalLink, FileText, Users, X } from "lucide-react";
import CreditOutreachButtons from "@/components/credits/CreditOutreachButtons";
import { formatBidderCount } from "@/lib/format";

/**
 * Opens Visit Website, Pitch Deck, Chat & Email in a crisp bottom-sheet
 * drawer on mobile (< sm), while keeping the full inline action row on desktop.
 */
export default function StartupActionsMenu({
  projectName = "Startup",
  websiteHref = "",
  pitchDeckHref = "",
  bidCount = 0,
  ownerUserId = "",
  ownerName = "",
  ownerCanChat = false,
  ownerHasEmail = false,
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  const hasOutreach = Boolean(ownerUserId && (ownerCanChat || ownerHasEmail));
  const hasAnyAction = Boolean(websiteHref || pitchDeckHref || hasOutreach);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!hasAnyAction) return null;

  const bottomSheet =
    open && mounted
      ? createPortal(
          <div
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[130] flex items-end justify-center bg-slate-950/55 backdrop-blur-xs sm:hidden"
            role="dialog"
            aria-modal="true"
            aria-label={`${projectName} actions`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full rounded-t-3xl border-t border-slate-200 bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl"
            >
              {/* Drag indicator */}
              <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-300" />

              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-950">{projectName}</p>
                  <p className="text-[11px] text-slate-500">Quick actions &amp; connect</p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close actions"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="mt-3 space-y-2">
                {websiteHref && (
                  <a
                    href={websiteHref}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => setOpen(false)}
                    className="flex h-12 w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 text-sm font-semibold text-slate-900 transition active:scale-[0.99] hover:border-[#1d5744] hover:bg-[#eef3e8]"
                  >
                    <span>Visit Website</span>
                    <ExternalLink size={16} className="text-[#1d5744]" />
                  </a>
                )}

                {pitchDeckHref && (
                  <a
                    href={pitchDeckHref}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => setOpen(false)}
                    className="flex h-12 w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 text-sm font-semibold text-slate-900 transition active:scale-[0.99] hover:border-indigo-300 hover:bg-indigo-50"
                  >
                    <span>Pitch Deck</span>
                    <FileText size={16} className="text-indigo-600" />
                  </a>
                )}

                {hasOutreach && (
                  <div className="pt-2">
                    <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Connect with Founder
                    </p>
                    <CreditOutreachButtons
                      recipientType="user"
                      recipientId={ownerUserId}
                      recipientName={ownerName || projectName}
                      canChat={Boolean(ownerCanChat)}
                      hasEmail={Boolean(ownerHasEmail)}
                      compact={false}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div className="mt-5 sm:mt-6">
      {/* Mobile (< sm): Single trigger opening bottom sheet */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="vuronix-gradient-btn inline-flex h-10 items-center gap-2 rounded-full px-5 text-xs font-semibold text-white shadow-sm transition active:scale-[0.98] sm:hidden"
      >
        <span>Actions</span>
        <ChevronDown size={15} />
      </button>

      {bottomSheet}

      {/* Desktop (>= sm): Full Inline Action Row */}
      <div className="hidden flex-wrap items-center gap-3 sm:flex">
        {websiteHref && (
          <a
            href={websiteHref}
            target="_blank"
            rel="noreferrer"
            className="vuronix-gradient-btn inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold text-white transition hover:-translate-y-0.5"
          >
            Visit Live Website <ExternalLink size={15} />
          </a>
        )}
        {pitchDeckHref && (
          <a
            href={pitchDeckHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center gap-2 rounded-full border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 transition hover:border-indigo-300 hover:bg-indigo-50/40"
          >
            <FileText size={15} className="text-indigo-600" /> View Pitch Deck
          </a>
        )}
        <a
          href="#bidding"
          className="inline-flex h-11 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-5 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-100"
        >
          <Users size={15} className="text-emerald-600" /> {formatBidderCount(bidCount)}
        </a>
        {hasOutreach && (
          <CreditOutreachButtons
            recipientType="user"
            recipientId={ownerUserId}
            recipientName={ownerName || projectName}
            canChat={Boolean(ownerCanChat)}
            hasEmail={Boolean(ownerHasEmail)}
            compact={false}
          />
        )}
      </div>
    </div>
  );
}
