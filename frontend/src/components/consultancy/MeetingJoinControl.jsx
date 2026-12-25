"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Calendar, Check, Clock, Copy, ExternalLink, Lock, Video } from "lucide-react";
import { toast } from "@/components/ui/ToastProvider";

function formatCountdown(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days}d ${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${String(secs).padStart(2, "0")}s`;
  return `${secs}s`;
}

/**
 * Reusable 5-minute gated Join control used identically on BOTH sides
 * (User/Client Panel, Consultants Dashboard, Chat header, Booking detail page).
 */
export default function MeetingJoinControl({
  booking,
  consultantId = "",
  compact = false,
  showUrl = false,
  showBookAgain = false,
  onUnlockDue = null,
}) {
  const [copied, setCopied] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const firedUnlockRef = useRef("");

  const opensAtMs = booking?.joinOpensAt ? new Date(booking.joinOpensAt).getTime() : 0;
  const serverOffsetMs = booking?.serverNow
    ? new Date(booking.serverNow).getTime() - nowMs
    : 0;
  const offsetRef = useRef(0);

  useEffect(() => {
    if (booking?.serverNow) {
      offsetRef.current = new Date(booking.serverNow).getTime() - Date.now();
    }
  }, [booking?.serverNow]);

  useEffect(() => {
    if (!opensAtMs || booking?.meetingStatus === "ended") return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [opensAtMs, booking?.meetingStatus]);

  const effectiveNow = nowMs + offsetRef.current;
  const remainingMs = opensAtMs ? Math.max(0, opensAtMs - effectiveNow) : 0;
  const isScheduledLocked =
    booking?.meetingStatus === "scheduled" && opensAtMs > 0 && remainingMs > 0;
  const isEnded = booking?.meetingStatus === "ended" || booking?.status === "completed";
  const isReadyOrLive = !isEnded && !isScheduledLocked;
  const canJoin = isReadyOrLive && Boolean(booking?.canJoin && booking?.meetingUrl);
  const platLabel = booking?.meetingPlatform === "zoom" ? "Zoom" : "Google Meet";

  // Auto-trigger parent refresh right as countdown hits 0 so cron-generated link pops in immediately
  useEffect(() => {
    if (!onUnlockDue || isEnded || !booking?._id) return;
    const waitingForCron = isReadyOrLive && !booking?.meetingUrl && opensAtMs > 0;
    const key = `${booking._id}:${waitingForCron ? "cron" : "open"}`;
    if (waitingForCron && firedUnlockRef.current !== key) {
      firedUnlockRef.current = key;
      const retry = setTimeout(() => onUnlockDue(), 1500);
      return () => clearTimeout(retry);
    }
    if (waitingForCron) {
      const poll = setInterval(() => onUnlockDue(), 10000);
      return () => clearInterval(poll);
    }
    void serverOffsetMs;
  }, [booking?._id, booking?.meetingUrl, isEnded, isReadyOrLive, opensAtMs, onUnlockDue, serverOffsetMs]);

  async function handleCopy() {
    if (!booking?.meetingUrl) return;
    try {
      await navigator.clipboard.writeText(booking.meetingUrl);
      setCopied(true);
      toast.success("Shared meeting link copied!");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy link.");
    }
  }

  if (compact) {
    if (isEnded) {
      return (
        <span className="inline-flex h-6 items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 text-[10px] font-semibold text-slate-500">
          Session Ended
        </span>
      );
    }
    if (isScheduledLocked) {
      return (
        <span
          className="inline-flex h-7 cursor-not-allowed items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 text-[10px] font-bold text-amber-800 select-none"
          title="Join unlocks automatically 5 minutes before the scheduled start time"
        >
          <Lock size={10} /> Opens in {formatCountdown(remainingMs)}
        </span>
      );
    }
    if (!canJoin) {
      return (
        <span className="inline-flex h-7 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-[10px] font-bold text-emerald-800">
          <Clock size={10} className="animate-pulse" /> Generating {platLabel}...
        </span>
      );
    }
    return (
      <div className="inline-flex flex-wrap items-center gap-1.5">
        <a
          href={booking.meetingUrl}
          target="_blank"
          rel="noreferrer"
          className="vuronix-gradient-btn inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-[10px] font-semibold text-white"
        >
          <Video size={11} /> Join {platLabel}
          <ExternalLink size={9} />
        </a>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-semibold text-slate-700 hover:border-emerald-400"
          title="Copy shared link"
        >
          {copied ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {showUrl && canJoin && (
        <p className="break-all rounded-lg border border-[#d6dfc6] bg-white/85 px-2.5 py-1.5 font-mono text-[10px] text-[#0a2e24]">
          {booking.meetingUrl}
        </p>
      )}

      {isEnded ? (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled
            className="inline-flex h-8 cursor-not-allowed items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-100 px-3 text-[11px] font-semibold text-slate-500"
          >
            <Lock size={12} /> Session Ended
          </button>
          {showBookAgain && consultantId && (
            <Link
              href={`/consultancy/${consultantId}`}
              className="vuronix-gradient-btn inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[11px] font-semibold text-white"
            >
              Book Again (Pay Again) →
            </Link>
          )}
        </div>
      ) : isScheduledLocked ? (
        <div className="space-y-1.5">
          <button
            type="button"
            disabled
            className="inline-flex h-9 w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 text-[11px] font-bold text-amber-900 select-none sm:w-auto"
          >
            <Lock size={12} />
            Join Locked · Opens in {formatCountdown(remainingMs)}
          </button>
          <p className="text-[10px] leading-relaxed text-amber-900/80">
            Unlocks &amp; auto-generates your shared <strong>{platLabel}</strong> link exactly <strong>5 minutes before start</strong> on both sides.
          </p>
        </div>
      ) : !canJoin ? (
        <div className="inline-flex h-9 items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-[11px] font-bold text-emerald-900">
          <Clock size={12} className="animate-pulse" />
          Auto-generating your {platLabel} link...
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={booking.meetingUrl}
            target="_blank"
            rel="noreferrer"
            className="vuronix-gradient-btn inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[11px] font-semibold text-white"
          >
            <Video size={12} />
            {booking.meetingStatus === "live" ? `LIVE · Join ${platLabel}` : `Join ${platLabel}`}
          </a>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#c8d4b4] bg-white px-2.5 text-[11px] font-semibold text-[#123c30]"
          >
            {copied ? <Check size={11} /> : <Copy size={11} />}
            {copied ? "Copied" : "Copy Link"}
          </button>
        </div>
      )}

      {!isEnded && booking?.calendarUrl && (
        <a
          href={booking.calendarUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#c8d4b4] bg-white px-2.5 text-[10px] font-semibold text-[#123c30] hover:border-emerald-400"
        >
          <Calendar size={10} /> Add to Google Calendar <ExternalLink size={9} />
        </a>
      )}
    </div>
  );
}
