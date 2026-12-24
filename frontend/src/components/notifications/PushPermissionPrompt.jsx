"use client";

import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { toast } from "@/components/ui/ToastProvider";
import {
  enableFirebasePushNotifications,
  isPushSupportedClient,
  syncExistingPushToken,
} from "@/lib/firebasePush";

const DISMISS_KEY = "ia_push_prompt_dismissed_at";
const SNOOZE_MS = 24 * 60 * 60 * 1000; // 24 hours

export default function PushPermissionPrompt() {
  const [visible, setVisible] = useState(false);
  const [enabling, setEnabling] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !isPushSupportedClient()) return;

    const perm = window.Notification?.permission;
    if (perm === "granted") {
      // Silently keep device token registered & updated with current user/guest session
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
        "Notifications allowed! You'll receive alerts directly on your device even when the site is closed.",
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
    <div className="fixed bottom-4 left-1/2 z-[180] w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 sm:bottom-6 sm:left-6 sm:translate-x-0">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_20px_50px_-14px_rgba(15,23,42,0.28)]">
        <div className="h-1 w-full bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-400" />
        <div className="flex items-start gap-3 p-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Bell size={19} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-slate-950">Allow notifications?</p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
              Get instant updates, new startups, bids &amp; admin announcements right in your mobile notification bar — even when you&apos;re not on the site.
            </p>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                disabled={enabling}
                onClick={handleAllow}
                className="vuronix-gradient-btn h-9 rounded-xl px-4 text-xs font-semibold text-white transition hover:-translate-y-0.5 disabled:opacity-60"
              >
                {enabling ? "Enabling..." : "Allow"}
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Not now
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Close notification prompt"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
