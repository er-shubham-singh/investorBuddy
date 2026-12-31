"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  Building2,
  CheckCircle2,
  Compass,
  ExternalLink,
  FolderKanban,
  Globe,
  LayoutDashboard,
  Link2,
  MailCheck,
  MessageCircle,
  Rocket,
  Send,
  ShieldAlert,
  Sparkles,
  UserCog,
  Users,
  Zap,
} from "lucide-react";
import PanelAccessGate from "@/components/auth/PanelAccessGate";
import PanelShell from "@/components/layout/PanelShell";
import DeleteAccountCard from "@/components/account/DeleteAccountCard";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL, INDUSTRIES, INVESTOR_TYPES } from "@/lib/config";
import { signOutFirebase } from "@/lib/firebase";
import { disconnectSocket, getSocket } from "@/lib/socket";
import { useKeyboardViewport } from "@/hooks/useKeyboardViewport";

const ROLE_CONFIG = {
  founder: {
    label: "Founder",
    heading: "Founder Panel",
    subtitle: "Your linked founder profile, startup pitch, and live investor chat.",
    directoryHref: "/founders",
    directoryLabel: "Explore Founder",
  },
  cofounder: {
    label: "Co-Founder",
    heading: "Co-Founder Panel",
    subtitle: "Your linked co-founder profile, skills, and live chat inbox.",
    directoryHref: "/co-founders",
    directoryLabel: "Find My Co-Founder",
  },
  investor: {
    label: "Investor / AI Angel",
    heading: "Investor & AI Angel Panel",
    subtitle: "Your linked investor profile, deal flow, portfolio & live founder chat.",
    directoryHref: "/investors",
    directoryLabel: "Explore Investors",
  },
};

export default function NetworkRolePanel({ roleType }) {
  const cfg = ROLE_CONFIG[roleType] || ROLE_CONFIG.founder;
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [profiles, setProfiles] = useState(null);
  const [activeTab, setActiveTab] = useState("overview"); // overview | chat | profile

  // Live Chat state
  const [threads, setThreads] = useState([]);
  const [selectedThreadKey, setSelectedThreadKey] = useState("");
  const [messages, setMessages] = useState([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [chatText, setChatText] = useState("");
  const [sendingChat, setSendingChat] = useState(false);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const bottomRef = useRef(null);
  const kb = useKeyboardViewport();

  // Edit profile form
  const [savingProfile, setSavingProfile] = useState(false);
  const [sendingVerify, setSendingVerify] = useState(false);
  const [form, setForm] = useState({
    name: "",
    company: "",
    jobTitle: "",
    industry: "",
    description: "",
    location: "",
    skills: "",
    availability: "Full-time",
    type: "Angel Investor",
    thesis: "",
    website: "",
    linkedin: "",
  });

  async function loadMessages(threadKey) {
    if (!threadKey) {
      setMessages([]);
      return;
    }
    setLoadingMsgs(true);
    try {
      const r = await fetch(`${API_URL}/credits/messages/${encodeURIComponent(threadKey)}`, {
        credentials: "include",
      });
      if (r.ok) {
        const list = (await r.json())?.data?.messages || [];
        setMessages(list);
      }
    } finally {
      setLoadingMsgs(false);
    }
  }

  async function loadThreads() {
    try {
      const r = await fetch(`${API_URL}/credits/threads`, { credentials: "include" });
      if (r.ok) {
        const list = (await r.json())?.data?.threads || [];
        setThreads(list);
        if (list.length > 0 && !selectedThreadKey) {
          setSelectedThreadKey(list[0].threadKey);
          loadMessages(list[0].threadKey);
        }
      }
    } catch {
      // ignore
    }
  }

  async function loadAll(silent = false) {
    if (!silent) setLoading(true);
    try {
      const r = await fetch(`${API_URL}/auth/linked-profiles`, { credentials: "include" });
      if (!r.ok) {
        setUser(null);
        return;
      }
      const data = (await r.json())?.data || {};
      const u = data.user || null;
      const p = data.profiles || {};
      setUser(u);
      setProfiles(p);

      // Hydrate edit form from linked seeded record first, then user fields
      if (roleType === "investor") {
        const inv = p.investor;
        setForm({
          name: inv?.name || u?.name || "",
          company: inv?.name || u?.company || "",
          jobTitle: inv?.type || "Angel Investor",
          industry: (inv?.industries || []).join(", "),
          description: inv?.bio || u?.bio || "",
          location: inv?.location || u?.location || "",
          skills: (inv?.stages || []).join(", "),
          availability: "Available",
          type: inv?.type || "Angel Investor",
          thesis: inv?.thesis || "",
          website: inv?.website || u?.website || "",
          linkedin: inv?.linkedin || u?.linkedin || "",
        });
      } else if (roleType === "cofounder") {
        const cf = p.cofounder;
        const fd = p.founder;
        setForm({
          name: cf?.name || fd?.name || u?.name || "",
          company: fd?.company || u?.company || "",
          jobTitle: fd?.jobTitle || "Co-Founder",
          industry: (cf?.industries || []).join(", ") || fd?.industry || "",
          description: cf?.experience || fd?.description || u?.bio || "",
          location: cf?.location || u?.location || "",
          skills: (cf?.skills || []).join(", "),
          availability: cf?.availability || "Full-time",
          type: "Angel Investor",
          thesis: "",
          website: u?.website || "",
          linkedin: u?.linkedin || "",
        });
      } else {
        const fd = p.founder;
        setForm({
          name: fd?.name || u?.name || "",
          company: fd?.company || u?.company || "",
          jobTitle: fd?.jobTitle || u?.designation || "Founder & CEO",
          industry: fd?.industry || "",
          description: fd?.description || u?.bio || "",
          location: u?.location || "",
          skills: "",
          availability: "Full-time",
          type: "Angel Investor",
          thesis: "",
          website: u?.website || "",
          linkedin: u?.linkedin || "",
        });
      }

      if (u) await loadThreads();
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleType]);

  // Real-time Socket.IO listener for incoming chat messages
  useEffect(() => {
    if (!user?._id) return undefined;
    const socket = getSocket();
    if (!socket) return undefined;

    const onDirectMessage = (msg) => {
      if (!msg?.threadKey) return;
      loadThreads();
      if (msg.threadKey === selectedThreadKey) {
        setMessages((prev) => (prev.some((m) => String(m._id) === String(msg._id)) ? prev : [...prev, msg]));
      }
    };
    const onCredits = (wallet) => {
      if (wallet && typeof wallet.creditBalance === "number") {
        setUser((prev) => (prev ? { ...prev, creditBalance: wallet.creditBalance } : prev));
      }
    };
    socket.on("direct_message", onDirectMessage);
    socket.on("credits_updated", onCredits);

    // Lightweight live fallback sync when Socket.IO isn't actively connected
    const syncTimer = setInterval(() => {
      if (socket.connected) return;
      loadThreads();
      if (selectedThreadKey && activeTab === "chat") {
        fetch(`${API_URL}/credits/messages/${encodeURIComponent(selectedThreadKey)}`, {
          credentials: "include",
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((json) => {
            const list = json?.data?.messages;
            if (Array.isArray(list)) {
              setMessages((prev) => (list.length !== prev.length ? list : prev));
            }
          })
          .catch(() => {});
      }
    }, 4000);

    return () => {
      clearInterval(syncTimer);
      socket.off("direct_message", onDirectMessage);
      socket.off("credits_updated", onCredits);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id, selectedThreadKey, activeTab]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, activeTab, kb.keyboardOpen, mobileShowChat]);

  const activeThread = useMemo(
    () => threads.find((t) => t.threadKey === selectedThreadKey) || null,
    [threads, selectedThreadKey],
  );

  const primaryLinked = useMemo(() => {
    if (!profiles) return null;
    if (roleType === "investor") return profiles.investor || null;
    if (roleType === "cofounder") return profiles.cofounder || profiles.founder || null;
    return profiles.founder || null;
  }, [profiles, roleType]);

  async function handleSendChat(e) {
    e.preventDefault();
    const clean = chatText.trim();
    if (!clean || !activeThread) return;
    setSendingChat(true);
    try {
      const r = await fetch(`${API_URL}/credits/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          recipientType: activeThread.otherType || "user",
          recipientId: activeThread.otherRefId,
          text: clean,
        }),
      });
      const payload = await r.json();
      if (!r.ok) {
        toast.error(payload.message || "Could not send message.");
        return;
      }
      setChatText("");
      if (payload.data?.message) {
        setMessages((prev) =>
          prev.some((m) => String(m._id) === String(payload.data.message._id))
            ? prev
            : [...prev, payload.data.message],
        );
      }
      if (typeof payload.data?.creditBalance === "number") {
        setUser((prev) => (prev ? { ...prev, creditBalance: payload.data.creditBalance } : prev));
      }
      loadThreads();
    } finally {
      setSendingChat(false);
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    if (!String(form.name || "").trim()) {
      toast.error("Full Name is mandatory. Please enter your name before saving.", {
        title: "Name required",
      });
      return;
    }
    setSavingProfile(true);
    try {
      let url = `${API_URL}/founders/profile`;
      let body = {
        name: form.name,
        company: form.company,
        jobTitle: form.jobTitle,
        industry: form.industry,
        description: form.description,
      };

      if (roleType === "cofounder") {
        url = `${API_URL}/cofounders/profile`;
        body = {
          name: form.name,
          location: form.location,
          availability: form.availability,
          experience: form.description,
          skills: form.skills.split(",").map((s) => s.trim()).filter(Boolean),
          industries: form.industry.split(",").map((s) => s.trim()).filter(Boolean),
          startupInterests: form.company ? [form.company] : [],
        };
      } else if (roleType === "investor") {
        url = `${API_URL}/investors/profile`;
        body = {
          name: form.name,
          type: form.type,
          bio: form.description,
          thesis: form.thesis,
          website: form.website,
          linkedin: form.linkedin,
          location: form.location,
          industries: form.industry.split(",").map((s) => s.trim()).filter(Boolean),
          stages: form.skills.split(",").map((s) => s.trim()).filter(Boolean),
        };
      }

      const r = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      const payload = await r.json();
      if (!r.ok) throw new Error(payload.message || "Failed to save profile.");
      toast.success(payload.message || "Profile saved!", { title: "Updated" });
      await loadAll(true);
    } catch (err) {
      toast.error(err.message || "Could not update profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleResendVerification() {
    setSendingVerify(true);
    try {
      const r = await fetch(`${API_URL}/auth/send-email-verification`, {
        method: "POST",
        credentials: "include",
      });
      const payload = await r.json();
      if (!r.ok) throw new Error(payload.message || "Could not send verification email.");
      toast.success(payload.message || "Verification email sent!", { title: "Check your inbox" });
    } catch (err) {
      toast.error(err.message || "Failed to send verification email.");
    } finally {
      setSendingVerify(false);
    }
  }

  async function handleLogout() {
    disconnectSocket();
    await signOutFirebase();
    await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
    window.location.href = "/";
  }

  if (loading) {
    return <PageLoader title={`Loading ${cfg.heading}`} subtitle="Syncing your linked profile & live chat..." />;
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#faf8f4] px-4 py-12">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold text-slate-950">{cfg.heading}</h1>
          <p className="mt-2 text-sm text-slate-600">
            Sign in with your {cfg.label} email to claim your auto-linked profile and access live chat.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link
              href={`/login?mode=${roleType}&next=${encodeURIComponent(roleType === "investor" ? "/investor-panel" : roleType === "cofounder" ? "/cofounder-panel" : "/founder-panel")}`}
              className="vuronix-gradient-btn inline-flex h-10 items-center justify-center rounded-full px-5 text-xs font-semibold text-white"
            >
              Log in as {cfg.label}
            </Link>
            <Link
              href={`/register?mode=${roleType}`}
              className="inline-flex h-10 items-center justify-center rounded-full border border-slate-300 bg-white px-5 text-xs font-semibold text-slate-800"
            >
              Create Account
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // Strict role isolation (admin allowed for oversight)
  if (user.role !== roleType && user.role !== "admin") {
    return (
      <PanelAccessGate
        user={user}
        requiredRole={roleType}
        targetPath={roleType === "investor" ? "/investor-panel" : roleType === "cofounder" ? "/cofounder-panel" : "/founder-panel"}
      />
    );
  }

  const navItems = [
    { id: "overview", label: "Overview & Profile", icon: LayoutDashboard },
    { id: "chat", label: "Messages (Chat)", icon: MessageCircle, badge: threads.length },
    { id: "profile", label: "Edit Profile", icon: UserCog },
    { divider: true },
    { id: "full-chat", label: "Full Chat & Mail", icon: Send, href: "/chat" },
    { id: "credits", label: "Credits & Pricing", icon: Zap, href: "/credits" },
    ...(roleType === "investor"
      ? [{ id: "bids", label: "Bids & Portfolio", icon: Briefcase, href: "/dashboard?tab=investments" }]
      : [
          { id: "projects", label: "My Projects", icon: FolderKanban, href: "/my-projects" },
          { id: "submit", label: "List Startup", icon: Rocket, href: "/submit-startup" },
        ]),
    { id: "directory", label: cfg.directoryLabel, icon: Compass, href: cfg.directoryHref },
  ];

  return (
    <PanelShell
      user={user}
      roleLabel={cfg.label}
      brandSub="Investor Ally"
      navItems={navItems}
      activeId={activeTab}
      onSelect={(id) => {
        setActiveTab(id);
        if (id === "chat") loadThreads();
      }}
      onLogout={handleLogout}
    >
      <div className="space-y-6">
        {/* Top Hero Strip */}
        <div className="rounded-xl border border-slate-200 bg-[#f0f3ee] p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1d5744]">
                <Sparkles size={13} /> {cfg.label} Workspace
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">{cfg.heading}</h1>
              <p className="mt-1 text-xs text-slate-600">{cfg.subtitle}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/credits"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#1d5744]/30 bg-white px-4 text-xs font-bold text-[#0a2e24]"
              >
                <Zap size={13} /> {Number(user.creditBalance || 0)} Credits
              </Link>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("chat");
                  loadThreads();
                }}
                className="vuronix-gradient-btn inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-white"
              >
                <MessageCircle size={13} /> Open Chat
              </button>
            </div>
          </div>
        </div>

        {/* Mandatory Full Name Banner (for accounts created via minimal email OTP signup) */}
        {!String(user.name || "").trim() && (
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-950 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5">
              <UserCog size={18} className="mt-0.5 shrink-0 text-rose-600" />
              <div>
                <p className="font-bold">Complete your profile — Full Name is required</p>
                <p className="mt-0.5 text-[11px] text-rose-800">
                  {primaryLinked?.name
                    ? `We auto-linked "${primaryLinked.name}" from our directory. Review and save your name in Edit Profile.`
                    : "Please add your Full Name and profile details so investors and founders can identify you."}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("profile")}
              className="inline-flex h-9 shrink-0 items-center justify-center rounded-full bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Complete Profile →
            </button>
          </div>
        )}

        {/* Email Verification Status Notice (needed to unlock public Chat button on directory cards) */}
        {!user.isEmailVerified && (
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5">
              <ShieldAlert size={18} className="mt-0.5 shrink-0 text-amber-600" />
              <div>
                <p className="font-bold">Verify your email to enable Chat on your public card</p>
                <p className="mt-0.5 text-[11px] text-amber-800">
                  Your seeded profile is linked! Once your email ({user.email}) is verified, visitors can message you via live Chat.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={sendingVerify}
              onClick={handleResendVerification}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-amber-600 px-4 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
            >
              {sendingVerify ? <ButtonLoader label="Sending..." /> : <><MailCheck size={13} /> Send Verification Link</>}
            </button>
          </div>
        )}

        {/* TAB 1: Overview & Auto-Linked Seeded Profile */}
        {activeTab === "overview" && (
          <div className="space-y-5">
            {primaryLinked ? (
              <div className="rounded-xl border border-emerald-200 bg-white p-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#0a2e24] text-base font-bold text-[#dce4c9]">
                      {(primaryLinked.name || user.name)?.charAt(0)?.toUpperCase()}
                    </span>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h2 className="text-lg font-bold text-slate-950">{primaryLinked.name || user.name}</h2>
                        {primaryLinked.isVerified && <BadgeCheck size={16} className="text-[#1d6f42]" />}
                      </div>
                      <p className="text-xs font-medium text-slate-500">
                        {roleType === "investor"
                          ? primaryLinked.type
                          : primaryLinked.jobTitle || primaryLinked.availability || cfg.label}
                        {primaryLinked.company ? ` · ${primaryLinked.company}` : ""}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-800">
                    <Link2 size={12} /> Auto-Linked to {user.email}
                  </span>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="rounded-lg bg-slate-50 p-3 text-xs">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Category / Badge</p>
                    <p className="mt-1 font-semibold text-slate-900">
                      {primaryLinked.badge || primaryLinked.type || cfg.label}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3 text-xs">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Industry / Sector</p>
                    <p className="mt-1 font-semibold text-slate-900">
                      {Array.isArray(primaryLinked.industries)
                        ? primaryLinked.industries.join(", ") || "—"
                        : primaryLinked.industry || "—"}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3 text-xs">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Public Chat Status</p>
                    <p className={`mt-1 inline-flex items-center gap-1 font-semibold ${user.isEmailVerified ? "text-emerald-700" : "text-amber-700"}`}>
                      {user.isEmailVerified ? <><CheckCircle2 size={13} /> Live &amp; Enabled</> : "Verify email to enable"}
                    </p>
                  </div>
                </div>

                {(primaryLinked.description || primaryLinked.bio || primaryLinked.thesis || primaryLinked.experience) && (
                  <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50/70 p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">About / Bio</p>
                    <p className="mt-1 whitespace-pre-line text-xs leading-6 text-slate-700">
                      {primaryLinked.description || primaryLinked.bio || primaryLinked.thesis || primaryLinked.experience}
                    </p>
                  </div>
                )}

                {Array.isArray(primaryLinked.portfolio) && primaryLinked.portfolio.length > 0 && (
                  <div className="mt-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Portfolio</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {primaryLinked.portfolio.map((pf) => (
                        <span key={pf} className="rounded-md bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                          {pf}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {(primaryLinked.website || primaryLinked.linkedin) && (
                  <div className="mt-4 flex flex-wrap gap-3 text-xs">
                    {primaryLinked.website && (
                      <a href={primaryLinked.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#1d5744] hover:underline">
                        <Globe size={13} /> Website <ExternalLink size={11} />
                      </a>
                    )}
                    {primaryLinked.linkedin && (
                      <a href={primaryLinked.linkedin} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#1d5744] hover:underline">
                        <Building2 size={13} /> LinkedIn <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                )}

                <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setActiveTab("profile")}
                    className="vuronix-gradient-btn inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-white"
                  >
                    <UserCog size={13} /> Edit Linked Profile
                  </button>
                  <Link
                    href={cfg.directoryHref}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:border-[#1d5744]"
                  >
                    View Public Directory →
                  </Link>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
                <Users size={28} className="mx-auto text-slate-400" />
                <h2 className="mt-3 text-base font-bold text-slate-950">No seeded profile matched {user.email}</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Create and publish your {cfg.label} profile below — it will appear immediately in the directory with live chat enabled.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("profile")}
                  className="vuronix-gradient-btn mt-4 inline-flex h-9 items-center rounded-full px-5 text-xs font-semibold text-white"
                >
                  Complete {cfg.label} Profile
                </button>
              </div>
            )}

            {/* Quick Cross-Linked Matches (if email matched records in OTHER directories too) */}
            {(profiles?.founders?.length > 0 && roleType !== "founder") && (
              <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs">
                <p className="font-bold text-slate-900">Also linked in Founder Directory ({profiles.founders.length})</p>
                <p className="mt-1 text-slate-600">
                  {profiles.founders.map((f) => `${f.name}${f.company ? ` (${f.company})` : ""}`).join(" · ")}
                </p>
              </div>
            )}
            {(profiles?.investors?.length > 0 && roleType !== "investor") && (
              <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs">
                <p className="font-bold text-slate-900">Also linked in Investor / AI Angel Directory ({profiles.investors.length})</p>
                <p className="mt-1 text-slate-600">
                  {profiles.investors.map((inv) => `${inv.name} (${inv.type})`).join(" · ")}
                </p>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Embedded Live Socket.IO Chat Inbox */}
        {activeTab === "chat" && (
          <div className="flex min-h-[480px] w-full min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs md:grid md:grid-cols-[280px_1fr]">
            <div className={`w-full min-w-0 border-b border-slate-200 bg-slate-50/70 md:border-b-0 md:border-r ${mobileShowChat ? "hidden md:block" : "block"}`}>
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Conversations ({threads.length})
                </h2>
                <Link href="/chat" className="text-[11px] font-semibold text-[#1d5744] hover:underline">
                  Full Page →
                </Link>
              </div>
              <div className="max-h-[420px] divide-y divide-slate-100 overflow-y-auto overflow-x-hidden">
                {threads.length === 0 ? (
                  <div className="p-5 text-center text-xs text-slate-500">
                    No messages yet. Replies from founders, investors &amp; consultants appear here live.
                  </div>
                ) : (
                  threads.map((t) => {
                    const active = t.threadKey === selectedThreadKey;
                    return (
                      <button
                        key={t.threadKey}
                        type="button"
                        onClick={() => {
                          setSelectedThreadKey(t.threadKey);
                          setMobileShowChat(true);
                          loadMessages(t.threadKey);
                        }}
                        className={`flex w-full min-w-0 items-start gap-2.5 px-4 py-3 text-left transition ${
                          active ? "bg-[#eef3e8]" : "hover:bg-white"
                        }`}
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0a2e24] text-xs font-bold text-[#dce4c9]">
                          {(t.otherName || "U").charAt(0).toUpperCase()}
                        </span>
                        <div className="min-w-0 flex-1 overflow-hidden">
                          <p className="truncate text-xs font-bold text-slate-900">{t.otherName}</p>
                          <p className="truncate text-[11px] text-slate-500">{t.lastMessage}</p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div
              style={
                kb.isMobile && mobileShowChat
                  ? { top: kb.offsetTop, height: kb.height || "100dvh" }
                  : undefined
              }
              className={`min-h-0 w-full min-w-0 flex-1 flex-col bg-white ${
                mobileShowChat
                  ? "fixed inset-x-0 z-50 flex md:static md:z-auto md:inset-auto"
                  : "hidden md:flex"
              }`}
            >
              {activeThread ? (
                <>
                  <div className="flex shrink-0 items-center gap-2.5 border-b border-slate-200 px-3.5 py-2.5 sm:px-4 sm:py-3">
                    <button
                      type="button"
                      onClick={() => setMobileShowChat(false)}
                      aria-label="Back to conversations"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 md:hidden"
                    >
                      <ArrowLeft size={16} />
                    </button>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-950">{activeThread.otherName}</p>
                      <p className="truncate text-[11px] capitalize text-slate-500">
                        {activeThread.otherRoleLabel || activeThread.otherType}
                      </p>
                    </div>
                  </div>
                  <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overflow-x-hidden p-4 md:max-h-[360px]">
                    {loadingMsgs ? (
                      <p className="text-center text-xs text-slate-400">Loading messages...</p>
                    ) : messages.length === 0 ? (
                      <p className="text-center text-xs text-slate-400">No messages in this thread yet.</p>
                    ) : (
                      messages.map((m) => {
                        const mine = String(m.sender) === String(user._id);
                        return (
                          <div key={m._id} className={`flex w-full min-w-0 ${mine ? "justify-end" : "justify-start"}`}>
                            <div
                              className={`max-w-[85%] min-w-0 break-words [overflow-wrap:anywhere] rounded-xl px-3.5 py-2 text-[13px] leading-5 sm:max-w-[78%] sm:text-xs ${
                                mine ? "bg-[#0a2e24] text-white" : "border border-slate-200 bg-slate-50 text-slate-800"
                              }`}
                            >
                              <p className="whitespace-pre-line">{m.text}</p>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={bottomRef} />
                  </div>
                  <form
                    onSubmit={handleSendChat}
                    className="flex w-full min-w-0 shrink-0 items-center gap-2 border-t border-slate-200 bg-white px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:p-3"
                  >
                    <input
                      value={chatText}
                      onFocus={() => {
                        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 220);
                      }}
                      onChange={(e) => setChatText(e.target.value)}
                      placeholder="Write a message..."
                      className="h-11 min-w-0 flex-1 rounded-full border border-slate-200 bg-slate-50 px-4 text-[16px] outline-none focus:border-[#1d5744] focus:bg-white sm:h-10 sm:text-xs"
                    />
                    <button
                      disabled={sendingChat || !chatText.trim()}
                      className="vuronix-gradient-btn inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-white disabled:opacity-50 sm:h-10"
                    >
                      <Send size={13} /> Send
                    </button>
                  </form>
                </>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                  <MessageCircle size={30} className="text-slate-300" />
                  <p className="mt-2 text-sm font-semibold text-slate-800">Start or select a conversation</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Click the Chat icon on any verified profile in the directory or open the full chat workspace.
                  </p>
                  <Link
                    href="/chat"
                    className="vuronix-gradient-btn mt-4 inline-flex h-9 items-center rounded-full px-5 text-xs font-semibold text-white"
                  >
                    Open Full Chat Workspace →
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: Edit Profile */}
        {activeTab === "profile" && (
          <form onSubmit={handleSaveProfile} className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-950">Edit {cfg.label} Profile</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-700">
                Full Name / Firm Name *
                <input
                  required
                  placeholder="Enter your full name (required)"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
                />
              </label>

              {roleType === "investor" ? (
                <label className="text-xs font-semibold text-slate-700">
                  Investor Type
                  <select
                    value={form.type}
                    onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
                  >
                    {INVESTOR_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </label>
              ) : (
                <label className="text-xs font-semibold text-slate-700">
                  Company / Startup
                  <input
                    value={form.company}
                    onChange={(e) => setForm((f) => ({ ...f, company: e.target.value }))}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
                  />
                </label>
              )}

              {roleType !== "investor" && (
                <label className="text-xs font-semibold text-slate-700">
                  {roleType === "cofounder" ? "Availability" : "Role / Title"}
                  {roleType === "cofounder" ? (
                    <select
                      value={form.availability}
                      onChange={(e) => setForm((f) => ({ ...f, availability: e.target.value }))}
                      className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal"
                    >
                      <option value="Full-time">Full-time</option>
                      <option value="Part-time">Part-time</option>
                      <option value="Advisory">Advisory</option>
                    </select>
                  ) : (
                    <input
                      value={form.jobTitle}
                      onChange={(e) => setForm((f) => ({ ...f, jobTitle: e.target.value }))}
                      className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
                    />
                  )}
                </label>
              )}

              <label className="text-xs font-semibold text-slate-700">
                Industry / Sectors {roleType === "investor" && "(comma separated)"}
                <input
                  value={form.industry}
                  onChange={(e) => setForm((f) => ({ ...f, industry: e.target.value }))}
                  placeholder={INDUSTRIES.slice(0, 3).join(", ")}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
                />
              </label>

              {roleType !== "founder" && (
                <label className="text-xs font-semibold text-slate-700">
                  Location
                  <input
                    value={form.location}
                    onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                    placeholder="City, Country"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
                  />
                </label>
              )}

              {(roleType === "cofounder" || roleType === "investor") && (
                <label className="text-xs font-semibold text-slate-700">
                  {roleType === "investor" ? "Stages (comma separated)" : "Skills (comma separated)"}
                  <input
                    value={form.skills}
                    onChange={(e) => setForm((f) => ({ ...f, skills: e.target.value }))}
                    placeholder={roleType === "investor" ? "Pre-Seed, Seed, Series A" : "React, AI, Growth"}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
                  />
                </label>
              )}
            </div>

            {roleType === "investor" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-semibold text-slate-700">
                  Website
                  <input
                    value={form.website}
                    onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))}
                    placeholder="https://..."
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
                  />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  LinkedIn URL
                  <input
                    value={form.linkedin}
                    onChange={(e) => setForm((f) => ({ ...f, linkedin: e.target.value }))}
                    placeholder="https://linkedin.com/in/..."
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
                  />
                </label>
                <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                  Investment Thesis
                  <textarea
                    rows={2}
                    value={form.thesis}
                    onChange={(e) => setForm((f) => ({ ...f, thesis: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-200 p-3 text-sm font-normal outline-none focus:border-[#1d5744]"
                  />
                </label>
              </div>
            )}

            <label className="block text-xs font-semibold text-slate-700">
              {roleType === "cofounder" ? "Experience & Bio" : "Bio / Description"}
              <textarea
                rows={4}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-200 p-3 text-sm font-normal outline-none focus:border-[#1d5744]"
              />
            </label>

            <button
              type="submit"
              disabled={savingProfile}
              className="vuronix-gradient-btn inline-flex h-10 items-center justify-center rounded-full px-6 text-xs font-semibold text-white disabled:opacity-60"
            >
              {savingProfile ? <ButtonLoader label="Saving..." /> : `Save ${cfg.label} Profile`}
            </button>
          </form>
        )}
        {activeTab === "profile" && (
          <div className="mt-5">
            <DeleteAccountCard user={user} sourcePanel={`${roleType}-panel`} />
          </div>
        )}
      </div>
    </PanelShell>
  );
}
