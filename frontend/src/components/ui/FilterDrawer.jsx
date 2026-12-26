"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SlidersHorizontal, X } from "lucide-react";

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    setIsDesktop(mq.matches);
    const onChange = (e) => setIsDesktop(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return isDesktop;
}

/**
 * Reusable Filter Drawer:
 * - Mobile (< 768px): Bottom sheet sliding up from the bottom
 * - Desktop (>= 768px): Full-height (h-dvh) drawer sliding in from the right
 */
export default function FilterDrawer({
  open,
  onClose,
  title = "Filters",
  subtitle = "",
  onReset,
  onApply,
  resetLabel = "Reset",
  applyLabel = "Apply Filters",
  children,
}) {
  const isDesktop = useIsDesktop();

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const panelInitial = isDesktop ? { x: "100%", y: 0 } : { y: "100%", x: 0 };
  const panelAnimate = { x: 0, y: 0 };
  const panelExit = isDesktop ? { x: "100%", y: 0 } : { y: "100%", x: 0 };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="filter-drawer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/55 backdrop-blur-xs md:items-stretch md:justify-end"
        >
          <motion.aside
            key={isDesktop ? "desktop-right" : "mobile-bottom"}
            initial={panelInitial}
            animate={panelAnimate}
            exit={panelExit}
            transition={{ type: "spring", stiffness: 320, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            aria-label={title}
            className="flex max-h-[86dvh] w-full flex-col rounded-t-3xl border-t border-slate-200 bg-white shadow-2xl md:h-dvh md:max-h-dvh md:max-w-sm md:rounded-none md:border-l md:border-t-0"
          >
            {/* Header */}
            <div className="shrink-0 border-b border-slate-200 px-5 pb-4 pt-3 md:pt-4">
              <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-300 md:hidden" />
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-[#f0f3ee] text-[#0a2e24]">
                    <SlidersHorizontal size={15} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-bold text-slate-950">{title}</h2>
                    {subtitle && <p className="truncate text-[11px] text-slate-500">{subtitle}</p>}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close filters"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5">
              {children}
            </div>

            {/* Sticky Footer */}
            {(onReset || onApply) && (
              <div className="grid shrink-0 grid-cols-2 gap-3 border-t border-slate-200 bg-slate-50/90 px-5 py-4">
                <button
                  type="button"
                  onClick={onReset || onClose}
                  className="h-11 rounded-full border border-slate-300 bg-white text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
                >
                  {resetLabel}
                </button>
                <button
                  type="button"
                  onClick={onApply || onClose}
                  className="vuronix-gradient-btn h-11 rounded-full text-xs font-semibold text-white transition hover:-translate-y-0.5"
                >
                  {applyLabel}
                </button>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * Standard compact Filter trigger button with optional active count badge.
 */
export function FilterTriggerButton({ count = 0, onClick, label = "Filters", className = "" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 shadow-xs transition hover:border-[#1d5744] hover:bg-[#f0f3ee] sm:px-4 sm:text-sm ${className}`}
    >
      <SlidersHorizontal size={15} className="text-[#0a2e24]" />
      <span>{label}</span>
      {count > 0 && (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#0a2e24] px-1.5 text-[11px] font-bold text-[#dce4c9]">
          {count}
        </span>
      )}
    </button>
  );
}
