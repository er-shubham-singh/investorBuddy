"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  Check,
  FolderPlus,
  LayoutDashboard,
  Lock,
  Mail,
  MessageCircle,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import PanelShell from "@/components/layout/PanelShell";
import CreditsModal from "@/components/credits/CreditsModal";
import { PageLoader } from "@/components/ui/Loader";
import { API_URL } from "@/lib/config";
import { signOutFirebase } from "@/lib/firebase";
import { disconnectSocket, getSocket } from "@/lib/socket";

const ROLE_TABS = [
  { id: "startup", label: "Startup (₹3k / ₹7k / ₹10k)" },
  { id: "investor", label: "Investor" },
  { id: "consultant", label: "Consultant" },
  { id: "client", label: "User" },
];

const ROLE_PANEL_META = {
  admin: { title: "Admin Console", backHref: "/admin", backLabel: "Admin Overview", subtitle: "All Roles" },
  investor: { title: "Investor Panel", backHref: "/dashboard", backLabel: "Investor Dashboard", subtitle: "Investor" },
  consultant: { title: "Consultants Dashboard", backHref: "/consultancy-panel", backLabel: "Consultancy Panel", subtitle: "Consultant" },
  client: { title: "User Panel", backHref: "/client-panel", backLabel: "User Panel", subtitle: "User" },
  user: { title: "Startup Panel", backHref: "/user-panel", backLabel: "Startup Panel", subtitle: "Startup" },
};

const ROLE_SUMMARY = {
  startup: "Choose ₹3,000, ₹7,000, or ₹10,000 — each includes 1 project listing slot + outreach credits.",
  investor: "Unlock direct founder chat & verified email outreach with flexible ₹ INR credit packs.",
  consultant: "Connect directly with startups & founders to grow advisory engagements.",
  client: "Simple credit packs to message consultants, founders, and investors directly.",
};

export default function CreditsPage() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [plansByRole, setPlansByRole] = useState({});
  const [tiers, setTiers] = useState([]);
  const [costs, setCosts] = useState({ top: 10, mid: 5, low: 2 });
  const [wallet, setWallet] = useState(null);
  const [activeGroup, setActiveGroup] = useState("startup");
  const [modalOpen, setModalOpen] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const [authRes, plansRes, meRes] = await Promise.all([
        fetch(`${API_URL}/auth/me`, { credentials: "include" }),
        fetch(`${API_URL}/credits/plans`),
        fetch(`${API_URL}/credits/me`, { credentials: "include" }),
      ]);
      if (authRes.ok) {
        const u = (await authRes.json())?.data?.user || null;
        setUser(u);
      } else {
        setUser(null);
      }
      if (plansRes.ok) {
        const pd = (await plansRes.json())?.data || {};
        setPlansByRole(pd.plansByRole || {});
        if (pd.costs) setCosts(pd.costs);
        if (Array.isArray(pd.tiers)) setTiers(pd.tiers);
      }
      if (meRes.ok) {
        const wd = (await meRes.json())?.data || null;
        setWallet(wd);
        if (wd?.roleGroup) setActiveGroup(wd.roleGroup);
      } else {
        setWallet(null);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    const socket = getSocket();
    if (!socket) return;
    const onCredits = (data) => {
      setWallet((prev) => (prev ? { ...prev, ...data } : data));
    };
    socket.on("credits_updated", onCredits);
    return () => socket.off("credits_updated", onCredits);
  }, []);

  async function handleLogout() {
    disconnectSocket();
    await signOutFirebase();
    await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
    window.location.href = "/";
  }

  if (loading) {
    return (
      <PageLoader
        title="Loading Your Panel Pricing"
        subtitle="Fetching role-specific plans & wallet balance..."
        fullScreen
      />
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f6f8f4] px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f0f3ee] text-[#0a2e24]">
            <Lock size={20} />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-950">Sign in to view your pricing</h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            Pricing and credit packs are shown inside your panel based on your account role (Startup, Investor, Consultant, or User).
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <Link
              href="/login?next=%2Fcredits"
              className="vuronix-gradient-btn inline-flex h-10 items-center justify-center rounded-xl text-xs font-semibold text-white"
            >
              Sign in to Panel
            </Link>
            <Link
              href="/"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isAdmin = user.role === "admin";
  const roleGroup = isAdmin ? activeGroup : wallet?.roleGroup || "startup";
  const plans = plansByRole?.[roleGroup] || [];
  const transactions = wallet?.transactions || [];
  const panelMeta = ROLE_PANEL_META[user.role] || ROLE_PANEL_META.user;

  const navItems = [
    { id: "back", label: panelMeta.backLabel, icon: LayoutDashboard, href: panelMeta.backHref },
    { id: "credits", label: "Pricing & Credits", icon: Zap, href: "/credits" },
    { id: "chat", label: "Messages / Chat", icon: MessageCircle, href: "/chat" },
  ];

  const footerLinks = [
    { label: "Browse Investors", href: "/investors", icon: Briefcase },
    { label: "YC Founders", href: "/founders", icon: Users },
    { label: "Consultants", href: "/consultancy", icon: Sparkles },
  ];

  return (
    <>
      <PanelShell
        title={panelMeta.title}
        subtitle={`${panelMeta.subtitle} Pricing`}
        headerTitle="Pricing & Credits"
        user={{ ...user, creditBalance: wallet?.creditBalance ?? user.creditBalance }}
        navItems={navItems}
        activeId="credits"
        onSelect={() => {}}
        footerLinks={footerLinks}
        onLogout={handleLogout}
      >
        <div className="space-y-6">
          {/* Role Wallet Banner */}
          <div className="ia-console-hero flex flex-col justify-between gap-5 rounded-2xl border border-slate-200 bg-[#f0f3ee] p-6 lg:flex-row lg:items-center">
            <div>
              <p className="ia-console-check inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1d5744]">
                <Zap size={14} /> {isAdmin ? "Admin Pricing View" : `${panelMeta.subtitle} Plans & Credits`}
              </p>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
                {isAdmin ? "Credit pricing across all roles" : `Pricing for your ${panelMeta.subtitle} account`}
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
                {ROLE_SUMMARY[roleGroup] || ROLE_SUMMARY.startup} Contact unlocks are tiered by profile level —{" "}
                <strong>Top Tier: {costs.top || 10} cr</strong>, <strong>Mid Tier: {costs.mid || 5} cr</strong>,{" "}
                <strong>Entry Tier: {costs.low || 2} cr</strong> (one-time per contact, unlimited messages after).
              </p>
            </div>

            <div className="grid shrink-0 grid-cols-2 gap-3 sm:flex">
              <div className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Credits Balance</p>
                <p className="mt-0.5 text-2xl font-extrabold text-slate-950 tabular-nums">
                  {Number(wallet?.creditBalance || 0)}
                </p>
              </div>
              {roleGroup === "startup" && (
                <div className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Project Slots</p>
                  <p className="mt-0.5 text-2xl font-extrabold text-[#1d6f42] tabular-nums">
                    {Number(wallet?.projectCredits || 0)}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Role Tabs (Admin Only) + One-time Unlock Info */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {isAdmin ? (
              <div className="flex flex-wrap gap-2">
                {ROLE_TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveGroup(t.id)}
                    className={`h-9 rounded-full border px-4 text-xs font-semibold transition ${
                      activeGroup === t.id
                        ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                        : "border-slate-300 bg-white text-slate-700 hover:border-[#1d5744]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            ) : (
              <span className="inline-flex h-8 items-center rounded-full border border-[#0a2e24]/20 bg-white px-3.5 text-xs font-semibold text-[#0a2e24]">
                Showing {panelMeta.subtitle} Pricing
              </span>
            )}
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#0a2e24] px-2.5 py-1 text-[11px] font-bold text-[#dce4c9]">
                Top Tier: {costs.top || 10} cr
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#eef3e8] px-2.5 py-1 text-[11px] font-bold text-[#0a2e24]">
                Mid Tier: {costs.mid || 5} cr
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                Entry Tier: {costs.low || 2} cr
              </span>
            </div>
          </div>

          {/* Tiered Credit Level Breakdown */}
          {tiers.length > 0 && (
            <div className="grid gap-3 md:grid-cols-3">
              {tiers.map((tier) => (
                <div key={tier.id} className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${tier.badgeClass}`}>
                      {tier.label}
                    </span>
                    <span className="text-sm font-extrabold text-slate-950 tabular-nums">
                      {tier.credits} credits <span className="text-[10px] font-medium text-slate-500">once</span>
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{tier.description}</p>
                </div>
              ))}
            </div>
          )}

          {/* 3 Pricing Cards */}
          <div className="grid gap-5 md:grid-cols-3">
            {plans.map((plan) => (
              <article
                key={plan.id}
                className={`flex flex-col justify-between rounded-2xl border p-6 transition ${
                  plan.recommended
                    ? "border-[#0a2e24] bg-[#f4f7f1] shadow-lg ring-1 ring-[#0a2e24]/15"
                    : "border-slate-200 bg-white hover:border-[#1d5744]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-bold text-slate-950">{plan.name}</h2>
                    {plan.badge && (
                      <span className="rounded-full bg-[#dce4c9] px-2.5 py-0.5 text-[10px] font-bold text-[#0a2e24]">
                        {plan.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-4 text-4xl font-extrabold tracking-tight text-slate-950 tabular-nums">
                    ₹{Number(plan.priceInr).toLocaleString("en-IN")}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-white px-2.5 py-0.5 text-xs font-bold text-[#124034]">
                      <Sparkles size={12} /> {plan.credits} Credits
                    </span>
                    {plan.projectSlots > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                        <FolderPlus size={12} /> {plan.projectSlots} Project Listing
                      </span>
                    )}
                  </div>
                  <p className="mt-3 text-xs text-slate-600">{plan.tagline}</p>

                  <ul className="mt-5 space-y-2.5 text-xs text-slate-700">
                    {(plan.features || []).map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check size={14} className="mt-0.5 shrink-0 text-[#1d6f42]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="vuronix-gradient-btn mt-6 inline-flex h-11 w-full items-center justify-center rounded-xl text-sm font-semibold text-white"
                >
                  Choose {plan.name}
                </button>
              </article>
            ))}
          </div>

          {/* Transaction History */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-bold text-slate-950">Credit Transaction History</h2>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="text-xs font-semibold text-[#1d5744] hover:underline"
              >
                + Add Credits
              </button>
            </div>
            {transactions.length === 0 ? (
              <p className="px-5 py-10 text-center text-xs text-slate-500">
                No credit transactions yet. Choose any plan above to top up your wallet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {transactions.map((tx) => (
                  <div key={tx._id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <div>
                      <p className="font-semibold text-slate-900">{tx.description}</p>
                      <p className="text-[11px] text-slate-400">
                        {new Date(tx.createdAt).toLocaleString("en-IN")}
                        {tx.projectSlotsDelta
                          ? ` · ${tx.projectSlotsDelta > 0 ? "+" : ""}${tx.projectSlotsDelta} project slot`
                          : ""}
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className={`font-bold ${tx.amount >= 0 ? "text-emerald-700" : "text-red-600"}`}>
                        {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} cr
                      </p>
                      <p className="text-[10px] text-slate-400">Bal: {tx.balanceAfter}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </PanelShell>

      <CreditsModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        roleGroup={roleGroup}
        showRoleSwitcher={isAdmin}
        currentBalance={Number(wallet?.creditBalance || 0)}
        onSuccess={() => loadAll()}
      />
    </>
  );
}
