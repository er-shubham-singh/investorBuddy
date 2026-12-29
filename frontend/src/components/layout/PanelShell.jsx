"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Globe2,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Moon,
  Search,
  Sun,
  X,
  Zap,
} from "lucide-react";
import NotificationBell from "@/components/layout/NotificationBell";
import { getSocket } from "@/lib/socket";

/**
 * Shared Vercel Dashboard-style shell for Startup, Investor, and User panels:
 * - Desktop: sticky h-screen left sidebar with Find [F], compact vertical nav, bottom-pinned Logout
 * - Mobile: slim sticky top bar with Menu icon opening a left slide-in h-dvh drawer (Logout pinned bottom)
 */
export default function PanelShell({
  user,
  roleLabel = "Panel",
  brandSub = "Investor Ally",
  navItems = [],
  activeId = "",
  onSelect = null,
  footerLinks = [],
  headerTitle = "",
  headerLeft = null,
  headerActions = null,
  contentClassName = "mx-auto w-full max-w-[1380px] flex-1 px-4 py-5 md:px-6",
  onLogout = null,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [filterText, setFilterText] = useState("");
  const [dark, setDark] = useState(false);
  const [liveCredits, setLiveCredits] = useState(
    typeof user?.creditBalance === "number" ? user.creditBalance : null,
  );
  const filterRef = useRef(null);

  useEffect(() => {
    if (typeof user?.creditBalance === "number") {
      setLiveCredits(user.creditBalance);
    }
  }, [user?.creditBalance]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onCredits = (data) => {
      if (typeof data?.creditBalance === "number") {
        setLiveCredits(data.creditBalance);
      }
    };
    socket.on("credits_updated", onCredits);
    return () => socket.off("credits_updated", onCredits);
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem("ib-theme");
    if (saved === "dark") {
      document.documentElement.classList.add("dark");
      setDark(true);
    }
  }, []);

  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") setMobileOpen(false);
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

  const visibleItems = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return navItems;
    return navItems.filter((item) => !item.divider && item.label.toLowerCase().includes(q));
  }, [navItems, filterText]);

  const initials = String(user?.name || "IA")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  const renderSidebarInner = (isMobile = false) => (
    <div className="flex h-full flex-col justify-between">
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Top User / Panel Badge */}
        <div className="flex items-center justify-between gap-2 px-3 pb-2.5 pt-3">
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex min-w-0 items-center gap-2 rounded-lg px-1 py-1 hover:bg-slate-100"
          >
            <span className="truncate text-sm font-semibold tracking-tight text-slate-900">
              Investor Ally
            </span>
            <span className="shrink-0 rounded-full border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
              {roleLabel}
            </span>
          </Link>
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600"
              aria-label="Close menu"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Quick Find [F] */}
        <div className="px-3 pb-2">
          <div className="ia-console-search flex h-8 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs">
            <Search size={13} className="shrink-0 text-slate-400" />
            <input
              ref={isMobile ? undefined : filterRef}
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Find"
              className="min-w-0 flex-1 bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400"
            />
            <kbd className="hidden rounded border border-slate-200 bg-white px-1 py-0.5 text-[10px] font-medium text-slate-400 sm:inline">
              F
            </kbd>
          </div>
        </div>

        {/* Compact Vertical Nav */}
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-2">
          {visibleItems.map((item, idx) => {
            if (item.divider) {
              return <div key={`div-${idx}`} className="my-2 border-t border-slate-200/80" />;
            }
            const Icon = item.icon;
            const active = activeId === item.id;
            const cls = `flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition ${
              active
                ? "bg-slate-100 font-semibold text-slate-950"
                : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-950"
            }`;
            const content = (
              <>
                <span className="flex min-w-0 items-center gap-2.5">
                  {Icon && <Icon size={14} className="shrink-0" />}
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === "number" && item.badge > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      item.badgeTone === "amber"
                        ? "bg-amber-100 text-amber-800"
                        : item.badgeTone === "red"
                          ? "bg-red-100 text-red-700"
                          : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </>
            );
            if (item.href) {
              return (
                <Link
                  key={item.id || item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cls}
                >
                  {content}
                </Link>
              );
            }
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  if (onSelect) onSelect(item.id);
                }}
                className={cls}
              >
                {content}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Controls pinned to bottom of h-screen / h-dvh */}
      <div className="space-y-1.5 border-t border-slate-200 p-2.5">
        {footerLinks.map((fl) => (
          <Link
            key={fl.href}
            href={fl.href}
            onClick={() => setMobileOpen(false)}
            className="flex h-8 items-center gap-2 rounded-lg px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-950"
          >
            {fl.icon ? <fl.icon size={13} /> : <Globe2 size={13} />}
            <span className="truncate">{fl.label}</span>
          </Link>
        ))}

        {/* Quick mobile-friendly Chat & Email shortcuts (shown automatically if not already in nav) */}
        <div className="flex items-center gap-1.5 md:hidden">
          {!(activeId === "chat" || navItems.some((item) => item.href === "/chat")) && (
            <Link
              href="/chat"
              onClick={() => setMobileOpen(false)}
              className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:border-[#1d5744] hover:text-[#0a2e24]"
            >
              <MessageCircle size={12} /> Chat
            </Link>
          )}
          {!navItems.some((item) => item.href === "/chat?compose=mail") && (
            <Link
              href="/chat?compose=mail"
              onClick={() => setMobileOpen(false)}
              className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:border-[#1d5744] hover:text-[#0a2e24]"
            >
              <Mail size={12} /> Send Email
            </Link>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <Link
            href="/credits"
            onClick={() => setMobileOpen(false)}
            className="flex h-8 flex-1 items-center justify-between gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-[#124034] hover:bg-emerald-100"
          >
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <Zap size={12} className="shrink-0" />
              <span className="truncate">
                {liveCredits !== null ? `Credits · ${liveCredits} cr` : "Add Credits"}
              </span>
            </span>
            <span className="shrink-0 rounded bg-[#0a2e24] px-1.5 py-0.5 text-[9px] font-bold text-white">
              Add
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-1.5">
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex h-8 flex-1 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
          >
            <Globe2 size={13} /> Home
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

        {onLogout && (
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onLogout();
            }}
            className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-red-700 transition hover:bg-red-100"
          >
            <LogOut size={13} /> Log out
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="ia-workspace-shell min-h-screen bg-[#fafafa] lg:grid lg:grid-cols-[240px_1fr]">
      {/* Mobile Left Slide-In Drawer (h-dvh, Log out pinned at bottom) */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 h-dvh w-64 border-r border-slate-200 bg-white shadow-2xl transition-transform duration-200 lg:hidden ${
          mobileOpen ? "translate-x-0" : "-translate-x-full pointer-events-none"
        }`}
        aria-label={`${roleLabel} navigation`}
      >
        {renderSidebarInner(true)}
      </aside>

      {/* Desktop Fixed Left Sidebar (sticky h-screen) */}
      <aside className="hidden border-r border-slate-200 bg-white lg:sticky lg:top-0 lg:block lg:h-screen">
        {renderSidebarInner(false)}
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-col">
        {/* Slim Top Context Header */}
        <header className="sticky top-0 z-30 flex h-13 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur md:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 lg:hidden"
              aria-label="Open menu"
            >
              <Menu size={17} />
            </button>
            {headerLeft || (
              <span className="truncate text-sm font-semibold text-slate-900">
                {roleLabel} Panel
              </span>
            )}
          </div>

          <p className="hidden truncate text-sm font-semibold text-slate-900 md:block">
            {headerTitle}
          </p>

          <div className="flex shrink-0 items-center gap-2">
            {liveCredits !== null && (
              <Link
                href="/credits"
                title="View credits & pricing plans"
                className="hidden h-8 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-bold text-[#124034] transition hover:border-[#1d5744] md:inline-flex"
              >
                <Zap size={11} />
                <span className="tabular-nums">{liveCredits}</span>
                <span>cr</span>
              </Link>
            )}
            <Link
              href="/chat"
              title="Messages / Chat"
              aria-label="Open chat page"
              className="hidden h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-[#1d5744] hover:text-[#0a2e24] md:flex"
            >
              <MessageCircle size={15} />
            </Link>
            <Link
              href="/chat?compose=mail"
              title="Send Email Outreach"
              aria-label="Compose email"
              className="hidden h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-[#1d5744] hover:text-[#0a2e24] md:flex"
            >
              <Mail size={15} />
            </Link>
            {headerActions && (
              <div className="hidden items-center gap-2 md:flex">{headerActions}</div>
            )}
            <NotificationBell />
          </div>
        </header>

        <main className={contentClassName}>
          {children}
        </main>
      </div>
    </div>
  );
}
