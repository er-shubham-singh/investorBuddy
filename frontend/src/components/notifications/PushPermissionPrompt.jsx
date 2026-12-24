"use client";

import { useEffect, useState } from "react";
import { Bell, CheckCircle2, ShieldCheck, Sparkles, TrendingUp, X } from "lucide-react";
import { ButtonLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import {
  enableFirebasePushNotifications,
  isPushSupportedClient,
  syncExistingPushToken,
} from "@/lib/firebasePush";

const DISMISS_KEY = "ia_push_prompt_dismissed_at";
const SNOOZE_MS = 24 * 60 * 60 * 1000; // 24 hours

const ALERT_PERKS = [
  { icon: TrendingUp, label: "Live bid & outbid alerts" },
  { icon: CheckCircle2, label: "Approvals & admin feedback" },
  { icon: Sparkles, label: "New startups & announcements" },
];

export default function PushPermissionPrompt() {
  const [visible, setVisible] = useState(false);
  const [enabling, setEnabling] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !isPushSupportedClient()) return;

    const perm = window.Notification?.permission;
    if (perm === "granted") {
      syncExistingPushToken();
      return;
    }
    if (perm === "denied") return;

    try {
      const dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY) || 0);
      if (dismissedAt && Date.now() - dismissedAt < SNOOZE_MS) return;
    } catch {
      // ignore storage errors
    }

    const timer = setTimeout(() => setVisible(true), 1200);
    return () => clearTimeout(timer);
  }, []);

  async function handleAllow() {
    setEnabling(true);
    try {
      await enableFirebasePushNotifications();
      setVisible(false);
      toast.success(
        "You'll now receive instant alerts directly on your device — even when the site is closed.",
        { title: "Notifications Enabled" },
      );
    } catch (err) {
      setVisible(false);
      toast.error(err.message || "Could not enable notifications.");
    } finally {
      setEnabling(false);
    }
  }

  function handleDismiss() {
    setVisible(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore
    }
  }

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Enable notifications"
      className="ib-toast-enter fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-[180] w-[calc(100%-1.5rem)] max-w-[392px] -translate-x-1/2 sm:bottom-6 sm:left-6 sm:w-[392px] sm:translate-x-0"
    >
      <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white/98 p-5 shadow-[0_24px_64px_-16px_rgba(15,23,42,0.24),0_4px_16px_-4px_rgba(15,23,42,0.06)] backdrop-blur-2xl">
        {/* Top Row: Emblem + Title + Close */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-emerald-500 text-white shadow-md shadow-indigo-500/25">
              <Bell size={21} strokeWidth={2.2} />
              <span className="absolute -right-0.5 -top-0.5 flex h-3.5 w-3.5 items-center justify-center">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-400" />
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-indigo-600">
                Investor Ally · Real-Time
              </p>
              <h3 className="mt-0.5 text-[15px] font-bold leading-tight text-slate-950">
                Stay ahead with live alerts
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Close notification prompt"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={15} />
          </button>
        </div>

        {/* Concise Scannable Perks */}
        <ul className="mt-4 space-y-2 rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5">
          {ALERT_PERKS.map((perk) => {
            const Icon = perk.icon;
            return (
              <li
                key={perk.label}
                className="flex items-center gap-2.5 text-xs font-medium text-slate-700"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white text-indigo-600 ring-1 ring-slate-200/80">
                  <Icon size={13} strokeWidth={2.2} />
                </span>
                <span>{perk.label}</span>
              </li>
            );
          })}
        </ul>

        {/* Action Row */}
        <div className="mt-4 grid grid-cols-[1fr_1.45fr] gap-2.5">
          <button
            type="button"
            onClick={handleDismiss}
            className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
          >
            Maybe later
          </button>
          <button
            type="button"
            disabled={enabling}
            onClick={handleAllow}
            className="vuronix-gradient-btn inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-xs font-semibold text-white transition hover:-translate-y-0.5 disabled:opacity-65"
          >
            {enabling ? (
              <ButtonLoader label="Enabling..." size="xs" />
            ) : (
              <>
                <Bell size={13} />
                Allow Notifications
              </>
            )}
          </button>
        </div>

        {/* Trust Reassurance */}
        <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[10px] font-medium text-slate-400">
          <ShieldCheck size={12} className="text-emerald-600" />
          Zero spam · Disable anytime in browser settings
        </p>
      </div>
    </div>
  );
}
