"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bell,
  CheckCheck,
  CheckCircle2,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { Spinner } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";
import { enableFirebasePushNotifications, isPushSupportedClient } from "@/lib/firebasePush";

function getNotificationStyle(type, meta) {
  if (type === "outbid") {
    return {
      icon: TrendingUp,
      iconClass: "bg-rose-50 text-rose-600 border-rose-200",
      badgeClass: "bg-rose-50 text-rose-700 border-rose-200/80",
      dotClass: "bg-rose-500",
      badge: "Higher Bid",
    };
  }
  if (type === "bid_competing") {
    if (meta?.comparison === "lower") {
      return {
        icon: TrendingDown,
        iconClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
        dotClass: "bg-emerald-500",
        badge: "You Lead",
      };
    }
    return {
      icon: Sparkles,
      iconClass: "bg-amber-50 text-amber-700 border-amber-200",
      badgeClass: "bg-amber-50 text-amber-800 border-amber-200/80",
      dotClass: "bg-amber-500",
      badge: "Matched Bid",
    };
  }
  if (type === "project_approved") {
    return {
      icon: CheckCircle2,
      iconClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
      badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
      dotClass: "bg-emerald-500",
      badge: "Approved",
    };
  }
  if (type === "project_rejected") {
    return {
      icon: AlertCircle,
      iconClass: "bg-rose-50 text-rose-600 border-rose-200",
      badgeClass: "bg-rose-50 text-rose-700 border-rose-200/80",
      dotClass: "bg-rose-500",
      badge: "Action Needed",
    };
  }
  if (type === "project_bid") {
    return {
      icon: Sparkles,
      iconClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
      badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
      dotClass: "bg-indigo-500",
      badge: "New Bid",
    };
  }
  return {
    icon: Bell,
    iconClass: "bg-slate-100 text-slate-700 border-slate-200",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200/80",
    dotClass: "bg-indigo-500",
    badge: "Update",
  };
}

function timeAgo(dateValue) {
  if (!dateValue) return "";
  const diffSec = Math.floor((Date.now() - new Date(dateValue).getTime()) / 1000);
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

export default function NotificationBell({ className = "" }) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("all"); // "all" | "unread"
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [pushState, setPushState] = useState("idle"); // "idle" | "enabled" | "enabling"
  const [canOfferPush, setCanOfferPush] = useState(false);
  const ref = useRef(null);

  async function loadNotifications(silent = false) {
    if (!silent) setLoading(true);
    try {
      const r = await fetch(`${API_URL}/notifications?limit=15`, { credentials: "include" });
      if (!r.ok) return;
      const p = await r.json();
      setItems(p?.data?.notifications || []);
      setUnreadCount(p?.data?.unreadCount || 0);
    } catch {
      // ignore
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    loadNotifications(true);
    if (isPushSupportedClient()) {
      setCanOfferPush(true);
      if (typeof window !== "undefined" && window.Notification?.permission === "granted") {
        setPushState("enabled");
      }
    }

    // Real-time SSE stream (works instantly without push permission; Bearer token safe!)
    const abortController = new AbortController();
    let reconnectTimer = null;
    let active = true;

    async function connectStream() {
      try {
        const res = await fetch(`${API_URL}/notifications/stream`, {
          credentials: "include",
          signal: abortController.signal,
          headers: { Accept: "text/event-stream" },
        });
        if (!res.ok || !res.body) return;

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (active) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const chunks = buffer.split("\n\n");
          buffer = chunks.pop() || "";

          for (const chunk of chunks) {
            const lines = chunk.split("\n");
            let eventName = "message";
            let dataLine = "";
            for (const line of lines) {
              if (line.startsWith("event:")) eventName = line.slice(6).trim();
              else if (line.startsWith("data:")) dataLine += line.slice(5).trim();
            }
            if (eventName === "notification" && dataLine) {
              try {
                const incoming = JSON.parse(dataLine);
                setItems((prev) => {
                  if (prev.some((x) => x._id === incoming._id)) return prev;
                  return [incoming, ...prev].slice(0, 20);
                });
                setUnreadCount((c) => c + 1);

                const toastFn =
                  incoming.type === "project_rejected" || incoming.type === "outbid"
                    ? toast.warning
                    : incoming.type === "project_approved" || incoming.type === "payment_success"
                      ? toast.success
                      : toast.info;

                toastFn(incoming.message, {
                  title: incoming.title || "New Notification",
                  duration: 6500,
                  action: incoming.link
                    ? {
                        label: "Open →",
                        onClick: () => {
                          window.location.href = incoming.link;
                        },
                      }
                    : undefined,
                });
              } catch {
                // ignore malformed SSE chunk
              }
            }
          }
        }
      } catch {
        if (active && !abortController.signal.aborted) {
          reconnectTimer = setTimeout(connectStream, 8000);
        }
      }
    }

    connectStream();
    const interval = setInterval(() => loadNotifications(true), 30000);

    return () => {
      active = false;
      abortController.abort();
      if (reconnectTimer) clearTimeout(reconnectTimer);
      clearInterval(interval);
    };
  }, []);

  async function handleEnablePush() {
    setPushState("enabling");
    try {
      await enableFirebasePushNotifications();
      setPushState("enabled");
      toast.success("Firebase browser push notifications enabled!", {
        title: "Push Alerts Active",
      });
    } catch (err) {
      setPushState("idle");
      toast.error(err.message || "Could not enable push alerts.");
    }
  }

  useEffect(() => {
    function handleOutside(event) {
      if (ref.current && !ref.current.contains(event.target)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  async function markOneRead(id) {
    const r = await fetch(`${API_URL}/notifications/${id}/read`, {
      method: "PATCH",
      credentials: "include",
    });
    if (r.ok) {
      const p = await r.json();
      setItems((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
      setUnreadCount(p?.data?.unreadCount ?? Math.max(0, unreadCount - 1));
    }
  }

  async function markAllRead() {
    const r = await fetch(`${API_URL}/notifications/read-all`, {
      method: "PATCH",
      credentials: "include",
    });
    if (r.ok) {
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    }
  }

  const visibleItems = filter === "unread" ? items.filter((n) => !n.isRead) : items;

  return (
    <div ref={ref} className={`relative shrink-0 ${className}`}>
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) loadNotifications();
        }}
        aria-label="Notifications"
        className={`relative flex h-8 w-8 items-center justify-center rounded-full border transition ${
          open
            ? "border-indigo-300 bg-indigo-50 text-indigo-700"
            : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
        }`}
      >
        <Bell size={15} />
        {unreadCount > 0 && (
          <>
            <span className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 animate-ping rounded-full bg-rose-500/60" />
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-red-600 px-1 text-[9px] font-bold leading-none text-white shadow-sm ring-2 ring-white">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          </>
        )}
      </button>

      {open && (
        <div className="vuronix-surface fixed inset-x-3 top-[74px] z-[70] w-auto overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_24px_60px_-18px_rgba(15,23,42,0.28)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-[360px]">
          {/* Executive Header */}
          <div className="relative overflow-hidden border-b border-slate-100 px-4 pb-3 pt-3.5">
            <div className="h-[3px] w-full absolute inset-x-0 top-0 bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-400" />
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-indigo-200/80 bg-indigo-50 text-indigo-600">
                  <Bell size={15} />
                </span>
                <div>
                  <p className="text-xs font-bold tracking-tight text-slate-950">Alert Center</p>
                  <p className="text-[10px] text-slate-500">
                    {unreadCount > 0
                      ? `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`
                      : "You're all caught up"}
                  </p>
                </div>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1 rounded-full border border-indigo-200/80 bg-indigo-50 px-2.5 py-1 text-[10px] font-semibold text-indigo-700 transition hover:bg-indigo-100"
                >
                  <CheckCheck size={12} /> Mark all read
                </button>
              )}
            </div>

            {canOfferPush && (
              <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2">
                <span className="text-[10px] font-medium text-slate-600">
                  {pushState === "enabled" ? "Browser push alerts active" : "Get live alerts via Firebase"}
                </span>
                {pushState === "enabled" ? (
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    Active
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={pushState === "enabling"}
                    onClick={handleEnablePush}
                    className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-[10px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {pushState === "enabling" ? "Enabling..." : "Enable Push"}
                  </button>
                )}
              </div>
            )}

            {/* Filter Pills */}
            <div className="mt-3 flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setFilter("all")}
                className={`flex-1 rounded-lg py-1 text-[11px] font-semibold transition ${
                  filter === "all"
                    ? "bg-white text-slate-950 shadow-sm"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                All ({items.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter("unread")}
                className={`flex-1 rounded-lg py-1 text-[11px] font-semibold transition ${
                  filter === "unread"
                    ? "bg-white text-slate-950 shadow-sm"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Unread ({unreadCount})
              </button>
            </div>
          </div>

          {/* Alerts List */}
          <div className="max-h-[380px] divide-y divide-slate-100 overflow-y-auto p-1.5">
            {loading ? (
              <div className="flex flex-col items-center justify-center gap-2 py-10">
                <Spinner size="md" tone="indigo" />
                <p className="text-xs font-medium text-slate-500">Fetching latest alerts...</p>
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-400">
                  <Bell size={18} />
                </span>
                <p className="mt-3 text-xs font-semibold text-slate-800">
                  {filter === "unread" ? "No unread alerts" : "No notifications yet"}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {filter === "unread"
                    ? "Every alert has been reviewed."
                    : "Outbid alerts, bids, and approvals will appear here."}
                </p>
              </div>
            ) : (
              visibleItems.map((item) => {
                const style = getNotificationStyle(item.type, item.meta);
                const IconComp = style.icon;
                const inner = (
                  <div
                    onClick={() => {
                      if (!item.isRead) markOneRead(item._id);
                      setOpen(false);
                    }}
                    className={`relative flex items-start gap-3 rounded-2xl px-3 py-3 text-left transition hover:bg-slate-50 ${
                      !item.isRead ? "bg-indigo-50/50" : ""
                    }`}
                  >
                    {!item.isRead && (
                      <span
                        aria-hidden="true"
                        className={`absolute bottom-3 left-1 top-3 w-[3px] rounded-full ${style.dotClass}`}
                      />
                    )}
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${style.iconClass}`}
                    >
                      <IconComp size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold text-slate-950">
                          {item.title}
                        </span>
                        <span className="shrink-0 text-[10px] font-medium text-slate-400">
                          {timeAgo(item.createdAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                        {item.message}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide ${style.badgeClass}`}
                        >
                          {style.badge}
                        </span>
                        {!item.isRead && (
                          <span className="text-[9px] font-semibold text-indigo-600">New</span>
                        )}
                      </div>
                    </div>
                  </div>
                );

                return item.link ? (
                  <Link key={item._id} href={item.link} className="block">
                    {inner}
                  </Link>
                ) : (
                  <button key={item._id} type="button" className="block w-full">
                    {inner}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
