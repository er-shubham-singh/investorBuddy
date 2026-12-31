"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  FileText,
  FolderKanban,
  Globe2,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  MessageSquare,
  Moon,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  Ticket,
  Users,
  X,
} from "lucide-react";
import { PageLoader } from "@/components/ui/Loader";
import { API_URL, getPanelRouteForRole } from "@/lib/config";
import { signOutFirebase } from "@/lib/firebase";
import { disconnectSocket } from "@/lib/socket";

const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/approvals", label: "Approvals", icon: CheckCircle2 },
  { href: "/admin/projects", label: "Startups", icon: FolderKanban },
  { href: "/admin/investors", label: "Investors", icon: Briefcase },
  { href: "/admin/consultants", label: "Consultancy", icon: Sparkles },
  { href: "/admin/courses", label: "Courses", icon: BookOpen },
  { href: "/admin/events", label: "Events", icon: CalendarDays },
  { href: "/admin/blogs", label: "Blog & SEO", icon: FileText },
  { href: "/admin/payouts", label: "Payouts", icon: CircleDollarSign },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/coupons", label: "Coupons", icon: Ticket },
  { href: "/admin/cms", label: "Site CMS", icon: FileText },
  { href: "/admin/notifications", label: "Push Broadcast", icon: Bell },
  { href: "/admin/welcome-mail", label: "Welcome Mail", icon: Mail },
  { href: "/chat", label: "Messages / Chat", icon: MessageCircle },
  { href: "/admin/inquiries", label: "Inquiries", icon: MessageSquare },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

const JOB_NAV_ITEMS = [
  { href: "/admin/jobs?tab=dashboard", tab: "dashboard", label: "Job Dashboard", icon: LayoutDashboard },
  { href: "/admin/jobs?tab=jobs", tab: "jobs", label: "Job Listings", icon: Briefcase },
  { href: "/admin/jobs?tab=applicants", tab: "applicants", label: "Applicants", icon: Users },
  { href: "/admin/jobs?tab=interviews", tab: "interviews", label: "Interviews", icon: CalendarDays },
  { href: "/admin/jobs?tab=post", tab: "post", label: "Post New Job", icon: Plus },
];

export default function AdminLayout({ children }) {
  const pathname = usePathname();
  const isJobsMode = pathname.startsWith("/admin/jobs");
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [newInquiriesCount, setNewInquiriesCount] = useState(0);
  const [activeJobTab, setActiveJobTab] = useState("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarFilter, setSidebarFilter] = useState("");
  const [dark, setDark] = useState(false);
  const filterRef = useRef(null);

  useEffect(() => {
    if (!isJobsMode) return;
    const syncTab = () => {
      const sp = new URLSearchParams(window.location.search);
      setActiveJobTab(sp.get("tab") || "dashboard");
    };
    syncTab();
    window.addEventListener("popstate", syncTab);
    window.addEventListener("ia-jobs-tab-change", syncTab);
    return () => {
      window.removeEventListener("popstate", syncTab);
      window.removeEventListener("ia-jobs-tab-change", syncTab);
    };
  }, [isJobsMode, pathname]);

  useEffect(() => {
    const saved = localStorage.getItem("ib-theme");
    if (saved === "dark") {
      document.documentElement.classList.add("dark");
      setDark(true);
    }

    fetch(`${API_URL}/auth/me`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        const activeUser = payload?.data?.user;
        if (!activeUser) {
          window.location.href = "/login";
          return;
        }
        if (activeUser.role !== "admin") {
          window.location.href = getPanelRouteForRole(activeUser.role);
          return;
        }
        setUser(activeUser);
        setChecking(false);
        fetch(`${API_URL}/admin/projects?status=pending&limit=100`, { credentials: "include" })
          .then((r) => (r.ok ? r.json() : null))
          .then((p) => setPendingCount((p?.data?.projects || []).length))
          .catch(() => {});
        fetch(`${API_URL}/admin/inquiries?status=new`, { credentials: "include" })
          .then((r) => (r.ok ? r.json() : null))
          .then((p) => setNewInquiriesCount(p?.data?.counts?.new ?? (p?.data?.inquiries || []).length))
          .catch(() => {});
      })
      .catch(() => {
        window.location.href = "/login";
      });
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") setMobileMenuOpen(false);
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
      if (e.key.toLowerCase() === "f" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        filterRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("ib-theme", next ? "dark" : "light");
  }

  async function handleLogout() {
    disconnectSocket();
    await signOutFirebase();
    await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
    window.location.href = "/login";
  }

  const filteredNav = useMemo(() => {
    const base = isJobsMode ? JOB_NAV_ITEMS : NAV_ITEMS;
    const q = sidebarFilter.trim().toLowerCase();
    if (!q) return base;
    return base.filter((item) => item.label.toLowerCase().includes(q));
  }, [sidebarFilter, isJobsMode]);

  function handleJobNavClick(e, tab) {
    setMobileMenuOpen(false);
    if (isJobsMode) {
      e.preventDefault();
      window.history.pushState({}, "", `/admin/jobs?tab=${tab}`);
      setActiveJobTab(tab);
      window.dispatchEvent(new CustomEvent("ia-jobs-tab-change", { detail: tab }));
    }
  }

  if (checking) {
    return <PageLoader title="Verifying Admin Console" subtitle="Checking administrator permissions..." fullScreen />;
  }

  const sidebarInner = (isMobile = false) => (
    <div className="flex h-full flex-col justify-between">
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Top Admin Header */}
        <div className="flex items-center justify-between gap-2 px-3 pb-2 pt-3">
          <Link
            href={isJobsMode ? "/admin/jobs?tab=dashboard" : "/admin"}
            className="flex min-w-0 items-center gap-2 rounded-lg px-1 py-1 hover:bg-slate-100"
          >
            <span className="truncate text-sm font-semibold tracking-tight text-slate-900">
              Investor Ally
            </span>
            <span
              className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${
                isJobsMode
                  ? "border-emerald-200 bg-emerald-50 text-[#0a2e24]"
                  : "border-slate-200 bg-slate-100 text-slate-600"
              }`}
            >
              {isJobsMode ? "Jobs" : "Admin"}
            </span>
          </Link>
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600"
              aria-label="Close admin menu"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* 2-Way Workspace Mode Toggle: Admin | Jobs */}
        <div className="px-3 pb-2">
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-0.5">
            <Link
              href="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className={`inline-flex h-7 items-center justify-center gap-1 rounded-md text-[11px] font-semibold transition ${
                !isJobsMode
                  ? "bg-[#0a2e24] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-950"
              }`}
            >
              <LayoutDashboard size={12} /> Admin
            </Link>
            <Link
              href="/admin/jobs?tab=dashboard"
              onClick={() => setMobileMenuOpen(false)}
              className={`inline-flex h-7 items-center justify-center gap-1 rounded-md text-[11px] font-semibold transition ${
                isJobsMode
                  ? "bg-[#0a2e24] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-950"
              }`}
            >
              <Briefcase size={12} /> Jobs
            </Link>
          </div>
        </div>

        {/* Quick Find [F] */}
        <div className="px-3 pb-2">
          <div className="ia-console-search flex h-8 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs">
            <Search size={13} className="shrink-0 text-slate-400" />
            <input
              ref={isMobile ? undefined : filterRef}
              value={sidebarFilter}
              onChange={(e) => setSidebarFilter(e.target.value)}
              placeholder="Find"
              className="min-w-0 flex-1 bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400"
            />
            <kbd className="hidden rounded border border-slate-200 bg-white px-1 py-0.5 text-[10px] font-medium text-slate-400 sm:inline">
              F
            </kbd>
          </div>
        </div>

        {/* Scrollable Vertical Nav */}
        <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain px-2 pb-2 [scrollbar-width:thin]">
          {isJobsMode && (
            <p className="px-2.5 pb-1 pt-1 text-[10px] font-bold uppercase tracking-wider text-[#1d5744]">
              Jobs &amp; Hiring Section
            </p>
          )}
          {filteredNav.map((item) => {
            const Icon = item.icon;
            const active = isJobsMode
              ? activeJobTab === item.tab
              : item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  if (isJobsMode && item.tab) {
                    handleJobNavClick(e, item.tab);
                  } else {
                    setMobileMenuOpen(false);
                  }
                }}
                className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[12px] transition ${
                  active
                    ? isJobsMode
                      ? "bg-[#eef3e8] font-semibold text-[#0a2e24]"
                      : "bg-slate-100 font-semibold text-slate-950"
                    : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-950"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon size={14} className="shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {!isJobsMode && item.href === "/admin/approvals" && pendingCount > 0 && (
                  <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 tabular-nums">
                    {pendingCount}
                  </span>
                )}
                {!isJobsMode && item.href === "/admin/inquiries" && newInquiriesCount > 0 && (
                  <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 tabular-nums">
                    {newInquiriesCount}
                  </span>
                )}
              </Link>
            );
          })}
          {isJobsMode && (
            <Link
              href="/jobs"
              target="_blank"
              rel="noreferrer"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-2 flex items-center gap-2.5 rounded-lg border border-dashed border-emerald-200 bg-emerald-50/60 px-2.5 py-1.5 text-[12px] font-semibold text-[#0a2e24] hover:bg-emerald-100/70"
            >
              <Globe2 size={14} className="shrink-0" />
              <span className="truncate">Public Job Board ↗</span>
            </Link>
          )}
        </nav>
      </div>

      {/* Bottom Controls pinned cleanly at bottom of h-screen / h-dvh */}
      <div className="space-y-1.5 border-t border-slate-200 p-2.5">
        {isJobsMode && (
          <Link
            href="/admin"
            onClick={() => setMobileMenuOpen(false)}
            className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 hover:border-[#1d5744] hover:text-[#0a2e24]"
          >
            ← Back to Admin Panel
          </Link>
        )}
        <div className="flex items-center gap-1.5">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="flex h-8 flex-1 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
          >
            <Globe2 size={13} /> Marketplace
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
          >
            {dark ? <Sun size={13} /> : <Moon size={13} />}
          </button>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-red-700 transition hover:bg-red-100"
        >
          <LogOut size={13} /> Log out
        </button>
      </div>
    </div>
  );

  return (
    <div className="ia-workspace-shell min-h-screen bg-[#fafafa] md:grid md:grid-cols-[240px_1fr]">
      {/* Mobile Left Slide-In Drawer (h-dvh, Log out pinned at bottom) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs md:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 h-dvh w-64 border-r border-slate-200 bg-white shadow-2xl transition-transform duration-200 md:hidden ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full pointer-events-none"
        }`}
        aria-label="Admin navigation"
      >
        {sidebarInner(true)}
      </aside>

      {/* Desktop Fixed Sidebar with internal vertical scroll (sticky h-screen) */}
      <aside className="hidden border-r border-slate-200 bg-white md:sticky md:top-0 md:flex md:h-screen md:flex-col md:overflow-hidden">
        {sidebarInner(false)}
      </aside>

      <div className="flex min-w-0 flex-col">
        {/* Compact Mobile Header Bar (only < md so desktop pages keep their own slim header) */}
        <div className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur md:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700"
            aria-label="Open admin menu"
          >
            <Menu size={17} />
          </button>
          <span className="text-xs font-semibold text-slate-900">
            {isJobsMode ? "Jobs & Hiring" : "Admin Console"}
          </span>
          <span className="w-8" />
        </div>

        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
