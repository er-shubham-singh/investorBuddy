"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bell,
  Briefcase,
  Calendar,
  Check,
  ChevronDown,
  LayoutGrid,
  LayoutList,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { API_URL } from "@/lib/config";
import { formatCurrency, formatFullCurrency } from "@/lib/format";

function MiniRing({ pct = 65, color = "#1d6f42" }) {
  const r = 6.5;
  const c = 2 * Math.PI * r;
  const dash = c * (Math.min(Math.max(pct, 6), 100) / 100);
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" className="shrink-0 -rotate-90" aria-hidden="true">
      <circle cx="9" cy="9" r={r} fill="none" stroke="currentColor" strokeOpacity="0.16" strokeWidth="2" />
      <circle
        cx="9"
        cy="9"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={`${dash} ${c}`}
      />
    </svg>
  );
}

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // all | pending | published
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState("list"); // list | grid
  const [createOpen, setCreateOpen] = useState(false);
  const searchRef = useRef(null);
  const createRef = useRef(null);

  useEffect(() => {
    fetch(`${API_URL}/admin/dashboard`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => setData(p?.data || null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    function onOutside(e) {
      if (createRef.current && !createRef.current.contains(e.target)) setCreateOpen(false);
    }
    function onKey(e) {
      if (e.key === "Escape") setCreateOpen(false);
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
      if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const s = data?.statistics || {};
  const recentProjects = data?.recentProjects || [];
  const recentInterests = data?.recentInterests || [];

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recentProjects.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (!q) return true;
      return `${p.name || ""} ${p.stage || ""} ${p.lifecycleStage || ""} ${p.status || ""}`.toLowerCase().includes(q);
    });
  }, [recentProjects, search, statusFilter]);

  const usageRows = [
    { label: "Total Projects", value: s.totalProjects ?? 0, sub: `${s.publishedProjects ?? 0} live`, pct: s.totalProjects ? Math.round(((s.publishedProjects || 0) / s.totalProjects) * 100) : 10, href: "/admin/projects" },
    { label: "Pending Approvals", value: s.pendingApproval ?? 0, sub: "review queue", pct: s.pendingApproval > 0 ? 75 : 8, color: s.pendingApproval > 0 ? "#d97706" : "#1d6f42", href: "/admin/approvals" },
    { label: "Global Investors", value: Number(s.investors ?? 0).toLocaleString("en-IN"), sub: `${s.verifiedInvestors ?? 0} verified`, pct: 86, href: "/admin/investors" },
    { label: "Startup Accounts", value: s.startupUsers ?? 0, sub: "founders", pct: 62, href: "/admin/users" },
    { label: "Investor Accounts", value: s.investorUsers ?? 0, sub: "bidders", pct: 40, href: "/admin/users" },
    { label: "Total Sign-Ins", value: s.totalLogins ?? 0, sub: `${s.users ?? 0} total users`, pct: 70, href: "/admin/users" },
    { label: "Bid Volume", value: formatCurrency(s.totalBidAmount ?? 0), sub: `${s.totalBids ?? s.totalInterests ?? 0} bids`, pct: 55, href: "/admin/analytics" },
  ];

  return (
    <div className="flex min-h-full flex-col">
      {/* Slim Top Context Header (matching Vercel dashboard header) */}
      <header className="sticky top-0 z-20 flex h-13 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur md:px-6">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            All Startups <ChevronDown size={13} className="text-slate-400" />
          </span>
        </div>

        <p className="hidden text-sm font-semibold text-slate-900 md:block">Overview</p>

        <div className="flex items-center gap-2">
          {/* Admin / Jobs Mode Toggle right in Overview header */}
          <div className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5">
            <span className="inline-flex h-7 items-center gap-1 rounded-md bg-[#0a2e24] px-2.5 text-[11px] font-semibold text-white">
              Admin
            </span>
            <Link
              href="/admin/jobs?tab=dashboard"
              className="inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-[11px] font-semibold text-slate-700 transition hover:bg-white hover:text-[#0a2e24]"
            >
              <Briefcase size={12} /> Jobs
            </Link>
          </div>

          <div ref={createRef} className="relative">
            <button
              type="button"
              onClick={() => setCreateOpen((p) => !p)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 hover:border-[#1d5744] hover:bg-slate-50"
            >
              <Plus size={14} />
              <span>Create New</span>
            </button>
            {createOpen && (
              <div className="vuronix-surface absolute right-0 top-9 z-40 w-48 rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                <Link href="/admin/projects/create" onClick={() => setCreateOpen(false)} className="block rounded-lg px-2.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50">
                  + Add Startup
                </Link>
                <Link href="/admin/notifications" onClick={() => setCreateOpen(false)} className="block rounded-lg px-2.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50">
                  Send Push Broadcast
                </Link>
                <Link href="/admin/coupons" onClick={() => setCreateOpen(false)} className="block rounded-lg px-2.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50">
                  Manage Coupons
                </Link>
                <Link href="/admin/cms" onClick={() => setCreateOpen(false)} className="block rounded-lg px-2.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50">
                  Edit Site CMS
                </Link>
              </div>
            )}
          </div>

          <Link
            href="/admin/payouts"
            className="hidden h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:inline-flex"
          >
            Payouts
          </Link>
        </div>
      </header>

      {/* Main Workspace Area */}
      <section className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-5 md:px-6">
        {/* Search + Filter + Grid/List + Review Queue CTA */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="ia-console-search flex h-10 flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 focus-within:border-[#1d5744]">
            <Search size={15} className="shrink-0 text-slate-400" />
            <input
              ref={searchRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Projects..."
              className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
            />
            {search ? (
              <button type="button" onClick={() => setSearch("")} className="text-slate-400 hover:text-slate-700">
                <X size={14} />
              </button>
            ) : (
              <kbd className="hidden rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 sm:inline">
                /
              </kbd>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFilters((p) => !p)}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border transition ${
                showFilters ? "border-[#1d5744] bg-[#e9eee0] text-[#0a2e24]" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
              title="Filter status"
            >
              <SlidersHorizontal size={15} />
            </button>

            <div className="flex h-10 items-center rounded-lg border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`flex h-8 w-8 items-center justify-center rounded-md ${
                  viewMode === "grid" ? "bg-slate-100 text-slate-950" : "text-slate-400 hover:text-slate-700"
                }`}
                aria-label="Grid view"
              >
                <LayoutGrid size={15} />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`flex h-8 w-8 items-center justify-center rounded-md ${
                  viewMode === "list" ? "bg-slate-100 text-slate-950" : "text-slate-400 hover:text-slate-700"
                }`}
                aria-label="List view"
              >
                <LayoutList size={15} />
              </button>
            </div>

            <Link
              href="/admin/approvals"
              className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-800 hover:border-[#1d5744]"
            >
              <span>Approvals</span>
              <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 tabular-nums">
                {s.pendingApproval ?? 0}
              </span>
            </Link>
          </div>
        </div>

        {showFilters && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {[
              ["all", "All Statuses"],
              ["pending", "Pending Review"],
              ["published", "Published"],
            ].map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`h-7 rounded-full border px-3 text-xs font-medium ${
                  statusFilter === val
                    ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        )}

        {/* Two-Column Organized Grid */}
        <div className="mt-5 grid gap-6 lg:grid-cols-[316px_1fr]">
          {/* Left Rail: Usage / Alerts / Quick Controls */}
          <div className="space-y-5">
            <div>
              <h2 className="mb-2.5 text-xs font-semibold text-slate-600">Usage &amp; Scale</h2>
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                    <Calendar size={13} className="text-slate-400" /> Live Overview
                  </span>
                  <Link
                    href="/admin/analytics"
                    className="vuronix-gradient-btn inline-flex h-6 items-center rounded-md px-2.5 text-[11px] font-semibold text-white"
                  >
                    Analytics
                  </Link>
                </div>

                <div className="divide-y divide-slate-100 text-xs">
                  {usageRows.map((row) => (
                    <Link
                      key={row.label}
                      href={row.href}
                      className="flex items-center justify-between gap-2 px-4 py-2.5 transition hover:bg-slate-50"
                    >
                      <span className="flex min-w-0 items-center gap-2 text-slate-700">
                        <MiniRing pct={row.pct} color={row.color} />
                        <span className="truncate">{row.label}</span>
                      </span>
                      <span className="shrink-0 text-right tabular-nums">
                        <strong className="text-slate-950">{row.value}</strong>
                        <span className="ml-1 text-[10px] text-slate-400">{row.sub}</span>
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <h2 className="mb-2.5 text-xs font-semibold text-slate-600">Alerts</h2>
              <div className="rounded-xl border border-slate-200 bg-white px-5 py-7 text-center">
                <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600">
                  <Bell size={16} />
                </span>
                <p className="mt-3 text-xs leading-relaxed text-slate-600">
                  {(s.pendingApproval ?? 0) > 0
                    ? `${s.pendingApproval} startup submission(s) waiting for admin verification & approval.`
                    : "All clear — no startup submissions waiting in the review queue."}
                </p>
                <Link
                  href="/admin/approvals"
                  className="ia-console-outline-btn mt-4 inline-flex h-8 items-center rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  Open Approvals
                </Link>
              </div>
            </div>

            <div>
              <h2 className="mb-2.5 text-xs font-semibold text-slate-600">Quick Controls</h2>
              <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white text-xs">
                {[
                  ["Weekly Payouts", "Consultants & investors", "/admin/payouts"],
                  ["Push Broadcast", "Mobile, email & WhatsApp", "/admin/notifications"],
                  ["Site CMS", "Pages, blogs & FAQs", "/admin/cms"],
                  ["Consultancy", "Experts & bookings", "/admin/consultants"],
                ].map(([title, sub, href]) => (
                  <Link
                    key={href}
                    href={href}
                    className="flex items-center justify-between px-4 py-2.5 transition hover:bg-slate-50"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{title}</p>
                      <p className="text-[11px] text-slate-500">{sub}</p>
                    </div>
                    <ArrowUpRight size={13} className="text-slate-400" />
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {/* Right Feed: Recent Projects & Investor Interests */}
          <div className="min-w-0 space-y-6">
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-600">Projects</h2>
                <Link href="/admin/projects" className="inline-flex items-center gap-1 text-xs font-semibold text-[#1d5744] hover:underline">
                  Manage all <ArrowUpRight size={13} />
                </Link>
              </div>

              {filteredProjects.length ? (
                <div className={viewMode === "grid" ? "grid gap-3 sm:grid-cols-2" : "space-y-3"}>
                  {filteredProjects.map((p) => (
                    <div
                      key={p._id}
                      className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-[#1d5744]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-xs font-bold text-[#0a2e24]">
                            {p.name?.charAt(0)?.toUpperCase() || "P"}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="truncate text-sm font-semibold text-slate-950">{p.name}</p>
                              {p.reviewStatus === "updated_pending" && p.status === "pending" && (
                                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                                  Updated{p.changedFields?.length ? ` (${p.changedFields.length})` : ""}
                                </span>
                              )}
                            </div>
                            <p className="truncate text-xs text-slate-500">
                              {p.stage || p.lifecycleStage} · {formatCurrency(p.totalBidAmount || 0)} bids
                            </p>
                          </div>
                        </div>

                        {p.status === "pending" ? (
                          <Link
                            href="/admin/approvals"
                            className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-200"
                          >
                            Review →
                          </Link>
                        ) : (
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-[#1d6f42]"
                            title={p.status}
                          >
                            <Check size={14} strokeWidth={2.5} />
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center text-xs text-slate-500">
                  No matching startups found.
                </div>
              )}
            </div>

            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-600">Latest Investor Interests</h2>
                <Link href="/admin/investors" className="inline-flex items-center gap-1 text-xs font-semibold text-[#1d5744] hover:underline">
                  All investors <ArrowUpRight size={13} />
                </Link>
              </div>
              <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
                {recentInterests.length ? (
                  recentInterests.map((item) => (
                    <div key={item._id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-950">{item.investorName}</p>
                        <p className="truncate text-[11px] text-slate-500">
                          {item.project?.name || "Startup"} · {item.investorType}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 tabular-nums">
                        {formatFullCurrency(item.ticketAmount)}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="px-5 py-10 text-center text-xs text-slate-500">No investor inquiries yet</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
