"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  Briefcase,
  CheckCircle2,
  Download,
  Filter,
  Mail,
  MailCheck,
  Phone,
  RefreshCw,
  Rocket,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from "lucide-react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";

function getRoleMeta(role) {
  switch (role) {
    case "investor":
      return { label: "Investor", className: "border-emerald-200 bg-emerald-50 text-emerald-700" };
    case "founder":
      return { label: "Founder", className: "border-teal-200 bg-teal-50 text-teal-800" };
    case "cofounder":
      return { label: "Co-Founder", className: "border-cyan-200 bg-cyan-50 text-cyan-800" };
    case "consultant":
      return { label: "Consultant", className: "border-purple-200 bg-purple-50 text-purple-700" };
    case "client":
      return { label: "Client", className: "border-sky-200 bg-sky-50 text-sky-700" };
    case "admin":
      return { label: "Admin", className: "border-amber-200 bg-amber-50 text-amber-800" };
    default:
      return { label: "Startup", className: "border-indigo-200 bg-indigo-50 text-indigo-700" };
  }
}

function formatDateTime(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatNum(value) {
  return Number(value || 0).toLocaleString("en-IN");
}

function ChartTooltip({ active, payload, label, mode }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload || {};
  return (
    <div className="min-w-[190px] rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur">
      <p className="font-bold text-slate-900">{label} (IST)</p>
      <div className="mt-2 space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Emails Sent
          </span>
          <span className="font-bold text-slate-900 tabular-nums">
            {formatNum(row.emailsSent)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="h-2 w-2 rounded-full bg-[#0a2e24]" />
            Via Sent Mail
          </span>
          <span className="font-bold text-[#0a2e24] tabular-nums">
            {formatNum(row.registeredFromEmail)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="h-2 w-2 rounded-full bg-slate-300" />
            Organic Sign-Ups
          </span>
          <span className="font-semibold text-slate-700 tabular-nums">
            {formatNum(row.registeredOrganic)}
          </span>
        </div>
        <div className="border-t border-slate-100 pt-1.5 flex items-center justify-between gap-4">
          <span className="text-slate-600">Total Registered</span>
          <span className="font-bold text-slate-900 tabular-nums">
            {formatNum(row.registeredTotal)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-600">
            {mode === "sent" ? "Daily Conv. Rate" : "Email Share"}
          </span>
          <span className="font-bold text-emerald-700 tabular-nums">
            {mode === "sent"
              ? `${Number(row.dailyConversionRatePct || 0).toFixed(2)}%`
              : `${Number(row.dailyEmailSharePct || 0).toFixed(1)}%`}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [summary, setSummary] = useState({
    totalUsers: 0,
    activeUsers: 0,
    startupCount: 0,
    investorCount: 0,
    adminCount: 0,
    totalLogins: 0,
    startupLogins: 0,
    investorLogins: 0,
    newLast7Days: 0,
    loggedInToday: 0,
    registeredFromEmailCount: 0,
    registeredAfterEmailCount: 0,
    organicCount: 0,
    totalEmailsSent: 0,
    scopedEmailsSent: 0,
    emailConversionRatePct: 0,
  });
  const [categoryCounts, setCategoryCounts] = useState({});
  const [analytics, setAnalytics] = useState({
    days: 14,
    category: "all",
    overview: {
      totalContacts: 0,
      totalEmailsSent: 0,
      totalEmailsFailed: 0,
      totalRegisteredUsers: 0,
      registeredFromEmail: 0,
      registeredAfterEmail: 0,
      organicUsers: 0,
      conversionRatePct: 0,
      signupShareFromEmailPct: 0,
    },
    dailySeries: [],
    categories: [],
    recentConverted: [],
  });

  const [activeView, setActiveView] = useState("active"); // "active" | "deleted"
  const [selectedCategory, setSelectedCategory] = useState("all"); // "all" | "admin" | one of 13 mail category IDs
  const [sourceFilter, setSourceFilter] = useState("all"); // "all" | "from_email" | "organic"
  const [days, setDays] = useState(14);
  const [chartMode, setChartMode] = useState("registrations"); // "registrations" | "sent"
  const [searchQuery, setSearchQuery] = useState("");
  const [showAllCategories, setShowAllCategories] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshingAnalytics, setRefreshingAnalytics] = useState(false);
  const [busyId, setBusyId] = useState(null);

  // Deleted Users audit state
  const [deletedAccounts, setDeletedAccounts] = useState([]);
  const [deletedSummary, setDeletedSummary] = useState({
    total: 0,
    selfDeleted: 0,
    adminDeleted: 0,
    fromSentMailCount: 0,
    byRole: {},
    byMailCategory: {},
  });
  const [deletedCategoryFilter, setDeletedCategoryFilter] = useState("all");
  const [deletedByFilter, setDeletedByFilter] = useState("all"); // "all" | "self" | "admin"
  const [deletedSearch, setDeletedSearch] = useState("");

  // Admin Remove modal state (replaces window.confirm so reason is recorded)
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removeReason, setRemoveReason] = useState("");

  const loadAll = useCallback(
    async ({ silent = false, nextDays = days, nextCategory = selectedCategory } = {}) => {
      if (!silent) setLoading(true);
      else setRefreshingAnalytics(true);
      const analyticsCat = nextCategory === "admin" ? "all" : nextCategory;
      try {
        const [usersRes, analyticsRes, deletedRes] = await Promise.all([
          fetch(`${API_URL}/admin/users`, { credentials: "include" }),
          fetch(
            `${API_URL}/admin/users/analytics?days=${encodeURIComponent(nextDays)}&category=${encodeURIComponent(analyticsCat)}`,
            { credentials: "include" },
          ),
          fetch(`${API_URL}/admin/users/deleted`, { credentials: "include" }),
        ]);
        if (!usersRes.ok) throw new Error("Unable to load user accounts");
        const usersPayload = await usersRes.json();
        setUsers(usersPayload?.data?.users || []);
        if (usersPayload?.data?.summary) setSummary(usersPayload.data.summary);
        if (usersPayload?.data?.categoryCounts) setCategoryCounts(usersPayload.data.categoryCounts);

        if (analyticsRes.ok) {
          const analyticsPayload = await analyticsRes.json();
          if (analyticsPayload?.data) setAnalytics(analyticsPayload.data);
        }
        if (deletedRes.ok) {
          const deletedPayload = await deletedRes.json();
          setDeletedAccounts(deletedPayload?.data?.deletedAccounts || []);
          if (deletedPayload?.data?.summary) setDeletedSummary(deletedPayload.data.summary);
        }
      } catch (err) {
        toast.error(err.message || "Unable to fetch user analytics.");
      } finally {
        setLoading(false);
        setRefreshingAnalytics(false);
      }
    },
    [days, selectedCategory],
  );

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function refreshAnalyticsOnly(nextDays, nextCategory) {
    setRefreshingAnalytics(true);
    const analyticsCat = nextCategory === "admin" ? "all" : nextCategory;
    try {
      const r = await fetch(
        `${API_URL}/admin/users/analytics?days=${encodeURIComponent(nextDays)}&category=${encodeURIComponent(analyticsCat)}`,
        { credentials: "include" },
      );
      if (r.ok) {
        const p = await r.json();
        if (p?.data) setAnalytics(p.data);
      }
    } catch {
      toast.error("Unable to refresh graph analytics.");
    } finally {
      setRefreshingAnalytics(false);
    }
  }

  function handleSelectCategory(catId) {
    setSelectedCategory(catId);
    refreshAnalyticsOnly(days, catId);
  }

  function handleSelectDays(nextDays) {
    setDays(nextDays);
    refreshAnalyticsOnly(nextDays, selectedCategory);
  }

  async function toggleStatus(id, currentStatus) {
    const nextStatus = currentStatus === "active" ? "suspended" : "active";
    setBusyId(id);
    try {
      const r = await fetch(`${API_URL}/admin/users/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!r.ok) throw new Error("Unable to update account status");
      setUsers((prev) => prev.map((u) => (u._id === id ? { ...u, status: nextStatus } : u)));
      toast.success(`Account ${nextStatus === "active" ? "activated" : "suspended"}.`);
    } catch (err) {
      toast.error(err.message || "Update failed.");
    } finally {
      setBusyId(null);
    }
  }

  function removeUser(u) {
    setRemoveTarget(u);
    setRemoveReason("");
  }

  async function confirmAdminRemove(e) {
    e.preventDefault();
    if (!removeTarget) return;
    const u = removeTarget;
    setBusyId(u._id);
    try {
      const r = await fetch(`${API_URL}/admin/users/${u._id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ reason: removeReason.trim() }),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to remove user");
      toast.success(p.message || `Removed "${u.name}".`);
      setRemoveTarget(null);
      setRemoveReason("");
      await loadAll({ silent: true });
    } catch (err) {
      toast.error(err.message || "Remove failed.");
    } finally {
      setBusyId(null);
    }
  }

  const mailCategories = analytics.categories || [];
  const activeCategoryMeta = useMemo(
    () => mailCategories.find((c) => c.id === selectedCategory) || null,
    [mailCategories, selectedCategory],
  );

  // First slice users by selected category (all / admin / any of the 13 mail categories)
  const categoryUsers = useMemo(() => {
    if (selectedCategory === "all") return users;
    if (selectedCategory === "admin") return users.filter((u) => u.role === "admin");
    return users.filter(
      (u) => Array.isArray(u.mailCategories) && u.mailCategories.includes(selectedCategory),
    );
  }, [users, selectedCategory]);

  const isFromEmailInCurrentCategory = useCallback(
    (u) => {
      if (!u.fromSentMail) return false;
      if (selectedCategory !== "all" && selectedCategory !== "admin") {
        return Array.isArray(u.sentMailCategories) && u.sentMailCategories.includes(selectedCategory);
      }
      return true;
    },
    [selectedCategory],
  );

  const scopedCounts = useMemo(() => {
    const fromEmail = categoryUsers.filter(isFromEmailInCurrentCategory).length;
    return {
      total: categoryUsers.length,
      fromEmail,
      organic: Math.max(0, categoryUsers.length - fromEmail),
    };
  }, [categoryUsers, isFromEmailInCurrentCategory]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return categoryUsers.filter((u) => {
      if (sourceFilter === "from_email" && !isFromEmailInCurrentCategory(u)) return false;
      if (sourceFilter === "organic" && isFromEmailInCurrentCategory(u)) return false;
      if (!q) return true;
      const haystack = [
        u.name,
        u.email,
        u.phone,
        u.company,
        u.role,
        ...(u.sentMailCategoryLabels || []),
        ...(u.mailCategories || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [categoryUsers, sourceFilter, searchQuery, isFromEmailInCurrentCategory]);

  function exportCsv() {
    if (!filtered.length) {
      toast.error("No users in the current view to export.");
      return;
    }
    const headers = [
      "Name",
      "Email",
      "Phone",
      "Role",
      "Company",
      "Via Sent Mail",
      "Mail Categories",
      "Email Sent At",
      "Registered After Mail",
      "Logins",
      "Last Login",
      "Joined",
      "Status",
    ];
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = filtered.map((u) => [
      u.name,
      u.email || "",
      u.phone || "",
      u.role,
      u.company || "",
      u.fromSentMail ? "Yes" : "No",
      (u.sentMailCategoryLabels || []).join("; "),
      u.sentMailAt ? formatDateTime(u.sentMailAt) : "",
      u.registeredAfterEmail ? "Yes" : "No",
      u.loginCount || 0,
      u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "",
      u.createdAt ? formatDateTime(u.createdAt) : "",
      u.status,
    ]);
    const csv = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `investor-ally-users-${selectedCategory}-${sourceFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filtered.length} user record(s).`);
  }

  const filteredDeleted = useMemo(() => {
    const q = deletedSearch.trim().toLowerCase();
    return deletedAccounts.filter((d) => {
      if (deletedByFilter === "self" && d.deletedByType !== "self") return false;
      if (deletedByFilter === "admin" && d.deletedByType !== "admin") return false;
      if (deletedCategoryFilter !== "all") {
        if (["user", "investor", "founder", "cofounder", "consultant", "client"].includes(deletedCategoryFilter)) {
          if (d.role !== deletedCategoryFilter) return false;
        } else {
          const inCats = Array.isArray(d.mailCategories) && d.mailCategories.includes(deletedCategoryFilter);
          const inSentCats =
            Array.isArray(d.sentMailCategories) && d.sentMailCategories.includes(deletedCategoryFilter);
          if (!inCats && !inSentCats) return false;
        }
      }
      if (!q) return true;
      const hay = [
        d.name,
        d.email,
        d.phone,
        d.company,
        d.roleLabel,
        d.deletedByName,
        d.deletedByEmail,
        d.sourcePanel,
        d.reason,
        ...(d.mailCategoryLabels || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [deletedAccounts, deletedByFilter, deletedCategoryFilter, deletedSearch]);

  function exportDeletedCsv() {
    if (!filteredDeleted.length) {
      toast.error("No deleted accounts in the current view to export.");
      return;
    }
    const headers = [
      "Name",
      "Email",
      "Phone",
      "Role / Category",
      "Mail Categories",
      "Via Sent Mail",
      "Deleted By Type",
      "Deleted By Name",
      "Deleted By Email",
      "Source Panel",
      "Reason",
      "Logins Before Delete",
      "Joined At",
      "Deleted At",
    ];
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = filteredDeleted.map((d) => [
      d.name,
      d.email || "",
      d.phone || "",
      d.roleLabel || d.role,
      (d.mailCategoryLabels || []).join("; "),
      d.fromSentMail ? "Yes" : "No",
      d.deletedByType === "admin" ? "Admin" : "Self",
      d.deletedByName || "",
      d.deletedByEmail || "",
      d.sourcePanel || "",
      d.reason || "",
      d.loginCount || 0,
      d.accountCreatedAt ? formatDateTime(d.accountCreatedAt) : "",
      d.deletedAt ? formatDateTime(d.deletedAt) : "",
    ]);
    const csv = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `investor-ally-deleted-users-${deletedCategoryFilter}-${deletedByFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredDeleted.length} deleted account record(s).`);
  }

  const ov = analytics.overview || {};

  if (loading) {
    return (
      <PageLoader
        title="Loading Users & Email Conversion Analytics"
        subtitle="Matching registered accounts against sent welcome mail logs..."
        fullScreen={false}
      />
    );
  }

  return (
    <div className="space-y-6 p-4 sm:p-5 md:p-8">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700">
            <Users size={13} /> Registrations &amp; Email Attribution
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 md:text-3xl">
            Users &amp; Mail Conversion Analytics
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            See who registered from sent emails, daily registration rates, and breakdown across all 13 mail categories.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/welcome-mail"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-semibold text-[#0a2e24] transition hover:bg-emerald-100"
          >
            <Mail size={14} /> Welcome Mail Studio
          </Link>
          <button
            type="button"
            onClick={() => loadAll({ silent: true })}
            disabled={refreshingAnalytics}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-[#0a2e24] disabled:opacity-60"
          >
            <RefreshCw size={14} className={refreshingAnalytics ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
      </header>

      {/* Active vs Deleted Users View Switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveView("active")}
          className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold transition ${
            activeView === "active"
              ? "bg-[#0a2e24] text-white shadow-sm"
              : "border border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:text-[#0a2e24]"
          }`}
        >
          <Users size={14} /> Active Users
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] tabular-nums ${
              activeView === "active" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
            }`}
          >
            {summary.totalUsers}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveView("deleted")}
          className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold transition ${
            activeView === "deleted"
              ? "bg-red-600 text-white shadow-sm"
              : "border border-red-200 bg-red-50/70 text-red-700 hover:bg-red-100"
          }`}
        >
          <UserX size={14} /> Deleted Users
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] tabular-nums ${
              activeView === "deleted" ? "bg-white/25 text-white" : "bg-white text-red-700"
            }`}
          >
            {deletedSummary.total}
          </span>
        </button>
      </div>

      {activeView === "active" && (
      <>
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold text-slate-500">Total Accounts</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Users size={15} />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-950 tabular-nums">
            {formatNum(summary.totalUsers)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {formatNum(summary.activeUsers)} active
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold text-[#0a2e24]">
              {activeCategoryMeta ? "Sent (Category)" : "Emails Sent"}
            </p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0a2e24] text-white">
              <Send size={14} />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0a2e24] tabular-nums">
            {formatNum(ov.totalEmailsSent)}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-800">
            {formatNum(ov.totalEmailsFailed)} failed logs
          </p>
        </div>

        <div className="rounded-2xl border border-[#0a2e24]/25 bg-[#0a2e24] p-4 text-white shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold text-emerald-100">Via Sent Mail</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-emerald-200">
              <MailCheck size={15} />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {formatNum(ov.registeredFromEmail)}
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-emerald-200">
            <span className="rounded-full bg-emerald-400/25 px-1.5 py-0.5 text-[10px] font-bold text-emerald-100">
              {Number(ov.conversionRatePct || 0).toFixed(2)}% rate
            </span>
            <span>{formatNum(ov.registeredAfterEmail)} post-mail</span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold text-slate-500">Startup Accounts</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Rocket size={15} />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-950 tabular-nums">
            {formatNum(summary.startupCount)}
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-indigo-600">
            {formatNum(summary.startupLogins)} logins
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold text-slate-500">Investor Accounts</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Briefcase size={15} />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-950 tabular-nums">
            {formatNum(summary.investorCount)}
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-emerald-700">
            {formatNum(summary.investorLogins)} logins
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold text-slate-500">Total Sign-Ins</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
              <Activity size={15} />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-950 tabular-nums">
            {formatNum(summary.totalLogins)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {formatNum(summary.loggedInToday)} today · {formatNum(summary.newLast7Days)} new (7d)
          </p>
        </div>
      </div>

      {/* Daily Rate Graph + Recent Converted Users */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 xl:col-span-8">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-950">
                  <BarChart3 size={16} className="text-[#0a2e24]" />
                  Daily Registration &amp; Email Rate
                </span>
                {activeCategoryMeta && (
                  <button
                    type="button"
                    onClick={() => handleSelectCategory("all")}
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#0a2e24] ring-1 ring-emerald-200 hover:bg-emerald-100"
                  >
                    {activeCategoryMeta.label}
                    <X size={11} />
                  </button>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {Number(ov.signupShareFromEmailPct || 0).toFixed(1)}% of{" "}
                {activeCategoryMeta ? activeCategoryMeta.label : "all registered"} accounts match a sent welcome email
                {ov.totalEmailsSent > 0
                  ? ` (${Number(ov.conversionRatePct || 0).toFixed(2)}% of ${formatNum(ov.totalEmailsSent)} sent).`
                  : "."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setChartMode("registrations")}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    chartMode === "registrations"
                      ? "bg-[#0a2e24] text-white"
                      : "text-slate-600 hover:text-slate-950"
                  }`}
                >
                  Sign-Ups
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode("sent")}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    chartMode === "sent"
                      ? "bg-[#0a2e24] text-white"
                      : "text-slate-600 hover:text-slate-950"
                  }`}
                >
                  Sent vs Rate
                </button>
              </div>

              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                {[7, 14, 30, 90].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleSelectDays(d)}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      days === d
                        ? "bg-white text-[#0a2e24] shadow-sm ring-1 ring-slate-200"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    {d}D
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 h-[290px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={analytics.dailySeries || []}
                margin={{ top: 10, right: 12, left: -10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  tickLine={false}
                  axisLine={{ stroke: "#e2e8f0" }}
                />
                <YAxis
                  yAxisId="left"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: "#059669" }}
                  tickLine={false}
                  axisLine={false}
                  domain={[0, "auto"]}
                />
                <Tooltip content={<ChartTooltip mode={chartMode} />} />
                <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />

                {chartMode === "registrations" ? (
                  <>
                    <Bar
                      yAxisId="left"
                      dataKey="registeredFromEmail"
                      name="Via Sent Mail"
                      stackId="reg"
                      fill="#0a2e24"
                      radius={[0, 0, 0, 0]}
                      maxBarSize={28}
                    />
                    <Bar
                      yAxisId="left"
                      dataKey="registeredOrganic"
                      name="Organic / Direct"
                      stackId="reg"
                      fill="#cbd5e1"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={28}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="dailyEmailSharePct"
                      name="Email Share %"
                      stroke="#059669"
                      strokeWidth={2.2}
                      dot={{ r: 3, fill: "#059669" }}
                      activeDot={{ r: 5 }}
                    />
                  </>
                ) : (
                  <>
                    <Bar
                      yAxisId="left"
                      dataKey="emailsSent"
                      name="Emails Sent"
                      fill="#a7f3d0"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={28}
                    />
                    <Bar
                      yAxisId="left"
                      dataKey="registeredFromEmail"
                      name="Via Sent Mail"
                      fill="#0a2e24"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={18}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="dailyConversionRatePct"
                      name="Daily Conv. Rate %"
                      stroke="#059669"
                      strokeWidth={2.2}
                      dot={{ r: 3, fill: "#059669" }}
                      activeDot={{ r: 5 }}
                    />
                  </>
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Recent Users Who Registered From Sent Mail */}
        <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 xl:col-span-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-950">
                <UserCheck size={15} className="text-emerald-700" />
                Matched From Sent Mail
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Latest registered accounts found in sent email logs
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSourceFilter("from_email");
                document.getElementById("users-directory-table")?.scrollIntoView({ behavior: "smooth" });
              }}
              className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-[#0a2e24] hover:bg-emerald-100"
            >
              View All ({scopedCounts.fromEmail})
            </button>
          </div>

          <div className="mt-3 flex-1 space-y-2 overflow-y-auto pr-1 max-h-[290px]">
            {(analytics.recentConverted || []).length > 0 ? (
              analytics.recentConverted.map((u) => {
                const roleMeta = getRoleMeta(u.role);
                return (
                  <div
                    key={u._id}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 transition hover:border-emerald-200 hover:bg-emerald-50/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-900">
                          {u.name || "Unnamed User"}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">{u.email}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${roleMeta.className}`}
                      >
                        {roleMeta.label}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                      {(u.sentMailCategoryLabels || []).slice(0, 2).map((lbl) => (
                        <span
                          key={lbl}
                          className="rounded-full bg-[#0a2e24]/10 px-2 py-0.5 font-semibold text-[#0a2e24]"
                        >
                          {lbl}
                        </span>
                      ))}
                      {u.registeredAfterEmail && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">
                          <CheckCircle2 size={10} /> Post-Mail
                        </span>
                      )}
                      <span className="ml-auto text-slate-400">
                        Sent {formatDate(u.sentMailAt)}
                      </span>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="flex h-full min-h-[160px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 p-5 text-center">
                <MailCheck size={24} className="text-slate-300" />
                <p className="mt-2 text-xs font-semibold text-slate-700">
                  No email-matched sign-ups yet
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {activeCategoryMeta
                    ? `No registered users in ${activeCategoryMeta.label} match sent logs yet.`
                    : "When recipients of sent campaigns create accounts, they appear here automatically."}
                </p>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* All 13 Welcome Mail Categories Conversion Matrix */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-950">
              <TrendingUp size={15} className="text-[#0a2e24]" />
              Conversion by Mail Category (All 13 Categories)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Click any category to filter both the daily rate graph and the users table below.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAllCategories((v) => !v)}
            className="text-xs font-semibold text-[#0a2e24] hover:underline"
          >
            {showAllCategories ? "Hide Matrix" : "Show Matrix"}
          </button>
        </div>

        {showAllCategories && (
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            <button
              type="button"
              onClick={() => handleSelectCategory("all")}
              className={`rounded-xl border p-3 text-left transition ${
                selectedCategory === "all"
                  ? "border-[#0a2e24] bg-[#0a2e24] text-white shadow-sm"
                  : "border-slate-200 bg-slate-50/70 text-slate-900 hover:border-emerald-300 hover:bg-emerald-50/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold">All Categories</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    selectedCategory === "all"
                      ? "bg-white/20 text-emerald-100"
                      : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  {Number(summary.emailConversionRatePct || 0).toFixed(2)}%
                </span>
              </div>
              <div
                className={`mt-2 flex items-center justify-between text-[11px] tabular-nums ${
                  selectedCategory === "all" ? "text-emerald-100" : "text-slate-500"
                }`}
              >
                <span>{formatNum(summary.totalEmailsSent)} sent</span>
                <span className="font-semibold">
                  {formatNum(summary.registeredFromEmailCount)} matched
                </span>
              </div>
              <p
                className={`mt-1 text-[10px] ${
                  selectedCategory === "all" ? "text-emerald-200" : "text-slate-400"
                }`}
              >
                {formatNum(summary.totalUsers)} total registered accounts
              </p>
            </button>

            {mailCategories.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`rounded-xl border p-3 text-left transition ${
                    active
                      ? "border-[#0a2e24] bg-[#0a2e24] text-white shadow-sm"
                      : "border-slate-200 bg-white text-slate-900 hover:border-emerald-300 hover:bg-emerald-50/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold">{cat.label}</span>
                    <span
                      className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                        active
                          ? "bg-white/20 text-emerald-100"
                          : cat.registeredFromEmail > 0
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {Number(cat.conversionRatePct || 0).toFixed(2)}%
                    </span>
                  </div>
                  <div
                    className={`mt-2 flex items-center justify-between text-[11px] tabular-nums ${
                      active ? "text-emerald-100" : "text-slate-600"
                    }`}
                  >
                    <span>{formatNum(cat.emailsSent)} sent</span>
                    <span className="font-semibold">
                      {formatNum(cat.registeredFromEmail)} reg.
                    </span>
                  </div>
                  <p
                    className={`mt-1 text-[10px] tabular-nums ${
                      active ? "text-emerald-200" : "text-slate-400"
                    }`}
                  >
                    {formatNum(cat.registeredUsersCount)} users in DB ·{" "}
                    {formatNum(cat.totalContacts)} contacts
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Filters & Users Directory Table */}
      <div
        id="users-directory-table"
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      >
        {/* Row 1: Category Filter Chips (All + Admins + all 13 mail categories) */}
        <div className="border-b border-slate-100 px-4 py-3">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <Filter size={12} /> Category Filter
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleSelectCategory("all")}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                selectedCategory === "all"
                  ? "bg-[#0a2e24] text-white"
                  : "bg-slate-50 text-slate-600 ring-1 ring-slate-200 hover:text-slate-950"
              }`}
            >
              All Accounts
              <span
                className={`rounded-full px-1.5 text-[10px] tabular-nums ${
                  selectedCategory === "all" ? "bg-white/20 text-white" : "bg-white text-slate-500"
                }`}
              >
                {summary.totalUsers}
              </span>
            </button>

            {mailCategories.map((cat) => {
              const active = selectedCategory === cat.id;
              const count = categoryCounts[cat.id] ?? cat.registeredUsersCount ?? 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? "bg-[#0a2e24] text-white"
                      : "bg-slate-50 text-slate-600 ring-1 ring-slate-200 hover:border-emerald-300 hover:text-[#0a2e24]"
                  }`}
                >
                  {cat.label}
                  <span
                    className={`rounded-full px-1.5 text-[10px] tabular-nums ${
                      active ? "bg-white/20 text-white" : "bg-white text-slate-500"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => handleSelectCategory("admin")}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                selectedCategory === "admin"
                  ? "bg-amber-600 text-white"
                  : "bg-amber-50 text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100"
              }`}
            >
              <ShieldCheck size={11} /> Admins
              <span
                className={`rounded-full px-1.5 text-[10px] tabular-nums ${
                  selectedCategory === "admin"
                    ? "bg-white/25 text-white"
                    : "bg-white text-amber-700"
                }`}
              >
                {summary.adminCount}
              </span>
            </button>
          </div>
        </div>

        {/* Row 2: Source Toggle + Search + CSV Export */}
        <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/50 p-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              ["all", "All Users", scopedCounts.total],
              ["from_email", "From Sent Mail Only", scopedCounts.fromEmail],
              ["organic", "Organic / Direct", scopedCounts.organic],
            ].map(([key, label, count]) => {
              const active = sourceFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSourceFilter(key)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? key === "from_email"
                        ? "bg-emerald-700 text-white shadow-sm"
                        : "bg-slate-950 text-white shadow-sm"
                      : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-950"
                  }`}
                >
                  {key === "from_email" && <MailCheck size={12} />}
                  {key === "organic" && <UserPlus size={12} />}
                  {label}
                  <span
                    className={`rounded-full px-1.5 text-[10px] tabular-nums ${
                      active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-72">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, email, phone, category..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs outline-none focus:border-emerald-500"
              />
            </div>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-[#0a2e24]"
            >
              <Download size={13} /> Export CSV
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-xs sm:text-[13px]">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-3.5 py-3">Contact</th>
                <th className="px-3 py-3">Role</th>
                <th className="px-3.5 py-3">Email Attribution</th>
                <th className="px-3 py-3">Auth</th>
                <th className="px-3 py-3 text-center">Logins</th>
                <th className="px-3.5 py-3">Last Login / Joined</th>
                <th className="px-3 py-3">Status</th>
                <th className="sticky right-0 z-10 border-l border-slate-200 bg-slate-50 px-3.5 py-3 text-right shadow-[-8px_0_16px_-12px_rgba(15,23,42,0.16)]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length ? (
                filtered.map((u) => {
                  const roleMeta = getRoleMeta(u.role);
                  const sentMatched = Boolean(u.fromSentMail);
                  return (
                    <tr key={u._id} className="group hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-950 whitespace-nowrap">
                          {u.name || "Unnamed User"}
                        </p>
                        {u.company && (
                          <p className="text-[11px] text-slate-500">{u.company}</p>
                        )}
                      </td>
                      <td className="px-3.5 py-3 text-xs text-slate-600">
                        {u.email && (
                          <p className="flex items-center gap-1.5 whitespace-nowrap">
                            <Mail size={11} className="shrink-0 text-slate-400" />
                            {u.email}
                          </p>
                        )}
                        {u.phone && (
                          <p className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap">
                            <Phone size={11} className="shrink-0 text-slate-400" />
                            {u.phone}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${roleMeta.className}`}
                        >
                          {u.role === "admin" && <ShieldCheck size={11} />}
                          {roleMeta.label}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        {sentMatched ? (
                          <div className="space-y-1">
                            <span
                              title={
                                u.sentMailSubject
                                  ? `Subject: ${u.sentMailSubject}`
                                  : "Matched in sent email delivery logs"
                              }
                              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-[#0a2e24]"
                            >
                              <MailCheck size={11} className="text-emerald-700" />
                              Via Sent Mail
                              {u.registeredAfterEmail && (
                                <span className="ml-0.5 rounded bg-emerald-700 px-1 py-[1px] text-[9px] text-white">
                                  POST
                                </span>
                              )}
                            </span>
                            <p className="text-[10px] text-slate-500">
                              {(u.sentMailCategoryLabels || []).slice(0, 2).join(", ")}
                              {u.sentMailAt ? ` · Sent ${formatDate(u.sentMailAt)}` : ""}
                            </p>
                          </div>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-500">
                            Organic / Direct
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs font-medium capitalize text-slate-600 whitespace-nowrap">
                        {u.lastLoginProvider || u.authProvider || "local"}
                      </td>
                      <td className="px-3 py-3 text-center font-bold text-slate-950 tabular-nums">
                        {u.loginCount || 0}
                      </td>
                      <td className="px-3.5 py-3 text-[11px] text-slate-500 whitespace-nowrap">
                        <p className="font-medium text-slate-700">
                          {formatDateTime(u.lastLoginAt)}
                        </p>
                        <p className="text-slate-400">Joined {formatDate(u.createdAt)}</p>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                            u.status === "active"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-red-50 text-red-700"
                          }`}
                        >
                          {u.status}
                        </span>
                      </td>
                      <td className="sticky right-0 z-10 border-l border-slate-100 bg-white px-3.5 py-3 text-right whitespace-nowrap shadow-[-8px_0_16px_-12px_rgba(15,23,42,0.16)] group-hover:bg-slate-50">
                        {u.role !== "admin" ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              disabled={busyId === u._id}
                              onClick={() => toggleStatus(u._id, u.status)}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800 disabled:opacity-50"
                            >
                              {u.status === "active" ? "Suspend" : "Activate"}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === u._id}
                              onClick={() => removeUser(u)}
                              aria-label={`Remove ${u.name}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                            >
                              <Trash2 size={12} /> Remove
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">Protected</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="9" className="px-5 py-12 text-center text-sm text-slate-500">
                    No accounts match the selected category, attribution filter, or search query.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      </>
      )}

      {/* DELETED USERS AUDIT VIEW */}
      {activeView === "deleted" && (
        <div className="space-y-5">
          {/* Deleted Summary KPIs */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <div className="rounded-2xl border border-red-200 bg-red-50/50 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold text-red-900">Total Deleted</p>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-100 text-red-700">
                  <UserX size={15} />
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold text-red-950 tabular-nums">
                {formatNum(deletedSummary.total)}
              </p>
              <p className="mt-0.5 text-[11px] text-red-700">Audit records saved</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold text-slate-500">Self Deleted (User)</p>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                  <Users size={15} />
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-950 tabular-nums">
                {formatNum(deletedSummary.selfDeleted)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">From user panels</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold text-slate-500">Deleted by Admin</p>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                  <ShieldCheck size={15} />
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-950 tabular-nums">
                {formatNum(deletedSummary.adminDeleted)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">Removed from admin panel</p>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold text-[#0a2e24]">Had Sent Mail</p>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0a2e24] text-white">
                  <MailCheck size={15} />
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold text-[#0a2e24] tabular-nums">
                {formatNum(deletedSummary.fromSentMailCount)}
              </p>
              <p className="mt-0.5 text-[11px] text-emerald-800">Received welcome mail</p>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {/* Row 1: Category Chips (Roles + All 13 Mail Categories) */}
            <div className="border-b border-slate-100 px-4 py-3">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <Filter size={12} /> Deleted Account Category
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDeletedCategoryFilter("all")}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    deletedCategoryFilter === "all"
                      ? "bg-red-600 text-white"
                      : "bg-slate-50 text-slate-600 ring-1 ring-slate-200 hover:text-slate-950"
                  }`}
                >
                  All Deleted
                  <span
                    className={`rounded-full px-1.5 text-[10px] tabular-nums ${
                      deletedCategoryFilter === "all"
                        ? "bg-white/25 text-white"
                        : "bg-white text-slate-500"
                    }`}
                  >
                    {deletedSummary.total}
                  </span>
                </button>

                {[
                  ["user", "Startup"],
                  ["founder", "Founder"],
                  ["cofounder", "Co-Founder"],
                  ["investor", "Investor"],
                  ["consultant", "Consultant"],
                  ["client", "Client"],
                ].map(([rKey, rLabel]) => {
                  const active = deletedCategoryFilter === rKey;
                  const count = deletedSummary.byRole?.[rKey] || 0;
                  return (
                    <button
                      key={rKey}
                      type="button"
                      onClick={() => setDeletedCategoryFilter(rKey)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                        active
                          ? "bg-[#0a2e24] text-white"
                          : "bg-slate-50 text-slate-600 ring-1 ring-slate-200 hover:border-emerald-300 hover:text-[#0a2e24]"
                      }`}
                    >
                      {rLabel}
                      <span
                        className={`rounded-full px-1.5 text-[10px] tabular-nums ${
                          active ? "bg-white/20 text-white" : "bg-white text-slate-500"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}

                {mailCategories.map((cat) => {
                  const count = deletedSummary.byMailCategory?.[cat.id] || 0;
                  if (count === 0 && deletedCategoryFilter !== cat.id) return null;
                  const active = deletedCategoryFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setDeletedCategoryFilter(cat.id)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                        active
                          ? "bg-[#0a2e24] text-white"
                          : "bg-emerald-50 text-[#0a2e24] ring-1 ring-emerald-200 hover:bg-emerald-100"
                      }`}
                    >
                      {cat.label}
                      <span
                        className={`rounded-full px-1.5 text-[10px] tabular-nums ${
                          active ? "bg-white/20 text-white" : "bg-white text-emerald-800"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Row 2: Deleted By Toggle + Search + Export */}
            <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/50 p-4 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  ["all", "All Deletions", deletedSummary.total],
                  ["self", "Deleted by User (Self)", deletedSummary.selfDeleted],
                  ["admin", "Deleted by Admin", deletedSummary.adminDeleted],
                ].map(([key, label, count]) => {
                  const active = deletedByFilter === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setDeletedByFilter(key)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? key === "admin"
                            ? "bg-indigo-700 text-white"
                            : key === "self"
                              ? "bg-amber-600 text-white"
                              : "bg-slate-950 text-white"
                          : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-950"
                      }`}
                    >
                      {label}
                      <span
                        className={`rounded-full px-1.5 text-[10px] tabular-nums ${
                          active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-72">
                  <Search
                    size={14}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={deletedSearch}
                    onChange={(e) => setDeletedSearch(e.target.value)}
                    placeholder="Search user, deleted by, reason..."
                    className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs outline-none focus:border-red-400"
                  />
                </div>
                <button
                  type="button"
                  onClick={exportDeletedCsv}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-[#0a2e24]"
                >
                  <Download size={13} /> Export CSV
                </button>
              </div>
            </div>

            {/* Deleted Accounts Audit Table */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-xs sm:text-[13px]">
                <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Deleted User</th>
                    <th className="px-3.5 py-3">Contact</th>
                    <th className="px-3.5 py-3">Category / Role</th>
                    <th className="px-3.5 py-3">Deleted By</th>
                    <th className="px-3 py-3">Panel</th>
                    <th className="px-3.5 py-3">Reason</th>
                    <th className="px-3 py-3">Sent Mail?</th>
                    <th className="px-3.5 py-3">Deleted / Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDeleted.length ? (
                    filteredDeleted.map((d) => {
                      const roleMeta = getRoleMeta(d.role);
                      return (
                        <tr key={d._id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-950 whitespace-nowrap">
                              {d.name || "Unnamed User"}
                            </p>
                            {d.company && (
                              <p className="text-[11px] text-slate-500">{d.company}</p>
                            )}
                          </td>
                          <td className="px-3.5 py-3 text-xs text-slate-600">
                            {d.email && (
                              <p className="flex items-center gap-1.5 whitespace-nowrap">
                                <Mail size={11} className="shrink-0 text-slate-400" />
                                {d.email}
                              </p>
                            )}
                            {d.phone && (
                              <p className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap">
                                <Phone size={11} className="shrink-0 text-slate-400" />
                                {d.phone}
                              </p>
                            )}
                          </td>
                          <td className="px-3.5 py-3">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${roleMeta.className}`}
                            >
                              {d.roleLabel || roleMeta.label}
                            </span>
                            {(d.mailCategoryLabels || []).length > 0 && (
                              <div className="mt-1 flex flex-wrap gap-1">
                                {d.mailCategoryLabels.slice(0, 3).map((lbl) => (
                                  <span
                                    key={lbl}
                                    className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                                  >
                                    {lbl}
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="px-3.5 py-3 whitespace-nowrap">
                            {d.deletedByType === "admin" ? (
                              <div>
                                <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold text-indigo-800">
                                  <ShieldCheck size={11} /> Admin
                                </span>
                                <p className="mt-1 text-[11px] font-medium text-slate-800">
                                  {d.deletedByName || "Admin"}
                                </p>
                                {d.deletedByEmail && (
                                  <p className="text-[10px] text-slate-500">{d.deletedByEmail}</p>
                                )}
                              </div>
                            ) : (
                              <div>
                                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                                  Self (User)
                                </span>
                                <p className="mt-1 text-[10px] text-slate-500">
                                  {d.deletedByName || d.name || "Account owner"}
                                </p>
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3 text-[11px] font-mono text-slate-600 whitespace-nowrap">
                            {d.sourcePanel || "—"}
                          </td>
                          <td className="px-3.5 py-3 max-w-[220px] text-xs text-slate-600">
                            {d.reason ? (
                              <p className="line-clamp-2" title={d.reason}>
                                {d.reason}
                              </p>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            {d.fromSentMail ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-[#0a2e24]">
                                <MailCheck size={11} className="text-emerald-700" /> Yes
                              </span>
                            ) : (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                                No
                              </span>
                            )}
                          </td>
                          <td className="px-3.5 py-3 text-[11px] text-slate-500 whitespace-nowrap">
                            <p className="font-semibold text-red-700">
                              {formatDateTime(d.deletedAt)}
                            </p>
                            <p className="text-slate-400">
                              Joined {formatDate(d.accountCreatedAt)} · {d.loginCount || 0} logins
                            </p>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="8" className="px-5 py-12 text-center text-sm text-slate-500">
                        No deleted account records match your filters yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Admin Remove User Confirmation Modal (records actor + optional reason) */}
      {removeTarget && (
        <div className="fixed inset-0 z-[120] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="relative w-full max-w-md overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl">
            <div className="h-1.5 w-full bg-red-600" />
            <form onSubmit={confirmAdminRemove} className="space-y-4 p-5 sm:p-6">
              <button
                type="button"
                disabled={busyId === removeTarget._id}
                onClick={() => setRemoveTarget(null)}
                aria-label="Close modal"
                className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-100"
              >
                <X size={15} />
              </button>

              <div className="pr-8">
                <h3 className="text-base font-bold text-slate-950">Remove User Account?</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Permanently remove <span className="font-bold text-slate-900">{removeTarget.name || "Unnamed User"}</span>{" "}
                  ({removeTarget.email || removeTarget.phone || removeTarget.role}). This deletion will be logged under{" "}
                  <span className="font-semibold text-red-700">Deleted Users</span> with your admin account and category.
                </p>
              </div>

              <label className="block text-xs font-semibold text-slate-700">
                Reason for deletion <span className="font-normal text-slate-400">(Optional)</span>
                <textarea
                  rows={3}
                  maxLength={300}
                  value={removeReason}
                  onChange={(e) => setRemoveReason(e.target.value)}
                  placeholder="e.g. Duplicate account, spam/policy violation, user requested removal..."
                  className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-normal text-slate-900 outline-none focus:border-red-400 focus:bg-white"
                />
              </label>

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={busyId === removeTarget._id}
                  onClick={() => setRemoveTarget(null)}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === removeTarget._id}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-red-600 px-5 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
                >
                  <Trash2 size={13} /> {busyId === removeTarget._id ? "Removing..." : "Confirm Remove"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
