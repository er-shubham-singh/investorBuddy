"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Moon, Sun } from "lucide-react";
import TiltIcon from "@/components/ui/TiltIcon";
import { API_URL, getPanelRouteForRole } from "@/lib/config";

const navLinks = [
  { href: "/", label: "Home" },
  { href: "/startups", label: "Startups" },
  { href: "/startups?originType=recoz", label: "Recoz Portfolio" },
  { href: "/investors", label: "Investors" },
  { href: "/co-founders", label: "Co-Founders" },
  { href: "/panels", label: "Panels" },
  { href: "/about", label: "About" },
];

export default function PublicNav() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [dark, setDark] = useState(false);
  const [isRecozQuery, setIsRecozQuery] = useState(false);

  useEffect(() => {
    setIsRecozQuery(window.location.search.includes("originType=recoz"));
    const savedTheme = localStorage.getItem("ib-theme");
    if (savedTheme === "dark") {
      document.documentElement.classList.add("dark");
      setDark(true);
    }

    fetch(`${API_URL}/auth/me`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (payload?.data?.user) setUser(payload.data.user);
      })
      .catch(() => {});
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

  async function handleLogout() {
    await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
    setUser(null);
    window.location.href = "/";
  }

  const panelLabel = user
    ? user.role === "admin"
      ? "Admin Console"
      : user.role === "investor"
        ? "Investor Panel"
        : user.role === "cofounder"
          ? "Co-Founder Panel"
          : "Founder Panel"
    : "Get Started";

  const panelHref = user ? getPanelRouteForRole(user.role) : "/register";

  return (
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <div className="vuronix-pill-border">
          <nav className="vuronix-surface flex h-14 items-center justify-between rounded-full bg-white/92 px-3 backdrop-blur-xl sm:px-5">
            {/* Circular Brand Crest + Wordmark */}
            <Link href="/" className="flex shrink-0 items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-tr from-blue-600 via-indigo-500 to-teal-400 p-[2px] shadow-sm">
                <span className="flex h-full w-full items-center justify-center rounded-full bg-white text-slate-900">
                  <TiltIcon iconName="Building2" size={16} className="text-indigo-700" />
                </span>
              </span>
              <span className="vuronix-gradient-text text-sm font-extrabold tracking-tight sm:text-base">
                INVESTORS BUDDY
              </span>
            </Link>

            {/* Center Navigation Links */}
            <div className="hidden items-center gap-1 text-[13px] font-medium text-slate-600 lg:flex">
              {navLinks.map((item) => {
                const isRecozLink = item.href.includes("originType=recoz");
                const active = isRecozLink
                  ? pathname === "/startups" && isRecozQuery
                  : item.href === "/startups"
                    ? pathname === "/startups" && !isRecozQuery
                    : pathname === item.href;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-full px-3 py-1.5 transition ${
                      active
                        ? "bg-indigo-50 font-semibold text-indigo-600"
                        : "hover:bg-slate-100/70 hover:text-indigo-600"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>

            {/* Right Controls: Theme Toggle, Contact/Login, Gradient Get Started Pill */}
            <div className="hidden items-center gap-3 md:flex">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-600"
              >
                {dark ? <Sun size={16} /> : <Moon size={16} />}
              </button>

              {user ? (
                <button
                  onClick={handleLogout}
                  className="text-[13px] font-medium text-slate-600 transition hover:text-slate-950"
                >
                  Log out
                </button>
              ) : (
                <Link
                  href="/login"
                  className="text-[13px] font-medium text-slate-600 transition hover:text-indigo-600"
                >
                  Log in
                </Link>
              )}

              <Link
                href={panelHref}
                className="vuronix-gradient-btn inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-white transition hover:-translate-y-0.5"
              >
                <span>{panelLabel}</span>
                <TiltIcon iconName="ArrowRight" size={14} />
              </Link>
            </div>

            {/* Mobile Controls */}
            <div className="flex items-center gap-2 lg:hidden">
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

        {/* Full-Screen Mobile Drawer (h-screen) with Bottom-Pinned Auth Actions */}
        {mobileOpen && (
          <div className="vuronix-surface fixed inset-0 z-50 flex h-screen w-full flex-col justify-between bg-white/98 backdrop-blur-2xl lg:hidden">
            {/* Top Bar */}
            <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4">
              <Link href="/" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-tr from-blue-600 via-indigo-500 to-teal-400 p-[2px]">
                  <span className="flex h-full w-full items-center justify-center rounded-full bg-white text-slate-900">
                    <TiltIcon iconName="Building2" size={16} className="text-indigo-700" />
                  </span>
                </span>
                <span className="vuronix-gradient-text text-sm font-extrabold tracking-tight">
                  INVESTORS BUDDY
                </span>
              </Link>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label="Toggle color theme"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-600"
                >
                  {dark ? <Sun size={16} /> : <Moon size={16} />}
                </button>
                <button
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-700"
                  aria-label="Close navigation menu"
                >
                  <TiltIcon iconName="X" size={17} />
                </button>
              </div>
            </div>

            {/* Scrollable Navigation Links */}
            <div className="flex-1 overflow-y-auto px-5 py-6">
              <div className="flex flex-col gap-2 text-base font-medium text-slate-700">
                {navLinks.map((item) => {
                  const isRecozLink = item.href.includes("originType=recoz");
                  const active = isRecozLink
                    ? pathname === "/startups" && isRecozQuery
                    : item.href === "/startups"
                      ? pathname === "/startups" && !isRecozQuery
                      : pathname === item.href;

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
                <Link
                  href="/submit-startup"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between rounded-2xl px-4 py-3 transition hover:bg-indigo-50/70 hover:text-indigo-600"
                >
                  <span>Submit Startup</span>
                  <TiltIcon iconName="Rocket" size={15} className="text-indigo-600" />
                </Link>
              </div>
            </div>

            {/* Bottom Fixed Action Bar */}
            <div className="shrink-0 border-t border-slate-200/80 bg-slate-50/80 px-5 py-4">
              {user ? (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={handleLogout}
                    className="h-12 rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800"
                  >
                    Log out
                  </button>
                  <Link
                    href={panelHref}
                    onClick={() => setMobileOpen(false)}
                    className="vuronix-gradient-btn inline-flex h-12 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold text-white"
                  >
                    {panelLabel} →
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
      </div>
    </header>
  );
}
