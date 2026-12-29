"use client";

import Link from "next/link";
import { LogOut, ShieldAlert } from "lucide-react";
import TiltCard3D from "@/components/ui/TiltCard3D";
import TiltIcon from "@/components/ui/TiltIcon";
import { API_URL, getPanelRouteForRole } from "@/lib/config";
import { signOutFirebase } from "@/lib/firebase";

const ROLE_META = {
  user: { label: "Startup", panelName: "Startup Panel", href: "/user-panel", mode: "user" },
  founder: { label: "Founder", panelName: "Founder Panel", href: "/founder-panel", mode: "founder" },
  cofounder: { label: "Co-Founder", panelName: "Co-Founder Panel", href: "/cofounder-panel", mode: "cofounder" },
  investor: { label: "Investor / AI Angel", panelName: "Investor & AI Angel Panel", href: "/investor-panel", mode: "investor" },
  consultant: { label: "Consultant", panelName: "Consultants Dashboard", href: "/consultancy-panel", mode: "consultant" },
  client: { label: "User (Client)", panelName: "User Panel", href: "/client-panel", mode: "client" },
  admin: { label: "Admin", panelName: "Admin Console", href: "/admin", mode: "user" },
};

export default function PanelAccessGate({ user, requiredRole, targetPath }) {
  const current = ROLE_META[user?.role] || ROLE_META.user;
  const required = ROLE_META[requiredRole] || ROLE_META.user;
  const myPanelHref = getPanelRouteForRole(user?.role);

  async function handleLogoutAndSwitch() {
    await signOutFirebase();
    await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
    const loginUrl = `/login?mode=${required.mode}&next=${encodeURIComponent(targetPath || required.href)}`;
    window.location.href = loginUrl;
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#faf8f4] px-4 py-10">
      <TiltCard3D
        intensity={5}
        lift={-3}
        className="w-full max-w-lg rounded-3xl border border-amber-200 bg-white p-8 text-center shadow-lg"
      >
        <div className="card-3d-depth">
          <TiltIcon
            iconName="ShieldCheck"
            variant="glass"
            float
            size={26}
            className="mx-auto h-14 w-14 rounded-2xl border border-amber-200/80 bg-amber-50/60 text-amber-700 backdrop-blur-md"
          />

          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-800">
            <ShieldAlert size={13} />
            Signed in as {current.label}
          </span>

          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950">
            {required.label} Account Required
          </h1>

          <p className="mt-2 text-sm leading-6 text-slate-600">
            You are currently logged in as <strong>{current.label}</strong>
            {user?.email || user?.phone ? ` (${user.email || user.phone})` : ""}. Each role panel is kept strictly separate — please log out from your <strong>{current.label}</strong> account first to sign in to the <strong>{required.panelName}</strong>.
          </p>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link
              href={myPanelHref}
              className="vuronix-gradient-btn inline-flex h-11 items-center justify-center rounded-full px-5 text-xs font-semibold text-white transition hover:-translate-y-0.5 sm:text-sm"
            >
              Go to {current.panelName} →
            </Link>
            <button
              type="button"
              onClick={handleLogoutAndSwitch}
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white px-5 text-xs font-semibold text-slate-800 transition hover:border-red-300 hover:bg-red-50 hover:text-red-700 sm:text-sm"
            >
              <LogOut size={14} />
              Log out &amp; Login as {required.label}
            </button>
          </div>
        </div>
      </TiltCard3D>
    </main>
  );
}
