"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Briefcase,
  Building2,
  CalendarDays,
  ChevronDown,
  ExternalLink,
  Gift,
  LogIn,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Moon,
  Rocket,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  UserPlus,
  X,
} from "lucide-react";
import NotificationBell from "@/components/layout/NotificationBell";
import { API_URL } from "@/lib/config";
import { signOutFirebase } from "@/lib/firebase";
import { disconnectSocket } from "@/lib/socket";

const drawerLinks = [
  { href: "/", label: "Home" },
  { href: "/startups", label: "Explore Startup", countKey: "startups" },
  { href: "/consultancy", label: "Explore Consultants", countKey: "consultants" },
  { href: "/investors", label: "Explore Investors", countKey: "investors" },
  { href: "/investors?type=Angel+Investor", label: "AI Angels", countKey: "aiAngels" },
  { href: "/founders", label: "Explore Founder", countKey: "founders" },
  { href: "/courses", label: "Courses", countKey: "courses" },
  { href: "/events", label: "Networking Events", countKey: "events" },
  { href: "/jobs", label: "Explore Jobs", countKey: "jobs" },
  { href: "/co-founders", label: "Find My Co-Founder", countKey: "cofounders" },
  { href: "/submit-startup", label: "Add Project" },
  { href: "/chat", label: "Messages / Chat" },
  { href: "/services", label: "Services" },
  { href: "/about", label: "About Us" },
  { href: "/blog", label: "Blog / Insights" },
  { href: "/careers", label: "Careers" },
  { href: "/partners", label: "Clients & Partners" },
  { href: "/testimonials", label: "Testimonials" },
  { href: "/faqs", label: "FAQs" },
  { href: "/contact", label: "Contact Us" },
];

export default function PublicNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [query, setQuery] = useState("");
  const [user, setUser] = useState(null);
  const [myProjectCount, setMyProjectCount] = useState(0);
  const [navCounts, setNavCounts] = useState({});
  const [dark, setDark] = useState(false);

  const searchRef = useRef(null);
  const workspaceRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    const savedTheme = localStorage.getItem("ib-theme");
    if (savedTheme === "dark") {
      document.documentElement.classList.add("dark");
      setDark(true);
    }

    try {
      if (window.sessionStorage.getItem("ia_top_banner_dismissed") === "1") {
        setBannerDismissed(true);
      }
    } catch {
      // ignore
    }

    fetch(`${API_URL}/cms/public-counts`)
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (payload?.data) setNavCounts(payload.data);
      })
      .catch(() => {});

    fetch(`${API_URL}/auth/me`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (payload?.data?.user) {
          setUser(payload.data.user);
          fetch(`${API_URL}/projects/mine`, { credentials: "include" })
            .then((r) => (r.ok ? r.json() : null))
            .then((p) => {
              setMyProjectCount((p?.data?.projects || []).length);
            })
            .catch(() => {});
        } else {
          setUser(null);
          setMyProjectCount(0);
        }
      })
      .catch(() => {});
  }, [pathname]);

  useEffect(() => {
    function handleOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
      if (workspaceRef.current && !workspaceRef.current.contains(e.target)) setWorkspaceOpen(false);
    }
    function handleKey(e) {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setWorkspaceOpen(false);
        setDrawerOpen(false);
      }
      // Google-Cloud style "/" shortcut to focus global search
      if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName) &&
        !document.activeElement?.isContentEditable
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setWorkspaceOpen(false);
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("ib-theme", next ? "dark" : "light");
  }

  function dismissBanner() {
    setBannerDismissed(true);
    try {
      window.sessionStorage.setItem("ia_top_banner_dismissed", "1");
    } catch {
      // ignore
    }
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    const clean = query.trim();
    if (!clean) {
      router.push("/startups");
      return;
    }
    if (/consult|expert|mentor|advisor|ca\b|tax/i.test(clean)) {
      router.push(`/consultancy?search=${encodeURIComponent(clean)}`);
    } else if (/founder|yc\b|ceo\b|cto\b/i.test(clean)) {
      router.push(`/founders?search=${encodeURIComponent(clean)}`);
    } else if (/investor|angel|vc\b|fund/i.test(clean)) {
      router.push(`/investors?search=${encodeURIComponent(clean)}`);
    } else if (/job|hiring|career|intern|vacancy/i.test(clean)) {
      router.push(`/jobs?search=${encodeURIComponent(clean)}`);
    } else {
      router.push(`/startups?search=${encodeURIComponent(clean)}`);
    }
  }

  function switchView(mode) {
    setDrawerOpen(false);
    setWorkspaceOpen(false);
    setMenuOpen(false);
    if (mode === "user") {
      window.location.href = user ? "/user-panel" : "/login?mode=user&next=/user-panel";
    } else {
      window.location.href = "/investor-panel";
    }
  }

  async function handleLogout() {
    disconnectSocket();
    await signOutFirebase();
    await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
    setUser(null);
    window.location.href = "/";
  }

  const workspaceLabel = user
    ? user.role === "admin"
      ? "Admin Console"
      : user.role === "investor"
        ? "Investor Workspace"
        : user.role === "consultant"
          ? "Consultant Panel"
          : user.role === "client"
            ? "User Panel"
            : "Startup Workspace"
    : "Explore Workspace";

  const showBanner = !bannerDismissed && pathname === "/";

  return (
    <>
      <div className="sticky top-0 z-50 w-full">
        {/* Top Announcement Strip (matching reference top bar) */}
        {showBanner && (
          <div className="border-b border-slate-200 bg-white px-3 py-1.5 sm:px-5">
            <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5 text-xs text-slate-700">
                <Gift size={15} className="ia-console-check shrink-0 text-[#0a2e24]" />
                <p className="truncate sm:whitespace-normal">
                  Connect with verified startups, active investors &amp; 1-on-1 experts with scheduled Meet &amp; Zoom calls.{" "}
                  <Link
                    href="/about"
                    className="ia-console-check inline-flex items-center gap-0.5 font-medium text-[#124034] underline decoration-[#124034]/40 underline-offset-2 hover:decoration-[#124034]"
                  >
                    Learn more <ExternalLink size={11} />
                  </Link>
                </p>
              </div>
              <div className="hidden shrink-0 items-center gap-2 sm:flex">
                <button
                  type="button"
                  onClick={dismissBanner}
                  className="inline-flex h-7 items-center rounded-full border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  Dismiss
                </button>
                <Link
                  href={user ? "/startups" : "/register"}
                  className="vuronix-gradient-btn inline-flex h-7 items-center rounded-full px-3.5 text-xs font-semibold text-white"
                >
                  {user ? "Explore" : "Start free"}
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Main Console-Style Header */}
        <header className="w-full overflow-x-clip border-b border-slate-200 bg-white/98 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-[1600px] min-w-0 items-center justify-between gap-2 px-3 sm:gap-3 sm:px-4">
            {/* Left: Menu Icon + GitHub-style Circular Logo & Wordmark + Workspace Pill */}
            <div className="flex min-w-0 shrink-0 items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 transition hover:bg-slate-50"
              >
                <Menu size={16} />
              </button>

              <Link href="/" className="flex shrink-0 items-center whitespace-nowrap pr-1">
                <span className="text-[15px] font-semibold tracking-tight text-slate-900">
                  Investor Ally
                </span>
              </Link>

              {/* Workspace Selector Pill (matching "My First Project" button) */}
              <div ref={workspaceRef} className="relative hidden md:block">
                <button
                  type="button"
                  onClick={() => setWorkspaceOpen((p) => !p)}
                  className="inline-flex h-8 items-center gap-2 rounded-full border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 transition hover:border-[#1d5744] hover:bg-slate-50"
                >
                  <Sparkles size={13} className="text-[#1d5744]" />
                  <span className="max-w-[140px] truncate">{workspaceLabel}</span>
                  <ChevronDown size={12} className="opacity-70" />
                </button>

                {workspaceOpen && (
                  <div className="vuronix-surface absolute left-0 top-10 z-[80] w-60 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                    <p className="px-2.5 pb-1 pt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Quick Workspace
                    </p>
                    <Link
                      href="/startups"
                      onClick={() => setWorkspaceOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      <Rocket size={14} className="text-[#1d5744]" /> Explore Startup
                    </Link>
                    <Link
                      href="/consultancy"
                      onClick={() => setWorkspaceOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      <Sparkles size={14} className="text-[#1d5744]" /> Explore Consultants
                    </Link>
                    <Link
                      href="/investors"
                      onClick={() => setWorkspaceOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      <Briefcase size={14} className="text-[#1d5744]" /> Explore Investors
                    </Link>
                    <Link
                      href="/investors?type=Angel+Investor"
                      onClick={() => setWorkspaceOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      <Sparkles size={14} className="text-[#1d5744]" /> AI Angel Investors
                    </Link>
                    <Link
                      href="/founders"
                      onClick={() => setWorkspaceOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      <User size={14} className="text-[#1d5744]" /> Explore Founder
                    </Link>
                    <Link
                      href="/courses"
                      onClick={() => setWorkspaceOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      <BookOpen size={14} className="text-[#1d5744]" /> Courses &amp; Syllabus
                    </Link>
                    <Link
                      href="/events"
                      onClick={() => setWorkspaceOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      <CalendarDays size={14} className="text-[#1d5744]" /> Networking Events
                    </Link>
                    <Link
                      href="/co-founders"
                      onClick={() => setWorkspaceOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      <UserPlus size={14} className="text-[#1d5744]" /> Find My Co-Founder
                    </Link>
                    <Link
                      href="/jobs"
                      onClick={() => setWorkspaceOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      <Briefcase size={14} className="text-[#1d5744]" /> Explore Jobs
                    </Link>
                    {user && myProjectCount > 0 && (
                      <Link
                        href="/my-projects"
                        onClick={() => setWorkspaceOpen(false)}
                        className="mt-1 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-xs font-semibold text-emerald-800"
                      >
                        <span>My Projects</span>
                        <span className="rounded-full bg-[#0a2e24] px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {myProjectCount}
                        </span>
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Center: Wide Console Search Bar */}
            <form
              onSubmit={handleSearchSubmit}
              className="ia-console-search mx-2 hidden max-w-2xl flex-1 items-center rounded-full border border-slate-300/80 bg-[#f1f3f0] px-3.5 transition focus-within:border-[#1d5744] focus-within:bg-white focus-within:shadow-sm lg:flex"
            >
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search (/) for startups, consultants, investors and more"
                className="h-9 flex-1 bg-transparent text-[13px] text-slate-800 outline-none placeholder:text-slate-500"
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-1.5 pl-2 text-xs font-medium text-slate-700 hover:text-[#0a2e24]"
              >
                <Search size={15} />
                <span>Search</span>
              </button>
            </form>

            {/* Right: Utility Icons + Account Avatar Dropdown */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <Link
                href="/consultancy"
                title="Explore Consultants"
                className="hidden h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-[#0a2e24] md:flex"
              >
                <Sparkles size={17} />
              </Link>

              <Link
                href="/chat"
                title="Messages / Chat"
                aria-label="Open messages page"
                className="hidden h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-[#0a2e24] md:flex"
              >
                <MessageCircle size={17} />
              </Link>

              <Link
                href="/chat?compose=mail"
                title="Send Email Outreach"
                aria-label="Compose email"
                className="hidden h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-[#0a2e24] md:flex"
              >
                <Mail size={17} />
              </Link>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                title={dark ? "Switch to light mode" : "Switch to dark mode"}
                className="hidden h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-[#0a2e24] md:flex"
              >
                {dark ? <Sun size={17} /> : <Moon size={17} />}
              </button>

              {user && (
                <div className="shrink-0">
                  <NotificationBell />
                </div>
              )}

              {/* Compact Account & Panels Dropdown */}
              <div ref={menuRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  aria-label="Open panels and account menu"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full p-0.5 transition hover:bg-slate-100"
                >
                  {user ? (
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0a2e24] text-xs font-bold text-white ring-2 ring-[#dce4c9]">
                      {user.name?.charAt(0)?.toUpperCase() || user.email?.charAt(0)?.toUpperCase() || "U"}
                    </span>
                  ) : (
                    <span className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 bg-[#f3f5ef] text-[#0a2e24]">
                      <User size={15} />
                    </span>
                  )}
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="vuronix-surface absolute right-0 top-11 z-[80] w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_20px_50px_-15px_rgba(15,23,42,0.22)]"
                  >
                    {user && (
                      <div className="border-b border-slate-100 bg-slate-50/80 px-4 py-3">
                        <p className="truncate text-xs font-bold text-slate-950">
                          {user.name || user.email?.split("@")[0] || "Complete Profile"}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">{user.email || user.phone}</p>
                      </div>
                    )}

                    <div className="p-2">
                      <p className="px-2.5 pb-1 pt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Switch Workspace
                      </p>

                      {user?.role !== "admin" && (
                        <>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => switchView("user")}
                            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-slate-800 transition hover:bg-emerald-50"
                          >
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#f3f5ef] text-[#0a2e24]">
                              <Rocket size={14} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block leading-tight">Startup View</span>
                              <span className="block text-[10px] font-normal text-slate-500">
                                Profile &amp; submitted projects
                              </span>
                            </span>
                          </button>

                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => switchView("investor")}
                            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-slate-800 transition hover:bg-emerald-50"
                          >
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#f3f5ef] text-[#0a2e24]">
                              <Briefcase size={14} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block leading-tight">Investor View</span>
                              <span className="block text-[10px] font-normal text-slate-500">
                                Bids, portfolio &amp; alerts
                              </span>
                            </span>
                          </button>
                        </>
                      )}

                      <Link
                        href="/consultancy"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-slate-800 transition hover:bg-emerald-50"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#f3f5ef] text-[#0a2e24]">
                          <Sparkles size={14} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block leading-tight">Explore Consultants</span>
                          <span className="block text-[10px] font-normal text-slate-500">
                            Experts &amp; hourly booking
                          </span>
                        </span>
                      </Link>

                      <Link
                        href="/founder-panel"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-slate-800 transition hover:bg-emerald-50"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#f3f5ef] text-[#0a2e24]">
                          <User size={14} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block leading-tight">Founder Panel</span>
                          <span className="block text-[10px] font-normal text-slate-500">
                            Linked profile &amp; live chat
                          </span>
                        </span>
                      </Link>

                      <Link
                        href="/cofounder-panel"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-slate-800 transition hover:bg-emerald-50"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#f3f5ef] text-[#0a2e24]">
                          <UserPlus size={14} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block leading-tight">Co-Founder Panel</span>
                          <span className="block text-[10px] font-normal text-slate-500">
                            Co-founder profile &amp; chat
                          </span>
                        </span>
                      </Link>

                      <Link
                        href="/consultancy-panel"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-slate-800 transition hover:bg-emerald-50"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#f3f5ef] text-[#0a2e24]">
                          <User size={14} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block leading-tight">Consultants Dashboard</span>
                          <span className="block text-[10px] font-normal text-slate-500">
                            Slots, earnings &amp; payouts
                          </span>
                        </span>
                      </Link>

                      <Link
                        href="/client-panel"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-slate-800 transition hover:bg-emerald-50"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#f3f5ef] text-[#0a2e24]">
                          <User size={14} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block leading-tight">User Panel (Bookings)</span>
                          <span className="block text-[10px] font-normal text-slate-500">
                            Meetings, links &amp; chat
                          </span>
                        </span>
                      </Link>

                      {user?.role === "admin" && (
                        <Link
                          href="/admin"
                          role="menuitem"
                          onClick={() => setMenuOpen(false)}
                          className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-slate-800 transition hover:bg-amber-50"
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                            <ShieldCheck size={14} />
                          </span>
                          <span>Admin Console</span>
                        </Link>
                      )}
                    </div>

                    <div className="border-t border-slate-100 p-2">
                      {user ? (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMenuOpen(false);
                            handleLogout();
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-red-600 transition hover:bg-red-50"
                        >
                          <LogOut size={14} />
                          <span>Log out</span>
                        </button>
                      ) : (
                        <div className="space-y-1">
                          <Link
                            href="/login"
                            role="menuitem"
                            onClick={() => setMenuOpen(false)}
                            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
                          >
                            <LogIn size={14} className="text-[#1d5744]" />
                            <span>Log in</span>
                          </Link>
                          <Link
                            href="/register"
                            role="menuitem"
                            onClick={() => setMenuOpen(false)}
                            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-[#124034] transition hover:bg-emerald-50"
                          >
                            <UserPlus size={14} />
                            <span>Create Account</span>
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Always-Visible Mobile Search Bar Below Header */}
          <form
            onSubmit={handleSearchSubmit}
            className="flex items-center gap-2 border-t border-slate-100 bg-white px-3 py-2 lg:hidden"
          >
            <div className="ia-console-search flex flex-1 items-center rounded-full border border-slate-300/80 bg-[#f1f3f0] px-3 transition focus-within:border-[#1d5744] focus-within:bg-white">
              <Search size={15} className="shrink-0 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search startups, consultants, investors..."
                className="h-9 min-w-0 flex-1 bg-transparent px-2 text-xs text-slate-800 outline-none placeholder:text-slate-500"
              />
            </div>
            <button
              type="submit"
              className="vuronix-gradient-btn h-9 shrink-0 rounded-full px-4 text-xs font-semibold text-white"
            >
              Search
            </button>
          </form>
        </header>
      </div>

      {/* Left Slide-In Navigation Drawer (Desktop & Mobile, h-dvh with Log out pinned at bottom) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-[90] bg-slate-950/45 backdrop-blur-xs"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-[100] flex h-dvh w-72 flex-col justify-between border-r border-slate-200 bg-white px-4 py-4 shadow-2xl transition-transform duration-200 ${
          drawerOpen ? "translate-x-0" : "-translate-x-full pointer-events-none"
        }`}
        aria-label="Site navigation"
      >
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <Link href="/" onClick={() => setDrawerOpen(false)} className="flex items-center whitespace-nowrap">
              <span className="text-[15px] font-semibold tracking-tight text-slate-900">
                Investor Ally
              </span>
            </Link>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
              aria-label="Close navigation menu"
            >
              <X size={18} />
            </button>
          </div>

          <nav className="mt-3 flex-1 space-y-0.5 overflow-y-auto pr-1">
            {drawerLinks.map((item) => {
              const active = pathname === item.href;
              const countVal = item.countKey ? navCounts[item.countKey] : undefined;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setDrawerOpen(false)}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-[13px] font-medium transition ${
                    active
                      ? "bg-[#e9eee0] font-semibold text-[#0a2e24]"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span className="truncate">
                    {item.label}
                    {typeof countVal === "number" && (
                      <span className="ml-1 text-[11px] font-semibold text-slate-500">
                        ({countVal.toLocaleString("en-IN")})
                      </span>
                    )}
                  </span>
                </Link>
              );
            })}
            {user && myProjectCount > 0 && (
              <Link
                href="/my-projects"
                onClick={() => setDrawerOpen(false)}
                className="mt-1 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[13px] font-semibold text-emerald-800"
              >
                <span>My Projects</span>
                <span className="rounded-full bg-[#0a2e24] px-2 py-0.5 text-[10px] font-bold text-white">
                  {myProjectCount}
                </span>
              </Link>
            )}
          </nav>
        </div>

        <div className="space-y-2.5 border-t border-slate-100 pt-3">
          {/* Theme Toggle inside Sidebar Navigation */}
          <button
            type="button"
            onClick={toggleTheme}
            className="flex h-10 w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition hover:border-[#1d5744] hover:bg-[#f0f3ee]"
          >
            <span className="inline-flex items-center gap-2">
              {dark ? <Sun size={15} className="text-amber-500" /> : <Moon size={15} className="text-[#0a2e24]" />}
              <span>Appearance</span>
            </span>
            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
              {dark ? "Dark" : "Light"}
            </span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-full bg-red-50 text-xs font-bold text-red-700 transition hover:bg-red-100"
            >
              <LogOut size={14} /> Log out
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/login"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex h-10 items-center justify-center rounded-full border border-slate-300 bg-white text-xs font-semibold text-slate-800"
              >
                Log in
              </Link>
              <Link
                href="/register"
                onClick={() => setDrawerOpen(false)}
                className="vuronix-gradient-btn inline-flex h-10 items-center justify-center rounded-full text-xs font-semibold text-white"
              >
                Start free
              </Link>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
