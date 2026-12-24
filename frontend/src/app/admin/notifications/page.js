"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  Briefcase,
  CheckCircle2,
  Globe2,
  RefreshCw,
  Rocket,
  Send,
  Smartphone,
} from "lucide-react";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";

export default function AdminPushBroadcastPage() {
  const [stats, setStats] = useState({
    fcmConfigured: false,
    totalDevices: 0,
    guestDevices: 0,
    startupDevices: 0,
    investorDevices: 0,
  });
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [link, setLink] = useState("/");
  const [audience, setAudience] = useState("all");
  const [lastResult, setLastResult] = useState(null);

  async function loadStats(silent = false) {
    if (!silent) setLoading(true);
    try {
      const r = await fetch(`${API_URL}/admin/notifications/subscribers`, {
        credentials: "include",
      });
      if (!r.ok) throw new Error("Unable to fetch subscribers");
      const p = await r.json();
      if (p?.data) setStats(p.data);
    } catch (err) {
      toast.error(err.message || "Unable to load push subscriber stats.");
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    loadStats();
  }, []);

  async function handleSendBroadcast(event) {
    event.preventDefault();
    if (!title.trim() || !message.trim()) {
      toast.error("Please enter both a title and a message.");
      return;
    }
    setSending(true);
    setLastResult(null);
    try {
      const r = await fetch(`${API_URL}/admin/notifications/broadcast`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: title.trim(),
          message: message.trim(),
          link: link.trim() || "/",
          audience,
        }),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Failed to send broadcast");
      setLastResult(p.data);
      toast.success(p.message || "Push notification broadcast sent!", {
        title: "Broadcast Sent",
      });
      setTitle("");
      setMessage("");
      await loadStats(true);
    } catch (err) {
      toast.error(err.message || "Broadcast failed.");
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return (
      <PageLoader
        title="Loading Push Broadcast"
        subtitle="Checking subscribed devices & Firebase status..."
        fullScreen={false}
      />
    );
  }

  return (
    <div className="space-y-6 p-4 sm:p-5 md:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            <Bell size={13} /> Firebase Push &amp; Live Alerts
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 md:text-3xl">
            Push Notification Broadcast
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Send real-time notifications straight to users&apos; mobile notification shade &amp; desktop — even when they are not on the website.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadStats()}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
        >
          <RefreshCw size={14} /> Refresh
        </button>
      </header>

      {/* Subscriber KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">Subscribed Devices</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Smartphone size={16} />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold text-slate-950 tabular-nums">{stats.totalDevices}</p>
          <p className={`mt-0.5 text-[11px] font-semibold ${stats.fcmConfigured ? "text-emerald-700" : "text-red-600"}`}>
            {stats.fcmConfigured ? "Firebase FCM Ready ✓" : "FCM Keys Missing"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">Visitors / Guests</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
              <Globe2 size={16} />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold text-slate-950 tabular-nums">{stats.guestDevices}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">Allowed without login</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">Startup Devices</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Rocket size={16} />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold text-slate-950 tabular-nums">{stats.startupDevices}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">Logged-in startups</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">Investor Devices</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Briefcase size={16} />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold text-slate-950 tabular-nums">{stats.investorDevices}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">Logged-in investors</p>
        </div>
      </div>

      {/* Broadcast Composer */}
      <form
        onSubmit={handleSendBroadcast}
        className="max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-400" />
        <div className="space-y-4 p-5 sm:p-6">
          <div>
            <h2 className="text-base font-bold text-slate-950">Send New Notification</h2>
            <p className="text-xs text-slate-500">
              Appears in the user&apos;s mobile notification drawer / lock screen AND in their website Alert Center.
            </p>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-700">Target Audience</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {[
                ["all", "Everyone (All + Guests)"],
                ["startup", "Startups Only"],
                ["investor", "Investors Only"],
              ].map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAudience(val)}
                  className={`h-10 rounded-xl border px-3 text-xs font-semibold transition ${
                    audience === val
                      ? "border-slate-950 bg-slate-950 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Notification Title <span className="text-red-500">*</span>
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., New Verified Pre-Seed Startup Live!"
              className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Notification Message <span className="text-red-500">*</span>
            </label>
            <textarea
              required
              rows="3"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write the message users will see in their mobile notification bar..."
              className="w-full rounded-xl border border-slate-200 p-3.5 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Open Link When Tapped <span className="font-normal text-slate-400">(e.g., /startups, /pricing)</span>
            </label>
            <input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="/"
              className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          {lastResult && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" />
              <div>
                <p className="font-bold">Last Broadcast Delivered</p>
                <p className="mt-0.5">
                  Push sent to <strong>{lastResult.push?.sent || 0}</strong> device(s)
                  {lastResult.push?.failed ? ` (${lastResult.push.failed} failed)` : ""} · In-app alert sent to{" "}
                  <strong>{lastResult.inAppCount || 0}</strong> registered account(s).
                </p>
              </div>
            </div>
          )}

          <button
            disabled={sending || !title.trim() || !message.trim()}
            className="vuronix-gradient-btn inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:opacity-60 sm:w-auto"
          >
            {sending ? (
              <ButtonLoader label="Sending broadcast..." />
            ) : (
              <>
                <Send size={15} /> Send Push Notification Now
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
