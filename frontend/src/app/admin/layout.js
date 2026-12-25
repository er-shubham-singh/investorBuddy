"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import TiltIcon from "@/components/ui/TiltIcon";
import { PageLoader } from "@/components/ui/Loader";
import { API_URL, getPanelRouteForRole } from "@/lib/config";
import { signOutFirebase } from "@/lib/firebase";

export default function AdminLayout({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [newInquiriesCount, setNewInquiriesCount] = useState(0);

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
        fetch(`${API_URL}/admin/projects?status=pending&limit=100`, { credentials: "include" })
          .then((r) => (r.ok ? r.json() : null))
          .then((p) => {
            setPendingCount((p?.data?.projects || []).length);
          })
          .catch(() => {});
        fetch(`${API_URL}/admin/inquiries?status=new`, { credentials: "include" })
          .then((r) => (r.ok ? r.json() : null))
          .then((p) => {
            setNewInquiriesCount(p?.data?.counts?.new ?? (p?.data?.inquiries || []).length);
          })
          .catch(() => {});
      })
      .catch(() => {
        window.location.href = "/login";
      });
  }, []);

  async function handleLogout() {
    await signOutFirebase();
    await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
    window.location.href = "/login";
  }

  const nav = [
    { href: "/admin", label: "Overview", icon: "LayoutDashboard" },
    { href: "/admin/approvals", label: "Approvals", icon: "CheckCircle2" },
    { href: "/admin/projects", label: "Startups", icon: "FolderKanban" },
    { href: "/admin/investors", label: "Investors", icon: "Briefcase" },
    { href: "/admin/consultants", label: "Consultancy", icon: "Sparkles" },
    { href: "/admin/payouts", label: "Payouts", icon: "CircleDollarSign" },
    { href: "/admin/users", label: "Users", icon: "Users" },
    { href: "/admin/coupons", label: "Coupons", icon: "Ticket" },
    { href: "/admin/cms", label: "Site CMS", icon: "FileText" },
    { href: "/admin/notifications", label: "Push Broadcast", icon: "Bell" },
    { href: "/admin/inquiries", label: "Inquiries", icon: "MessageSquare" },
    { href: "/admin/analytics", label: "Analytics", icon: "BarChart3" },
    { href: "/admin/settings", label: "Settings", icon: "Settings" },
  ];

  if (checking) {
    return <PageLoader title="Verifying Admin Console" subtitle="Checking administrator permissions..." fullScreen />;
  }

  return (
    <div className="min-h-screen bg-slate-100 md:grid md:grid-cols-[240px_1fr]">
      <aside className="border-b border-slate-800 bg-slate-950 px-4 py-4 text-white md:sticky md:top-0 md:flex md:h-screen md:flex-col md:justify-between md:border-b-0 md:px-4 md:py-4">
        <div>
          <div className="flex shrink-0 items-center justify-between gap-3">
            <Link href="/admin" className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-400 font-bold text-slate-950">
                IA
              </span>
              <div>
                <span className="block font-semibold leading-tight">Admin Console</span>
                <span className="block text-[10px] text-emerald-300">Investor Ally</span>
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
            <div className="mt-3 hidden shrink-0 rounded-xl border border-white/10 bg-white/[.04] px-3 py-2 md:block">
              <p className="truncate text-xs font-semibold text-white">{user.name}</p>
              <p className="truncate text-[11px] text-slate-400">{user.email}</p>
            </div>
          )}

          <nav className="-mx-4 mt-4 flex gap-1.5 overflow-x-auto px-4 pb-1 md:mx-0 md:mt-2.5 md:flex-col md:gap-0.5 md:overflow-visible md:px-0 md:pb-0">
            {nav.map((item) => (
              <Link
                key={item.href}
                className="flex shrink-0 items-center justify-between gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white md:gap-2.5 md:py-1 md:text-[12.5px]"
                href={item.href}
              >
                <span className="flex items-center gap-2 md:gap-3">
                  <TiltIcon iconName={item.icon} size={16} />
                  {item.label}
                </span>
                {item.href === "/admin/approvals" && pendingCount > 0 && (
                  <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                    {pendingCount}
                  </span>
                )}
                {item.href === "/admin/inquiries" && newInquiriesCount > 0 && (
                  <span className="rounded-full bg-emerald-400 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                    {newInquiriesCount}
                  </span>
                )}
              </Link>
            ))}
          </nav>
        </div>

        <div className="hidden space-y-1 border-t border-white/10 pt-3 md:block">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-white/10"
          >
            <TiltIcon iconName="Globe2" size={15} /> View Public Marketplace
          </Link>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-red-300 transition hover:bg-red-500/10 hover:text-red-200"
          >
            <TiltIcon iconName="LogOut" size={15} /> Log out
          </button>
        </div>
      </aside>
      <main className="min-w-0">{children}</main>
    </div>
  );
}
