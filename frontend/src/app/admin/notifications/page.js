"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Globe2,
  KeyRound,
  Mail,
  MessageCircle,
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

const ZOHO_ENV_SNIPPET = `# Zoho ZeptoMail (Email Notifications)
ZOHO_EMAIL_API_KEY=your_zeptomail_send_mail_token
ZOHO_EMAIL_FROM=notifications@yourdomain.com
ZOHO_EMAIL_FROM_NAME=Investor Ally
# Optional (defaults to India region):
# ZOHO_EMAIL_API_URL=https://cpaas.zoho.in/v1.1/email

# Zoho WhatsApp Business (WhatsApp Notifications)
ZOHO_WHATSAPP_API_URL=your_zoho_whatsapp_endpoint_url
ZOHO_WHATSAPP_API_KEY=your_zoho_whatsapp_api_token
ZOHO_WHATSAPP_FROM=91XXXXXXXXXX
# Optional:
# ZOHO_WHATSAPP_TEMPLATE_NAME=your_approved_template_name
# ZOHO_WHATSAPP_AUTH_HEADER=Authorization
# ZOHO_WHATSAPP_AUTH_PREFIX=Zoho-oauthtoken`;

export default function AdminPushBroadcastPage() {
  const [stats, setStats] = useState({
    fcmConfigured: false,
    zohoEmailConfigured: false,
    zohoWhatsappConfigured: false,
    totalDevices: 0,
    guestDevices: 0,
    startupDevices: 0,
    investorDevices: 0,
    emailAccountsCount: 0,
    startupEmailCount: 0,
    investorEmailCount: 0,
  });
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [link, setLink] = useState("/");
  const [audience, setAudience] = useState("all");
  const [extraEmails, setExtraEmails] = useState("");
  const [channels, setChannels] = useState({
    push: true,
    email: true,
    whatsapp: false,
  });
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("all");
  const [lastResult, setLastResult] = useState(null);
  const [showZohoChecklist, setShowZohoChecklist] = useState(true);
  const [copiedEnv, setCopiedEnv] = useState(false);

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

  function toggleChannel(key) {
    setChannels((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function handleCopyZohoEnv() {
    try {
      await navigator.clipboard.writeText(ZOHO_ENV_SNIPPET);
      setCopiedEnv(true);
      toast.success("Zoho .env keys copied to clipboard.");
      setTimeout(() => setCopiedEnv(false), 2000);
    } catch {
      toast.error("Could not copy automatically. Please select and copy manually.");
    }
  }

  const anyChannelEnabled = channels.push || channels.email || channels.whatsapp;
  const zohoAllReady = stats.zohoEmailConfigured && stats.zohoWhatsappConfigured;

  const extraEmailsList = extraEmails
    .split(/[\s,;]+/)
    .map((e) => e.trim())
    .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));

  async function handleSendBroadcast(event) {
    event.preventDefault();
    if (!title.trim() || !message.trim()) {
      toast.error("Please enter both a title and a message.");
      return;
    }
    if (!anyChannelEnabled) {
      toast.warning("Please enable at least one delivery channel.");
      return;
    }
    if (audience === "selected" && selectedUserIds.length === 0 && extraEmailsList.length === 0) {
      toast.warning("Please select at least one user or enter an email address below.");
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
          extraEmails: channels.email ? extraEmailsList : [],
          channels,
        }),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Failed to send broadcast");
      setLastResult({ ...p.data, requestedChannels: { ...channels } });
      toast.success(p.message || "Notification sent!", {
        title: "Notification Sent",
      });
      setTitle("");
      setMessage("");
      setExtraEmails("");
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
            <Bell size={13} /> Firebase Push · Zoho Email &amp; WhatsApp
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 md:text-3xl">
            Notification Broadcast
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Send real-time alerts via Firebase Push &amp; In-App, with optional Zoho Email and WhatsApp delivery.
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
              Your existing Firebase Push &amp; In-App Alert Center stay active by default. Add Zoho Email or WhatsApp per broadcast.
            </p>
          </div>

          {/* Delivery Channels */}
          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-700">Delivery Channels</p>
              <span className="text-[11px] text-slate-400">
                Select one or more channels
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {[
                {
                  key: "push",
                  label: "In-App + Push",
                  sub: "Firebase FCM & live bell",
                  Icon: Bell,
                  ready: stats.fcmConfigured,
                  readyText: "Ready",
                  pendingText: "Keys Missing",
                  activeRing: "border-indigo-500 bg-indigo-50/70",
                  iconBg: "bg-indigo-100 text-indigo-700",
                },
                {
                  key: "email",
                  label: "Email (Zoho)",
                  sub: `${stats.emailAccountsCount || 0} account(s) with email`,
                  Icon: Mail,
                  ready: stats.zohoEmailConfigured,
                  readyText: "Ready",
                  pendingText: "Add Keys Later",
                  activeRing: "border-sky-500 bg-sky-50/70",
                  iconBg: "bg-sky-100 text-sky-700",
                },
                {
                  key: "whatsapp",
                  label: "WhatsApp (Zoho)",
                  sub: "Zoho Business API",
                  Icon: MessageCircle,
                  ready: stats.zohoWhatsappConfigured,
                  readyText: "Ready",
                  pendingText: "Add Keys Later",
                  activeRing: "border-emerald-500 bg-emerald-50/70",
                  iconBg: "bg-emerald-100 text-emerald-700",
                },
              ].map((ch) => {
                const enabled = channels[ch.key];
                const Icon = ch.Icon;
                return (
                  <button
                    key={ch.key}
                    type="button"
                    onClick={() => toggleChannel(ch.key)}
                    aria-pressed={enabled}
                    className={`flex items-start justify-between gap-2.5 rounded-xl border p-3 text-left transition ${
                      enabled
                        ? `${ch.activeRing} shadow-xs`
                        : "border-slate-200 bg-slate-50/60 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          enabled ? ch.iconBg : "bg-slate-200/70 text-slate-500"
                        }`}
                      >
                        <Icon size={15} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold text-slate-900">{ch.label}</span>
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                              ch.ready
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {ch.ready ? ch.readyText : ch.pendingText}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">{ch.sub}</p>
                      </div>
                    </div>
                    <span
                      className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                        enabled
                          ? "border-slate-950 bg-slate-950 text-white"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {enabled && <Check size={12} strokeWidth={3} />}
                    </span>
                  </button>
                );
              })}
            </div>
            {((channels.email && !stats.zohoEmailConfigured) ||
              (channels.whatsapp && !stats.zohoWhatsappConfigured)) && (
              <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900">
                Selected Zoho channel(s) don&apos;t have API keys in <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[10px]">backend/.env</code> yet — they will be safely skipped without affecting Push / In-App delivery.
              </p>
            )}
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

          {channels.email && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Additional Email Address(es){" "}
                <span className="font-normal text-slate-400">
                  (Optional — comma separated, sent alongside matching accounts)
                </span>
              </label>
              <input
                value={extraEmails}
                onChange={(e) => setExtraEmails(e.target.value)}
                placeholder="e.g., partner@domain.com, team@domain.com"
                className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-sky-500"
              />
              {extraEmailsList.length > 0 && (
                <p className="mt-1 text-[11px] font-medium text-sky-700">
                  {extraEmailsList.length} extra email{extraEmailsList.length === 1 ? "" : "s"} will also receive this broadcast.
                </p>
              )}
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

          {lastResult && (() => {
            const reqCh = lastResult.requestedChannels || { push: true, email: false, whatsapp: false };
            const totalDelivered =
              (lastResult.push?.sent || 0) +
              (lastResult.inAppCount || 0) +
              (lastResult.email?.sent || 0) +
              (lastResult.whatsapp?.sent || 0);
            const hasSuccess = totalDelivered > 0;
            return (
              <div
                className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
                  hasSuccess
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                }`}
              >
                <CheckCircle2
                  size={16}
                  className={`mt-0.5 shrink-0 ${
                    hasSuccess ? "text-emerald-600" : "text-amber-600"
                  }`}
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-bold">Last Broadcast Summary</p>
                  <div className="flex flex-wrap gap-x-3 gap-y-1">
                    {reqCh.push && (
                      <span>
                        Push: <strong>{lastResult.push?.sent || 0}</strong> device(s)
                        {lastResult.push?.failed ? ` (${lastResult.push.failed} failed)` : ""}
                        {" · "}In-app: <strong>{lastResult.inAppCount || 0}</strong> account(s)
                      </span>
                    )}
                    {reqCh.email && (
                      <span>
                        Email (Zoho):{" "}
                        {lastResult.email?.skipped ? (
                          <strong className="text-amber-800">
                            skipped ({lastResult.email.reason === "zoho_email_not_configured" ? "keys not added" : lastResult.email.reason})
                          </strong>
                        ) : (
                          <>
                            <strong>{lastResult.email?.sent || 0}</strong> sent
                            {lastResult.email?.failed ? ` (${lastResult.email.failed} failed)` : ""}
                          </>
                        )}
                      </span>
                    )}
                    {reqCh.whatsapp && (
                      <span>
                        WhatsApp (Zoho):{" "}
                        {lastResult.whatsapp?.skipped ? (
                          <strong className="text-amber-800">
                            skipped ({lastResult.whatsapp.reason === "zoho_whatsapp_not_configured" ? "keys not added" : lastResult.whatsapp.reason})
                          </strong>
                        ) : (
                          <>
                            <strong>{lastResult.whatsapp?.sent || 0}</strong> sent
                            {lastResult.whatsapp?.failed ? ` (${lastResult.whatsapp.failed} failed)` : ""}
                          </>
                        )}
                      </span>
                    )}
                  </div>

                  {reqCh.push && (lastResult.push?.sent || 0) === 0 && (
                    <p className="font-medium text-amber-800">
                      {lastResult.push?.reason === "fcm_not_configured"
                        ? "Push note: Firebase Admin credentials (FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY) are not loaded on the running backend server — restart backend."
                        : lastResult.push?.reason === "no_device_tokens"
                          ? "Push note: Selected audience has not allowed browser push notifications yet (Incognito/InPrivate tabs block push tokens). In-app alert was still delivered."
                          : lastResult.push?.lastError
                            ? `FCM error: ${lastResult.push.lastError}`
                            : "Push note: No registered push token found for the selected audience."}
                    </p>
                  )}
                  {reqCh.email && lastResult.email?.lastError && (
                    <p className="font-medium text-amber-800">Zoho Email error: {lastResult.email.lastError}</p>
                  )}
                  {reqCh.whatsapp && lastResult.whatsapp?.lastError && (
                    <p className="font-medium text-amber-800">Zoho WhatsApp error: {lastResult.whatsapp.lastError}</p>
                  )}
                </div>
              </div>
            );
          })()}

          <button
            disabled={
              sending ||
              !anyChannelEnabled ||
              !title.trim() ||
              !message.trim() ||
              (audience === "selected" && selectedUserIds.length === 0 && extraEmailsList.length === 0)
            }
            className="vuronix-gradient-btn inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:opacity-60 sm:w-auto"
          >
            {sending ? (
              <ButtonLoader label="Sending notification..." />
            ) : (
              <>
                <Send size={15} />
                {audience === "selected"
                  ? extraEmailsList.length > 0 && selectedUserIds.length === 0
                    ? `Send to ${extraEmailsList.length} Email${extraEmailsList.length === 1 ? "" : "s"}`
                    : `Send to ${selectedUserIds.length} Selected User${selectedUserIds.length === 1 ? "" : "s"}`
                  : "Send Notification Now"}
              </>
            )}
          </button>
        </div>
      </form>

      {/* Compact Zoho Setup Keys Checklist */}
      <section className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <button
          type="button"
          onClick={() => setShowZohoChecklist((prev) => !prev)}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition hover:bg-slate-50 sm:px-6"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <KeyRound size={16} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-slate-950">Zoho Email &amp; WhatsApp Setup Keys</h3>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    zohoAllReady
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {zohoAllReady ? "Both Connected" : "Ready for Keys"}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Drop these keys into <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">backend/.env</code> after purchasing Zoho services, then restart the backend.
              </p>
            </div>
          </div>
          {showZohoChecklist ? (
            <ChevronUp size={16} className="shrink-0 text-slate-400" />
          ) : (
            <ChevronDown size={16} className="shrink-0 text-slate-400" />
          )}
        </button>

        {showZohoChecklist && (
          <div className="space-y-4 border-t border-slate-100 px-5 py-4 sm:px-6">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <Mail size={13} className="text-sky-600" /> Zoho ZeptoMail (Email)
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      stats.zohoEmailConfigured
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {stats.zohoEmailConfigured ? "Configured" : "Not Added"}
                  </span>
                </div>
                <ul className="mt-2 space-y-1 text-[11px] text-slate-600">
                  <li>
                    <code className="font-mono font-semibold text-slate-800">ZOHO_EMAIL_API_KEY</code> (required)
                  </li>
                  <li>
                    <code className="font-mono font-semibold text-slate-800">ZOHO_EMAIL_FROM</code> (required, verified sender)
                  </li>
                  <li>
                    <code className="font-mono text-slate-700">ZOHO_EMAIL_FROM_NAME</code> (optional, defaults to Investor Ally)
                  </li>
                  <li>
                    <code className="font-mono text-slate-700">ZOHO_EMAIL_API_URL</code> (optional, defaults to cpaas.zoho.in)
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <MessageCircle size={13} className="text-emerald-600" /> Zoho WhatsApp Business
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      stats.zohoWhatsappConfigured
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {stats.zohoWhatsappConfigured ? "Configured" : "Not Added"}
                  </span>
                </div>
                <ul className="mt-2 space-y-1 text-[11px] text-slate-600">
                  <li>
                    <code className="font-mono font-semibold text-slate-800">ZOHO_WHATSAPP_API_URL</code> (required)
                  </li>
                  <li>
                    <code className="font-mono font-semibold text-slate-800">ZOHO_WHATSAPP_API_KEY</code> (required)
                  </li>
                  <li>
                    <code className="font-mono text-slate-700">ZOHO_WHATSAPP_FROM</code>,{" "}
                    <code className="font-mono text-slate-700">ZOHO_WHATSAPP_TEMPLATE_NAME</code> (optional)
                  </li>
                  <li>
                    <code className="font-mono text-slate-700">ZOHO_WHATSAPP_AUTH_HEADER</code>,{" "}
                    <code className="font-mono text-slate-700">ZOHO_WHATSAPP_AUTH_PREFIX</code> (optional)
                  </li>
                </ul>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-3.5">
              <button
                type="button"
                onClick={handleCopyZohoEnv}
                className="absolute right-2.5 top-2.5 inline-flex h-7 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 text-[11px] font-semibold text-slate-200 transition hover:bg-slate-700"
              >
                {copiedEnv ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                {copiedEnv ? "Copied" : "Copy"}
              </button>
              <pre className="overflow-x-auto pr-16 font-mono text-[11px] leading-relaxed text-slate-200">
                {ZOHO_ENV_SNIPPET}
              </pre>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
