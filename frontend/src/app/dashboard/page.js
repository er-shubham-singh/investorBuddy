"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import TiltIcon from "@/components/ui/TiltIcon";
import TiltCard3D from "@/components/ui/TiltCard3D";
import { API_URL, INDUSTRIES, LIFECYCLE_STAGES } from "@/lib/config";
import { formatCurrency, formatFullCurrency, getLifecycleBadgeStyle } from "@/lib/format";

const CHART_COLORS = ["#059669", "#0f172a", "#0284c7", "#d97706"];

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");

  const [myProjects, setMyProjects] = useState([]);
  const [availableStartups, setAvailableStartups] = useState([]);
  const [interests, setInterests] = useState([]);
  const [summary, setSummary] = useState(null);
  const [interestMode, setInterestMode] = useState("founder");

  const [investorProfile, setInvestorProfile] = useState(null);
  const [cofounderProfile, setCofounderProfile] = useState(null);
  const [saveMsg, setSaveMsg] = useState("");
  const [commitModalOpen, setCommitModalOpen] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [quickEmail, setQuickEmail] = useState("nisha@investorsbuddy.com");
  const [quickPassword, setQuickPassword] = useState("Investor123!");
  const [quickLoginError, setQuickLoginError] = useState("");
  const [quickLoggingIn, setQuickLoggingIn] = useState(false);

  async function loadAll() {
    try {
      const meRes = await fetch(`${API_URL}/auth/me`, { credentials: "include" });
      if (!meRes.ok) {
        setLoading(false);
        return;
      }
      const mePayload = await meRes.json();
      const activeUser = mePayload?.data?.user;
      setUser(activeUser);

      const urlTab = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("tab") : null;
      const validTabs = ["overview", "investments", "cofounder", "startups", "recoz", "thesis"];
      if (urlTab && validTabs.includes(urlTab)) setActiveTab(urlTab);
      else if (activeUser.role === "investor") setActiveTab("investments");
      else if (activeUser.role === "cofounder") setActiveTab("cofounder");
      else setActiveTab("overview");

      const [projRes, intRes, invRes, cfRes, pubRes] = await Promise.all([
        fetch(`${API_URL}/projects/mine`, { credentials: "include" }),
        fetch(`${API_URL}/interests/mine`, { credentials: "include" }),
        fetch(`${API_URL}/investors/me`, { credentials: "include" }),
        fetch(`${API_URL}/cofounders/mine`, { credentials: "include" }),
        fetch(`${API_URL}/projects?limit=30`, { credentials: "include" }),
      ]);

      if (projRes.ok) setMyProjects((await projRes.json())?.data?.projects || []);
      if (intRes.ok) {
        const iPayload = await intRes.json();
        setInterests(iPayload?.data?.interests || []);
        setSummary(iPayload?.data?.summary || null);
        setInterestMode(iPayload?.data?.mode || "founder");
      }
      if (invRes.ok) setInvestorProfile((await invRes.json())?.data?.investor || null);
      if (cfRes.ok) setCofounderProfile((await cfRes.json())?.data?.cofounder || null);
      if (pubRes.ok) setAvailableStartups((await pubRes.json())?.data?.projects || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleLogout() {
    await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
    window.location.href = "/";
  }

  async function updateInterestStatus(id, status) {
    const res = await fetch(`${API_URL}/interests/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setInterests((prev) => prev.map((item) => (item._id === id ? { ...item, status } : item)));
    }
  }

  async function saveInvestorProfile(event) {
    event.preventDefault();
    setSaveMsg("");
    const form = new FormData(event.currentTarget);
    const res = await fetch(`${API_URL}/investors/profile`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        name: form.get("name"),
        type: form.get("type"),
        location: form.get("location"),
        thesis: form.get("thesis"),
        industries: String(form.get("industries") || "").split(",").map((s) => s.trim()).filter(Boolean),
        focusLifecycleStages: form.getAll("focusLifecycleStages"),
        geographicPreferences: String(form.get("regions") || "Global").split(",").map((s) => s.trim()).filter(Boolean),
        ticketSize: { min: Number(form.get("minTicket") || 0), max: Number(form.get("maxTicket") || 0) },
      }),
    });
    const payload = await res.json();
    if (res.ok) {
      setInvestorProfile(payload.data.investor);
      setSaveMsg("Global Investor Profile updated.");
    } else {
      setSaveMsg(payload.message || "Unable to update profile.");
    }
  }

  async function saveCofounderProfile(event) {
    event.preventDefault();
    setSaveMsg("");
    const form = new FormData(event.currentTarget);
    const res = await fetch(`${API_URL}/cofounders/profile`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        name: form.get("name"),
        location: form.get("location"),
        availability: form.get("availability"),
        experience: form.get("experience"),
        skills: String(form.get("skills") || "").split(",").map((s) => s.trim()).filter(Boolean),
        industries: String(form.get("industries") || "").split(",").map((s) => s.trim()).filter(Boolean),
        startupInterests: String(form.get("startupInterests") || "").split(",").map((s) => s.trim()).filter(Boolean),
      }),
    });
    const payload = await res.json();
    if (res.ok) {
      setCofounderProfile(payload.data.cofounder);
      setSaveMsg("Co-Founder Profile published & updated.");
    } else {
      setSaveMsg(payload.message || "Unable to update co-founder profile.");
    }
  }

  async function handleQuickCommit(event) {
    event.preventDefault();
    setCommitting(true);
    const form = new FormData(event.currentTarget);
    const projectId = form.get("projectId");
    const ticketAmount = Number(form.get("ticketAmount") || 0);
    const equityPercent = Number(form.get("equityPercent") || 0);
    const message = form.get("message") || "Committed via Investor Panel";

    try {
      const res = await fetch(`${API_URL}/projects/${projectId}/interest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          investorName: investorProfile?.name || user.name,
          investorEmail: user.email,
          investorType: investorProfile?.type || "Angel Investor",
          organization: investorProfile?.name || user.name,
          location: investorProfile?.location || "Global",
          ticketAmount,
          equityPercent,
          commitDirect: true,
          message,
        }),
      });
      if (res.ok) {
        setCommitModalOpen(false);
        await loadAll();
      }
    } finally {
      setCommitting(false);
    }
  }

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-100 text-sm text-slate-600">
        Loading Investor & Co-Founder Panel...
      </div>
    );
  }

  async function handleQuickPanelLogin(event) {
    event.preventDefault();
    setQuickLoginError("");
    setQuickLoggingIn(true);
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: quickEmail, password: quickPassword }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.message || "Unable to sign in");
      await loadAll();
    } catch (err) {
      setQuickLoginError(err.message);
    } finally {
      setQuickLoggingIn(false);
    }
  }

  if (!user) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 px-5 py-10">
        <TiltCard3D intensity={5} lift={-3} className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl">
          <TiltIcon iconName="CircleDollarSign" variant="emerald" float size={24} className="mx-auto h-14 w-14" />
          <h1 className="mt-5 text-2xl font-semibold text-slate-950">Investor & Partner Panel</h1>
          <p className="mt-2 text-sm text-slate-600">
            Pre-filled with demo Investor credentials (<strong className="text-slate-900">Nisha Rao</strong>) so you can view the Investor Panel immediately.
          </p>

          <form onSubmit={handleQuickPanelLogin} className="mt-5 space-y-3 text-left">
            <input
              type="email"
              required
              value={quickEmail}
              onChange={(e) => setQuickEmail(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm"
            />
            <input
              type="password"
              required
              value={quickPassword}
              onChange={(e) => setQuickPassword(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm"
            />
            {quickLoginError && <p className="text-xs font-medium text-red-600">{quickLoginError}</p>}
            <button
              disabled={quickLoggingIn}
              className="vuronix-gradient-btn h-11 w-full rounded-full text-sm font-semibold text-white disabled:opacity-60"
            >
              {quickLoggingIn ? "Signing in..." : "Open Investor Panel →"}
            </button>
          </form>

          <div className="mt-5 flex flex-wrap justify-center gap-3 text-xs">
            <Link href="/login" className="font-semibold text-indigo-600 hover:underline">
              Switch Role on Login Page
            </Link>
            <span className="text-slate-300">·</span>
            <Link href="/register" className="font-semibold text-slate-700 hover:underline">
              Create Account
            </Link>
            <span className="text-slate-300">·</span>
            <Link href="/" className="text-slate-500 hover:text-slate-900">
              Back to Main Site
            </Link>
          </div>
        </TiltCard3D>
      </main>
    );
  }

  const tabs = [
    { id: "overview", label: "Overview", icon: "LayoutDashboard" },
    { id: "investments", label: "Investor Panel", icon: "CircleDollarSign" },
    { id: "cofounder", label: "Co-Founder Panel", icon: "UserPlus" },
    { id: "startups", label: "Founder Panel", icon: "Rocket" },
    { id: "recoz", label: "Recoz Studio Panel", icon: "Sparkles" },
    { id: "thesis", label: "Investor Profile", icon: "Briefcase" },
  ];

  const investedList = interests.filter((i) => i.status === "invested");
  const totalInvested = summary?.totalInvested ?? investedList.reduce((acc, i) => acc + Number(i.ticketAmount || 0), 0);
  const activePipeline = summary?.activePipeline ?? 0;
  const stageChartData = summary?.byStage?.length ? summary.byStage : [{ name: "No investments yet", amount: 0 }];
  const originChartData = summary?.byOrigin?.filter((o) => o.amount > 0) || [];

  return (
    <div className="min-h-screen bg-slate-100 md:grid md:grid-cols-[260px_1fr]">
      {/* Sidebar */}
      <aside className="border-b border-slate-800 bg-slate-950 px-4 py-5 text-white md:flex md:min-h-screen md:flex-col md:justify-between md:border-b-0 md:px-5 md:py-6">
        <div>
          <Link href="/" className="flex items-center gap-3">
            <TiltIcon iconName="Building2" variant="emerald" size={18} className="h-9 w-9" />
            <div>
              <span className="block font-semibold">Partner Panel</span>
              <span className="block text-[10px] uppercase tracking-wider text-emerald-300">
                {user.role} Portal
              </span>
            </div>
          </Link>

          <div className="mt-5 rounded-2xl border border-white/10 bg-white/[.04] p-3">
            <p className="truncate text-sm font-semibold text-white">{user.name}</p>
            <p className="truncate text-xs text-slate-400">{user.email}</p>
          </div>

          <nav className="mt-5 flex gap-2 overflow-x-auto md:flex-col md:overflow-visible">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  setSaveMsg("");
                  setActiveTab(tab.id);
                }}
                className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${
                  activeTab === tab.id
                    ? "bg-emerald-500/20 font-semibold text-emerald-300"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <TiltIcon iconName={tab.icon} size={17} />
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="mt-4 hidden space-y-2 border-t border-white/10 pt-4 md:block">
          <Link href="/startups" className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-white/10">
            <TiltIcon iconName="Globe2" size={15} /> Explore Live Startups
          </Link>
          <Link href="/submit-startup" className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/10">
            <TiltIcon iconName="Plus" size={15} /> Register Startup
          </Link>
          {user.role === "admin" && (
            <Link href="/admin" className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-white/10">
              <TiltIcon iconName="ShieldCheck" size={15} /> Switch to Admin Console
            </Link>
          )}
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <TiltIcon iconName="LogOut" size={15} /> Log out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="min-w-0">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-5 md:px-8">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700">
              <TiltIcon iconName="Clock" size={13} /> Investor & Co-Founder Command Center
            </p>
            <h1 className="mt-1 text-xl font-semibold text-slate-950">
              {tabs.find((t) => t.id === activeTab)?.label}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setCommitModalOpen(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-slate-950 px-4 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <TiltIcon iconName="CircleDollarSign" size={15} /> Commit Investment
            </button>
            <Link
              href="/startups"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 hover:border-emerald-300"
            >
              Browse Deals <TiltIcon iconName="ArrowUpRight" size={14} />
            </Link>
            <button
              onClick={handleLogout}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
            >
              <TiltIcon iconName="LogOut" size={14} /> Log out
            </button>
          </div>
        </header>

        <section className="space-y-6 p-5 md:p-8">
          {saveMsg && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
              {saveMsg}
            </div>
          )}

          {/* KPI Strip (always visible on overview & investments) */}
          {(activeTab === "overview" || activeTab === "investments") && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                ["Total Invested", formatFullCurrency(totalInvested), "CircleDollarSign", "emerald", `${summary?.investedCount ?? investedList.length} confirmed deals`],
                ["Startups Backed", summary?.startupsBacked ?? investedList.length, "Building2", "orb", "Recoz & External portfolio"],
                ["Active Deal Pipeline", formatFullCurrency(activePipeline), "Clock", "glass", "Pending & connected reviews"],
                ["My Listed Ventures", myProjects.length, "Rocket", "orb", "Submitted startups"],
              ].map(([label, value, iconName, variant, sub]) => (
                <TiltCard3D key={label} intensity={7} lift={-4} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="card-3d-depth flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
                    <TiltIcon iconName={iconName} variant={variant} float size={18} className="h-10 w-10" />
                  </div>
                  <p className="card-3d-depth mt-3 text-2xl font-semibold text-slate-950 md:text-3xl">{value}</p>
                  <p className="card-3d-depth-sm mt-1 text-xs text-slate-500">{sub}</p>
                </TiltCard3D>
              ))}
            </div>
          )}

          {/* OVERVIEW TAB */}
          {activeTab === "overview" && (
            <div className="grid gap-6 lg:grid-cols-2">
              <TiltCard3D intensity={4} lift={-3} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-semibold text-slate-950">Capital Deployed by Startup Stage</h2>
                <p className="text-xs text-slate-500">MVP vs In-Market vs Multi-Round Funded</p>
                <div className="mt-4 h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stageChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip formatter={(val) => formatFullCurrency(val)} />
                      <Bar dataKey="amount" fill="#059669" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </TiltCard3D>

              <TiltCard3D intensity={4} lift={-3} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-semibold text-slate-950">Recoz Innovations vs External Split</h2>
                <p className="text-xs text-slate-500">Portfolio allocation across studio & open deals</p>
                {originChartData.length > 0 ? (
                  <div className="mt-4 h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={originChartData} dataKey="amount" nameKey="name" cx="50%" cy="50%" outerRadius={85} label>
                          {originChartData.map((_, i) => (
                            <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(val) => formatFullCurrency(val)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="flex h-64 flex-col items-center justify-center text-center text-sm text-slate-500">
                    <TiltIcon iconName="Sparkles" variant="orb" size={22} className="mb-3 h-11 w-11" />
                    Commit an investment from the Deal Room or button above to visualize your allocation.
                  </div>
                )}
              </TiltCard3D>
            </div>
          )}

          {/* MY INVESTMENTS TAB */}
          {(activeTab === "investments" || activeTab === "overview") && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
                <div>
                  <h2 className="font-semibold text-slate-950">
                    {interestMode === "founder" ? "Incoming Investor Commitments & Inquiries" : "Investment Portfolio & Commitments Ledger"}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Track exact capital invested per startup, stage, equity, and live deal status
                  </p>
                </div>
                <button
                  onClick={() => setCommitModalOpen(true)}
                  className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  + New Investment
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Startup</th>
                      <th className="px-5 py-3">Origin & Stage</th>
                      <th className="px-5 py-3">Amount Invested / Ticket</th>
                      <th className="px-5 py-3">Equity</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Deal Room</th>
                    </tr>
                  </thead>
                  <tbody>
                    {interests.length ? (
                      interests.map((item) => (
                        <tr key={item._id} className="border-t border-slate-100 hover:bg-slate-50/70">
                          <td className="px-5 py-4">
                            <p className="font-semibold text-slate-950">
                              {interestMode === "founder" ? `${item.investorName} → ${item.project?.name || ""}` : item.project?.name || "Startup"}
                            </p>
                            <p className="text-xs text-slate-500">
                              {item.project?.industry || "Venture"} · {item.stageInterest || item.project?.stage}
                            </p>
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex flex-wrap gap-1.5">
                              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                item.project?.originType === "recoz" ? "bg-slate-950 text-emerald-300" : "bg-slate-100 text-slate-700"
                              }`}>
                                {item.project?.originType === "recoz" ? "Recoz" : "External"}
                              </span>
                              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getLifecycleBadgeStyle(item.project?.lifecycleStage)}`}>
                                {item.project?.lifecycleStage || "MVP"}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-4 font-semibold text-slate-950">
                            {formatFullCurrency(item.ticketAmount)}
                          </td>
                          <td className="px-5 py-4 text-xs text-slate-600">
                            {item.equityPercent ? `${item.equityPercent}%` : "—"}
                          </td>
                          <td className="px-5 py-4">
                            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
                              item.status === "invested"
                                ? "bg-emerald-100 text-emerald-800"
                                : item.status === "connected"
                                  ? "bg-sky-50 text-sky-700"
                                  : item.status === "declined"
                                    ? "bg-red-50 text-red-700"
                                    : "bg-amber-50 text-amber-800"
                            }`}>
                              {item.status}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right whitespace-nowrap">
                            {interestMode === "founder" && item.status === "pending" && (
                              <button
                                onClick={() => updateInterestStatus(item._id, "invested")}
                                className="mr-3 text-xs font-semibold text-emerald-700"
                              >
                                Confirm Invested
                              </button>
                            )}
                            {item.project?.slug && (
                              <Link href={`/startups/${item.project.slug}`} className="text-xs font-semibold text-slate-800 hover:text-emerald-700">
                                Open →
                              </Link>
                            )}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="6" className="px-5 py-12 text-center text-slate-500">
                          No investments recorded yet. Click <strong>+ New Investment</strong> or browse startups to invest!
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CO-FOUNDER HUB TAB */}
          {activeTab === "cofounder" && (
            <div className="grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
              <form onSubmit={saveCofounderProfile} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-950">My Co-Founder Profile</h2>
                    <p className="text-xs text-slate-500">Visible to Recoz Innovations teams & global founders seeking partners</p>
                  </div>
                  <TiltIcon iconName="UserPlus" variant="orb" float size={18} className="h-10 w-10" />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Full Name
                    <input name="name" required defaultValue={cofounderProfile?.name || user.name} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Availability
                    <select name="availability" defaultValue={cofounderProfile?.availability || "Full-time"} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal">
                      <option value="Full-time">Full-time</option>
                      <option value="Part-time">Part-time</option>
                      <option value="Advisory">Advisory</option>
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    City & Country
                    <input name="location" defaultValue={cofounderProfile?.location || ""} placeholder="Bangalore, India" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Target Industries (comma separated)
                    <input name="industries" defaultValue={(cofounderProfile?.industries || ["AI & Data", "FinTech"]).join(", ")} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" />
                  </label>
                </div>

                <label className="block text-xs font-semibold text-slate-700">
                  Core Skills (comma separated)
                  <input name="skills" required defaultValue={(cofounderProfile?.skills || []).join(", ")} placeholder="Rust, Distributed Systems, B2B GTM" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" />
                </label>

                <label className="block text-xs font-semibold text-slate-700">
                  Startup Interests (comma separated)
                  <input name="startupInterests" defaultValue={(cofounderProfile?.startupInterests || []).join(", ")} placeholder="Recoz Ventures, AI Infrastructure, FinTech" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" />
                </label>

                <label className="block text-xs font-semibold text-slate-700">
                  Experience & Track Record
                  <textarea name="experience" required rows="3" defaultValue={cofounderProfile?.experience || ""} placeholder="Describe your engineering, product, or GTM track record..." className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal" />
                </label>

                <button className="h-11 rounded-xl bg-slate-950 px-6 text-sm font-semibold text-white hover:bg-emerald-700">
                  Save & Publish Co-Founder Profile
                </button>
              </form>

              <div className="space-y-4">
                <TiltCard3D intensity={5} lift={-3} className="rounded-2xl border border-slate-900 bg-slate-950 p-6 text-white shadow-lg">
                  <TiltIcon iconName="Sparkles" variant="emerald" float size={18} className="h-10 w-10" />
                  <h3 className="mt-4 text-lg font-semibold">Partner with Recoz & External Startups</h3>
                  <p className="mt-2 text-xs leading-6 text-slate-300">
                    Explore open MVP and In-Market ventures looking for technical or commercial co-founders, or launch your own startup directly on Investors Buddy.
                  </p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    <Link href="/co-founders" className="rounded-full bg-emerald-400 px-4 py-2 text-xs font-semibold text-slate-950">
                      Co-Founder Directory
                    </Link>
                    <Link href="/submit-startup" className="rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-white">
                      Launch Startup
                    </Link>
                  </div>
                </TiltCard3D>
              </div>
            </div>
          )}

          {/* MY STARTUPS TAB */}
          {activeTab === "startups" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-slate-950">My Registered Startups</h2>
                <Link href="/submit-startup" className="rounded-xl bg-slate-950 px-4 py-2 text-xs font-semibold text-white">
                  + Register Startup
                </Link>
              </div>
              {myProjects.length ? (
                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  {myProjects.map((project) => (
                    <TiltCard3D key={project._id} intensity={6} lift={-3} className="rounded-2xl border border-slate-200 bg-white p-5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-semibold text-slate-950">{project.name}</h3>
                          <p className="mt-1 text-xs text-slate-500">
                            {project.originType === "recoz" ? "Recoz Innovations" : "External"} · {project.lifecycleStage} · {formatCurrency(project.fundingRaised)} / {formatCurrency(project.fundingRequired)}
                          </p>
                        </div>
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize">
                          {project.status}
                        </span>
                      </div>
                      <div className="mt-4 flex justify-between border-t border-slate-100 pt-3 text-xs">
                        <span className="text-slate-500">{project.stage}</span>
                        <Link href={`/startups/${project.slug}`} className="font-semibold text-emerald-700">
                          Preview Deal Room →
                        </Link>
                      </div>
                    </TiltCard3D>
                  ))}
                </div>
              ) : (
                <p className="mt-6 text-sm text-slate-500">You have not registered any startups yet.</p>
              )}
            </div>
          )}

          {/* RECOZ STUDIO PANEL TAB */}
          {activeTab === "recoz" && (
            <div className="space-y-6">
              <TiltCard3D intensity={4} lift={-3} className="rounded-2xl border border-slate-900 bg-slate-950 p-6 text-white shadow-lg">
                <div className="card-3d-depth flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                      <TiltIcon iconName="Sparkles" size={12} /> Recoz Innovations Venture Studio
                    </span>
                    <h2 className="mt-3 text-2xl font-semibold">Recoz Innovations Portfolio Panel</h2>
                    <p className="mt-1 text-xs text-slate-300">
                      All ventures incubated and engineered inside Recoz Innovations across MVP, In-Market, and Multi-Round stages.
                    </p>
                  </div>
                  <Link href="/submit-startup" className="vuronix-gradient-btn rounded-full px-5 py-2.5 text-xs font-semibold text-white">
                    + Add Recoz Venture
                  </Link>
                </div>
              </TiltCard3D>

              <div className="grid gap-4 md:grid-cols-2">
                {availableStartups
                  .filter((p) => p.originType === "recoz")
                  .map((p) => (
                    <TiltCard3D key={p._id} intensity={7} lift={-4} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div className="card-3d-depth flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-semibold text-slate-950">{p.name}</h3>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {p.cohortName || "Recoz Portfolio"} · {p.industry} · {p.stage}
                          </p>
                        </div>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getLifecycleBadgeStyle(p.lifecycleStage)}`}>
                          {p.lifecycleStage}
                        </span>
                      </div>
                      <p className="card-3d-depth-sm mt-2 line-clamp-2 text-xs text-slate-600">{p.shortDescription}</p>
                      <div className="card-3d-depth-sm mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                        <span className="font-semibold text-emerald-700">
                          {formatCurrency(p.fundingRaised)} / {formatCurrency(p.fundingRequired)}
                        </span>
                        <Link href={`/startups/${p.slug}`} className="font-semibold text-indigo-600 hover:underline">
                          Open Deal Room →
                        </Link>
                      </div>
                    </TiltCard3D>
                  ))}
              </div>
            </div>
          )}

          {/* INVESTOR THESIS TAB */}
          {activeTab === "thesis" && (
            <form onSubmit={saveInvestorProfile} className="max-w-3xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-950">Global Investor Profile & Thesis</h2>
                  <p className="text-xs text-slate-500">Appears in the Global Investors directory for founders worldwide</p>
                </div>
                <TiltIcon iconName="Globe2" variant="orb" float size={18} className="h-10 w-10" />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-semibold text-slate-700">
                  Investor / Firm Name
                  <input name="name" required defaultValue={investorProfile?.name || user.name} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Investor Type
                  <select name="type" defaultValue={investorProfile?.type || "Angel Investor"} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal">
                    <option>Angel Investor</option>
                    <option>VC Firm</option>
                    <option>Family Office</option>
                    <option>Corporate Investor</option>
                    <option>Syndicate</option>
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Location
                  <input name="location" defaultValue={investorProfile?.location || ""} placeholder="Mumbai / Singapore / London" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Geographic Preferences
                  <input name="regions" defaultValue={(investorProfile?.geographicPreferences || ["Global"]).join(", ")} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Min Ticket (USD)
                  <input name="minTicket" type="number" defaultValue={investorProfile?.ticketSize?.min || 25000} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Max Ticket (USD)
                  <input name="maxTicket" type="number" defaultValue={investorProfile?.ticketSize?.max || 1000000} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" />
                </label>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-700">Target Lifecycle Stages</p>
                <div className="mt-2 flex flex-wrap gap-4">
                  {LIFECYCLE_STAGES.map((l) => (
                    <label key={l.value} className="flex items-center gap-2 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        name="focusLifecycleStages"
                        value={l.value}
                        defaultChecked={
                          investorProfile?.focusLifecycleStages?.length
                            ? investorProfile.focusLifecycleStages.includes(l.value)
                            : true
                        }
                        className="h-4 w-4 accent-emerald-600"
                      />
                      {l.label}
                    </label>
                  ))}
                </div>
              </div>

              <label className="block text-xs font-semibold text-slate-700">
                Industries (comma separated)
                <input name="industries" defaultValue={(investorProfile?.industries || INDUSTRIES.slice(0, 3)).join(", ")} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" />
              </label>

              <label className="block text-xs font-semibold text-slate-700">
                Investment Thesis
                <textarea name="thesis" rows="3" defaultValue={investorProfile?.thesis || ""} placeholder="Describe the stages, sectors, and founders you back..." className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal" />
              </label>

              <button className="h-11 rounded-xl bg-slate-950 px-6 text-sm font-semibold text-white hover:bg-emerald-700">
                Save Investor Thesis
              </button>
            </form>
          )}
        </section>
      </main>

      {/* Quick Commit Investment Modal */}
      {commitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <button onClick={() => setCommitModalOpen(false)} className="absolute right-5 top-5 rounded-full border border-slate-200 p-2 text-slate-500">
              <TiltIcon iconName="X" size={16} />
            </button>
            <h3 className="text-xl font-semibold text-slate-950">Commit New Investment</h3>
            <p className="mt-1 text-xs text-slate-500">Select any published Recoz Innovations or external startup to invest.</p>
            <form onSubmit={handleQuickCommit} className="mt-4 space-y-3">
              <label className="block text-xs font-semibold text-slate-700">
                Select Startup
                <select name="projectId" required className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal">
                  {availableStartups.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} ({p.originType === "recoz" ? "Recoz" : "External"} · {p.stage})
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Amount (USD)
                  <input name="ticketAmount" type="number" min="1000" defaultValue={50000} required className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" />
                </label>
                <label className="block text-xs font-semibold text-slate-700">
                  Equity % (optional)
                  <input name="equityPercent" type="number" step="0.1" min="0" max="100" defaultValue={1.5} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" />
                </label>
              </div>
              <textarea name="message" rows="2" placeholder="Investment note..." className="w-full rounded-xl border border-slate-200 p-3 text-sm" />
              <button disabled={committing} className="h-11 w-full rounded-xl bg-slate-950 text-sm font-semibold text-white hover:bg-emerald-700">
                {committing ? "Recording Investment..." : "Confirm & Add to Portfolio"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
