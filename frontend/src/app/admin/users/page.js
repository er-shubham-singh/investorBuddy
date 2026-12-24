"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Briefcase,
  Filter,
  Mail,
  Phone,
  RefreshCw,
  Rocket,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";

function getRoleMeta(role) {
  if (role === "investor") {
    return { label: "Investor", className: "border-emerald-200 bg-emerald-50 text-emerald-700" };
  }
  if (role === "admin") {
    return { label: "Admin", className: "border-amber-200 bg-amber-50 text-amber-800" };
  }
  return { label: "Startup", className: "border-indigo-200 bg-indigo-50 text-indigo-700" };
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
  });
  const [roleFilter, setRoleFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  async function loadUsers(silent = false) {
    if (!silent) setLoading(true);
    try {
      const r = await fetch(`${API_URL}/admin/users`, { credentials: "include" });
      if (!r.ok) throw new Error("Unable to load accounts");
      const p = await r.json();
      setUsers(p?.data?.users || []);
      if (p?.data?.summary) setSummary(p.data.summary);
    } catch (err) {
      toast.error(err.message || "Unable to fetch user accounts.");
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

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

  async function removeUser(u) {
    const label = u.email || u.phone || u.name;
    if (
      !window.confirm(
        `Remove user "${u.name}" (${label})? This permanently deletes their account and profile.`,
      )
    ) {
      return;
    }
    setBusyId(u._id);
    try {
      const r = await fetch(`${API_URL}/admin/users/${u._id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to remove user");
      toast.success(p.message || `Removed "${u.name}".`);
      await loadUsers(true);
    } catch (err) {
      toast.error(err.message || "Remove failed.");
    } finally {
      setBusyId(null);
    }
  }

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter === "startup" && !["user", "founder", "cofounder"].includes(u.role)) {
        return false;
      }
      if (roleFilter === "investor" && u.role !== "investor") return false;
      if (roleFilter === "admin" && u.role !== "admin") return false;
      if (!q) return true;
      const haystack = [u.name, u.email, u.phone, u.company, u.role]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [users, roleFilter, searchQuery]);

  if (loading) {
    return (
      <PageLoader
        title="Loading Accounts & Login Stats"
        subtitle="Fetching Startup & Investor registrations..."
        fullScreen={false}
      />
    );
  }

  return (
    <div className="space-y-6 p-4 sm:p-5 md:p-8">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            <Users size={13} /> Registrations &amp; Sign-Ins
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 md:text-3xl">
            Users &amp; Login Activity
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Track total accounts created and login counts across both Startup and Investor accounts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadUsers()}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
        >
          <RefreshCw size={14} /> Refresh
        </button>
      </header>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">Total Accounts</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Users size={16} />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold text-slate-950 tabular-nums">{summary.totalUsers}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">{summary.activeUsers} active</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">Startup Accounts</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Rocket size={16} />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold text-slate-950 tabular-nums">{summary.startupCount}</p>
          <p className="mt-0.5 text-[11px] text-indigo-600 font-medium">
            {summary.startupLogins} total logins
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">Investor Accounts</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Briefcase size={16} />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold text-slate-950 tabular-nums">{summary.investorCount}</p>
          <p className="mt-0.5 text-[11px] text-emerald-700 font-medium">
            {summary.investorLogins} total logins
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">Total Sign-Ins</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
              <Activity size={16} />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold text-slate-950 tabular-nums">{summary.totalLogins}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {summary.loggedInToday} signed in today
          </p>
        </div>

        <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:col-span-1 sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">New (7 Days)</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <UserPlus size={16} />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold text-slate-950 tabular-nums">{summary.newLast7Days}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {summary.adminCount} admin account{summary.adminCount === 1 ? "" : "s"}
          </p>
        </div>
      </div>

      {/* Filters & Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <Filter size={13} className="mr-1 shrink-0 text-slate-400" />
            {[
              ["all", "All", summary.totalUsers],
              ["startup", "Startups", summary.startupCount],
              ["investor", "Investors", summary.investorCount],
              ["admin", "Admins", summary.adminCount],
            ].map(([key, label, count]) => {
              const active = roleFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRoleFilter(key)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? "bg-slate-950 text-white"
                      : "bg-slate-50 text-slate-600 ring-1 ring-slate-200 hover:text-slate-950"
                  }`}
                >
                  {label}
                  <span
                    className={`rounded-full px-1.5 text-[10px] ${
                      active ? "bg-white/20 text-white" : "bg-white text-slate-500"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, or mobile..."
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs outline-none focus:border-indigo-400 focus:bg-white"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs sm:text-[13px]">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-3.5 py-3">Contact</th>
                <th className="px-3 py-3">Role</th>
                <th className="px-3 py-3">Source</th>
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
                  return (
                    <tr key={u._id} className="group hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-950 whitespace-nowrap">{u.name}</p>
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
                  <td colSpan="8" className="px-5 py-12 text-center text-sm text-slate-500">
                    No accounts match your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
