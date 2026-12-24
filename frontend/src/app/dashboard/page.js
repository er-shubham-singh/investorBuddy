"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  Briefcase,
  Building2,
  Check,
  CheckCheck,
  CircleDollarSign,
  Clock,
  Compass,
  Eye,
  EyeOff,
  Filter,
  Globe,
  Globe2,
  LayoutDashboard,
  Link2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Rocket,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  User,
  UserCircle,
  Users,
  X,
} from "lucide-react";
import FirebaseAuthButton from "@/components/auth/FirebaseAuthButton";
import NotificationBell from "@/components/layout/NotificationBell";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL, BID_TYPES, INDUSTRIES, LIFECYCLE_STAGES } from "@/lib/config";
import { signOutFirebase } from "@/lib/firebase";
import {
  formatBidderCount,
  formatCurrency,
  formatFullCurrency,
  getStageBadgeStyle,
} from "@/lib/format";

const CHART_COLORS = ["#059669", "#4f46e5", "#0284c7", "#d97706", "#0d9488"];

const STATUS_META = {
  invested: {
    label: "Invested",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-500",
  },
  connected: {
    label: "Connected",
    badge: "bg-sky-50 text-sky-700 border-sky-200",
    dot: "bg-sky-500",
  },
  pending: {
    label: "Pending",
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    dot: "bg-amber-500",
  },
  declined: {
    label: "Declined",
    badge: "bg-red-50 text-red-700 border-red-200",
    dot: "bg-red-500",
  },
};

function getInitials(name) {
  return String(name || "IB")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function timeAgo(dateValue) {
  if (!dateValue) return "";
  const diffSec = Math.floor((Date.now() - new Date(dateValue).getTime()) / 1000);
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState("investments");

  const [myProjects, setMyProjects] = useState([]);
  const [availableStartups, setAvailableStartups] = useState([]);
  const [interests, setInterests] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [summary, setSummary] = useState(null);
  const [interestMode, setInterestMode] = useState("investor");

  const [investorProfile, setInvestorProfile] = useState(null);
  const [cofounderProfile, setCofounderProfile] = useState(null);
  const [personalForm, setPersonalForm] = useState({
    name: "",
    email: "",
    phone: "",
    whatsappNumber: "",
    location: "",
    company: "",
    designation: "",
    bio: "",
    linkedin: "",
    website: "",
  });
  const [savingPersonal, setSavingPersonal] = useState(false);
  const [sendingVerify, setSendingVerify] = useState(false);

  const [commitModalOpen, setCommitModalOpen] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [committing, setCommitting] = useState(false);

  // Portfolio table filters
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("newest");

  // Guest quick login
  const [quickIdentifier, setQuickIdentifier] = useState("");
  const [quickPassword, setQuickPassword] = useState("");
  const [quickShowPassword, setQuickShowPassword] = useState(false);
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
      setPersonalForm({
        name: activeUser?.name || "",
        email: activeUser?.email || "",
        phone: activeUser?.phone || "",
        whatsappNumber: activeUser?.whatsappNumber || "",
        location: activeUser?.location || "",
        company: activeUser?.company || "",
        designation: activeUser?.designation || "",
        bio: activeUser?.bio || "",
        linkedin: activeUser?.linkedin || "",
        website: activeUser?.website || "",
      });

      const urlTab =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("tab")
          : null;
      if (urlTab === "startups") {
        window.location.replace("/my-projects");
        return;
      }
      const validTabs = ["overview", "investments", "cofounder", "thesis"];
      if (urlTab && validTabs.includes(urlTab)) setActiveTab(urlTab);
      else if (activeUser.role === "cofounder") setActiveTab("cofounder");
      else setActiveTab("investments");

      const [projRes, intRes, invRes, cfRes, pubRes, notifRes] = await Promise.all([
        fetch(`${API_URL}/projects/mine`, { credentials: "include" }),
        fetch(`${API_URL}/interests/mine`, { credentials: "include" }),
        fetch(`${API_URL}/investors/me`, { credentials: "include" }),
        fetch(`${API_URL}/cofounders/mine`, { credentials: "include" }),
        fetch(`${API_URL}/projects?limit=30`, { credentials: "include" }),
        fetch(`${API_URL}/notifications?audience=investor&limit=15`, {
          credentials: "include",
        }),
      ]);

      if (projRes.ok) setMyProjects((await projRes.json())?.data?.projects || []);
      if (intRes.ok) {
        const iPayload = await intRes.json();
        setInterests(iPayload?.data?.interests || []);
        setSummary(iPayload?.data?.summary || null);
        setInterestMode(iPayload?.data?.mode || "investor");
      }
      if (invRes.ok) setInvestorProfile((await invRes.json())?.data?.investor || null);
      if (cfRes.ok) setCofounderProfile((await cfRes.json())?.data?.cofounder || null);
      if (pubRes.ok) {
        const list = (await pubRes.json())?.data?.projects || [];
        setAvailableStartups(list);
        const firstOpen = list.find((p) => p.bidStatus !== "closed");
        if (firstOpen) setSelectedProjectId((prev) => prev || firstOpen._id);
      }
      if (notifRes.ok) setNotifications((await notifRes.json())?.data?.notifications || []);
    } catch {
      toast.error("Unable to load dashboard data. Please refresh.", {
        title: "Connection error",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function switchTab(tabId) {
    setActiveTab(tabId);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tabId);
      window.history.replaceState({}, "", url.toString());
    }
  }

  async function handleLogout() {
    await signOutFirebase();
    await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" }).catch(
      () => {},
    );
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
      setInterests((prev) =>
        prev.map((item) => (item._id === id ? { ...item, status } : item)),
      );
      toast.success(`Bid status marked as ${status}.`, { title: "Updated" });
    } else {
      toast.error("Unable to update bid status.", { title: "Update failed" });
    }
  }

  async function markAllNotificationsRead() {
    await fetch(`${API_URL}/notifications/read-all`, {
      method: "PATCH",
      credentials: "include",
    }).catch(() => {});
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    toast.success("All alerts marked as read.");
  }

  function focusProfileField(key) {
    if (typeof document === "undefined") return;
    const el = document.querySelector(`[data-investor-profile-field="${key}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => el.focus(), 180);
    }
  }

  async function handleSendInvestorVerifyEmail() {
    const typedEmail = String(personalForm.email || "").trim().toLowerCase();
    const savedEmail = String(user?.email || "").trim().toLowerCase();
    if (!savedEmail) {
      toast.warning("Please enter and save your email address first, then verify it.");
      focusProfileField("email");
      return;
    }
    if (typedEmail && typedEmail !== savedEmail) {
      toast.warning("Save your profile first so we send the verification code to your new email.");
      return;
    }
    setSendingVerify(true);
    try {
      const r = await fetch(`${API_URL}/auth/send-email-verification`, {
        method: "POST",
        credentials: "include",
      });
      const payload = await r.json();
      if (!r.ok) throw new Error(payload.message || "Unable to send verification email.");
      if (payload.data?.alreadyVerified) {
        setUser((prev) => (prev ? { ...prev, isEmailVerified: true } : prev));
        toast.success("Your email address is already verified!");
      } else {
        window.location.href = `/verify-email?next=${encodeURIComponent("/dashboard?tab=thesis")}`;
      }
    } catch (err) {
      toast.error(err.message || "Unable to send verification email.");
    } finally {
      setSendingVerify(false);
    }
  }

  async function savePersonalProfile(event) {
    event.preventDefault();
    setSavingPersonal(true);
    try {
      const res = await fetch(`${API_URL}/auth/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(personalForm),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.message || "Unable to save personal details.");
      const updatedUser = payload.data?.user;
      setUser(updatedUser);
      setPersonalForm({
        name: updatedUser?.name || "",
        email: updatedUser?.email || "",
        phone: updatedUser?.phone || "",
        whatsappNumber: updatedUser?.whatsappNumber || "",
        location: updatedUser?.location || "",
        company: updatedUser?.company || "",
        designation: updatedUser?.designation || "",
        bio: updatedUser?.bio || "",
        linkedin: updatedUser?.linkedin || "",
        website: updatedUser?.website || "",
      });
      toast.success(payload.message || "Your profile details are updated!", {
        title: payload.data?.verificationEmailSent
          ? "Verification email sent"
          : updatedUser?.profileCompletion === 100
            ? "Profile 100% complete"
            : "Profile saved",
      });
    } catch (err) {
      toast.error(err.message || "Unable to save personal details.", {
        title: "Save failed",
      });
    } finally {
      setSavingPersonal(false);
    }
  }

  async function saveInvestorProfile(event) {
    event.preventDefault();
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
        industries: String(form.get("industries") || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        focusLifecycleStages: form.getAll("focusLifecycleStages"),
        geographicPreferences: String(form.get("regions") || "Global")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        ticketSize: {
          min: Number(form.get("minTicket") || 0),
          max: Number(form.get("maxTicket") || 0),
        },
      }),
    });
    const payload = await res.json();
    if (res.ok) {
      setInvestorProfile(payload.data.investor);
      toast.success("Your Investor Profile & thesis are up to date.", {
        title: "Profile saved",
      });
    } else {
      toast.error(payload.message || "Unable to update investor profile.", {
        title: "Save failed",
      });
    }
  }

  async function saveCofounderProfile(event) {
    event.preventDefault();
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
        skills: String(form.get("skills") || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        industries: String(form.get("industries") || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        startupInterests: String(form.get("startupInterests") || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      }),
    });
    const payload = await res.json();
    if (res.ok) {
      setCofounderProfile(payload.data.cofounder);
      toast.success("Co-Founder profile published & updated.", {
        title: "Profile saved",
      });
    } else {
      toast.error(payload.message || "Unable to update co-founder profile.", {
        title: "Save failed",
      });
    }
  }

  async function handleQuickCommit(event) {
    event.preventDefault();
    setCommitting(true);
    const form = new FormData(event.currentTarget);
    const projectId = form.get("projectId");
    const ticketAmount = Number(form.get("ticketAmount") || 0);
    const equityPercent = Number(form.get("equityPercent") || 0);
    const bidType = form.get("bidType") || "Equity";
    const commitDirect = form.get("commitDirect") === "on";
    const message = form.get("message") || "Bid placed via Investor Panel";

    if (!projectId) {
      toast.error("Please select an open project to bid on.");
      setCommitting(false);
      return;
    }
    if (!ticketAmount || ticketAmount <= 0) {
      toast.error("Please enter a valid bid amount in ₹ INR.");
      setCommitting(false);
      return;
    }

    try {
      const res = await fetch(`${API_URL}/projects/${projectId}/bid`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          investorName: investorProfile?.name || user.name,
          investorEmail: user.email || "",
          investorType: investorProfile?.type || "Angel Investor",
          organization: investorProfile?.name || user.name,
          location: investorProfile?.location || "India",
          ticketAmount,
          bidType,
          equityPercent,
          commitDirect,
          message,
        }),
      });
      const payload = await res.json();
      if (res.ok) {
        setCommitModalOpen(false);
        toast.success(
          commitDirect
            ? `Confirmed ${formatFullCurrency(ticketAmount)} investment in your portfolio.`
            : `Your ${formatFullCurrency(ticketAmount)} bid has been placed!`,
          { title: commitDirect ? "Investment confirmed" : "Bid submitted" },
        );
        await loadAll();
      } else {
        toast.error(payload.message || "Unable to place bid.", {
          title: "Bid failed",
        });
      }
    } finally {
      setCommitting(false);
    }
  }

  async function handleQuickPanelLogin(event) {
    event.preventDefault();
    setQuickLoggingIn(true);
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          identifier: quickIdentifier.trim(),
          password: quickPassword,
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.message || "Unable to sign in");
      if (payload.data?.user?.role === "admin") {
        window.location.href = "/admin";
        return;
      }
      if (payload.data?.user?.role !== "investor") {
        await fetch(`${API_URL}/auth/logout`, {
          method: "POST",
          credentials: "include",
        }).catch(() => {});
        toast.warning(
          "This account is a Startup account. Please use an Investor account for this panel.",
          { title: "Investor account required" },
        );
        return;
      }
      toast.success("Welcome to your Investor Panel!", { title: "Signed in" });
      await loadAll();
    } catch (err) {
      toast.error(err.message || "Unable to sign in", {
        title: "Sign in failed",
      });
    } finally {
      setQuickLoggingIn(false);
    }
  }

  // Computed metrics & filtered list
  const investedList = useMemo(
    () => interests.filter((i) => i.status === "invested"),
    [interests],
  );

  const statusCounts = useMemo(() => {
    const counts = { all: interests.length, invested: 0, connected: 0, pending: 0, declined: 0 };
    for (const item of interests) {
      if (counts[item.status] !== undefined) counts[item.status] += 1;
    }
    return counts;
  }, [interests]);

  const filteredInterests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = interests.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        item.project?.name,
        item.project?.industry,
        item.project?.stage,
        item.bidType,
        item.investorName,
        item.status,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    const sorted = [...list];
    if (sortBy === "amount_desc") {
      sorted.sort((a, b) => Number(b.ticketAmount || 0) - Number(a.ticketAmount || 0));
    } else if (sortBy === "amount_asc") {
      sorted.sort((a, b) => Number(a.ticketAmount || 0) - Number(b.ticketAmount || 0));
    } else {
      sorted.sort(
        (a, b) =>
          new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime(),
      );
    }
    return sorted;
  }, [interests, statusFilter, searchQuery, sortBy]);

  const unreadAlertCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications],
  );

  const openStartups = useMemo(
    () => availableStartups.filter((p) => p.bidStatus !== "closed"),
    [availableStartups],
  );

  const selectedProject = useMemo(
    () => openStartups.find((p) => p._id === selectedProjectId) || openStartups[0] || null,
    [openStartups, selectedProjectId],
  );

  const trimmedQuickId = quickIdentifier.trim();
  const isQuickPhoneLike =
    trimmedQuickId.length > 0 &&
    !trimmedQuickId.includes("@") &&
    /^[\d+\s()-]+$/.test(trimmedQuickId);

  if (loading) {
    return (
      <PageLoader
        title="Loading Investor Panel"
        subtitle="Fetching your bids, portfolio & live alerts..."
        fullScreen
      />
    );
  }

  // Logged-out Investor Gate
  if (!user) {
    return (
      <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-slate-50 px-4 py-6 sm:px-5 sm:py-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 left-1/2 h-[360px] w-[640px] -translate-x-1/2 rounded-full bg-emerald-500/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.3]"
          style={{
            backgroundImage: "radial-gradient(rgba(100,116,139,0.22) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />

        <div className="relative z-10 w-full max-w-[440px]">
          {/* Top Minimal Brand Bar */}
          <div className="mb-4 flex items-center justify-between px-1 sm:mb-5">
            <Link href="/" className="inline-flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-500 to-emerald-400 p-[1.5px] shadow-sm sm:h-9 sm:w-9">
                <span className="flex h-full w-full items-center justify-center rounded-[10px] bg-white">
                  <Building2 size={15} className="text-indigo-600" />
                </span>
              </span>
              <span className="vuronix-gradient-text text-xs font-extrabold tracking-tight sm:text-sm">
                INVESTOR ALLY
              </span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm transition hover:border-emerald-200 hover:text-emerald-700"
            >
              <ArrowLeft size={12} />
              Home
            </Link>
          </div>

          <div className="overflow-hidden rounded-[24px] border border-slate-200/90 bg-white/95 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.16)] backdrop-blur-xl sm:rounded-[28px]">
            <div className="h-1 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-500" />
            <div className="p-5 sm:p-8">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Investor View
                  </span>
                  <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-950">
                    Investor Panel
                  </h1>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 sm:text-sm">
                    Sign in to bid in ₹ INR, track your portfolio, and receive live alerts.
                  </p>
                </div>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-700 sm:h-11 sm:w-11">
                  <CircleDollarSign size={20} />
                </span>
              </div>

              <FirebaseAuthButton
                label="Continue with Google"
                accountType="investor"
                onSuccess={() => loadAll()}
                className="mt-5"
              />

              <div className="my-4 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400 sm:my-5 sm:text-[11px]">
                <span className="h-px flex-1 bg-slate-200" />
                <span>Or email / mobile number</span>
                <span className="h-px flex-1 bg-slate-200" />
              </div>

              <form onSubmit={handleQuickPanelLogin} autoComplete="off" className="space-y-3.5 text-left">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Email or Mobile Number
                  </label>
                  <div className="relative">
                    {isQuickPhoneLike ? (
                      <Phone size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-600" />
                    ) : (
                      <Mail size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    )}
                    <input
                      type="text"
                      required
                      inputMode={isQuickPhoneLike ? "tel" : "email"}
                      placeholder="Email or mobile number"
                      value={quickIdentifier}
                      onChange={(e) => setQuickIdentifier(e.target.value)}
                      className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 text-sm outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 sm:h-12"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Password
                  </label>
                  <div className="relative">
                    <Lock size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type={quickShowPassword ? "text" : "password"}
                      required
                      placeholder="Enter your password"
                      value={quickPassword}
                      onChange={(e) => setQuickPassword(e.target.value)}
                      className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-11 text-sm outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 sm:h-12"
                    />
                    <button
                      type="button"
                      onClick={() => setQuickShowPassword((prev) => !prev)}
                      aria-label={quickShowPassword ? "Hide password" : "Show password"}
                      className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-700"
                    >
                      {quickShowPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <button
                  disabled={quickLoggingIn}
                  className="vuronix-gradient-btn h-11 w-full rounded-xl text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:opacity-60 sm:h-12"
                >
                  {quickLoggingIn ? (
                    <ButtonLoader label="Signing in..." />
                  ) : (
                    "Sign In as Investor →"
                  )}
                </button>
              </form>

              <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-center">
                <p className="text-xs text-slate-500 sm:text-sm">
                  New investor?{" "}
                  <Link
                    href="/register?mode=investor&next=/investor-panel"
                    className="font-semibold text-indigo-600 hover:underline"
                  >
                    Create investor account
                  </Link>
                </p>
                <Link
                  href="/user-panel"
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  <Rocket size={13} className="text-indigo-600" />
                  Switch to Startup View
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  // Strict separation: Startup accounts cannot open Investor Panel without logging in as Investor
  if (user.role !== "investor" && user.role !== "admin") {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 px-5 py-10">
        <div className="w-full max-w-md overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-xl">
          <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 to-orange-500" />
          <div className="p-8 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-600">
              <Lock size={24} />
            </span>
            <span className="mt-4 inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-800">
              Investor Account Required
            </span>
            <h1 className="mt-3 text-2xl font-bold text-slate-950">
              Log in as Investor to Access
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              You are currently signed in as a <strong>Startup</strong> account ({user.email || user.phone}). Startup View and Investor View are kept strictly separate.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={async () => {
                  await signOutFirebase();
                  await fetch(`${API_URL}/auth/logout`, {
                    method: "POST",
                    credentials: "include",
                  }).catch(() => {});
                  window.location.href = "/login?mode=investor&next=/investor-panel";
                }}
                className="vuronix-gradient-btn inline-flex h-11 items-center justify-center rounded-full px-6 text-sm font-semibold text-white"
              >
                Log in as Investor →
              </button>
              <Link
                href="/user-panel"
                className="inline-flex h-11 items-center justify-center rounded-full border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                Back to Startup View
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const tabs = [
    { id: "investments", label: "Bids & Portfolio", icon: CircleDollarSign },
    { id: "overview", label: "Analytics", icon: LayoutDashboard },
    { id: "thesis", label: "Investor Profile", icon: Briefcase },
  ];

  const totalInvested =
    summary?.totalInvested ??
    investedList.reduce((acc, i) => acc + Number(i.ticketAmount || 0), 0);
  const activePipeline = summary?.activePipeline ?? 0;
  const totalCommittedAndPending = interests
    .filter((i) => i.status !== "declined")
    .reduce((acc, i) => acc + Number(i.ticketAmount || 0), 0);
  const avgBid = interests.length
    ? Math.round(totalCommittedAndPending / Math.max(1, interests.filter((i) => i.status !== "declined").length))
    : 0;
  const stageChartData = summary?.byStage?.length
    ? summary.byStage
    : [{ name: "No investments yet", amount: 0 }];
  const hasStageChartData = stageChartData.length > 0 && stageChartData.some((d) => Number(d.amount) > 0);

  return (
    <div className="min-h-screen bg-slate-50 lg:grid lg:grid-cols-[260px_1fr]">
      {/* Refined Light Sidebar */}
      <aside className="border-b border-slate-200 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:justify-between lg:border-b-0 lg:border-r">
        <div>
          {/* Brand */}
          <div className="flex items-center justify-between px-5 py-4 lg:border-b lg:border-slate-100 lg:py-5">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-500 to-emerald-400 p-[1.5px] shadow-sm">
                <span className="flex h-full w-full items-center justify-center rounded-[10px] bg-white">
                  <Building2 size={16} className="text-indigo-600" />
                </span>
              </span>
              <div>
                <span className="block text-sm font-extrabold tracking-tight text-slate-950">
                  INVESTOR <span className="text-emerald-600">ALLY</span>
                </span>
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Investor Panel
                </span>
              </div>
            </Link>
            <div className="lg:hidden">
              <NotificationBell />
            </div>
          </div>

          {/* User Chip */}
          <div className="mx-4 mt-4 hidden items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3 lg:flex">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-xs font-bold text-white shadow-sm">
              {getInitials(user.name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-slate-950">{user.name}</p>
              <p className="truncate text-[11px] text-slate-500">
                {user.email || user.phone || "Investor"}
              </p>
            </div>
          </div>

          {/* Nav Links */}
          <nav className="flex gap-1.5 overflow-x-auto px-4 pb-2 pt-2 lg:mt-5 lg:flex-col lg:overflow-visible lg:pb-0">
            <p className="mb-1 hidden px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 lg:block">
              Workspace
            </p>
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => switchTab(tab.id)}
                  className={`flex shrink-0 items-center justify-between gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-left text-xs font-semibold transition lg:py-2.5 ${
                    active
                      ? "bg-slate-950 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon size={15} className={active ? "text-emerald-300" : "text-slate-400"} />
                    {tab.label}
                  </span>
                  {tab.id === "investments" && unreadAlertCount > 0 && (
                    <span
                      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold ${
                        active ? "bg-emerald-400 text-slate-950" : "bg-red-50 text-red-600"
                      }`}
                    >
                      {unreadAlertCount}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Mobile Quick Links */}
            <Link
              href="/startups"
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 lg:hidden"
            >
              <Compass size={14} className="text-slate-400" />
              Startups
            </Link>
            <Link
              href="/my-projects"
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 lg:hidden"
            >
              <Rocket size={14} className="text-slate-400" />
              My Projects
            </Link>
            <Link
              href="/user-panel"
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 lg:hidden"
            >
              <Users size={14} className="text-slate-400" />
              Startup View
            </Link>

            <p className="mb-1 mt-5 hidden px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 lg:block">
              Explore
            </p>
            <Link
              href="/startups"
              className="hidden items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 lg:flex"
            >
              <Compass size={16} className="text-slate-400" />
              Browse Live Startups
            </Link>
            <Link
              href="/my-projects"
              className="hidden items-center justify-between rounded-xl px-3.5 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 lg:flex"
            >
              <span className="flex items-center gap-2.5">
                <Rocket size={16} className="text-slate-400" />
                My Projects
              </span>
              {myProjects.length > 0 && (
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                  {myProjects.length}
                </span>
              )}
            </Link>
            <Link
              href="/user-panel"
              className="hidden items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 lg:flex"
            >
              <Users size={16} className="text-slate-400" />
              Startup View
            </Link>
            {user.role === "admin" && (
              <Link
                href="/admin"
                className="hidden items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50 lg:flex"
              >
                <ShieldCheck size={16} />
                Admin Console
              </Link>
            )}
          </nav>
        </div>

        {/* Bottom Actions */}
        <div className="hidden border-t border-slate-100 p-4 lg:block">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-red-50 hover:text-red-600"
          >
            <LogOut size={15} />
            Log out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="min-w-0">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/92 px-4 py-3.5 backdrop-blur-xl sm:px-5 sm:py-4 md:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-emerald-700 sm:text-[11px]">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Investor Portfolio &amp; Bidding
              </div>
              <h1 className="mt-0.5 text-lg font-bold tracking-tight text-slate-950 sm:text-2xl">
                {tabs.find((t) => t.id === activeTab)?.label}
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <div className="hidden lg:block">
                <NotificationBell />
              </div>
              <Link
                href="/startups"
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 sm:h-10 sm:flex-none sm:px-3.5"
              >
                Browse Deals
                <ArrowUpRight size={14} />
              </Link>
              {user.role === "investor" && (
                <button
                  onClick={() => setCommitModalOpen(true)}
                  className="vuronix-gradient-btn inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-white transition hover:-translate-y-0.5 sm:h-10 sm:flex-none sm:px-4"
                >
                  <Plus size={15} />
                  Place Bid
                </button>
              )}
              <button
                onClick={handleLogout}
                aria-label="Log out"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 sm:h-10 sm:w-10 lg:hidden"
              >
                <LogOut size={14} />
              </button>
            </div>
          </div>
        </header>

        <section className="mx-auto max-w-7xl space-y-5 p-4 sm:space-y-6 sm:p-5 md:p-8">
          {/* Compact Profile Completion Banner */}
          {typeof user.profileCompletion === "number" && user.profileCompletion < 100 && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm">
              <div className="flex min-w-0 flex-1 items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <UserCircle size={20} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-950">
                      Profile {user.profileCompletion}% complete
                    </p>
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                      {(user.missingProfileFields || []).length} left
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    Add {(user.missingProfileFields || []).slice(0, 3).map((f) => f.label).join(", ")} to build founder trust.
                  </p>
                  <div className="mt-2 h-1.5 max-w-xs overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-emerald-500 transition-all"
                      style={{ width: `${user.profileCompletion}%` }}
                    />
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => switchTab("thesis")}
                className="inline-flex h-9 w-full shrink-0 items-center justify-center gap-1 rounded-full bg-slate-950 px-4 text-xs font-semibold text-white transition hover:bg-indigo-700 sm:w-auto"
              >
                Complete Profile <ArrowRight size={13} />
              </button>
            </div>
          )}

          {/* KPI Strip (Investments & Analytics tabs) */}
          {(activeTab === "investments" || activeTab === "overview") && (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-200 sm:p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-500">Total Invested</p>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                    <CircleDollarSign size={18} />
                  </span>
                </div>
                <p className="mt-3 text-2xl font-bold tracking-tight text-slate-950 tabular-nums">
                  {formatFullCurrency(totalInvested)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {summary?.investedCount ?? investedList.length} confirmed investment
                  {(summary?.investedCount ?? investedList.length) === 1 ? "" : "s"}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-amber-200">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-500">Active Bid Pipeline</p>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                    <Clock size={18} />
                  </span>
                </div>
                <p className="mt-3 text-2xl font-bold tracking-tight text-slate-950 tabular-nums">
                  {formatFullCurrency(activePipeline)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {statusCounts.pending + statusCounts.connected} pending / connected bid
                  {statusCounts.pending + statusCounts.connected === 1 ? "" : "s"}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-200">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-500">Startups Backed</p>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Building2 size={18} />
                  </span>
                </div>
                <p className="mt-3 text-2xl font-bold tracking-tight text-slate-950 tabular-nums">
                  {summary?.startupsBacked ?? investedList.length}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {interests.length} total bid record{interests.length === 1 ? "" : "s"}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-sky-200">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-500">Average Bid Size</p>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                    <TrendingUp size={18} />
                  </span>
                </div>
                <p className="mt-3 text-2xl font-bold tracking-tight text-slate-950 tabular-nums">
                  {formatFullCurrency(avgBid)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {unreadAlertCount > 0
                    ? `${unreadAlertCount} unread bid alert${unreadAlertCount === 1 ? "" : "s"}`
                    : "All bid alerts read"}
                </p>
              </div>
            </div>
          )}

          {/* INVESTMENTS TAB: Main Portfolio Ledger + Alerts & Allocation */}
          {activeTab === "investments" && (
            <>
              {/* Bids & Portfolio Table Card */}
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-col gap-4 border-b border-slate-100 p-5 md:flex-row md:items-center md:justify-between">
                  <div>
                    <h2 className="text-base font-bold text-slate-950">
                      {interestMode === "founder"
                        ? "Incoming Investor Bids"
                        : "My Bids & Portfolio Ledger"}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Track every bid amount in ₹ INR, funding stage, equity %, and live round status.
                    </p>
                  </div>

                  {/* Search & Sort Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 sm:flex-none">
                      <Search
                        size={14}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                      />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search project or stage..."
                        className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs outline-none transition focus:border-indigo-400 focus:bg-white sm:w-52"
                      />
                    </div>
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      aria-label="Sort bids"
                      className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 outline-none focus:border-indigo-400"
                    >
                      <option value="newest">Newest First</option>
                      <option value="amount_desc">Highest Amount</option>
                      <option value="amount_asc">Lowest Amount</option>
                    </select>
                  </div>
                </div>

                {/* Status Filter Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-100 bg-slate-50/70 px-5 py-2.5">
                  <Filter size={13} className="mr-1 shrink-0 text-slate-400" />
                  {[
                    ["all", "All"],
                    ["invested", "Invested"],
                    ["connected", "Connected"],
                    ["pending", "Pending"],
                    ["declined", "Declined"],
                  ].map(([key, label]) => {
                    const active = statusFilter === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setStatusFilter(key)}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                          active
                            ? "bg-slate-950 text-white shadow-sm"
                            : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-950"
                        }`}
                      >
                        {label}
                        <span
                          className={`rounded-full px-1.5 text-[10px] ${
                            active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {statusCounts[key]}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Table */}
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[780px] text-left text-sm">
                    <thead className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Project</th>
                        <th className="px-5 py-3">Stage &amp; Type</th>
                        <th className="px-5 py-3 text-right">Bid Amount</th>
                        <th className="px-5 py-3 text-center">Equity</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredInterests.length ? (
                        filteredInterests.map((item) => {
                          const meta = STATUS_META[item.status] || STATUS_META.pending;
                          const projectName = item.project?.name || "Project";
                          return (
                            <tr
                              key={item._id}
                              className="group transition hover:bg-slate-50/80"
                            >
                              <td className="px-5 py-4">
                                <div className="flex items-center gap-3">
                                  {item.project?.coverImage ? (
                                    <img
                                      src={item.project.coverImage}
                                      alt={projectName}
                                      className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 object-cover"
                                    />
                                  ) : (
                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-50 to-emerald-50 text-xs font-bold text-indigo-700 ring-1 ring-slate-200">
                                      {getInitials(projectName)}
                                    </span>
                                  )}
                                  <div className="min-w-0">
                                    <p className="truncate font-semibold text-slate-950">
                                      {interestMode === "founder"
                                        ? `${item.investorName} → ${projectName}`
                                        : projectName}
                                    </p>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                      {item.project?.industry || "Startup"} ·{" "}
                                      {formatBidderCount(item.project?.bidCount || 0)}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-5 py-4">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStageBadgeStyle(
                                      item.project?.stage || "Pre-Seed",
                                    )}`}
                                  >
                                    {item.project?.stage || item.stageInterest || "Pre-Seed"}
                                  </span>
                                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                                    {item.bidType || item.project?.bidType || "Equity"}
                                  </span>
                                </div>
                              </td>
                              <td className="px-5 py-4 text-right font-bold text-slate-950 tabular-nums">
                                {formatFullCurrency(item.ticketAmount)}
                              </td>
                              <td className="px-5 py-4 text-center text-xs font-medium text-slate-600 tabular-nums">
                                {item.equityPercent ? `${item.equityPercent}%` : "—"}
                              </td>
                              <td className="px-5 py-4">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${meta.badge}`}
                                >
                                  <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                                  {meta.label}
                                </span>
                              </td>
                              <td className="px-5 py-4 text-right whitespace-nowrap">
                                {interestMode === "founder" && item.status === "pending" && (
                                  <button
                                    onClick={() => updateInterestStatus(item._id, "invested")}
                                    className="mr-3 text-xs font-semibold text-emerald-700 hover:underline"
                                  >
                                    Confirm
                                  </button>
                                )}
                                {item.project?.slug ? (
                                  <Link
                                    href={`/startups/${item.project.slug}`}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                                  >
                                    View Deal
                                    <ArrowUpRight size={12} />
                                  </Link>
                                ) : (
                                  <span className="text-xs text-slate-400">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan="6" className="px-5 py-14 text-center">
                            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                              <CircleDollarSign size={22} />
                            </span>
                            <p className="mt-3 text-sm font-semibold text-slate-900">
                              {interests.length === 0
                                ? "No bids placed yet"
                                : "No bids match your filters"}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {interests.length === 0
                                ? "Explore verified startups and place your first bid in ₹ INR."
                                : "Try clearing the search query or choosing another status."}
                            </p>
                            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                              {interests.length > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSearchQuery("");
                                    setStatusFilter("all");
                                  }}
                                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                  Reset Filters
                                </button>
                              ) : (
                                <>
                                  {user.role === "investor" && (
                                    <button
                                      type="button"
                                      onClick={() => setCommitModalOpen(true)}
                                      className="vuronix-gradient-btn rounded-xl px-4 py-2 text-xs font-semibold text-white"
                                    >
                                      + Place First Bid
                                    </button>
                                  )}
                                  <Link
                                    href="/startups"
                                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                  >
                                    Browse Startups
                                  </Link>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Alerts + Allocation Grid */}
              <div className="grid gap-6 lg:grid-cols-12">
                {/* Live Bid Alerts */}
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-7">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                        <BellRing size={16} />
                      </span>
                      <div>
                        <h3 className="text-sm font-bold text-slate-950">Live Bid Alerts</h3>
                        <p className="text-[11px] text-slate-500">
                          {unreadAlertCount > 0
                            ? `${unreadAlertCount} unread update${unreadAlertCount === 1 ? "" : "s"}`
                            : "Outbid & competing bid updates"}
                        </p>
                      </div>
                    </div>
                    {unreadAlertCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-50"
                      >
                        <CheckCheck size={13} /> Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-[320px] divide-y divide-slate-100 overflow-y-auto">
                    {notifications.length > 0 ? (
                      notifications.slice(0, 8).map((n) => {
                        const isOutbid = n.type === "outbid";
                        const isLower = n.meta?.comparison === "lower";
                        return (
                          <Link
                            key={n._id}
                            href={n.link || "/startups"}
                            onClick={async () => {
                              if (!n.isRead) {
                                await fetch(`${API_URL}/notifications/${n._id}/read`, {
                                  method: "PATCH",
                                  credentials: "include",
                                }).catch(() => {});
                                setNotifications((prev) =>
                                  prev.map((x) => (x._id === n._id ? { ...x, isRead: true } : x)),
                                );
                              }
                            }}
                            className={`flex items-start gap-3 px-5 py-3.5 transition hover:bg-slate-50 ${
                              !n.isRead ? "bg-indigo-50/40" : ""
                            }`}
                          >
                            <span
                              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                                isOutbid
                                  ? "bg-red-50 text-red-600"
                                  : isLower
                                    ? "bg-emerald-50 text-emerald-600"
                                    : "bg-indigo-50 text-indigo-600"
                              }`}
                            >
                              {isOutbid ? (
                                <TrendingUp size={15} />
                              ) : isLower ? (
                                <TrendingDown size={15} />
                              ) : (
                                <Sparkles size={15} />
                              )}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className="truncate text-xs font-bold text-slate-950">
                                  {n.title}
                                </p>
                                <span className="shrink-0 text-[10px] text-slate-400">
                                  {timeAgo(n.createdAt)}
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                                {n.message}
                              </p>
                              <div className="mt-1.5 flex items-center gap-2">
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    isOutbid
                                      ? "bg-red-50 text-red-700"
                                      : isLower
                                        ? "bg-emerald-50 text-emerald-700"
                                        : "bg-indigo-50 text-indigo-700"
                                  }`}
                                >
                                  {isOutbid
                                    ? "Higher Bid"
                                    : isLower
                                      ? "You Lead"
                                      : "Matched Bid"}
                                </span>
                                {!n.isRead && (
                                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
                                )}
                              </div>
                            </div>
                          </Link>
                        );
                      })
                    ) : (
                      <div className="px-5 py-12 text-center">
                        <BellRing size={20} className="mx-auto text-slate-300" />
                        <p className="mt-2 text-xs font-semibold text-slate-700">
                          No bid alerts yet
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          You will be notified immediately when someone bids higher, matches, or goes lower on a project you backed.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Compact Stage Allocation */}
                <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-950">Capital by Stage</h3>
                      <p className="text-[11px] text-slate-500">
                        Confirmed allocation across rounds
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => switchTab("overview")}
                      className="text-[11px] font-semibold text-indigo-600 hover:underline"
                    >
                      Full Analytics →
                    </button>
                  </div>

                  {hasStageChartData ? (
                    <div className="mt-4 h-56 w-full flex-1">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={stageChartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                          <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                          <Tooltip formatter={(val) => formatFullCurrency(val)} />
                          <Bar dataKey="amount" fill="#059669" radius={[8, 8, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                        <LayoutDashboard size={19} />
                      </span>
                      <p className="mt-3 text-xs font-semibold text-slate-800">
                        No confirmed allocations yet
                      </p>
                      <p className="mt-1 max-w-[240px] text-[11px] text-slate-500">
                        Once a bid is confirmed as invested, your stage chart appears automatically.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* ANALYTICS TAB */}
          {activeTab === "overview" && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-bold text-slate-950">
                  Capital Deployed by Startup Stage
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Breakdown across Pre-Seed, Seed, Series A, and Growth rounds
                </p>
                <div className="mt-4 h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stageChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#64748b" }} />
                      <YAxis tick={{ fontSize: 12, fill: "#64748b" }} />
                      <Tooltip formatter={(val) => formatFullCurrency(val)} />
                      <Bar dataKey="amount" fill="#059669" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-bold text-slate-950">
                  Portfolio Allocation Share
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Proportional distribution of confirmed capital
                </p>
                {hasStageChartData ? (
                  <div className="mt-4 h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={stageChartData}
                          dataKey="amount"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={92}
                          paddingAngle={3}
                          label
                        >
                          {stageChartData.map((_, i) => (
                            <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(val) => formatFullCurrency(val)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="flex h-72 flex-col items-center justify-center text-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                      <Sparkles size={20} />
                    </span>
                    <p className="mt-3 text-sm font-semibold text-slate-800">
                      No portfolio allocation data yet
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Commit an investment to visualize your diversification.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* CO-FOUNDER TAB (legacy role support) */}
          {activeTab === "cofounder" && (
            <form
              onSubmit={saveCofounderProfile}
              className="max-w-3xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div>
                <h2 className="text-lg font-bold text-slate-950">My Co-Founder Profile</h2>
                <p className="text-xs text-slate-500">
                  Visible to startup teams seeking partners
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-semibold text-slate-700">
                  Full Name
                  <input
                    name="name"
                    required
                    defaultValue={cofounderProfile?.name || user.name}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"
                  />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Availability
                  <select
                    name="availability"
                    defaultValue={cofounderProfile?.availability || "Full-time"}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"
                  >
                    <option value="Full-time">Full-time</option>
                    <option value="Part-time">Part-time</option>
                    <option value="Advisory">Advisory</option>
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  City &amp; Country
                  <input
                    name="location"
                    defaultValue={cofounderProfile?.location || ""}
                    placeholder="Bengaluru, India"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"
                  />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Target Industries (comma separated)
                  <input
                    name="industries"
                    defaultValue={(cofounderProfile?.industries || ["AI & Data", "FinTech"]).join(", ")}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"
                  />
                </label>
              </div>
              <label className="block text-xs font-semibold text-slate-700">
                Core Skills (comma separated)
                <input
                  name="skills"
                  required
                  defaultValue={(cofounderProfile?.skills || []).join(", ")}
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Startup Interests (comma separated)
                <input
                  name="startupInterests"
                  defaultValue={(cofounderProfile?.startupInterests || []).join(", ")}
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Experience &amp; Track Record
                <textarea
                  name="experience"
                  required
                  rows="3"
                  defaultValue={cofounderProfile?.experience || ""}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal"
                />
              </label>
              <button className="vuronix-gradient-btn h-11 rounded-xl px-6 text-sm font-semibold text-white">
                Save &amp; Publish Profile
              </button>
            </form>
          )}

          {/* INVESTOR PROFILE / THESIS TAB */}
          {activeTab === "thesis" && (
            <div className="grid gap-6 xl:grid-cols-12">
              {/* Left Sticky Completion & Checklist Summary */}
              <aside className="xl:col-span-4">
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm xl:sticky xl:top-24">
                  <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-500" />
                  <div className="p-6">
                    <div className="flex items-center gap-3.5">
                      <span className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-base font-bold text-white shadow-sm">
                        {getInitials(personalForm.name || user.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-950">
                          {personalForm.name || user.name}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {personalForm.designation || "Investor"}
                          {personalForm.company ? ` · ${personalForm.company}` : ""}
                        </p>
                      </div>
                    </div>

                    {/* Completion Progress */}
                    <div className="mt-5 rounded-xl border border-slate-100 bg-slate-50/80 p-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700">Profile strength</span>
                        <span
                          className={`font-bold ${
                            user.profileCompletion === 100
                              ? "text-emerald-600"
                              : "text-slate-900"
                          }`}
                        >
                          {user.profileCompletion ?? 0}%
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500"
                          style={{ width: `${user.profileCompletion ?? 0}%` }}
                        />
                      </div>
                      <p className="mt-2 text-[11px] text-slate-500">
                        {user.profileCompletion === 100
                          ? "All required investor details are complete."
                          : "Click any incomplete item below to jump straight to it."}
                      </p>
                    </div>

                    {/* Interactive Checklist */}
                    <div className="mt-5">
                      <p className="mb-1.5 px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Completion Checklist
                      </p>
                      <div className="grid gap-1 sm:grid-cols-2 xl:grid-cols-1">
                      {[
                        { key: "name", label: "Full Name" },
                        { key: "email", label: "Email Address" },
                        { key: "phone", label: "Mobile Number" },
                        { key: "whatsappNumber", label: "WhatsApp Number" },
                        { key: "location", label: "City / Location" },
                        { key: "company", label: "Company / Firm" },
                        { key: "designation", label: "Role / Designation" },
                        { key: "linkedin", label: "LinkedIn Profile" },
                        { key: "bio", label: "Short Bio" },
                      ].map((item) => {
                        const done = Boolean(
                          String(personalForm[item.key] || user[item.key] || "").trim(),
                        );
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => focusProfileField(item.key)}
                            className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition hover:bg-slate-50"
                          >
                            <span
                              className={`flex items-center gap-2.5 ${
                                done ? "text-slate-700 font-medium" : "text-slate-500"
                              }`}
                            >
                              <span
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                                  done
                                    ? "border-emerald-500 bg-emerald-500 text-white"
                                    : "border-slate-300 bg-white"
                                }`}
                              >
                                {done && <Check size={11} strokeWidth={3} />}
                              </span>
                              {item.label}
                            </span>
                            {!done && (
                              <span className="text-[10px] font-semibold text-indigo-600">
                                Add →
                              </span>
                            )}
                          </button>
                        );
                      })}
                      </div>
                    </div>

                    {/* Section Jump Links */}
                    <div className="mt-5 flex flex-col gap-1 border-t border-slate-100 pt-4">
                      <a
                        href="#personal-details-section"
                        className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                      >
                        1. Personal Profile Details
                      </a>
                      <a
                        href="#investor-thesis-section"
                        className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                      >
                        2. Investment Thesis &amp; Ticket
                      </a>
                    </div>
                  </div>
                </div>
              </aside>

              {/* Right Spacious Input Forms */}
              <div className="space-y-6 xl:col-span-8">
                {/* Email Verification Status Banner */}
                {!user?.isEmailVerified && (
                  <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-amber-950">
                        {user?.email
                          ? `Your email (${user.email}) is not verified yet`
                          : "Add & verify your email address"}
                      </p>
                      <p className="mt-0.5 text-[11px] text-amber-800">
                        {user?.email
                          ? "Verify your email to receive bid notifications and Admin broadcast updates."
                          : "Enter your email below, save your profile, and then verify it to receive updates."}
                      </p>
                    </div>
                    {user?.email ? (
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={sendingVerify}
                          onClick={handleSendInvestorVerifyEmail}
                          className="inline-flex h-9 items-center justify-center rounded-xl bg-amber-950 px-4 text-xs font-semibold text-white transition hover:bg-slate-900 disabled:opacity-60"
                        >
                          {sendingVerify ? "Sending..." : "Verify Email Now →"}
                        </button>
                        <Link
                          href="/verify-email?next=%2Fdashboard%3Ftab%3Dthesis"
                          className="inline-flex h-9 items-center justify-center rounded-xl border border-amber-300 bg-white px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                        >
                          Have a code?
                        </Link>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => focusProfileField("email")}
                        className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl bg-amber-950 px-4 text-xs font-semibold text-white transition hover:bg-slate-900"
                      >
                        Add Email →
                      </button>
                    )}
                  </div>
                )}

                {/* 1. Personal Profile Form */}
                <form
                  id="personal-details-section"
                  onSubmit={savePersonalProfile}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-6 sm:py-5">
                    <div>
                      <h2 className="text-base font-bold text-slate-950">
                        Personal Profile Details
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Keep your contact and identity details up to date for founders &amp; teams.
                      </p>
                    </div>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                      <UserCircle size={20} />
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100 px-4 sm:px-6">
                    {/* Group: Contact & Identity */}
                    <div className="py-5">
                      <p className="mb-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Identity &amp; Contact
                      </p>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Full Name <span className="text-red-500">*</span>
                          </label>
                          <div className="relative">
                            <User size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                              data-investor-profile-field="name"
                              required
                              value={personalForm.name}
                              onChange={(e) => setPersonalForm((p) => ({ ...p, name: e.target.value }))}
                              placeholder="Enter your full name"
                              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-900 outline-none transition hover:border-slate-300 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                            />
                          </div>
                        </div>

                        <div>
                          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                            <label className="block text-xs font-semibold text-slate-700">
                              Email Address
                            </label>
                            {user?.email ? (
                              user.isEmailVerified ? (
                                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                  ✓ Verified
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5">
                                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                    Not Verified
                                  </span>
                                  <button
                                    type="button"
                                    disabled={sendingVerify}
                                    onClick={handleSendInvestorVerifyEmail}
                                    className="text-[10px] font-bold text-indigo-600 hover:underline disabled:opacity-50"
                                  >
                                    {sendingVerify ? "Sending..." : "Verify →"}
                                  </button>
                                </span>
                              )
                            ) : (
                              <span className="text-[10px] font-medium text-slate-400">
                                Save email, then verify
                              </span>
                            )}
                          </div>
                          <div className="relative">
                            <Mail size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                              data-investor-profile-field="email"
                              type="email"
                              value={personalForm.email}
                              onChange={(e) => setPersonalForm((p) => ({ ...p, email: e.target.value }))}
                              placeholder="you@email.com"
                              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-900 outline-none transition hover:border-slate-300 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Mobile Number
                          </label>
                          <div className="relative">
                            <Phone size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                              data-investor-profile-field="phone"
                              type="tel"
                              value={personalForm.phone}
                              onChange={(e) => setPersonalForm((p) => ({ ...p, phone: e.target.value }))}
                              placeholder="+91 98765 43210"
                              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-900 outline-none transition hover:border-slate-300 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                            />
                          </div>
                        </div>

                        <div className="sm:col-span-2">
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            WhatsApp Number
                          </label>
                          <div className="relative">
                            <MessageCircle size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-600" />
                            <input
                              data-investor-profile-field="whatsappNumber"
                              type="tel"
                              value={personalForm.whatsappNumber}
                              onChange={(e) => setPersonalForm((p) => ({ ...p, whatsappNumber: e.target.value }))}
                              placeholder="+91 98765 43210"
                              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-900 outline-none transition hover:border-slate-300 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Group: Organization & Role */}
                    <div className="py-5">
                      <p className="mb-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Work &amp; Location
                      </p>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Company / Firm
                          </label>
                          <div className="relative">
                            <Building2 size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                              data-investor-profile-field="company"
                              value={personalForm.company}
                              onChange={(e) => setPersonalForm((p) => ({ ...p, company: e.target.value }))}
                              placeholder="Your fund or organization"
                              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-900 outline-none transition hover:border-slate-300 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Role / Designation
                          </label>
                          <div className="relative">
                            <Briefcase size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                              data-investor-profile-field="designation"
                              value={personalForm.designation}
                              onChange={(e) => setPersonalForm((p) => ({ ...p, designation: e.target.value }))}
                              placeholder="Angel Investor / Partner"
                              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-900 outline-none transition hover:border-slate-300 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                            />
                          </div>
                        </div>

                        <div className="sm:col-span-2">
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            City / Location
                          </label>
                          <div className="relative">
                            <MapPin size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                              data-investor-profile-field="location"
                              value={personalForm.location}
                              onChange={(e) => setPersonalForm((p) => ({ ...p, location: e.target.value }))}
                              placeholder="Mumbai, India"
                              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-900 outline-none transition hover:border-slate-300 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Group: Online Presence */}
                    <div className="py-5">
                      <p className="mb-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Links &amp; Bio
                      </p>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            LinkedIn URL
                          </label>
                          <div className="relative">
                            <Link2 size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                              data-investor-profile-field="linkedin"
                              value={personalForm.linkedin}
                              onChange={(e) => setPersonalForm((p) => ({ ...p, linkedin: e.target.value }))}
                              placeholder="https://linkedin.com/in/..."
                              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-900 outline-none transition hover:border-slate-300 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Website <span className="font-normal text-slate-400">(Optional)</span>
                          </label>
                          <div className="relative">
                            <Globe size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                              data-investor-profile-field="website"
                              value={personalForm.website}
                              onChange={(e) => setPersonalForm((p) => ({ ...p, website: e.target.value }))}
                              placeholder="https://yourfirm.com"
                              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-900 outline-none transition hover:border-slate-300 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                            />
                          </div>
                        </div>

                        <div className="sm:col-span-2">
                          <div className="mb-1.5 flex items-center justify-between gap-2">
                            <label className="block text-xs font-semibold text-slate-700">
                              Short Bio
                            </label>
                            <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                              {personalForm.bio.length} / 600
                            </span>
                          </div>
                          <textarea
                            data-investor-profile-field="bio"
                            rows="3"
                            maxLength={600}
                            value={personalForm.bio}
                            onChange={(e) => setPersonalForm((p) => ({ ...p, bio: e.target.value }))}
                            placeholder="Share a brief overview of your investing experience, sectors of focus, and what excites you..."
                            className="w-full resize-none rounded-xl border border-slate-200 bg-white p-3.5 text-sm leading-relaxed text-slate-900 outline-none transition hover:border-slate-300 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Clean Action Footer */}
                  <div className="flex flex-col items-stretch justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-4 py-4 sm:flex-row sm:items-center sm:px-6">
                    <p className="text-xs text-slate-500">
                      Updates apply immediately across your Investor Panel.
                    </p>
                    <button
                      disabled={savingPersonal}
                      className="vuronix-gradient-btn inline-flex h-10 w-full items-center justify-center rounded-xl px-5 text-xs font-semibold text-white transition hover:-translate-y-0.5 disabled:opacity-65 sm:w-auto"
                    >
                      {savingPersonal ? (
                        <ButtonLoader label="Saving..." />
                      ) : (
                        "Save Personal Profile"
                      )}
                    </button>
                  </div>
                </form>

                {/* 2. Investment Thesis & Preferences Form */}
                <form
                  id="investor-thesis-section"
                  onSubmit={saveInvestorProfile}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-6 sm:py-5">
                    <div>
                      <h2 className="text-base font-bold text-slate-950">
                        Investment Thesis &amp; Ticket Size
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Shown in the Investors directory so verified startups know your focus.
                      </p>
                    </div>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                      <Globe2 size={19} />
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100 px-4 sm:px-6">
                    <div className="grid gap-4 py-5 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          Investor / Firm Name <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <Building2 size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                          <input
                            name="name"
                            required
                            defaultValue={investorProfile?.name || user.name}
                            className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-900 outline-none transition hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          Investor Type
                        </label>
                        <select
                          name="type"
                          defaultValue={investorProfile?.type || "Angel Investor"}
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none transition hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                        >
                          <option>Angel Investor</option>
                          <option>VC Firm</option>
                          <option>Family Office</option>
                          <option>Corporate Investor</option>
                          <option>Syndicate</option>
                        </select>
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          Base Location
                        </label>
                        <div className="relative">
                          <MapPin size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                          <input
                            name="location"
                            defaultValue={investorProfile?.location || ""}
                            placeholder="Mumbai / Bengaluru / Delhi"
                            className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-900 outline-none transition hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          Geographic Preferences
                        </label>
                        <div className="relative">
                          <Globe size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                          <input
                            name="regions"
                            defaultValue={(investorProfile?.geographicPreferences || ["India", "Global"]).join(", ")}
                            className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-900 outline-none transition hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="py-5">
                      <p className="mb-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Ticket Range &amp; Focus
                      </p>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Min Ticket (₹ INR)
                          </label>
                          <div className="relative">
                            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                              ₹
                            </span>
                            <input
                              name="minTicket"
                              type="number"
                              defaultValue={investorProfile?.ticketSize?.min || 25000}
                              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3.5 text-sm font-medium text-slate-900 tabular-nums outline-none transition hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Max Ticket (₹ INR)
                          </label>
                          <div className="relative">
                            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                              ₹
                            </span>
                            <input
                              name="maxTicket"
                              type="number"
                              defaultValue={investorProfile?.ticketSize?.max || 1000000}
                              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3.5 text-sm font-medium text-slate-900 tabular-nums outline-none transition hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                            />
                          </div>
                        </div>

                        <div className="sm:col-span-2">
                          <p className="mb-2 text-xs font-semibold text-slate-700">
                            Target Lifecycle Stages
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {LIFECYCLE_STAGES.map((l) => (
                              <label
                                key={l.value}
                                className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50/50 has-[:checked]:border-emerald-300 has-[:checked]:bg-emerald-50 has-[:checked]:text-emerald-800"
                              >
                                <input
                                  type="checkbox"
                                  name="focusLifecycleStages"
                                  value={l.value}
                                  defaultChecked={
                                    investorProfile?.focusLifecycleStages?.length
                                      ? investorProfile.focusLifecycleStages.includes(l.value)
                                      : true
                                  }
                                  className="h-3.5 w-3.5 accent-emerald-600"
                                />
                                {l.label}
                              </label>
                            ))}
                          </div>
                        </div>

                        <div className="sm:col-span-2">
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Preferred Industries
                            <span className="ml-1.5 font-normal text-slate-400">(Comma separated)</span>
                          </label>
                          <input
                            name="industries"
                            defaultValue={(investorProfile?.industries || INDUSTRIES.slice(0, 3)).join(", ")}
                            className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none transition hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Investment Thesis
                          </label>
                          <textarea
                            name="thesis"
                            rows="3"
                            defaultValue={investorProfile?.thesis || ""}
                            placeholder="Describe the stages, sectors, and startup teams you like to back..."
                            className="w-full resize-none rounded-xl border border-slate-200 bg-white p-3.5 text-sm leading-relaxed text-slate-900 outline-none transition hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-stretch justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-4 py-4 sm:flex-row sm:items-center sm:px-6">
                    <p className="text-xs text-slate-500">
                      Visible to verified startups browsing investors.
                    </p>
                    <button className="vuronix-gradient-btn inline-flex h-10 w-full items-center justify-center rounded-xl px-5 text-xs font-semibold text-white transition hover:-translate-y-0.5 sm:w-auto">
                      Save Investor Thesis
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Redesigned Place Bid Modal */}
      {commitModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-slate-200 bg-white shadow-2xl sm:rounded-[28px]">
            <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-500" />
            <div className="p-5 sm:p-6">
              <button
                type="button"
                onClick={() => setCommitModalOpen(false)}
                aria-label="Close modal"
                className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <X size={15} />
              </button>

              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <CircleDollarSign size={20} />
                </span>
                <div>
                  <h3 className="text-lg font-bold text-slate-950">Place a Bid</h3>
                  <p className="text-xs text-slate-500">
                    Submit your bid amount in ₹ INR on any open project.
                  </p>
                </div>
              </div>

              <form onSubmit={handleQuickCommit} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Select Project
                  </label>
                  <select
                    name="projectId"
                    required
                    value={selectedProjectId}
                    onChange={(e) => setSelectedProjectId(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                  >
                    {openStartups.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name} ({p.stage || "Pre-Seed"} · {formatBidderCount(p.bidCount || 0)})
                      </option>
                    ))}
                  </select>
                </div>

                {selectedProject && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">{selectedProject.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {selectedProject.stage || "Pre-Seed"} ·{" "}
                        {formatBidderCount(selectedProject.bidCount || 0)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-semibold uppercase text-slate-400">
                        Funding Goal
                      </p>
                      <p className="font-bold text-emerald-700">
                        {formatCurrency(selectedProject.fundingRequired)}
                      </p>
                    </div>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Bid Amount (₹ INR) *
                    <div className="relative mt-1.5">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                        ₹
                      </span>
                      <input
                        name="ticketAmount"
                        type="number"
                        min="1"
                        step="any"
                        defaultValue={25000}
                        required
                        className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-7 pr-3 text-sm font-medium outline-none focus:border-emerald-500 focus:bg-white"
                      />
                    </div>
                  </label>
                  <label className="block text-xs font-semibold text-slate-700">
                    Bid Type
                    <select
                      name="bidType"
                      defaultValue="Equity"
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm font-normal outline-none focus:border-emerald-500 focus:bg-white"
                    >
                      {BID_TYPES.map((bt) => (
                        <option key={bt} value={bt}>
                          {bt}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block text-xs font-semibold text-slate-700">
                  Equity % <span className="font-normal text-slate-400">(Optional)</span>
                  <input
                    name="equityPercent"
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    placeholder="e.g. 1.5"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm font-normal outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </label>

                <label className="block text-xs font-semibold text-slate-700">
                  Note <span className="font-normal text-slate-400">(Optional)</span>
                  <textarea
                    name="message"
                    rows="2"
                    placeholder="Share your investment terms or note..."
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm font-normal outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </label>

                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs font-medium text-emerald-900">
                  <input
                    name="commitDirect"
                    type="checkbox"
                    className="h-4 w-4 accent-emerald-600"
                  />
                  Mark immediately as confirmed investment
                </label>

                <button
                  disabled={committing}
                  className="vuronix-gradient-btn h-12 w-full rounded-xl text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:opacity-65"
                >
                  {committing ? (
                    <ButtonLoader label="Submitting bid..." />
                  ) : (
                    "Submit Bid →"
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
