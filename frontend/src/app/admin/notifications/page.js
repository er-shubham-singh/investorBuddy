"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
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

const AUDIENCE_CATEGORIES = [
  { id: "all", label: "All (+ Guests)" },
  { id: "startup", label: "Startups" },
  { id: "investor", label: "Investors" },
  { id: "founder", label: "Founders" },
  { id: "cofounder", label: "Co-Founders" },
  { id: "consultant", label: "Consultants" },
  { id: "client", label: "Clients" },
];

const ROLE_LABELS = {
  user: "Startup",
  investor: "Investor",
  founder: "Founder",
  cofounder: "Co-Founder",
  consultant: "Consultant",
  client: "Client",
  admin: "Admin",
};

const ROLE_BADGE_STYLES = {
  investor: "bg-emerald-50 text-emerald-800 border-emerald-200",
  founder: "bg-[#eef3e8] text-[#0a2e24] border-[#cfe0c9]",
  cofounder: "bg-teal-50 text-teal-800 border-teal-200",
  consultant: "bg-sky-50 text-sky-800 border-sky-200",
  client: "bg-violet-50 text-violet-800 border-violet-200",
  admin: "bg-amber-50 text-amber-800 border-amber-200",
  user: "bg-slate-100 text-slate-700 border-slate-200",
};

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
    roleCounts: {
      all: 0,
      startup: 0,
      investor: 0,
      founder: 0,
      cofounder: 0,
      consultant: 0,
      client: 0,
    },
  });

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [sending, setSending] = useState(false);

  // Step 1 & Step 2: Category + Selection
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectionMode, setSelectionMode] = useState("all"); // "manual" | "all"
  const [selectedMap, setSelectedMap] = useState({}); // { [userId]: user }
  const [userSearch, setUserSearch] = useState("");
  const [pushReadyOnly, setPushReadyOnly] = useState(false);

  // Step 3: Channels & Composer
  const [channels, setChannels] = useState({
    push: true,
    email: true,
    whatsapp: false,
  });
  const [extraEmails, setExtraEmails] = useState("");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [link, setLink] = useState("/");

  // Report & Zoho checklist
  const [lastResult, setLastResult] = useState(null);
  const [showZohoChecklist, setShowZohoChecklist] = useState(false);
  const [copiedEnv, setCopiedEnv] = useState(false);

  async function loadStats(silent = false) {
    if (!silent) setLoading(true);
    try {
      const subRes = await fetch(`${API_URL}/admin/notifications/subscribers`, {
        credentials: "include",
      });
      if (subRes.ok) {
        const p = await subRes.json();
        if (p?.data) {
          setStats((prev) => ({
            ...prev,
            ...p.data,
            roleCounts: p.data.roleCounts || prev.roleCounts,
          }));
        }
      }
    } catch (err) {
      toast.error(err.message || "Unable to load push subscriber stats.");
    } finally {
      if (!silent) setLoading(false);
    }
  }

  async function loadRecipients(cat = selectedCategory, q = userSearch) {
    setLoadingUsers(true);
    try {
      const params = new URLSearchParams();
      if (cat && cat !== "all") params.set("role", cat);
      if (q && q.trim()) params.set("search", q.trim());
      const qs = params.toString();
      const res = await fetch(`${API_URL}/admin/users${qs ? `?${qs}` : ""}`, {
        credentials: "include",
      });
      if (res.ok) {
        const uPayload = await res.json();
        const activeOnly = (uPayload?.data?.users || []).filter((u) => u.status === "active");
        setUsers(activeOnly);
      }
    } catch (err) {
      toast.error(err.message || "Unable to load recipients.");
    } finally {
      setLoadingUsers(false);
    }
  }

  useEffect(() => {
    Promise.all([loadStats(), loadRecipients("all", "")]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (pushReadyOnly && !(Array.isArray(u.fcmTokens) && u.fcmTokens.length > 0)) {
        return false;
      }
      if (!q) return true;
      return `${u.name || ""} ${u.email || ""} ${u.phone || ""} ${u.whatsappNumber || ""} ${u.company || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [users, userSearch, pushReadyOnly]);

  const selectedList = useMemo(() => Object.values(selectedMap), [selectedMap]);
  const selectedCount = selectedList.length;

  const activeCategoryObj = useMemo(
    () => AUDIENCE_CATEGORIES.find((c) => c.id === selectedCategory) || AUDIENCE_CATEGORIES[0],
    [selectedCategory],
  );

  const activeCategoryTotal = Number(
    stats.roleCounts?.[selectedCategory] || filteredUsers.length || 0,
  );

  const allVisibleSelected =
    filteredUsers.length > 0 && filteredUsers.every((u) => Boolean(selectedMap[u._id]));

  const anyChannelEnabled = channels.push || channels.email || channels.whatsapp;
  const zohoAllReady = stats.zohoEmailConfigured && stats.zohoWhatsappConfigured;

  const extraEmailsList = useMemo(
    () =>
      extraEmails
        .split(/[\s,;]+/)
        .map((e) => e.trim())
        .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)),
    [extraEmails],
  );

  function toggleRecipient(u) {
    setSelectedMap((prev) => {
      const next = { ...prev };
      if (next[u._id]) delete next[u._id];
      else next[u._id] = u;
      return next;
    });
  }

  function selectAllVisible() {
    setSelectedMap((prev) => {
      const next = { ...prev };
      for (const u of filteredUsers) {
        next[u._id] = u;
      }
      return next;
    });
  }

  function clearAllVisible() {
    setSelectedMap((prev) => {
      const next = { ...prev };
      for (const u of filteredUsers) {
        delete next[u._id];
      }
      return next;
    });
  }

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

  async function handleSendBroadcast({ sendToCategory = false } = {}) {
    const effectiveSendAll = sendToCategory || selectionMode === "all";
    if (!title.trim() || !message.trim()) {
      toast.error("Please enter both a Notification Title and Message.");
      return;
    }
    if (!anyChannelEnabled) {
      toast.warning("Please enable at least one delivery channel.");
      return;
    }
    if (!effectiveSendAll && selectedCount === 0 && extraEmailsList.length === 0) {
      toast.error("Select at least one recipient using checkboxes (or switch to Select All).");
      return;
    }

    if (effectiveSendAll) {
      const channelNames = [
        channels.push ? "Push & In-App" : null,
        channels.email ? "Email (Zoho)" : null,
        channels.whatsapp ? "WhatsApp (Zoho)" : null,
      ]
        .filter(Boolean)
        .join(", ");
      const guestNote =
        selectedCategory === "all" && channels.push
          ? `\nIncludes ${stats.guestDevices} guest browser device(s).`
          : "";
      const ok = window.confirm(
        `Send this broadcast to ALL ${activeCategoryTotal.toLocaleString("en-IN")} active account(s) in "${activeCategoryObj.label}" via ${channelNames}?${guestNote}`,
      );
      if (!ok) return;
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
          audience: effectiveSendAll ? selectedCategory : "selected",
          userIds: effectiveSendAll ? [] : Object.keys(selectedMap),
          extraEmails: channels.email ? extraEmailsList : [],
          channels,
        }),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Failed to send broadcast");
      setLastResult({
        ...p.data,
        title: title.trim(),
        categoryLabel: effectiveSendAll
          ? activeCategoryObj.label
          : `${selectedCount} selected account(s)`,
        requestedChannels: { ...channels },
      });
      toast.success(p.message || "Notification sent!", {
        title: "Broadcast Sent",
      });
      setTitle("");
      setMessage("");
      setExtraEmails("");
      if (!effectiveSendAll) setSelectedMap({});
      await loadStats(true);
    } catch (err) {
      toast.error(err.message || "Broadcast failed.");
    } finally {
      setSending(false);
    }
  }

  const sampleRecipientName = selectedList[0]?.name || filteredUsers[0]?.name || "Founder";
  const previewTitle = title.trim() || "New Verified Pre-Seed Startup Live!";
  const previewMessage =
    message.trim() ||
    "Explore the latest vetted opportunities, updates, and live events on Investor Ally.";
  const previewLink = link.trim() || "/";

  if (loading) {
    return (
      <PageLoader
        title="Loading Push Broadcast"
        subtitle="Checking subscribed devices, categories & accounts..."
        fullScreen={false}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1d5744]">
            <Bell size={13} /> Firebase Push · Zoho Email &amp; WhatsApp
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
            Notification Broadcast Studio
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Choose an audience category or tick individual checkboxes, select delivery channels, preview the live alert, and review sent/failed counts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold ${
              stats.fcmConfigured
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            {stats.fcmConfigured ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
            {stats.fcmConfigured ? "FCM Push Ready" : "FCM Missing"}
          </span>
          <span
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold ${
              stats.zohoEmailConfigured
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            {stats.zohoEmailConfigured ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
            {stats.zohoEmailConfigured ? "Zoho Ready" : "Zoho Pending"}
          </span>
          <button
            type="button"
            onClick={() => {
              loadStats(true);
              loadRecipients(selectedCategory, userSearch);
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-950"
            title="Refresh stats & recipients"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold text-slate-500">Subscribed Devices</p>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#eef3e8] text-[#0a2e24]">
              <Smartphone size={14} />
            </span>
          </div>
          <p className="mt-1.5 text-2xl font-bold text-[#0a2e24] tabular-nums">
            {stats.totalDevices.toLocaleString("en-IN")}
          </p>
          <p className={`text-[10px] font-semibold ${stats.fcmConfigured ? "text-emerald-700" : "text-rose-600"}`}>
            {stats.fcmConfigured ? "Firebase FCM Ready ✓" : "FCM Keys Missing"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold text-slate-500">Visitors / Guests</p>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
              <Globe2 size={14} />
            </span>
          </div>
          <p className="mt-1.5 text-2xl font-bold text-slate-950 tabular-nums">
            {stats.guestDevices.toLocaleString("en-IN")}
          </p>
          <p className="text-[10px] text-slate-400">Allowed without login</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold text-slate-500">Startup Devices</p>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#eef3e8] text-[#1d5744]">
              <Rocket size={14} />
            </span>
          </div>
          <p className="mt-1.5 text-2xl font-bold text-slate-950 tabular-nums">
            {stats.startupDevices.toLocaleString("en-IN")}
          </p>
          <p className="text-[10px] text-slate-400">
            {stats.startupEmailCount.toLocaleString("en-IN")} email account(s)
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold text-slate-500">Investor Devices</p>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <Briefcase size={14} />
            </span>
          </div>
          <p className="mt-1.5 text-2xl font-bold text-slate-950 tabular-nums">
            {stats.investorDevices.toLocaleString("en-IN")}
          </p>
          <p className="text-[10px] text-slate-400">
            {stats.investorEmailCount.toLocaleString("en-IN")} email account(s)
          </p>
        </div>
      </div>

      {/* Broadcast Delivery Report Banner */}
      {lastResult && (() => {
        const reqCh = lastResult.requestedChannels || { push: true, email: false, whatsapp: false };
        return (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-[#0a2e24]">
                  Send Report — {lastResult.title || "Broadcast Notification"}
                </h2>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                  Completed
                </span>
                {lastResult.categoryLabel && (
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                    {lastResult.categoryLabel}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLastResult(null)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900"
              >
                Dismiss
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg bg-white p-3 text-xs">
                <p className="text-slate-500">Total Targeted</p>
                <p className="mt-0.5 text-lg font-bold text-slate-950 tabular-nums">
                  {Number(lastResult.targetedCount ?? lastResult.inAppCount ?? 0).toLocaleString("en-IN")}
                </p>
              </div>
              <div className="rounded-lg bg-white p-3 text-xs">
                <p className="text-[#0a2e24]">Push / In-App</p>
                <p className="mt-0.5 text-lg font-bold text-[#0a2e24] tabular-nums">
                  {reqCh.push ? (
                    <>
                      {Number(lastResult.push?.sent || 0).toLocaleString("en-IN")}{" "}
                      <span className="text-[11px] font-semibold text-slate-500">
                        push · {Number(lastResult.inAppCount || 0).toLocaleString("en-IN")} in-app
                      </span>
                    </>
                  ) : (
                    <span className="text-xs font-semibold text-slate-400">Off</span>
                  )}
                </p>
              </div>
              <div className="rounded-lg bg-white p-3 text-xs">
                <p className="text-emerald-700">Email (Zoho)</p>
                <p className="mt-0.5 text-lg font-bold text-emerald-700 tabular-nums">
                  {!reqCh.email ? (
                    <span className="text-xs font-semibold text-slate-400">Off</span>
                  ) : lastResult.email?.skipped ? (
                    <span className="text-xs font-semibold text-amber-700">Skipped</span>
                  ) : (
                    <>
                      {Number(lastResult.email?.sent || 0).toLocaleString("en-IN")}{" "}
                      <span className="text-[11px] font-semibold text-rose-600">
                        {lastResult.email?.failed ? `(${lastResult.email.failed} failed)` : "sent"}
                      </span>
                    </>
                  )}
                </p>
              </div>
              <div className="rounded-lg bg-white p-3 text-xs">
                <p className="text-amber-700">WhatsApp (Zoho)</p>
                <p className="mt-0.5 text-lg font-bold text-amber-700 tabular-nums">
                  {!reqCh.whatsapp ? (
                    <span className="text-xs font-semibold text-slate-400">Off</span>
                  ) : lastResult.whatsapp?.skipped ? (
                    <span className="text-xs font-semibold text-amber-700">Skipped</span>
                  ) : (
                    <>
                      {Number(lastResult.whatsapp?.sent || 0).toLocaleString("en-IN")}{" "}
                      <span className="text-[11px] font-semibold text-rose-600">
                        {lastResult.whatsapp?.failed ? `(${lastResult.whatsapp.failed} failed)` : "sent"}
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>

            {((reqCh.push && (lastResult.push?.sent || 0) === 0) ||
              (reqCh.email && (lastResult.email?.lastError || lastResult.email?.skipped)) ||
              (reqCh.whatsapp && (lastResult.whatsapp?.lastError || lastResult.whatsapp?.skipped))) && (
              <div className="mt-3 space-y-1 rounded-lg border border-amber-200 bg-white px-3 py-2.5 text-[11px] text-amber-900">
                {reqCh.push && (lastResult.push?.sent || 0) === 0 && (
                  <p>
                    <strong>Push note:</strong>{" "}
                    {lastResult.push?.reason === "fcm_not_configured"
                      ? "Firebase Admin credentials are missing on the running backend server."
                      : lastResult.push?.reason === "no_device_tokens"
                        ? "Selected audience has not enabled browser push notifications yet. In-app alerts were still delivered."
                        : lastResult.push?.lastError || "No registered push token found for this audience."}
                  </p>
                )}
                {reqCh.email && lastResult.email?.skipped && (
                  <p>
                    <strong>Email note:</strong> Skipped (
                    {lastResult.email.reason === "zoho_email_not_configured"
                      ? "Zoho Email keys not added in backend/.env"
                      : lastResult.email.reason}
                    ).
                  </p>
                )}
                {reqCh.email && lastResult.email?.lastError && (
                  <p className="text-rose-700">
                    <strong>Zoho Email error:</strong> {lastResult.email.lastError}
                  </p>
                )}
                {reqCh.whatsapp && lastResult.whatsapp?.skipped && (
                  <p>
                    <strong>WhatsApp note:</strong> Skipped (
                    {lastResult.whatsapp.reason === "zoho_whatsapp_not_configured"
                      ? "Zoho WhatsApp keys not added in backend/.env"
                      : lastResult.whatsapp.reason}
                    ).
                  </p>
                )}
                {reqCh.whatsapp && lastResult.whatsapp?.lastError && (
                  <p className="text-rose-700">
                    <strong>Zoho WhatsApp error:</strong> {lastResult.whatsapp.lastError}
                  </p>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* 1. CHOOSE CATEGORY / AUDIENCE */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
          1. Choose Audience Category
        </p>
        <div className="flex flex-wrap gap-2">
          {AUDIENCE_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            const count = Number(stats.roleCounts?.[cat.id] || 0);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.id);
                  loadRecipients(cat.id, userSearch);
                }}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition ${
                  active
                    ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#1d5744]"
                }`}
              >
                <span>{cat.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                    active ? "bg-white/20 text-white" : "bg-white text-slate-600"
                  }`}
                >
                  {count.toLocaleString("en-IN")}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. SELECT RECIPIENTS TABLE */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-bold text-slate-950">
              2. Select Recipients — {activeCategoryObj.label} ({activeCategoryTotal.toLocaleString("en-IN")})
            </h2>
            <p className="text-[11px] text-slate-500">
              Choose <strong>Select All</strong> to broadcast to the entire category
              {selectedCategory === "all" ? ` + ${stats.guestDevices} guest device(s)` : ""}, or{" "}
              <strong>Manual Select</strong> to tick specific accounts below.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex h-9 rounded-lg border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setSelectionMode("manual")}
                className={`rounded-md px-3 text-[11px] font-bold transition ${
                  selectionMode === "manual"
                    ? "bg-[#0a2e24] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-950"
                }`}
              >
                Manual Select
              </button>
              <button
                type="button"
                onClick={() => setSelectionMode("all")}
                className={`rounded-md px-3 text-[11px] font-bold transition ${
                  selectionMode === "all"
                    ? "bg-[#0a2e24] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-950"
                }`}
              >
                Select All ({activeCategoryTotal.toLocaleString("en-IN")})
              </button>
            </div>

            {selectionMode === "manual" && selectedCount > 0 && (
              <button
                type="button"
                onClick={() => setSelectedMap({})}
                className="text-[11px] font-semibold text-rose-600 hover:underline"
              >
                Clear ({selectedCount})
              </button>
            )}
          </div>
        </div>

        {selectionMode === "all" && (
          <div className="border-b border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs text-emerald-950">
            <p className="font-bold">
              All {activeCategoryTotal.toLocaleString("en-IN")} active account(s) in {activeCategoryObj.label} selected
              {selectedCategory === "all" ? ` (plus ${stats.guestDevices} guest push device(s))` : ""}
            </p>
            <p className="mt-0.5 text-[11px] text-emerald-800">
              Click any row checkbox to switch to Manual Select and pick individuals instead.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/70 p-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadRecipients(selectedCategory, userSearch);
            }}
            className="flex min-w-[200px] flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5"
          >
            <Search size={13} className="text-slate-400" />
            <input
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search name, email, mobile, or company..."
              className="h-9 min-w-0 flex-1 bg-transparent text-xs outline-none"
            />
            <button type="submit" className="text-xs font-bold text-[#1d5744]">
              Search
            </button>
          </form>

          <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={pushReadyOnly}
              onChange={(e) => setPushReadyOnly(e.target.checked)}
            />
            Push ready only
          </label>

          <button
            type="button"
            onClick={() => {
              if (selectionMode === "all") {
                setSelectionMode("manual");
              } else if (allVisibleSelected) {
                clearAllVisible();
              } else {
                selectAllVisible();
              }
            }}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:border-[#1d5744]"
          >
            {selectionMode === "all"
              ? "Switch to Manual"
              : allVisibleSelected
                ? "Unselect Shown"
                : "Select Shown"}
          </button>
        </div>

        <div className="max-h-[420px] overflow-auto">
          {loadingUsers ? (
            <p className="py-12 text-center text-xs text-slate-500">Loading accounts...</p>
          ) : filteredUsers.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-500">
              No matching active accounts found.
            </p>
          ) : (
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="w-10 px-4 py-2.5">
                    <input
                      type="checkbox"
                      checked={selectionMode === "all" || allVisibleSelected}
                      onChange={() => {
                        if (selectionMode === "all") {
                          setSelectionMode("manual");
                        } else if (allVisibleSelected) {
                          clearAllVisible();
                        } else {
                          selectAllVisible();
                        }
                      }}
                    />
                  </th>
                  <th className="px-3 py-2.5">Name</th>
                  <th className="px-3 py-2.5">Email / Phone</th>
                  <th className="px-3 py-2.5">Role</th>
                  <th className="px-3 py-2.5">Channels Available</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => {
                  const checked = selectionMode === "all" || Boolean(selectedMap[u._id]);
                  const hasPush = Array.isArray(u.fcmTokens) && u.fcmTokens.length > 0;
                  const hasEmail = Boolean(u.email);
                  const hasWa = Boolean(u.whatsappNumber || u.phone);
                  return (
                    <tr
                      key={u._id}
                      onClick={() => {
                        if (selectionMode === "all") setSelectionMode("manual");
                        toggleRecipient(u);
                      }}
                      className={`cursor-pointer transition ${
                        checked ? "bg-emerald-50/60" : "hover:bg-slate-50"
                      }`}
                    >
                      <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            if (selectionMode === "all") setSelectionMode("manual");
                            toggleRecipient(u);
                          }}
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-slate-900">{u.name || "Unnamed User"}</p>
                        {u.company && (
                          <p className="truncate text-[10px] text-slate-400">{u.company}</p>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600">
                        <p>{u.email || "—"}</p>
                        {(u.whatsappNumber || u.phone) && (
                          <p className="text-[10px] text-slate-400">
                            {u.whatsappNumber || u.phone}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                            ROLE_BADGE_STYLES[u.role] || ROLE_BADGE_STYLES.user
                          }`}
                        >
                          {ROLE_LABELS[u.role] || u.role}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap gap-1">
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                              hasPush
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-slate-100 text-slate-400"
                            }`}
                          >
                            {hasPush ? `Push (${u.fcmTokens.length})` : "No Push"}
                          </span>
                          {hasEmail && (
                            <span className="rounded-full bg-sky-50 px-1.5 py-0.5 text-[9px] font-bold text-sky-700">
                              Email
                            </span>
                          )}
                          {hasWa && (
                            <span className="rounded-full bg-teal-50 px-1.5 py-0.5 text-[9px] font-bold text-teal-700">
                              WhatsApp
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        {users.length >= 300 && (
          <p className="border-t border-slate-100 bg-slate-50 px-4 py-2 text-[11px] text-slate-500">
            Showing first 300 active accounts in preview. Use Search to narrow down, or keep <strong>Select All</strong> enabled to broadcast to all {activeCategoryTotal.toLocaleString("en-IN")} accounts.
          </p>
        )}
      </div>

      {/* 3. CHANNELS, COMPOSE & LIVE PREVIEW */}
      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendBroadcast({ sendToCategory: false });
          }}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
        >
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            3. Delivery Channels &amp; Compose Notification
          </p>

          {/* Delivery Channel Toggles */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Delivery Channels</span>
              <span className="text-[11px] text-slate-400">Pick one or more</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {[
                {
                  key: "push",
                  label: "In-App + Push",
                  sub: "Firebase FCM & live bell",
                  Icon: Bell,
                  ready: stats.fcmConfigured,
                  pendingText: "Keys Missing",
                },
                {
                  key: "email",
                  label: "Email (Zoho)",
                  sub: `${stats.emailAccountsCount || 0} email account(s)`,
                  Icon: Mail,
                  ready: stats.zohoEmailConfigured,
                  pendingText: "Add Keys",
                },
                {
                  key: "whatsapp",
                  label: "WhatsApp (Zoho)",
                  sub: "Zoho Business API",
                  Icon: MessageCircle,
                  ready: stats.zohoWhatsappConfigured,
                  pendingText: "Add Keys",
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
                    className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition ${
                      enabled
                        ? "border-[#0a2e24] bg-[#eef3e8]/60"
                        : "border-slate-200 bg-slate-50/70 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex min-w-0 items-start gap-2">
                      <span
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                          enabled
                            ? "bg-[#0a2e24] text-white"
                            : "bg-slate-200/80 text-slate-500"
                        }`}
                      >
                        <Icon size={13} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-slate-900">{ch.label}</p>
                        <p className="truncate text-[10px] text-slate-500">{ch.sub}</p>
                        <span
                          className={`mt-1 inline-block rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                            ch.ready
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {ch.ready ? "Ready" : ch.pendingText}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        enabled
                          ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {enabled && <Check size={10} strokeWidth={3} />}
                    </span>
                  </button>
                );
              })}
            </div>
            {((channels.email && !stats.zohoEmailConfigured) ||
              (channels.whatsapp && !stats.zohoWhatsappConfigured)) && (
              <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900">
                Unconfigured Zoho channel(s) will be safely skipped without affecting Push / In-App delivery.
              </p>
            )}
          </div>

          {channels.email && (
            <label className="block text-xs font-semibold text-slate-700">
              Additional Email Address(es){" "}
              <span className="font-normal text-slate-400">
                (Optional — comma separated)
              </span>
              <input
                value={extraEmails}
                onChange={(e) => setExtraEmails(e.target.value)}
                placeholder="e.g., partner@domain.com, team@domain.com"
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-xs font-normal outline-none focus:border-[#1d5744]"
              />
              {extraEmailsList.length > 0 && (
                <span className="mt-1 block text-[11px] font-medium text-[#1d5744]">
                  {extraEmailsList.length} extra email{extraEmailsList.length === 1 ? "" : "s"} will also receive this broadcast.
                </span>
              )}
            </label>
          )}

          <label className="block text-xs font-semibold text-slate-700">
            Notification Title <span className="text-rose-500">*</span>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., New Verified Pre-Seed Startup Live!"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
            />
          </label>

          <label className="block text-xs font-semibold text-slate-700">
            Notification Message <span className="text-rose-500">*</span>
            <textarea
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write the message users will receive on mobile push, bell alerts, email & WhatsApp..."
              className="mt-1.5 w-full rounded-lg border border-slate-200 p-3 text-sm font-normal leading-relaxed outline-none focus:border-[#1d5744]"
            />
          </label>

          <label className="block text-xs font-semibold text-slate-700">
            Open Link When Tapped{" "}
            <span className="font-normal text-slate-400">(e.g., /startups, /pricing)</span>
            <input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="/"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            {selectionMode === "all" ? (
              <button
                type="submit"
                disabled={sending || !anyChannelEnabled || !title.trim() || !message.trim()}
                className="vuronix-gradient-btn inline-flex h-10 items-center gap-1.5 rounded-xl px-6 text-xs font-semibold text-white disabled:opacity-50"
              >
                {sending ? (
                  <ButtonLoader label="Sending broadcast..." />
                ) : (
                  <>
                    <Send size={13} /> Send to All ({activeCategoryTotal.toLocaleString("en-IN")})
                  </>
                )}
              </button>
            ) : (
              <button
                type="submit"
                disabled={
                  sending ||
                  !anyChannelEnabled ||
                  !title.trim() ||
                  !message.trim() ||
                  (selectedCount === 0 && extraEmailsList.length === 0)
                }
                className="vuronix-gradient-btn inline-flex h-10 items-center gap-1.5 rounded-xl px-5 text-xs font-semibold text-white disabled:opacity-50"
              >
                {sending ? (
                  <ButtonLoader label="Sending..." />
                ) : (
                  <>
                    <Send size={13} />
                    {extraEmailsList.length > 0 && selectedCount === 0
                      ? `Send to ${extraEmailsList.length} Email${extraEmailsList.length === 1 ? "" : "s"}`
                      : `Send to Selected (${selectedCount})`}
                  </>
                )}
              </button>
            )}

            {selectionMode === "manual" && (
              <button
                type="button"
                disabled={sending || !anyChannelEnabled || !title.trim() || !message.trim()}
                onClick={() => handleSendBroadcast({ sendToCategory: true })}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#1d5744]/40 bg-emerald-50 px-4 text-xs font-semibold text-[#0a2e24] hover:bg-emerald-100 disabled:opacity-50"
              >
                <Users size={13} /> Send Entire {activeCategoryObj.label} (
                {activeCategoryTotal.toLocaleString("en-IN")})
              </button>
            )}
          </div>
        </form>

        {/* Live Push & Email Preview */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-[#f0f3ee] p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Live Notification Preview — {sampleRecipientName}
          </p>

          {/* Mobile Push Card Preview */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span className="font-bold tracking-tight text-[#0a2e24]">Investor Ally</span>
              <span>Push Alert · now</span>
            </div>
            <p className="mt-1.5 text-xs font-bold leading-snug text-slate-950">
              {previewTitle}
            </p>
            <p className="mt-1 line-clamp-3 whitespace-pre-line text-[11px] leading-relaxed text-slate-600">
              {previewMessage}
            </p>
            <p className="mt-2 truncate font-mono text-[10px] text-[#1d5744]">
              Opens: {previewLink}
            </p>
          </div>

          {/* Email Card Preview (shown when Email channel enabled) */}
          {channels.email && (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <span className="text-sm font-bold tracking-tight text-[#0a2e24]">
                  Investor Ally
                </span>
                <span className="rounded-full bg-[#eef3e8] px-2.5 py-0.5 text-[10px] font-bold text-[#1d5744]">
                  Broadcast
                </span>
              </div>
              <div className="space-y-2.5 p-4">
                <h3 className="text-sm font-bold leading-snug text-slate-950">{previewTitle}</h3>
                <p className="whitespace-pre-line text-xs leading-relaxed text-slate-600">
                  {previewMessage}
                </p>
                <span className="inline-block rounded-lg bg-[#0a2e24] px-3.5 py-1.5 text-[11px] font-semibold text-white">
                  View on Investor Ally
                </span>
              </div>
              <div className="border-t border-slate-100 bg-[#fafbfa] px-4 py-2.5 text-[10px] text-slate-400">
                Investor Ally · www.investorally.cv
              </div>
            </div>
          )}

          {/* Audience Reach Summary */}
          <div className="rounded-xl border border-[#dce6d8] bg-white p-3.5 text-[11px] text-slate-600">
            <p className="font-bold text-[#0a2e24]">Target Summary</p>
            <p className="mt-1">
              Mode:{" "}
              <strong>
                {selectionMode === "all"
                  ? `All ${activeCategoryObj.label} (${activeCategoryTotal.toLocaleString("en-IN")})`
                  : `${selectedCount} selected account(s)`}
              </strong>
            </p>
            <p className="mt-0.5">
              Channels:{" "}
              <strong>
                {[
                  channels.push ? "Push & In-App" : null,
                  channels.email ? "Email" : null,
                  channels.whatsapp ? "WhatsApp" : null,
                ]
                  .filter(Boolean)
                  .join(", ") || "None selected"}
              </strong>
            </p>
          </div>
        </div>
      </div>

      {/* Collapsible Zoho Setup Keys Checklist */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setShowZohoChecklist((prev) => !prev)}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition hover:bg-slate-50"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <KeyRound size={15} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xs font-bold text-slate-950">
                  Zoho Email &amp; WhatsApp Setup Keys
                </h3>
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
              <p className="mt-0.5 text-[11px] text-slate-500">
                Reference environment variables for <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px]">backend/.env</code>.
              </p>
            </div>
          </div>
          {showZohoChecklist ? (
            <ChevronUp size={15} className="shrink-0 text-slate-400" />
          ) : (
            <ChevronDown size={15} className="shrink-0 text-slate-400" />
          )}
        </button>

        {showZohoChecklist && (
          <div className="space-y-4 border-t border-slate-100 px-5 py-4">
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
