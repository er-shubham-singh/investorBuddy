"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  Banknote,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Globe2,
  Landmark,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserCog,
  Users,
  Video,
  Wallet,
  X,
} from "lucide-react";
import NotificationBell from "@/components/layout/NotificationBell";
import BookingChatPanel from "@/components/consultancy/BookingChatPanel";
import MeetingJoinControl from "@/components/consultancy/MeetingJoinControl";
import UpcomingMeetingPopup from "@/components/consultancy/UpcomingMeetingPopup";
import PanelAccessGate from "@/components/auth/PanelAccessGate";
import TiltCard3D from "@/components/ui/TiltCard3D";
import TiltIcon from "@/components/ui/TiltIcon";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL, CONSULTANCY_DOMAINS, INDUSTRIES } from "@/lib/config";
import { signOutFirebase } from "@/lib/firebase";
import { disconnectSocket } from "@/lib/socket";

const CONSULTATION_MODES = ["Video Call", "Phone Call", "WhatsApp", "In-Person"];
const RESPONSE_TIMES = ["Within 1 hour", "Within 2 hours", "Within 6 hours", "Within 24 hours", "Within 2 days"];

const NAV_ITEMS = [
  { id: "overview", label: "Overview & Graphs", icon: LayoutDashboard },
  { id: "slots", label: "Time Slots", icon: Calendar },
  { id: "subscribers", label: "Subscribers", icon: Users },
  { id: "chat", label: "Messages (Chat)", icon: MessageCircle },
  { id: "payouts", label: "Earnings & Payouts", icon: Wallet },
  { id: "profile", label: "Profile & Fee", icon: UserCog },
  { id: "bank", label: "Bank / UPI Details", icon: Landmark },
];

export default function ConsultancyPanelPage() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [dashboard, setDashboard] = useState(null);
  const [search, setSearch] = useState("");
  const [selectedChatBookingId, setSelectedChatBookingId] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingBank, setSavingBank] = useState(false);
  const [requestingWithdraw, setRequestingWithdraw] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawNote, setWithdrawNote] = useState("");
  const [slotForm, setSlotForm] = useState({
    date: "",
    startTime: "10:00",
    endTime: "11:00",
    allowedPlatform: "both",
  });
  const [addingSlot, setAddingSlot] = useState(false);
  const [copiedId, setCopiedId] = useState("");
  const [editingMeeting, setEditingMeeting] = useState(null); // { bookingId, clientName, meetingPlatform, meetingUrl }
  const [savingMeeting, setSavingMeeting] = useState(false);

  const [profileForm, setProfileForm] = useState({
    name: "",
    headline: "",
    domain: CONSULTANCY_DOMAINS[0],
    skills: "",
    experienceYears: 3,
    currentRole: "",
    company: "",
    hourlyFeeInr: 1500,
    minHours: 1,
    location: "",
    languages: "English, Hindi",
    availability: "Available",
    bio: "",
    highlights: "",
    photo: "",
    responseTime: "Within 24 hours",
    timezone: "IST (UTC+5:30)",
    consultationModes: ["Video Call", "Phone Call", "WhatsApp"],
    industriesServed: [],
    portfolioUrl: "",
    workExperience: [],
    education: [],
    certifications: [],
    email: "",
    phone: "",
    whatsappNumber: "",
    linkedin: "",
    meetingUrl: "",
  });

  const [bankForm, setBankForm] = useState({
    upiId: "",
    accountHolder: "",
    accountNumber: "",
    ifscCode: "",
    bankName: "",
  });

  async function loadAll(silent = false) {
    if (!silent) setLoading(true);
    try {
      const meRes = await fetch(`${API_URL}/auth/me`, { credentials: "include" });
      if (!meRes.ok) {
        setUser(null);
        return;
      }
      const activeUser = (await meRes.json())?.data?.user;
      setUser(activeUser);

      const params =
        typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
      const urlTab = params?.get("tab");
      const urlBooking = params?.get("booking");
      if (urlTab && NAV_ITEMS.some((n) => n.id === urlTab)) setActiveTab(urlTab);
      if (urlBooking) setSelectedChatBookingId(urlBooking);

      const res = await fetch(`${API_URL}/consultancy/panel-overview`, { credentials: "include" });
      if (res.ok) {
        const data = (await res.json())?.data || null;
        setDashboard(data);
        const c = data?.consultant;
        setProfileForm({
          name: c?.name || activeUser?.name || "",
          headline: c?.headline || "",
          domain: c?.domain || CONSULTANCY_DOMAINS[0],
          skills: (c?.skills || []).join(", "),
          experienceYears: c?.experienceYears ?? 3,
          currentRole: c?.currentRole || activeUser?.designation || "",
          company: c?.company || activeUser?.company || "",
          hourlyFeeInr: c?.hourlyFeeInr || 1500,
          minHours: c?.minHours || 1,
          location: c?.location || activeUser?.location || "",
          languages: (c?.languages || ["English", "Hindi"]).join(", "),
          availability: c?.availability || "Available",
          bio: c?.bio || activeUser?.bio || "",
          highlights: c?.highlights || "",
          photo: c?.photo || activeUser?.avatar || "",
          responseTime: c?.responseTime || "Within 24 hours",
          timezone: c?.timezone || "IST (UTC+5:30)",
          consultationModes: Array.isArray(c?.consultationModes) && c.consultationModes.length ? c.consultationModes : ["Video Call", "Phone Call", "WhatsApp"],
          industriesServed: Array.isArray(c?.industriesServed) ? c.industriesServed : [],
          portfolioUrl: c?.portfolioUrl || "",
          workExperience: Array.isArray(c?.workExperience) ? c.workExperience : [],
          education: Array.isArray(c?.education) ? c.education : [],
          certifications: Array.isArray(c?.certifications) ? c.certifications : [],
          email: c?.email || activeUser?.email || "",
          phone: c?.phone || activeUser?.phone || "",
          whatsappNumber: c?.whatsappNumber || activeUser?.whatsappNumber || "",
          linkedin: c?.linkedin || activeUser?.linkedin || "",
          meetingUrl: c?.meetingUrl || "",
        });
        const pd = data?.payoutDetails || {};
        setBankForm({
          upiId: pd.upiId || "",
          accountHolder: pd.accountHolder || "",
          accountNumber: pd.accountNumber || "",
          ifscCode: pd.ifscCode || "",
          bankName: pd.bankName || "",
        });
        if (data?.wallet?.availableBalanceInr > 0) {
          setWithdrawAmount(String(data.wallet.availableBalanceInr));
        }
        if (data?.incomingBookings?.[0]?._id) {
          setSelectedChatBookingId((prev) => prev || data.incomingBookings[0]._id);
        }
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function switchTab(id) {
    setActiveTab(id);
    setMobileMenuOpen(false);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", id);
      window.history.replaceState({}, "", url.toString());
    }
  }

  async function handleLogout() {
    disconnectSocket();
    await signOutFirebase();
    await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
    window.location.href = "/";
  }

  function toggleArrayField(field, value) {
    setProfileForm((f) => {
      const list = Array.isArray(f[field]) ? f[field] : [];
      return {
        ...f,
        [field]: list.includes(value) ? list.filter((i) => i !== value) : [...list, value],
      };
    });
  }

  function addListRow(field, template) {
    setProfileForm((f) => ({ ...f, [field]: [...(f[field] || []), template] }));
  }

  function updateListRow(field, idx, key, value) {
    setProfileForm((f) => ({
      ...f,
      [field]: (f[field] || []).map((row, i) => (i === idx ? { ...row, [key]: value } : row)),
    }));
  }

  function removeListRow(field, idx) {
    setProfileForm((f) => ({
      ...f,
      [field]: (f[field] || []).filter((_, i) => i !== idx),
    }));
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const r = await fetch(`${API_URL}/consultancy/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ...profileForm,
          hourlyFeeInr: Number(profileForm.hourlyFeeInr || 0),
          experienceYears: Number(profileForm.experienceYears || 0),
          minHours: Number(profileForm.minHours || 1),
        }),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to save profile.");
      toast.success(p.message || "Consultancy profile saved!");
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveBank(e) {
    e.preventDefault();
    setSavingBank(true);
    try {
      const r = await fetch(`${API_URL}/consultancy/payout-details`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(bankForm),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to save payout details.");
      toast.success("Bank / UPI details saved for weekly payouts!");
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingBank(false);
    }
  }

  async function handleAddSlot(e, quick = null) {
    if (e) e.preventDefault();
    const payload = quick || slotForm;
    if (!payload.date || !payload.startTime || !payload.endTime) {
      toast.error("Please select a date, start time, and end time.");
      return;
    }
    setAddingSlot(true);
    try {
      const r = await fetch(`${API_URL}/consultancy/slots`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to add time slot.");
      toast.success("Time slot added!");
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAddingSlot(false);
    }
  }

  async function handleCopyMeetingLink(id, url) {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      toast.success("Meeting link copied!");
      setTimeout(() => setCopiedId(""), 1800);
    } catch {
      toast.error("Could not copy link.");
    }
  }

  async function handleSaveMeetingLink(e, regenerate = false) {
    if (e) e.preventDefault();
    if (!editingMeeting?.bookingId) return;
    setSavingMeeting(true);
    try {
      const r = await fetch(`${API_URL}/consultancy/bookings/${editingMeeting.bookingId}/meeting`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          meetingPlatform: editingMeeting.meetingPlatform,
          meetingUrl: editingMeeting.meetingUrl,
          regenerate,
        }),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to update meeting link.");
      toast.success(p.message || "Meeting link synced to both sides!");
      setEditingMeeting(null);
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingMeeting(false);
    }
  }

  async function handleDeleteSlot(slotId) {
    const r = await fetch(`${API_URL}/consultancy/slots/${slotId}`, {
      method: "DELETE",
      credentials: "include",
    });
    const p = await r.json().catch(() => ({}));
    if (r.ok) {
      toast.success("Time slot removed.");
      loadAll();
    } else {
      toast.error(p.message || "Unable to remove slot.");
    }
  }

  function getTomorrowIso() {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  }

  async function handleWithdraw(e) {
    e.preventDefault();
    setRequestingWithdraw(true);
    try {
      const r = await fetch(`${API_URL}/consultancy/withdrawals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          amountInr: Number(withdrawAmount || 0),
          notes: withdrawNote.trim(),
        }),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to submit withdrawal request.");
      toast.success(p.message || "Weekly withdrawal requested!");
      setWithdrawNote("");
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRequestingWithdraw(false);
    }
  }

  const wallet = dashboard?.wallet || {};
  const consultant = dashboard?.consultant;
  const incomingBookings = dashboard?.incomingBookings || [];
  const payouts = dashboard?.payouts || [];
  const chartSeries = dashboard?.chartSeries || [];
  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return incomingBookings;
    return incomingBookings.filter((b) =>
      `${b.clientName || ""} ${b.clientEmail || ""} ${b.clientPhone || ""} ${b.topic || ""}`.toLowerCase().includes(q),
    );
  }, [incomingBookings, search]);

  if (loading) {
    return <PageLoader title="Loading Consultancy Panel" subtitle="Fetching subscribers, graphs & weekly payouts..." fullScreen />;
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <TiltCard3D intensity={6} lift={-4} className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl">
          <div className="card-3d-depth">
            <TiltIcon iconName="Lock" variant="glass" float size={24} className="mx-auto h-14 w-14 rounded-2xl border border-slate-200/70 bg-white/55 text-slate-700 backdrop-blur-md" />
            <h1 className="mt-4 text-2xl font-bold text-slate-950">Consultancy Panel</h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Sign in with your Consultancy account to track subscribers, earnings graphs, and weekly payouts.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <Link href="/login?mode=consultant&next=/consultancy-panel" className="vuronix-gradient-btn inline-flex h-11 items-center justify-center rounded-xl text-xs font-semibold text-white">
                Consultancy Login →
              </Link>
              <Link href="/register?mode=consultant&next=/consultancy-panel" className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800">
                Register Expert
              </Link>
            </div>
            <Link href="/consultancy" className="mt-4 inline-block text-xs font-semibold text-indigo-600 hover:underline">
              Browse Consultancy Directory
            </Link>
          </div>
        </TiltCard3D>
      </main>
    );
  }

  if (user.role !== "consultant") {
    return <PanelAccessGate user={user} requiredRole="consultant" targetPath="/consultancy-panel" />;
  }

  return (
    <div className="min-h-screen bg-slate-100/80 md:grid md:grid-cols-[248px_1fr]">
      {/* Mobile Left Slide-In Drawer Sidebar (h-dvh with Log out pinned at bottom) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs md:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-72 flex-col justify-between border-r border-[#dbe2ce] bg-[#eff2e9] px-4 py-4 text-[#123c30] shadow-2xl transition-transform duration-200 md:hidden ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full pointer-events-none"
        }`}
        aria-label="Consultants Dashboard navigation"
      >
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between gap-2">
            <Link href="/" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-2.5">
              <TiltIcon iconName="Sparkles" variant="glass" float size={18} className="h-9 w-9 rounded-xl border border-[#c8d4b4] bg-white/80 text-[#123c30]" />
              <div>
                <span className="block text-sm font-bold leading-tight text-[#0a2e24]">Consultants Dashboard</span>
                <span className="block text-[10px] text-[#3f6354]">Investor Ally</span>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#c8d4b4] bg-white/80 text-[#0a2e24]"
              aria-label="Close menu"
            >
              <X size={18} />
            </button>
          </div>

          <div className="mt-4 rounded-xl border border-[#d8e0cc] bg-white/80 px-3 py-2.5">
            <p className="truncate text-xs font-semibold text-[#0a2e24]">{consultant?.name || user.name}</p>
            <p className="truncate text-[11px] text-[#3f6354]">{consultant?.domain || user.email}</p>
          </div>

          <nav className="mt-4 flex-1 space-y-1 overflow-y-auto pr-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-medium transition ${
                    active
                      ? "bg-[#dce4c9] font-semibold text-[#0a2e24] ring-1 ring-[#c2cfab]"
                      : "text-[#2d4c40] hover:bg-[#e3ead6]"
                  }`}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                  {item.id === "subscribers" && wallet.totalBookings > 0 && (
                    <span className="ml-auto rounded-full bg-[#0a2e24] px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {wallet.totalBookings}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-1.5 border-t border-[#d8e0cc] pt-3">
          {consultant?._id && (
            <Link
              href={`/consultancy/${consultant._id}`}
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-[#e3ead6]"
            >
              <ArrowUpRight size={15} /> View Public Profile
            </Link>
          )}
          <Link
            href="/consultancy"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#123c30] hover:bg-[#e3ead6]"
          >
            <Globe2 size={15} /> Consultancy Directory
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-left text-xs font-bold text-red-700 hover:bg-red-100"
          >
            <LogOut size={15} /> Log out
          </button>
        </div>
      </aside>

      {/* Desktop Fixed-Height Sidebar */}
      <aside className="hidden border-r border-slate-800 bg-slate-950 px-4 py-4 text-white md:sticky md:top-0 md:flex md:h-screen md:flex-col md:justify-between">
        <div>
          <Link href="/" className="flex items-center gap-2.5">
            <TiltIcon iconName="Sparkles" variant="glass" float size={18} className="h-9 w-9 rounded-xl border border-[#c8d4b4] bg-white/80 text-[#123c30]" />
            <div>
              <span className="block text-sm font-bold leading-tight text-[#0a2e24]">Consultants Dashboard</span>
              <span className="block text-[10px] text-[#3f6354]">Investor Ally</span>
            </div>
          </Link>

          <div className="mt-3 rounded-xl border border-white/10 bg-white/[.04] px-3 py-2">
            <p className="truncate text-xs font-semibold text-white">{consultant?.name || user.name}</p>
            <p className="truncate text-[11px] text-slate-400">{consultant?.domain || user.email}</p>
          </div>

          <nav className="mt-4 flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  className={`flex w-full items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-xs font-medium transition ${
                    active
                      ? "bg-sky-500/20 font-semibold text-sky-300 ring-1 ring-sky-400/30"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon size={15} />
                  <span>{item.label}</span>
                  {item.id === "subscribers" && wallet.totalBookings > 0 && (
                    <span className="ml-auto rounded-full bg-sky-400 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                      {wallet.totalBookings}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-1.5 border-t border-white/10 pt-3">
          {consultant?._id && (
            <Link
              href={`/consultancy/${consultant._id}`}
              className="flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-white/10"
            >
              <ArrowUpRight size={14} /> View Public Profile
            </Link>
          )}
          <Link
            href="/consultancy"
            className="flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/10"
          >
            <Globe2 size={14} /> Consultancy Directory
          </Link>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-red-300 hover:bg-red-500/10"
          >
            <LogOut size={14} /> Log out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-3.5 backdrop-blur md:px-8 md:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-[#f5f7f1] text-[#0a2e24] md:hidden"
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-slate-950 md:text-xl">
                {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
              </h1>
              <p className="hidden text-xs text-slate-500 sm:block">
                Client payments are collected securely by Admin &amp; settled to you weekly (after {wallet.commissionPercent ?? 10}% platform fee)
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            {consultant && (
              <span
                className={`hidden rounded-full px-2.5 py-1 text-[11px] font-bold uppercase sm:inline-block ${
                  consultant.status === "published"
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-800"
                }`}
              >
                {consultant.status}
              </span>
            )}
            <NotificationBell />
          </div>
        </header>

        <main className="space-y-6 p-4 sm:p-5 md:p-8">
          {/* OVERVIEW & GRAPHS */}
          {activeTab === "overview" && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                {[
                  { label: "Total Earned (Net)", value: `₹${Number(wallet.netEarnedInr || 0).toLocaleString("en-IN")}`, sub: `Gross: ₹${Number(wallet.grossEarnedInr || 0).toLocaleString("en-IN")}`, iconName: "CircleDollarSign", color: "text-indigo-600" },
                  { label: "Available to Withdraw", value: `₹${Number(wallet.availableBalanceInr || 0).toLocaleString("en-IN")}`, sub: "Weekly settlement balance", iconName: "TrendingUp", color: "text-emerald-600" },
                  { label: "Paid Out (Settled)", value: `₹${Number(wallet.paidOutInr || 0).toLocaleString("en-IN")}`, sub: `Pending: ₹${Number(wallet.pendingInr || 0).toLocaleString("en-IN")}`, iconName: "CheckCircle2", color: "text-emerald-600" },
                  { label: "Total Subscribers", value: wallet.totalSubscribers || 0, sub: `${wallet.totalBookings || 0} bookings · ${wallet.totalHours || 0} hrs`, iconName: "Users", color: "text-sky-600" },
                ].map((kpi) => (
                  <TiltCard3D
                    key={kpi.label}
                    intensity={7}
                    lift={-5}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:border-sky-300 hover:shadow-lg sm:p-5"
                  >
                    <div className="card-3d-depth">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-slate-500">{kpi.label}</p>
                        <TiltIcon
                          iconName={kpi.iconName}
                          variant="glass"
                          size={16}
                          className={`h-9 w-9 shrink-0 rounded-xl border border-slate-200/70 bg-white/55 backdrop-blur-md ${kpi.color}`}
                        />
                      </div>
                      <p className="mt-2.5 text-2xl font-bold text-slate-950 tabular-nums">{kpi.value}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">{kpi.sub}</p>
                    </div>
                  </TiltCard3D>
                ))}
              </div>

              <div className="grid gap-6 lg:grid-cols-3">
                <TiltCard3D intensity={4} lift={-3} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
                  <div className="card-3d-depth">
                    <h2 className="text-sm font-bold text-slate-950">Earnings Over Last 14 Days (₹ INR)</h2>
                    <p className="text-xs text-slate-500">Gross payments vs your net share after platform fee</p>
                    <div className="mt-4 h-72 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartSeries}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Legend />
                          <Bar dataKey="gross" name="Gross Fee (₹)" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
                          <Bar dataKey="net" name="Your Net (₹)" fill="#0284c7" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </TiltCard3D>

                <TiltCard3D intensity={4} lift={-3} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="card-3d-depth">
                    <h2 className="text-sm font-bold text-slate-950">New Subscribers (14 Days)</h2>
                    <p className="text-xs text-slate-500">Clients who paid to unlock your contact</p>
                    <div className="mt-4 h-72 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartSeries}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="subscribers" name="Subscribers" fill="#059669" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </TiltCard3D>
              </div>

              {/* Recent Subscribers & Weekly Payout Notice */}
              <TiltCard3D intensity={3} lift={-2} className="rounded-2xl border border-sky-200 bg-gradient-to-r from-sky-50/90 via-white to-emerald-50/70 p-5 shadow-sm">
                <div className="card-3d-depth flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3.5">
                    <TiltIcon iconName="Clock" variant="glass" float size={18} className="h-11 w-11 shrink-0 rounded-2xl border border-white/60 bg-white/45 text-sky-700 backdrop-blur-md" />
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-sky-700">
                        {dashboard?.currentWeekLabel || "Weekly Payout Cycle"}
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-950">
                        Available for weekly withdrawal: ₹{Number(wallet.availableBalanceInr || 0).toLocaleString("en-IN")}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        All unlocked payments enter the Admin treasury first and are transferred weekly to your saved UPI or Bank account.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchTab("payouts")}
                    className="vuronix-gradient-btn h-10 shrink-0 rounded-xl px-5 text-xs font-semibold text-white"
                  >
                    Request Weekly Payout →
                  </button>
                </div>
              </TiltCard3D>
            </>
          )}

          {/* TIME SLOTS & AUTO MEETING LINKS */}
          {activeTab === "slots" && (
            <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
              <form onSubmit={handleAddSlot} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div>
                  <h2 className="text-base font-bold text-slate-950">Add Available Time Slot</h2>
                  <p className="text-xs text-slate-500">
                    When a client pays for a slot, a <strong>Google Meet or Zoom link</strong> is auto-generated and sent to both emails.
                  </p>
                </div>

                {/* Quick Add Tomorrow Slots */}
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: "Tomorrow 10–11 AM", startTime: "10:00", endTime: "11:00" },
                    { label: "Tomorrow 3–4 PM", startTime: "15:00", endTime: "16:00" },
                    { label: "Tomorrow 6–7 PM", startTime: "18:00", endTime: "19:00" },
                  ].map((q) => (
                    <button
                      key={q.label}
                      type="button"
                      disabled={addingSlot}
                      onClick={() =>
                        handleAddSlot(null, {
                          date: getTomorrowIso(),
                          startTime: q.startTime,
                          endTime: q.endTime,
                          allowedPlatform: slotForm.allowedPlatform,
                        })
                      }
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-emerald-300 hover:bg-emerald-50"
                    >
                      + {q.label}
                    </button>
                  ))}
                </div>

                <label className="block text-xs font-semibold text-slate-700">
                  Date *
                  <input
                    type="date"
                    required
                    value={slotForm.date}
                    onChange={(e) => setSlotForm((f) => ({ ...f, date: e.target.value }))}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-emerald-500"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs font-semibold text-slate-700">
                    Start Time *
                    <input
                      type="time"
                      required
                      value={slotForm.startTime}
                      onChange={(e) => setSlotForm((f) => ({ ...f, startTime: e.target.value }))}
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-emerald-500"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-slate-700">
                    End Time *
                    <input
                      type="time"
                      required
                      value={slotForm.endTime}
                      onChange={(e) => setSlotForm((f) => ({ ...f, endTime: e.target.value }))}
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-emerald-500"
                    />
                  </label>
                </div>

                <label className="block text-xs font-semibold text-slate-700">
                  Allowed Meeting Platform
                  <select
                    value={slotForm.allowedPlatform}
                    onChange={(e) => setSlotForm((f) => ({ ...f, allowedPlatform: e.target.value }))}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal outline-none focus:border-emerald-500"
                  >
                    <option value="both">Client chooses (Google Meet or Zoom)</option>
                    <option value="google_meet">Google Meet only</option>
                    <option value="zoom">Zoom only</option>
                  </select>
                </label>

                <button disabled={addingSlot} className="vuronix-gradient-btn h-11 w-full rounded-xl text-sm font-semibold text-white">
                  {addingSlot ? <ButtonLoader label="Adding slot..." /> : "Add Time Slot"}
                </button>
              </form>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-bold text-slate-950">
                  Your Time Slots ({(consultant?.timeSlots || []).length})
                </h2>
                <div className="mt-3 space-y-2.5">
                  {(consultant?.timeSlots || []).length === 0 ? (
                    <p className="py-10 text-center text-xs text-slate-500">
                      No time slots added yet. Add slots on the left so clients can pick a date &amp; time.
                    </p>
                  ) : (
                    consultant.timeSlots.map((slot) => (
                      <div
                        key={slot._id}
                        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${
                          slot.isBooked ? "border-emerald-200 bg-emerald-50/70" : "border-slate-200 bg-slate-50/70"
                        }`}
                      >
                        <div>
                          <p className="font-bold text-slate-950">
                            {slot.date} · {slot.startTime} – {slot.endTime} IST
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-600">
                            {slot.isBooked ? (
                              <>
                                Booked by <strong>{slot.bookedByName || "Client"}</strong> ·{" "}
                                {slot.meetingPlatform === "zoom" ? "Zoom" : "Google Meet"}
                              </>
                            ) : (
                              <>
                                Open ·{" "}
                                {slot.allowedPlatform === "both"
                                  ? "Google Meet or Zoom"
                                  : slot.allowedPlatform === "zoom"
                                    ? "Zoom"
                                    : "Google Meet"}
                              </>
                            )}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {slot.isBooked && (
                            <MeetingJoinControl
                              booking={{
                                _id: slot._id,
                                meetingPlatform: slot.meetingPlatform || "google_meet",
                                meetingStatus: slot.meetingStatus,
                                meetingUrl: slot.meetingUrl,
                                canJoin: slot.canJoin,
                                joinOpensAt: slot.joinOpensAt,
                              }}
                              compact
                              onUnlockDue={() => loadAll(true)}
                            />
                          )}
                          {slot.isBooked && slot.meetingStatus !== "ended" && slot.calendarUrl && (
                            <a
                              href={slot.calendarUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-semibold text-slate-700"
                            >
                              <ExternalLink size={10} /> Cal
                            </a>
                          )}
                          {!slot.isBooked && (
                            <button
                              type="button"
                              onClick={() => handleDeleteSlot(slot._id)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 hover:border-red-200 hover:text-red-600"
                              title="Delete slot"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* SUBSCRIBERS & BOOKINGS */}
          {activeTab === "subscribers" && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search subscribers by name, email, phone, or topic..."
                    className="h-10 w-full rounded-xl border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-sky-500"
                  />
                </div>
                <span className="text-xs font-semibold text-slate-500">
                  {filteredBookings.length} booking(s)
                </span>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                <table className="w-full min-w-[920px] text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Subscriber / Client</th>
                      <th className="px-4 py-3">Meeting &amp; Link</th>
                      <th className="px-4 py-3">Hours</th>
                      <th className="px-4 py-3">Gross Paid</th>
                      <th className="px-4 py-3">Your Net</th>
                      <th className="px-4 py-3">Booked On</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredBookings.length === 0 ? (
                      <tr><td colSpan="7" className="px-4 py-12 text-center text-slate-500">No paid subscribers yet.</td></tr>
                    ) : (
                      filteredBookings.map((b) => {
                        const platLabel = b.meetingPlatform === "zoom" ? "Zoom" : "Google Meet";
                        return (
                          <tr key={b._id}>
                            <td className="px-4 py-3">
                              <p className="font-bold text-slate-950">{b.clientName}</p>
                              <p className="text-[11px] text-slate-500">{b.clientEmail || b.clientPhone || "—"}</p>
                              {b.topic && <p className="mt-0.5 line-clamp-1 max-w-[200px] text-[10px] text-slate-500">{b.topic}</p>}
                            </td>
                            <td className="px-4 py-3">
                              <div className="space-y-1">
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                  <Video size={10} /> {platLabel}
                                </span>
                                {b.slotDate && (
                                  <p className="text-[10px] font-semibold text-slate-700">
                                    {b.slotDate} · {b.slotStart}–{b.slotEnd} IST
                                  </p>
                                )}
                                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                  <MeetingJoinControl
                                    booking={b}
                                    compact
                                    onUnlockDue={() => loadAll(true)}
                                  />
                                  {b.meetingStatus !== "ended" && b.calendarUrl && (
                                    <a
                                      href={b.calendarUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-semibold text-slate-700"
                                    >
                                      Cal
                                    </a>
                                  )}
                                  {b.meetingStatus !== "ended" && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEditingMeeting({
                                          bookingId: b._id,
                                          clientName: b.clientName,
                                          meetingPlatform: b.meetingPlatform || "google_meet",
                                          meetingUrl: b.meetingUrl || "",
                                        })
                                      }
                                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 text-[10px] font-semibold text-slate-700 hover:border-emerald-400"
                                      title="Edit or replace Google Meet / Zoom link"
                                    >
                                      <Pencil size={10} /> Edit
                                    </button>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 font-semibold">{b.hours} hr</td>
                            <td className="px-4 py-3 tabular-nums">
                              ₹{Number(b.totalAmountInr || 0).toLocaleString("en-IN")}
                              <p className="text-[10px] text-amber-700">-₹{Number(b.platformFeeInr || 0).toLocaleString("en-IN")} fee</p>
                            </td>
                            <td className="px-4 py-3 font-bold text-emerald-700 tabular-nums">₹{Number(b.consultantNetInr || 0).toLocaleString("en-IN")}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                              {b.paidAt ? new Date(b.paidAt).toLocaleDateString("en-IN") : "—"}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedChatBookingId(b._id);
                                  switchTab("chat");
                                }}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-semibold text-slate-800 hover:border-emerald-400 hover:bg-emerald-50"
                              >
                                <MessageCircle size={12} /> Chat
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* MESSAGES / CHAT WITH PAYING CLIENTS */}
          {activeTab === "chat" && (
            <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
              <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Paid Clients ({incomingBookings.length})
                </p>
                {incomingBookings.length === 0 ? (
                  <p className="px-2 py-6 text-center text-xs text-slate-500">
                    Clients appear here once they pay to book you.
                  </p>
                ) : (
                  incomingBookings.map((b) => {
                    const active = String(b._id) === String(selectedChatBookingId);
                    return (
                      <button
                        key={b._id}
                        type="button"
                        onClick={() => setSelectedChatBookingId(b._id)}
                        className={`flex w-full flex-col rounded-xl border px-3 py-2.5 text-left transition ${
                          active
                            ? "border-[#c2cfab] bg-[#eef1e8] text-[#0a2e24]"
                            : "border-transparent hover:bg-slate-50"
                        }`}
                      >
                        <span className="truncate text-xs font-bold">{b.clientName}</span>
                        <span className="truncate text-[10px] text-slate-500">
                          {b.slotDate ? `${b.slotDate} · ${b.slotStart}` : `${b.hours} hr booking`}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              <BookingChatPanel
                bookingId={selectedChatBookingId}
                title={
                  incomingBookings.find((b) => String(b._id) === String(selectedChatBookingId))?.clientName ||
                  "Client Chat"
                }
                subtitle={
                  incomingBookings.find((b) => String(b._id) === String(selectedChatBookingId))?.topic || ""
                }
              />
            </div>
          )}

          {/* EARNINGS & WEEKLY PAYOUTS */}
          {activeTab === "payouts" && (
            <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
              <form onSubmit={handleWithdraw} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div>
                  <h2 className="text-base font-bold text-slate-950">Request Weekly Withdrawal</h2>
                  <p className="text-xs text-slate-500">
                    Admin transfers approved payouts weekly to your saved UPI or Bank account.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5 text-xs">
                  <div>
                    <p className="text-slate-500">Available</p>
                    <p className="mt-0.5 text-lg font-bold text-emerald-700 tabular-nums">
                      ₹{Number(wallet.availableBalanceInr || 0).toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Pending Request</p>
                    <p className="mt-0.5 text-lg font-bold text-amber-700 tabular-nums">
                      ₹{Number(wallet.pendingInr || 0).toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>

                {!bankForm.upiId && !bankForm.accountNumber && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                    Please add your UPI ID or Bank Account in{" "}
                    <button type="button" onClick={() => switchTab("bank")} className="font-bold underline">
                      Bank / UPI Details
                    </button>{" "}
                    first.
                  </p>
                )}

                <label className="block text-xs font-semibold text-slate-700">
                  Withdrawal Amount (₹ INR)
                  <input
                    type="number"
                    min={100}
                    max={Math.max(100, wallet.availableBalanceInr || 0)}
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    placeholder="Enter amount"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-bold outline-none focus:border-sky-500"
                  />
                </label>

                <label className="block text-xs font-semibold text-slate-700">
                  Note <span className="font-normal text-slate-400">(Optional)</span>
                  <input
                    value={withdrawNote}
                    onChange={(e) => setWithdrawNote(e.target.value)}
                    placeholder="e.g., Weekly payout"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal outline-none focus:border-sky-500"
                  />
                </label>

                <button
                  disabled={requestingWithdraw || (wallet.availableBalanceInr || 0) < 100}
                  className="vuronix-gradient-btn h-11 w-full rounded-xl text-sm font-semibold text-white disabled:opacity-50"
                >
                  {requestingWithdraw ? <ButtonLoader label="Submitting..." /> : "Submit Withdrawal Request"}
                </button>
              </form>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-bold text-slate-950">Payout History</h2>
                <div className="mt-3 divide-y divide-slate-100 text-xs">
                  {payouts.length === 0 ? (
                    <p className="py-10 text-center text-slate-500">No withdrawal records yet.</p>
                  ) : (
                    payouts.map((p) => (
                      <div key={p._id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                        <div>
                          <p className="font-bold text-slate-950">
                            ₹{Number(p.amountInr || 0).toLocaleString("en-IN")} · {p.periodLabel}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {p.payoutMethod?.toUpperCase()}
                            {p.referenceId ? ` · UTR/Ref: ${p.referenceId}` : ""}
                            {p.paidAt ? ` · Paid ${new Date(p.paidAt).toLocaleDateString("en-IN")}` : ""}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            p.status === "paid"
                              ? "bg-emerald-100 text-emerald-800"
                              : p.status === "rejected"
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {p.status}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* PROFILE & HOURLY FEE */}
          {activeTab === "profile" && (
            <form onSubmit={handleSaveProfile} className="space-y-6">
              {/* 1. Core Details & Hourly Pricing */}
              <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div>
                  <h2 className="text-base font-bold text-slate-950">1. Identity, Expertise &amp; Hourly Fee</h2>
                  <p className="text-xs text-slate-500">Shown publicly so clients can evaluate your fit before unlocking contact.</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Full Name *
                    <input required value={profileForm.name} onChange={(e) => setProfileForm((f) => ({ ...f, name: e.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-sky-500" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Primary Domain *
                    <select value={profileForm.domain} onChange={(e) => setProfileForm((f) => ({ ...f, domain: e.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal outline-none focus:border-sky-500">
                      {CONSULTANCY_DOMAINS.map((d) => <option key={d}>{d}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                    Headline *
                    <input required value={profileForm.headline} onChange={(e) => setProfileForm((f) => ({ ...f, headline: e.target.value }))} placeholder="e.g., Startup CA specializing in Fundraising Valuation, GST & Due Diligence" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-sky-500" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Current Role / Designation
                    <input value={profileForm.currentRole} onChange={(e) => setProfileForm((f) => ({ ...f, currentRole: e.target.value }))} placeholder="Managing Partner / Fractional CTO" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-sky-500" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Company / Firm
                    <input value={profileForm.company} onChange={(e) => setProfileForm((f) => ({ ...f, company: e.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-sky-500" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Hourly Fee (₹ INR) *
                    <input required type="number" min={100} value={profileForm.hourlyFeeInr} onChange={(e) => setProfileForm((f) => ({ ...f, hourlyFeeInr: e.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold outline-none focus:border-emerald-500" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Total Years of Experience *
                    <input required type="number" min={0} max={60} value={profileForm.experienceYears} onChange={(e) => setProfileForm((f) => ({ ...f, experienceYears: e.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-sky-500" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Min Booking Hours
                    <input type="number" min={1} max={10} value={profileForm.minHours} onChange={(e) => setProfileForm((f) => ({ ...f, minHours: e.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-sky-500" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Availability Status
                    <select value={profileForm.availability} onChange={(e) => setProfileForm((f) => ({ ...f, availability: e.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal outline-none focus:border-sky-500">
                      <option>Available</option>
                      <option>Limited</option>
                      <option>Booked</option>
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Response Time
                    <select value={profileForm.responseTime} onChange={(e) => setProfileForm((f) => ({ ...f, responseTime: e.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal outline-none focus:border-sky-500">
                      {RESPONSE_TIMES.map((rt) => <option key={rt}>{rt}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Timezone
                    <input value={profileForm.timezone} onChange={(e) => setProfileForm((f) => ({ ...f, timezone: e.target.value }))} placeholder="IST (UTC+5:30)" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-sky-500" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    City / Location
                    <input value={profileForm.location} onChange={(e) => setProfileForm((f) => ({ ...f, location: e.target.value }))} placeholder="Mumbai, India" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-sky-500" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Languages Spoken
                    <input value={profileForm.languages} onChange={(e) => setProfileForm((f) => ({ ...f, languages: e.target.value }))} placeholder="English, Hindi" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-sky-500" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Profile Photo URL
                    <input value={profileForm.photo} onChange={(e) => setProfileForm((f) => ({ ...f, photo: e.target.value }))} placeholder="https://..." className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-sky-500" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Portfolio / Case Study URL
                    <input value={profileForm.portfolioUrl} onChange={(e) => setProfileForm((f) => ({ ...f, portfolioUrl: e.target.value }))} placeholder="https://yourportfolio.com" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-sky-500" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                    Skills (comma separated)
                    <input value={profileForm.skills} onChange={(e) => setProfileForm((f) => ({ ...f, skills: e.target.value }))} placeholder="Financial Modeling, Pitch Decks, GST, Term Sheets" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-sky-500" />
                  </label>

                  <div className="sm:col-span-2">
                    <p className="mb-2 text-xs font-semibold text-slate-700">Consultation Modes</p>
                    <div className="flex flex-wrap gap-2">
                      {CONSULTATION_MODES.map((mode) => {
                        const active = (profileForm.consultationModes || []).includes(mode);
                        return (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => toggleArrayField("consultationModes", mode)}
                            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                              active ? "border-sky-600 bg-sky-50 text-sky-800" : "border-slate-200 bg-slate-50 text-slate-600"
                            }`}
                          >
                            {active ? "✓ " : ""}{mode}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <p className="mb-2 text-xs font-semibold text-slate-700">Industries Served</p>
                    <div className="flex flex-wrap gap-2">
                      {[...INDUSTRIES, "E-Commerce", "EdTech", "D2C", "Real Estate", "Web3"].map((ind) => {
                        const active = (profileForm.industriesServed || []).includes(ind);
                        return (
                          <button
                            key={ind}
                            type="button"
                            onClick={() => toggleArrayField("industriesServed", ind)}
                            className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                              active ? "border-indigo-600 bg-indigo-50 text-indigo-700" : "border-slate-200 bg-slate-50 text-slate-600"
                            }`}
                          >
                            {active ? "✓ " : ""}{ind}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                    About / Bio
                    <textarea rows="3" value={profileForm.bio} onChange={(e) => setProfileForm((f) => ({ ...f, bio: e.target.value }))} className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal outline-none focus:border-sky-500" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                    Key Achievements &amp; Highlights
                    <textarea rows="2" value={profileForm.highlights} onChange={(e) => setProfileForm((f) => ({ ...f, highlights: e.target.value }))} placeholder="e.g., Helped 40+ startups raise ₹450 Cr+" className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal outline-none focus:border-sky-500" />
                  </label>
                </div>
              </div>

              {/* 2. Work Experience */}
              <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-950">2. Work Experience</h2>
                    <p className="text-xs text-slate-500">Add past and current roles to build client trust.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => addListRow("workExperience", { title: "", company: "", startYear: "", endYear: "Present", description: "" })}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-3 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                  >
                    <Plus size={13} /> Add Experience
                  </button>
                </div>
                {(profileForm.workExperience || []).length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">No work experience added yet.</p>
                ) : (
                  <div className="space-y-3">
                    {profileForm.workExperience.map((exp, idx) => (
                      <div key={idx} className="relative rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                        <button type="button" onClick={() => removeListRow("workExperience", idx)} className="absolute right-3 top-3 rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={14} /></button>
                        <div className="grid gap-3 pr-8 sm:grid-cols-2">
                          <input value={exp.title} onChange={(e) => updateListRow("workExperience", idx, "title", e.target.value)} placeholder="Job Title / Role" className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-sky-500" />
                          <input value={exp.company} onChange={(e) => updateListRow("workExperience", idx, "company", e.target.value)} placeholder="Company / Organization" className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-sky-500" />
                          <input value={exp.startYear} onChange={(e) => updateListRow("workExperience", idx, "startYear", e.target.value)} placeholder="Start Year (e.g., 2019)" className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-sky-500" />
                          <input value={exp.endYear} onChange={(e) => updateListRow("workExperience", idx, "endYear", e.target.value)} placeholder="End Year or Present" className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-sky-500" />
                          <textarea rows="2" value={exp.description} onChange={(e) => updateListRow("workExperience", idx, "description", e.target.value)} placeholder="Key impact or responsibilities..." className="rounded-xl border border-slate-200 bg-white p-2.5 text-xs outline-none focus:border-sky-500 sm:col-span-2" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 3. Education & Graduation */}
              <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-950">3. Education &amp; Graduation</h2>
                    <p className="text-xs text-slate-500">Add degrees, diplomas, CA/CS/CFA qualifications, and universities.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => addListRow("education", { degree: "", institution: "", fieldOfStudy: "", graduationYear: "" })}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    <Plus size={13} /> Add Education
                  </button>
                </div>
                {(profileForm.education || []).length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">No education / graduation details added yet.</p>
                ) : (
                  <div className="space-y-3">
                    {profileForm.education.map((ed, idx) => (
                      <div key={idx} className="relative rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                        <button type="button" onClick={() => removeListRow("education", idx)} className="absolute right-3 top-3 rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={14} /></button>
                        <div className="grid gap-3 pr-8 sm:grid-cols-2">
                          <input value={ed.degree} onChange={(e) => updateListRow("education", idx, "degree", e.target.value)} placeholder="Degree (e.g., B.Tech, MBA, CA, LLB)" className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-indigo-500" />
                          <input value={ed.institution} onChange={(e) => updateListRow("education", idx, "institution", e.target.value)} placeholder="College / University / Institute" className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-indigo-500" />
                          <input value={ed.fieldOfStudy} onChange={(e) => updateListRow("education", idx, "fieldOfStudy", e.target.value)} placeholder="Field of Study (e.g., Finance, CS)" className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-indigo-500" />
                          <input value={ed.graduationYear} onChange={(e) => updateListRow("education", idx, "graduationYear", e.target.value)} placeholder="Graduation Year (e.g., 2018)" className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-indigo-500" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 4. Certifications & Licenses */}
              <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-950">4. Certifications &amp; Licenses</h2>
                    <p className="text-xs text-slate-500">Add professional certificates, ICAI/Bar licenses, AWS/Google certs, etc.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => addListRow("certifications", { name: "", issuer: "", year: "", credentialUrl: "" })}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    <Plus size={13} /> Add Certificate
                  </button>
                </div>
                {(profileForm.certifications || []).length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">No certifications added yet.</p>
                ) : (
                  <div className="space-y-3">
                    {profileForm.certifications.map((cert, idx) => (
                      <div key={idx} className="relative rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                        <button type="button" onClick={() => removeListRow("certifications", idx)} className="absolute right-3 top-3 rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={14} /></button>
                        <div className="grid gap-3 pr-8 sm:grid-cols-2">
                          <input value={cert.name} onChange={(e) => updateListRow("certifications", idx, "name", e.target.value)} placeholder="Certificate Name" className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-emerald-500" />
                          <input value={cert.issuer} onChange={(e) => updateListRow("certifications", idx, "issuer", e.target.value)} placeholder="Issuing Body (e.g., ICAI, AWS, Coursera)" className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-emerald-500" />
                          <input value={cert.year} onChange={(e) => updateListRow("certifications", idx, "year", e.target.value)} placeholder="Year (e.g., 2023)" className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-emerald-500" />
                          <input value={cert.credentialUrl} onChange={(e) => updateListRow("certifications", idx, "credentialUrl", e.target.value)} placeholder="Credential Verification URL (optional)" className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-emerald-500" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 5. Private Contact Details */}
              <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div>
                  <h2 className="text-base font-bold text-slate-950">5. Private Contact Details</h2>
                  <p className="text-xs text-slate-500">Strictly blurred &amp; locked on the server until a client completes payment.</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Private Email
                    <input type="email" value={profileForm.email} onChange={(e) => setProfileForm((f) => ({ ...f, email: e.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-sky-500" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Private Phone
                    <input value={profileForm.phone} onChange={(e) => setProfileForm((f) => ({ ...f, phone: e.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-sky-500" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    WhatsApp Number
                    <input value={profileForm.whatsappNumber} onChange={(e) => setProfileForm((f) => ({ ...f, whatsappNumber: e.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-emerald-500" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    LinkedIn URL
                    <input value={profileForm.linkedin} onChange={(e) => setProfileForm((f) => ({ ...f, linkedin: e.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-sky-500" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                    Meeting / Calendar Link (Google Meet / Cal.com)
                    <input value={profileForm.meetingUrl} onChange={(e) => setProfileForm((f) => ({ ...f, meetingUrl: e.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-sky-500" />
                  </label>
                </div>
              </div>

              <button disabled={savingProfile} className="vuronix-gradient-btn h-12 w-full rounded-xl px-8 text-sm font-semibold text-white sm:w-auto">
                {savingProfile ? <ButtonLoader label="Saving Profile..." /> : "Save Full Consultancy Profile"}
              </button>
            </form>
          )}

          {/* BANK / UPI DETAILS */}
          {activeTab === "bank" && (
            <form onSubmit={handleSaveBank} className="max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div>
                <h2 className="text-base font-bold text-slate-950">Weekly Payout Account (UPI / Bank)</h2>
                <p className="text-xs text-slate-500">
                  Provide your UPI ID or Bank Account details where Admin will transfer your weekly consultation earnings.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                  UPI ID (Fastest Weekly Transfer)
                  <input value={bankForm.upiId} onChange={(e) => setBankForm((f) => ({ ...f, upiId: e.target.value }))} placeholder="yourname@okhdfcbank" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal outline-none focus:border-emerald-500" />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Account Holder Name
                  <input value={bankForm.accountHolder} onChange={(e) => setBankForm((f) => ({ ...f, accountHolder: e.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal outline-none focus:border-sky-500" />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Bank Name
                  <input value={bankForm.bankName} onChange={(e) => setBankForm((f) => ({ ...f, bankName: e.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal outline-none focus:border-sky-500" />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Account Number
                  <input value={bankForm.accountNumber} onChange={(e) => setBankForm((f) => ({ ...f, accountNumber: e.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal outline-none focus:border-sky-500" />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  IFSC Code
                  <input value={bankForm.ifscCode} onChange={(e) => setBankForm((f) => ({ ...f, ifscCode: e.target.value.toUpperCase() }))} placeholder="HDFC0001234" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm uppercase outline-none focus:border-sky-500" />
                </label>
              </div>
              <button disabled={savingBank} className="vuronix-gradient-btn h-11 rounded-xl px-6 text-sm font-semibold text-white">
                {savingBank ? <ButtonLoader label="Saving..." /> : "Save Payout Details"}
              </button>
            </form>
          )}
        </main>
      </div>

      {/* Edit / Sync Meeting Link Modal */}
      {editingMeeting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={(e) => handleSaveMeetingLink(e, false)}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-950">Update Meeting Link</h3>
                <p className="text-xs text-slate-500">
                  Syncs instantly to <strong>{editingMeeting.clientName}</strong>&apos;s User Panel, Chat &amp; email.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingMeeting(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[
                ["google_meet", "Google Meet"],
                ["zoom", "Zoom"],
              ].map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setEditingMeeting((m) => ({ ...m, meetingPlatform: val }))}
                  className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold ${
                    editingMeeting.meetingPlatform === val
                      ? "border-slate-950 bg-slate-950 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700"
                  }`}
                >
                  <Video size={13} /> {lbl}
                </button>
              ))}
            </div>

            <label className="block text-xs font-semibold text-slate-700">
              Shared Meeting URL
              <input
                required
                value={editingMeeting.meetingUrl}
                onChange={(e) => setEditingMeeting((m) => ({ ...m, meetingUrl: e.target.value }))}
                placeholder={
                  editingMeeting.meetingPlatform === "zoom"
                    ? "https://zoom.us/j/..."
                    : "https://meet.google.com/abc-defg-hij"
                }
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-normal outline-none focus:border-emerald-500"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                disabled={savingMeeting}
                onClick={() => handleSaveMeetingLink(null, true)}
                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:border-emerald-400"
              >
                Auto-Generate New
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingMeeting(null)}
                  className="h-9 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  disabled={savingMeeting}
                  className="vuronix-gradient-btn h-9 rounded-xl px-4 text-xs font-semibold text-white"
                >
                  {savingMeeting ? <ButtonLoader label="Syncing..." /> : "Save & Sync Both"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
      {/* Real-time Upcoming Meeting Popup + 5-min / 1-min Reminders */}
      <UpcomingMeetingPopup
        bookings={incomingBookings}
        role="consultant"
        onRefresh={() => loadAll(true)}
        onOpenChat={(bookingId) => {
          setSelectedChatBookingId(bookingId);
          switchTab("chat");
        }}
      />
    </div>
  );
}
