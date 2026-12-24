"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  Briefcase,
  Check,
  CheckCircle2,
  Globe2,
  RefreshCw,
  Rocket,
  Search,
  Send,
  Smartphone,
  Users,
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
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [link, setLink] = useState("/");
  const [audience, setAudience] = useState("all");
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("all");
  const [lastResult, setLastResult] = useState(null);

  async function loadStats(silent = false) {
    if (!silent) setLoading(true);
    try {
      const [subRes, usersRes] = await Promise.all([
        fetch(`${API_URL}/admin/notifications/subscribers`, { credentials: "include" }),
        fetch(`${API_URL}/admin/users`, { credentials: "include" }),
      ]);
      if (subRes.ok) {
        const p = await subRes.json();
        if (p?.data) setStats(p.data);
      }
      if (usersRes.ok) {
        const uPayload = await usersRes.json();
        const activeOnly = (uPayload?.data?.users || []).filter((u) => u.status === "active");
        setUsers(activeOnly);
      }
    } catch (err) {
      toast.error(err.message || "Unable to load push subscriber stats.");
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    loadStats();
  }, []);

  function toggleUserSelection(id) {
    setSelectedUserIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userRoleFilter === "startup" && !["user", "founder", "cofounder"].includes(u.role)) {
        return false;
      }
      if (userRoleFilter === "investor" && u.role !== "investor") {
        return false;
      }
      if (!q) return true;
      return `${u.name || ""} ${u.email || ""} ${u.phone || ""} ${u.company || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [users, userSearch, userRoleFilter]);

  async function handleSendBroadcast(event) {
    event.preventDefault();
    if (!title.trim() || !message.trim()) {
      toast.error("Please enter both a title and a message.");
      return;
    }
    if (audience === "selected" && selectedUserIds.length === 0) {
      toast.warning("Please select at least one user from the list below.");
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
          userIds: audience === "selected" ? selectedUserIds : [],
        }),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Failed to send broadcast");
      setLastResult(p.data);
      toast.success(p.message || "Push notification sent!", {
        title: "Notification Sent",
      });
      setTitle("");
      setMessage("");
      if (audience === "selected") setSelectedUserIds([]);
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
        subtitle="Checking subscribed devices & accounts..."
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
            Send real-time notifications to everyone, startups only, investors only, or specific selected user(s).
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
        className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-400" />
        <div className="space-y-4 p-5 sm:p-6">
          <div>
            <h2 className="text-base font-bold text-slate-950">Send New Notification</h2>
            <p className="text-xs text-slate-500">
              Delivered to users&apos; mobile notification drawer / lock screen AND in-app Alert Center.
            </p>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-700">Target Audience</p>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              {[
                ["all", "All (+ Guests)", Globe2],
                ["startup", "Startups Only", Rocket],
                ["investor", "Investors Only", Briefcase],
                ["selected", "Selected User(s)", Users],
              ].map(([val, label, Icon]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAudience(val)}
                  className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                    audience === val
                      ? "border-slate-950 bg-slate-950 text-white shadow-sm"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300"
                  }`}
                >
                  <Icon size={13} className="shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Searchable Multi-Select User Picker */}
          {audience === "selected" && (
            <div className="overflow-hidden rounded-2xl border border-indigo-200 bg-indigo-50/30 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-900">
                  Pick Recipient(s) ({selectedUserIds.length} selected)
                </p>
                {selectedUserIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedUserIds([])}
                    className="text-[11px] font-semibold text-red-600 hover:underline"
                  >
                    Clear selection
                  </button>
                )}
              </div>

              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name, email, or mobile..."
                    className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs outline-none focus:border-indigo-400"
                  />
                </div>
                <div className="flex gap-1.5">
                  {[
                    ["all", "All"],
                    ["startup", "Startups"],
                    ["investor", "Investors"],
                  ].map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setUserRoleFilter(k)}
                      className={`h-9 rounded-xl px-3 text-[11px] font-semibold transition ${
                        userRoleFilter === k
                          ? "bg-indigo-600 text-white"
                          : "border border-slate-200 bg-white text-slate-600 hover:border-indigo-300"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 max-h-60 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-white">
                {filteredUsers.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-slate-500">
                    No matching accounts found.
                  </p>
                ) : (
                  filteredUsers.map((u) => {
                    const checked = selectedUserIds.includes(u._id);
                    const hasPush = Array.isArray(u.fcmTokens) && u.fcmTokens.length > 0;
                    return (
                      <button
                        key={u._id}
                        type="button"
                        onClick={() => toggleUserSelection(u._id)}
                        className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition hover:bg-slate-50 ${
                          checked ? "bg-indigo-50/70" : ""
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                              checked
                                ? "border-indigo-600 bg-indigo-600 text-white"
                                : "border-slate-300 bg-white"
                            }`}
                          >
                            {checked && <Check size={12} strokeWidth={3} />}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-slate-950">{u.name}</p>
                            <p className="truncate text-[11px] text-slate-500">
                              {u.email || u.phone || "No contact info"}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              u.role === "investor"
                                ? "bg-emerald-50 text-emerald-700"
                                : u.role === "admin"
                                  ? "bg-amber-50 text-amber-800"
                                  : "bg-indigo-50 text-indigo-700"
                            }`}
                          >
                            {u.role === "investor" ? "Investor" : u.role === "admin" ? "Admin" : "Startup"}
                          </span>
                          {hasPush && (
                            <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-800">
                              Push
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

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
            <div
              className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
                (lastResult.push?.sent || 0) > 0
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-amber-200 bg-amber-50 text-amber-900"
              }`}
            >
              <CheckCircle2
                size={16}
                className={`mt-0.5 shrink-0 ${
                  (lastResult.push?.sent || 0) > 0 ? "text-emerald-600" : "text-amber-600"
                }`}
              />
              <div>
                <p className="font-bold">Last Broadcast Delivered</p>
                <p className="mt-0.5">
                  Push sent to <strong>{lastResult.push?.sent || 0}</strong> device(s)
                  {lastResult.push?.failed ? ` (${lastResult.push.failed} failed)` : ""} · In-app alert sent to{" "}
                  <strong>{lastResult.inAppCount || 0}</strong> account(s).
                </p>
                {(lastResult.push?.sent || 0) === 0 && (
                  <p className="mt-1 font-medium text-amber-800">
                    {lastResult.push?.reason === "fcm_not_configured"
                      ? "Reason: Firebase Admin credentials (FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY) are not loaded on the running backend server — restart backend."
                      : lastResult.push?.reason === "no_device_tokens"
                        ? "Reason: This user has not allowed browser push notifications on any device yet (note: Incognito/InPrivate tabs block push tokens). In-app alert was still delivered."
                        : lastResult.push?.lastError
                          ? `FCM error: ${lastResult.push.lastError}`
                          : "Reason: No registered push token found for the selected audience."}
                  </p>
                )}
              </div>
            </div>
          )}

          <button
            disabled={
              sending ||
              !title.trim() ||
              !message.trim() ||
              (audience === "selected" && selectedUserIds.length === 0)
            }
            className="vuronix-gradient-btn inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:opacity-60 sm:w-auto"
          >
            {sending ? (
              <ButtonLoader label="Sending notification..." />
            ) : (
              <>
                <Send size={15} />
                {audience === "selected"
                  ? `Send to ${selectedUserIds.length} Selected User${selectedUserIds.length === 1 ? "" : "s"}`
                  : "Send Push Notification Now"}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
