"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import TiltIcon from "@/components/ui/TiltIcon";
import { API_URL, getPanelRouteForRole } from "@/lib/config";

export default function AdminLayout({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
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
      })
      .catch(() => {
        window.location.href = "/login";
      });
  }, []);

  async function handleLogout() {
    await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
    window.location.href = "/login";
  }

  const nav = [
    { href: "/admin", label: "Overview", icon: "LayoutDashboard" },
    { href: "/admin/approvals", label: "Approvals", icon: "CheckCircle2" },
    { href: "/admin/projects", label: "Startups", icon: "FolderKanban" },
    { href: "/admin/investors", label: "Investors", icon: "Briefcase" },
    { href: "/admin/users", label: "Users", icon: "Users" },
    { href: "/admin/analytics", label: "Analytics", icon: "BarChart3" },
    { href: "/admin/settings", label: "Settings", icon: "Settings" },
  ];

  if (checking) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-100 text-sm text-slate-600">
        Verifying Admin Console access...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 md:grid md:grid-cols-[240px_1fr]">
      <aside className="border-b border-slate-800 bg-slate-950 px-4 py-4 text-white md:flex md:min-h-screen md:flex-col md:justify-between md:border-b-0 md:px-5 md:py-6">
        <div>
          <div className="flex items-center justify-between gap-3">
            <Link href="/admin" className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-400 font-bold text-slate-950">
                IB
              </span>
              <div>
                <span className="block font-semibold">Admin Console</span>
                <span className="block text-[10px] text-emerald-300">Recoz × IB</span>
              </div>
            </Link>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/15 md:hidden"
            >
              <TiltIcon iconName="LogOut" size={14} /> Log out
            </button>
          </div>

          {user && (
            <div className="mt-4 hidden rounded-xl border border-white/10 bg-white/[.04] px-3 py-2.5 md:block">
              <p className="truncate text-xs font-semibold text-white">{user.name}</p>
              <p className="truncate text-[11px] text-slate-400">{user.email}</p>
            </div>
          )}

          <nav className="mt-5 flex gap-2 overflow-x-auto md:flex-col md:overflow-visible">
            {nav.map((item) => (
              <Link
                key={item.href}
                className="flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-300 transition hover:bg-white/10 hover:text-white"
                href={item.href}
              >
                <TiltIcon iconName={item.icon} size={17} />
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="hidden space-y-2 border-t border-white/10 pt-4 md:block">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-white/10"
          >
            <TiltIcon iconName="Globe2" size={15} /> View Public Marketplace
          </Link>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-red-300 transition hover:bg-red-500/10 hover:text-red-200"
          >
            <TiltIcon iconName="LogOut" size={15} /> Log out
          </button>
        </div>
      </aside>
      <main className="min-w-0">{children}</main>
    </div>
  );
}
