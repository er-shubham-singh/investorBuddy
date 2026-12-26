"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BellRing, Calendar, Clock, MessageCircle, Video, X } from "lucide-react";
import MeetingJoinControl from "@/components/consultancy/MeetingJoinControl";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";
import { getSocket } from "@/lib/socket";

function formatClock(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days}d ${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h ${mins}m ${String(secs).padStart(2, "0")}s`;
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

function getStage(booking, nowMs) {
  if (!booking || booking.status === "completed" || booking.meetingStatus === "ended") return null;
  if (!booking.slotStartAt) return booking.canJoin ? "live" : null;
  const startMs = new Date(booking.slotStartAt).getTime();
  const endMs = booking.slotEndAt ? new Date(booking.slotEndAt).getTime() : startMs + 60 * 60 * 1000;
  const closesMs = booking.sessionClosesAt ? new Date(booking.sessionClosesAt).getTime() : endMs + 30 * 60 * 1000;
  if (nowMs > closesMs) return null;
  if (nowMs >= startMs) return "live";
  const diff = startMs - nowMs;
  if (diff <= 60 * 1000) return "1min";
  if (diff <= 5 * 60 * 1000) return "5min";
  return "upcoming";
}

/**
 * Real-time Upcoming Meeting Popup + 5-min / 1-min Reminder modal
 * mounted on BOTH User Panel (client) and Consultants Dashboard (consultant).
 */
export default function UpcomingMeetingPopup({
  bookings = [],
  role = "client",
  onRefresh = null,
  onOpenChat = null,
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [dismissedKeys, setDismissedKeys] = useState(() => new Set());
  const [sseOverride, setSseOverride] = useState(null);
  const offsetRef = useRef(0);

  // Sync clock offset with server timestamp when available
  useEffect(() => {
    const sample = bookings.find((b) => b?.serverNow);
    if (sample?.serverNow) {
      offsetRef.current = new Date(sample.serverNow).getTime() - Date.now();
    }
  }, [bookings]);

  // Load dismissed keys from sessionStorage once
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.sessionStorage.getItem(`ia_meeting_dismissed_${role}`);
      if (raw) setDismissedKeys(new Set(JSON.parse(raw)));
    } catch {
      // ignore
    }
  }, [role]);

  // Live 1-second timer
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Real-time Socket.IO (primary) + SSE (fallback) listener for cron reminders & link auto-generation
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleReady = () => {
      toast.success("Your scheduled meeting link is now ready! Click Join to connect.", {
        title: "Meeting Link Ready",
      });
      if (onRefresh) onRefresh();
    };

    const handleReminder = (data) => {
      if (!data) return;
      setSseOverride(data);
      const mins = data?.startsInMinutes === 1 ? "1 minute" : "5 minutes";
      toast.info(`Meeting with ${data?.otherPartyName || "your partner"} starts in ${mins}!`, {
        title: data?.startsInMinutes === 1 ? "Starting in 1 Minute!" : "Meeting in 5 Minutes",
      });
      if (data?.bookingId && data?.stage) {
        const key = `${data.bookingId}:${data.stage}`;
        setDismissedKeys((prev) => {
          const next = new Set(prev);
          next.delete(key);
          return next;
        });
      }
      if (onRefresh) onRefresh();
    };

    const handleUpdateOrEnd = () => {
      if (onRefresh) onRefresh();
    };

    const socket = getSocket();
    if (socket) {
      socket.on("meeting_ready", handleReady);
      socket.on("meeting_reminder", handleReminder);
      socket.on("meeting_updated", handleUpdateOrEnd);
      socket.on("meeting_ended", handleUpdateOrEnd);
    }

    let es;
    if (typeof EventSource !== "undefined" && !socket?.connected) {
      try {
        es = new EventSource(`${API_URL}/notifications/stream`, { withCredentials: true });
        es.addEventListener("meeting_ready", handleReady);
        es.addEventListener("meeting_reminder", (evt) => {
          try {
            handleReminder(JSON.parse(evt.data));
          } catch {
            // ignore
          }
        });
        es.addEventListener("meeting_updated", handleUpdateOrEnd);
        es.addEventListener("meeting_ended", handleUpdateOrEnd);
      } catch {
        // ignore if SSE unavailable
      }
    }

    return () => {
      if (socket) {
        socket.off("meeting_ready", handleReady);
        socket.off("meeting_reminder", handleReminder);
        socket.off("meeting_updated", handleUpdateOrEnd);
        socket.off("meeting_ended", handleUpdateOrEnd);
      }
      if (es) es.close();
    };
  }, [onRefresh]);

  const effectiveNow = nowMs + offsetRef.current;

  const soonest = useMemo(() => {
    const candidates = (bookings || [])
      .filter((b) => b && b.status === "paid" && b.meetingStatus !== "ended")
      .map((b) => {
        const stage = getStage(b, effectiveNow);
        const startMs = b.slotStartAt ? new Date(b.slotStartAt).getTime() : effectiveNow;
        return stage ? { booking: b, stage, startMs } : null;
      })
      .filter(Boolean)
      .sort((a, b) => a.startMs - b.startMs);

    return candidates[0] || null;
  }, [bookings, effectiveNow]);

  const activeAlert = useMemo(() => {
    if (soonest) {
      const key = `${soonest.booking._id}:${soonest.stage}`;
      if (!dismissedKeys.has(key)) return { ...soonest, key };
    }
    if (sseOverride?.bookingId && sseOverride?.stage) {
      const key = `${sseOverride.bookingId}:${sseOverride.stage}`;
      if (!dismissedKeys.has(key)) {
        return {
          booking: {
            _id: sseOverride.bookingId,
            slotDate: sseOverride.slotDate,
            slotStart: sseOverride.slotStart,
            slotEnd: sseOverride.slotEnd,
            slotStartAt: sseOverride.slotStartAt,
            meetingPlatform: sseOverride.meetingPlatform,
            meetingUrl: sseOverride.meetingUrl,
            calendarUrl: sseOverride.calendarUrl,
            meetingStatus: sseOverride.meetingStatus,
            canJoin: sseOverride.canJoin,
            clientName: role === "consultant" ? sseOverride.otherPartyName : "",
            consultant: role === "client" ? { name: sseOverride.otherPartyName } : null,
          },
          stage: sseOverride.stage,
          startMs: sseOverride.slotStartAt ? new Date(sseOverride.slotStartAt).getTime() : effectiveNow,
          key,
        };
      }
    }
    return null;
  }, [soonest, sseOverride, dismissedKeys, effectiveNow, role]);

  function dismissCurrent() {
    if (!activeAlert) return;
    setDismissedKeys((prev) => {
      const next = new Set(prev);
      next.add(activeAlert.key);
      if (typeof window !== "undefined") {
        try {
          window.sessionStorage.setItem(
            `ia_meeting_dismissed_${role}`,
            JSON.stringify(Array.from(next)),
          );
        } catch {
          // ignore
        }
      }
      return next;
    });
    if (sseOverride?.bookingId === activeAlert.booking?._id) setSseOverride(null);
  }

  if (!activeAlert) return null;

  const { booking, stage, startMs } = activeAlert;
  const otherName =
    role === "consultant"
      ? booking.clientName || "Client"
      : booking.consultant?.name || "Consultant";
  const platLabel = booking.meetingPlatform === "zoom" ? "Zoom" : "Google Meet";
  const startsInMs = Math.max(0, startMs - effectiveNow);
  const isUrgent = stage === "1min" || stage === "5min" || stage === "live";

  const badgeText =
    stage === "1min"
      ? "Starting in 1 Minute!"
      : stage === "5min"
        ? "Reminder · 5 Minutes Left"
        : stage === "live"
          ? "Meeting is LIVE Now"
          : "Upcoming Meeting";

  const accentClasses =
    stage === "1min"
      ? "border-red-400 ring-2 ring-red-400/30"
      : stage === "5min"
        ? "border-amber-400 ring-2 ring-amber-400/30"
        : stage === "live"
          ? "border-emerald-500 ring-2 ring-emerald-500/25"
          : "border-[#c2cfab]";

  const headerBg =
    stage === "1min"
      ? "bg-red-50 text-red-900"
      : stage === "5min"
        ? "bg-amber-50 text-amber-900"
        : stage === "live"
          ? "bg-emerald-50 text-emerald-900"
          : "bg-[#eef1e8] text-[#0a2e24]";

  return (
    <div
      className={
        isUrgent
          ? "fixed inset-x-3 top-4 z-50 mx-auto w-auto max-w-md sm:inset-x-auto sm:right-5 sm:top-5 sm:w-[390px]"
          : "fixed bottom-4 right-4 z-40 w-[calc(100vw-2rem)] max-w-[360px]"
      }
      role="dialog"
      aria-live="polite"
      aria-label="Upcoming meeting reminder"
    >
      <div className={`overflow-hidden rounded-2xl border bg-white shadow-2xl ${accentClasses}`}>
        {/* Header Bar */}
        <div className={`flex items-center justify-between gap-2 px-4 py-2.5 ${headerBg}`}>
          <div className="flex items-center gap-2 text-xs font-bold">
            <img
              src="/IAIcon.png"
              alt="Investor Ally"
              className={`h-5 w-5 rounded bg-white object-contain p-0.5 shadow-xs ${isUrgent ? "animate-bounce" : ""}`}
            />
            <span>{badgeText}</span>
          </div>
          <button
            type="button"
            onClick={dismissCurrent}
            className="rounded-lg p-1 opacity-70 transition hover:bg-black/5 hover:opacity-100"
            aria-label="Dismiss meeting popup"
          >
            <X size={14} />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-3 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-950">
                {otherName}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
                <Video size={12} className="text-[#123c30]" />
                <span>{platLabel}</span>
                {booking.slotDate && (
                  <>
                    <span>·</span>
                    <Calendar size={11} />
                    <span>{booking.slotDate}</span>
                  </>
                )}
              </p>
              {booking.slotStart && (
                <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                  <Clock size={11} />
                  <span>
                    {booking.slotStart} – {booking.slotEnd} IST
                  </span>
                </p>
              )}
            </div>

            {stage !== "live" && (
              <div className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-right">
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Starts in</p>
                <p className="font-mono text-xs font-extrabold text-slate-950 tabular-nums">
                  {formatClock(startsInMs)}
                </p>
              </div>
            )}
          </div>

          <MeetingJoinControl
            booking={booking}
            consultantId={booking.consultant?._id || ""}
            onUnlockDue={onRefresh}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
            {onOpenChat ? (
              <button
                type="button"
                onClick={() => {
                  onOpenChat(booking._id);
                  dismissCurrent();
                }}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#123c30] hover:underline"
              >
                <MessageCircle size={12} /> Open Session Chat
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={dismissCurrent}
              className="text-[11px] font-semibold text-slate-400 hover:text-slate-700"
            >
              Dismiss
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
