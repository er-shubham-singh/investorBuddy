"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  ChevronDown,
  LogIn,
  LogOut,
  Moon,
  Rocket,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  UserPlus,
} from "lucide-react";
import TiltIcon from "@/components/ui/TiltIcon";
import NotificationBell from "@/components/layout/NotificationBell";
import { API_URL } from "@/lib/config";
import { signOutFirebase } from "@/lib/firebase";

const navLinks = [
  { href: "/", label: "Home" },
  { href: "/startups", label: "Startups" },
  { href: "/consultancy", label: "Explore Consultants" },
  { href: "/submit-startup", label: "Add Project" },
  { href: "/pricing", label: "Pricing", hideOnCompact: true },
  { href: "/investors", label: "Investors", hideOnCompact: true },
  { href: "/about", label: "About", hideOnCompact: true },
];

export default function PublicNav() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const [user, setUser] = useState(null);
  const [myProjectCount, setMyProjectCount] = useState(0);
  const [dark, setDark] = useState(false);
  const [viewMode, setViewMode] = useState("user");

  useEffect(() => {
    const savedTheme = localStorage.getItem("ib-theme");
    if (savedTheme === "dark") {
      document.documentElement.classList.add("dark");
      setDark(true);
    }

    if (pathname.startsWith("/user-panel") || pathname.startsWith("/my-projects") || pathname.startsWith("/submit-startup")) {
      setViewMode("user");
    } else if (pathname.startsWith("/investor-panel") || pathname.startsWith("/dashboard")) {
      setViewMode("investor");
    }

    fetch(`${API_URL}/auth/me`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (payload?.data?.user) {
          const activeUser = payload.data.user;
          setUser(activeUser);
          if (!pathname.startsWith("/user-panel") && !pathname.startsWith("/investor-panel") && !pathname.startsWith("/dashboard")) {
            setViewMode(activeUser.role === "investor" ? "investor" : "user");
          }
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
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    }
    function handleEsc(e) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("ib-theme", next ? "dark" : "light");
  }

  function switchView(mode) {
    setViewMode(mode);
    setMobileOpen(false);
    if (mode === "user") {
      if (!user) {
        window.location.href = "/login?mode=user&next=/user-panel";
      } else {
        window.location.href = "/user-panel";
      }
    } else {
      if (!user || user.role !== "investor") {
        window.location.href = "/investor-panel";
      } else {
        window.location.href = "/investor-panel";
      }
    }
  }

  async function handleLogout() {
    await signOutFirebase();
    await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
    setUser(null);
    window.location.href = "/";
  }

  const isUserView = viewMode === "user";

  return (
    <>
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="vuronix-pill-border">
          <nav className="vuronix-surface flex h-14 items-center justify-between gap-2.5 rounded-full bg-white/92 px-3 backdrop-blur-xl sm:px-4">
            {/* Brand Crest + Wordmark */}
            <Link href="/" className="flex shrink-0 items-center gap-2 whitespace-nowrap">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-blue-600 via-indigo-500 to-teal-400 p-[2px] shadow-sm">
                <span className="flex h-full w-full items-center justify-center rounded-full bg-white text-slate-900">
                  <TiltIcon iconName="Building2" size={16} className="text-indigo-700" />
                </span>
              </span>
              <span className="vuronix-gradient-text whitespace-nowrap text-sm font-extrabold tracking-tight sm:text-[15px]">
                INVESTOR ALLY
              </span>
            </Link>

            {/* Center Nav Links — single crisp line */}
            <div className="hidden items-center gap-0.5 text-[13px] font-medium text-slate-600 lg:flex xl:gap-1">
              {navLinks.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 transition ${
                      item.hideOnCompact ? "hidden xl:inline-flex" : "inline-flex"
                    } ${
                      active
                        ? "bg-indigo-50 font-semibold text-indigo-600"
                        : "hover:bg-slate-100/70 hover:text-indigo-600"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}

              {user && myProjectCount > 0 && (
                <Link
                  href="/my-projects"
                  className="ml-1 inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
                >
                  <span>My Projects</span>
                  <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-bold leading-none text-white">
                    {myProjectCount}
                  </span>
                </Link>
              )}
            </div>

            {/* Right Controls: Notification Bell, Theme, and Compact Account/Panels Dropdown Icon */}
            <div className="hidden shrink-0 items-center gap-2 md:flex">
              {user && <NotificationBell />}

              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-600"
              >
                {dark ? <Sun size={16} /> : <Moon size={16} />}
              </button>

              {!user && (
                <Link
                  href="/register"
                  className="vuronix-gradient-btn inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[13px] font-semibold text-white transition hover:-translate-y-0.5"
                >
                  <span>Get Started</span>
                  <TiltIcon iconName="ArrowRight" size={14} />
                </Link>
              )}

              {/* Compact Icon Dropdown for Startup View, Investor View, Consultancy & Login */}
              <div ref={menuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  aria-label="Open panels and account menu"
                  className={`inline-flex h-9 items-center gap-1 rounded-full border pl-1.5 pr-2 transition ${
                    menuOpen
                      ? "border-indigo-300 bg-indigo-50 text-indigo-700 shadow-sm"
                      : "border-slate-200 bg-slate-50/90 text-slate-700 hover:border-indigo-300 hover:bg-white"
                  }`}
                >
                  {user ? (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-emerald-500 text-[11px] font-bold text-white">
                      {user.name?.charAt(0)?.toUpperCase() || "U"}
                    </span>
                  ) : (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-white">
                      <User size={13} />
                    </span>
                  )}
                  <ChevronDown
                    size={13}
                    className={`transition-transform duration-200 ${menuOpen ? "rotate-180" : ""}`}
                  />
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="vuronix-surface absolute right-0 top-12 z-[80] w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_20px_50px_-15px_rgba(15,23,42,0.22)]"
                  >
                    {user && (
                      <div className="border-b border-slate-100 bg-slate-50/80 px-4 py-3">
                        <p className="truncate text-xs font-bold text-slate-950">{user.name}</p>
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
                            onClick={() => {
                              setMenuOpen(false);
                              switchView("user");
                            }}
                            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-slate-800 transition hover:bg-indigo-50 hover:text-indigo-700"
                          >
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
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
                            onClick={() => {
                              setMenuOpen(false);
                              switchView("investor");
                            }}
                            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-slate-800 transition hover:bg-emerald-50 hover:text-emerald-700"
                          >
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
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
                        className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-slate-800 transition hover:bg-sky-50 hover:text-sky-700"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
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
                        href="/consultancy-panel"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-slate-800 transition hover:bg-emerald-50 hover:text-emerald-700"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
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
                        className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-slate-800 transition hover:bg-indigo-50 hover:text-indigo-700"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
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
                          className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-slate-800 transition hover:bg-amber-50 hover:text-amber-800"
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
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
                            <LogIn size={14} className="text-indigo-600" />
                            <span>Log in</span>
                          </Link>
                          <Link
                            href="/register"
                            role="menuitem"
                            onClick={() => setMenuOpen(false)}
                            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50"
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

            {/* Mobile Controls */}
            <div className="flex items-center gap-1.5 lg:hidden">
              {user && <NotificationBell />}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                className="flex h-9 w-9 items-center justify-center rounded-full text-slate-600 md:hidden"
              >
                {dark ? <Sun size={16} /> : <Moon size={16} />}
              </button>
              <button
                onClick={() => setMobileOpen((prev) => !prev)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-700"
                aria-label="Toggle navigation menu"
              >
                <TiltIcon iconName={mobileOpen ? "X" : "Menu"} size={17} />
              </button>
            </div>
          </nav>
        </div>
      </div>
    </header>

    {/* Mobile Drawer (Rendered outside <header> so fixed inset-0 maps to the true viewport) */}
    {mobileOpen && (
      <div className="vuronix-surface fixed inset-0 z-[100] flex h-dvh max-h-dvh w-full flex-col overflow-hidden bg-white/98 backdrop-blur-2xl lg:hidden">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200/80 px-5 py-3.5">
              <Link href="/" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-tr from-blue-600 via-indigo-500 to-teal-400 p-[2px]">
                  <span className="flex h-full w-full items-center justify-center rounded-full bg-white text-slate-900">
                    <TiltIcon iconName="Building2" size={16} className="text-indigo-700" />
                  </span>
                </span>
                <span className="vuronix-gradient-text text-sm font-extrabold tracking-tight">
                  INVESTOR ALLY
                </span>
              </Link>
              <button
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-700"
                aria-label="Close navigation menu"
              >
                <TiltIcon iconName="X" size={17} />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
              {user?.role !== "admin" && (
                <div className="mb-4 grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => switchView("user")}
                    className="flex flex-col items-center gap-1 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-2 py-2.5 text-[11px] font-semibold text-indigo-800"
                  >
                    <Rocket size={16} />
                    <span>Startup</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchView("investor")}
                    className="flex flex-col items-center gap-1 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-2 py-2.5 text-[11px] font-semibold text-emerald-800"
                  >
                    <Briefcase size={16} />
                    <span>Investor</span>
                  </button>
                  <Link
                    href="/consultancy"
                    onClick={() => setMobileOpen(false)}
                    className="flex flex-col items-center gap-1 rounded-2xl border border-sky-200 bg-sky-50/70 px-2 py-2.5 text-[11px] font-semibold text-sky-800"
                  >
                    <Sparkles size={16} />
                    <span>Consult</span>
                  </Link>
                </div>
              )}

              <div className="flex flex-col gap-2 text-base font-medium text-slate-700">
                {navLinks.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center justify-between rounded-2xl px-4 py-3 transition ${
                        active
                          ? "bg-indigo-50 font-semibold text-indigo-600"
                          : "hover:bg-indigo-50/70 hover:text-indigo-600"
                      }`}
                    >
                      <span>{item.label}</span>
                      <TiltIcon iconName="ArrowRight" size={15} className="opacity-60" />
                    </Link>
                  );
                })}
                {user && myProjectCount > 0 && (
                  <Link
                    href="/my-projects"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 font-semibold text-emerald-800"
                  >
                    <span className="inline-flex items-center gap-2">
                      My Projects
                      <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white">
                        {myProjectCount}
                      </span>
                    </span>
                    <TiltIcon iconName="FolderKanban" size={16} />
                  </Link>
                )}
              </div>
            </div>

            <div className="shrink-0 border-t border-slate-200/80 bg-slate-50/90 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              {user ? (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={handleLogout}
                    className="h-12 rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800"
                  >
                    Log out
                  </button>
                  <Link
                    href={user.role === "admin" ? "/admin" : isUserView ? "/user-panel" : "/investor-panel"}
                    onClick={() => setMobileOpen(false)}
                    className="vuronix-gradient-btn inline-flex h-12 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold text-white"
                  >
                    {user.role === "admin" ? "Admin Console" : isUserView ? "Startup Panel" : "Investor Panel"} →
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex h-12 items-center justify-center rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800"
                  >
                    Log in
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileOpen(false)}
                    className="vuronix-gradient-btn inline-flex h-12 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold text-white"
                  >
                    Get Started →
                  </Link>
                </div>
              )}
            </div>
      </div>
    )}
    </>
  );
}
