"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe2,
  Lock,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Phone,
  User,
  Video,
  X,
} from "lucide-react";
import NotificationBell from "@/components/layout/NotificationBell";
import BookingChatPanel from "@/components/consultancy/BookingChatPanel";
import MeetingJoinControl from "@/components/consultancy/MeetingJoinControl";
import UpcomingMeetingPopup from "@/components/consultancy/UpcomingMeetingPopup";
import PanelAccessGate from "@/components/auth/PanelAccessGate";
import PanelShell from "@/components/layout/PanelShell";
import DeleteAccountCard from "@/components/account/DeleteAccountCard";
import TiltCard3D from "@/components/ui/TiltCard3D";
import TiltIcon from "@/components/ui/TiltIcon";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";
import { signOutFirebase } from "@/lib/firebase";
import { disconnectSocket } from "@/lib/socket";

const NAV_ITEMS = [
  { id: "meetings", label: "My Meetings & Links", icon: Calendar },
  { id: "chat", label: "Messages (Chat)", icon: MessageCircle },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "profile", label: "My Profile", icon: User },
];

export default function ClientPanelPage() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState("meetings");
  const [bookings, setBookings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [selectedBookingId, setSelectedBookingId] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [copiedBookingId, setCopiedBookingId] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [profileForm, setProfileForm] = useState({
    name: "",
    email: "",
    phone: "",
    whatsappNumber: "",
    location: "",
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
      setProfileForm({
        name: activeUser?.name || "",
        email: activeUser?.email || "",
        phone: activeUser?.phone || "",
        whatsappNumber: activeUser?.whatsappNumber || "",
        location: activeUser?.location || "",
      });

      const params = new URLSearchParams(window.location.search);
      const urlTab = params.get("tab");
      const urlBooking = params.get("booking");
      if (urlTab && NAV_ITEMS.some((n) => n.id === urlTab)) setActiveTab(urlTab);

      const [cRes, nRes] = await Promise.all([
        fetch(`${API_URL}/consultancy/mine`, { credentials: "include" }),
        fetch(`${API_URL}/notifications?limit=30`, { credentials: "include" }),
      ]);
      if (cRes.ok) {
        const list = (await cRes.json())?.data?.myBookings || [];
        setBookings(list);
        if (urlBooking) setSelectedBookingId(urlBooking);
        else if (list[0]?._id) setSelectedBookingId((prev) => prev || list[0]._id);
      }
      if (nRes.ok) {
        setNotifications((await nRes.json())?.data?.notifications || []);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function switchTab(id, bookingId = "") {
    setActiveTab(id);
    setMobileMenuOpen(false);
    if (bookingId) setSelectedBookingId(bookingId);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", id);
      if (bookingId) url.searchParams.set("booking", bookingId);
      window.history.replaceState({}, "", url.toString());
    }
  }

  async function handleCopyLink(bookingId, url) {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedBookingId(bookingId);
      toast.success("Shared meeting link copied!");
      setTimeout(() => setCopiedBookingId(""), 1800);
    } catch {
      toast.error("Could not copy link.");
    }
  }

  async function handleLogout() {
    disconnectSocket();
    await signOutFirebase();
    await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
    window.location.href = "/";
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const r = await fetch(`${API_URL}/auth/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(profileForm),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to update profile.");
      setUser(p.data?.user || user);
      toast.success(p.message || "Profile updated!");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingProfile(false);
    }
  }

  const selectedBooking = bookings.find((b) => String(b._id) === String(selectedBookingId));
  const unreadNotifs = notifications.filter((n) => !n.isRead).length;

  if (loading) {
    return <PageLoader title="Loading User Panel" subtitle="Fetching your booked meetings, links & messages..." fullScreen />;
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#faf8f4] px-4">
        <TiltCard3D intensity={6} lift={-4} className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-lg">
          <div className="card-3d-depth">
            <TiltIcon iconName="Lock" variant="glass" float size={24} className="mx-auto h-14 w-14 rounded-2xl border border-slate-200/80 bg-white/65 text-[#123c30] backdrop-blur-md" />
            <h1 className="mt-4 text-2xl font-bold text-slate-950">User / Client Panel</h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Sign in or create an account to book consultants, access your Google Meet / Zoom links, and chat directly after payment.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <Link href="/login?mode=client&next=/client-panel" className="vuronix-gradient-btn inline-flex h-11 items-center justify-center rounded-xl text-xs font-semibold text-white">
                User Login →
              </Link>
              <Link href="/register?mode=client&next=/client-panel" className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800">
                Create Account
              </Link>
            </div>
            <Link href="/consultancy" className="mt-4 inline-block text-xs font-semibold text-[#123c30] hover:underline">
              Explore Consultants →
            </Link>
          </div>
        </TiltCard3D>
      </main>
    );
  }

  if (user.role !== "client") {
    return <PanelAccessGate user={user} requiredRole="client" targetPath="/client-panel" />;
  }

  const navWithCounts = [
    { id: "meetings", label: "My Meetings & Links", icon: Calendar, badge: bookings.length },
    { id: "chat", label: "Messages (Chat)", icon: MessageCircle },
    { id: "notifications", label: "Notifications", icon: Bell, badge: unreadNotifs, badgeTone: "amber" },
    { id: "profile", label: "My Profile", icon: User },
    { divider: true },
    { id: "direct-chat", label: "Direct Chat & Mail", icon: Mail, href: "/chat" },
    { id: "explore", label: "Explore Consultants", icon: Globe2, href: "/consultancy" },
  ];

  return (
    <>
      <PanelShell
        user={user}
        roleLabel="User"
        brandSub="My Meetings & Chat"
        navItems={navWithCounts}
        activeId={activeTab}
        onSelect={(id) => switchTab(id)}
        headerTitle={NAV_ITEMS.find((n) => n.id === activeTab)?.label || "Meetings"}
        headerActions={
          <Link
            href="/consultancy"
            className="vuronix-gradient-btn hidden h-8 items-center rounded-lg px-3 text-xs font-semibold text-white sm:inline-flex"
          >
            + Book Consultant
          </Link>
        }
        onLogout={handleLogout}
      >
        <div className="space-y-6">
          {/* Mandatory Full Name Banner */}
          {!String(user.name || "").trim() && (
            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
              <div className="min-w-0">
                <p className="text-xs font-bold text-rose-950">
                  Complete your profile — Full Name is required
                </p>
                <p className="mt-0.5 text-[11px] text-rose-800">
                  Your email is verified! Please enter your Full Name and contact details in Profile.
                </p>
              </div>
              <button
                type="button"
                onClick={() => switchTab("profile")}
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl bg-rose-600 px-4 text-xs font-bold text-white hover:bg-rose-700"
              >
                Complete Profile →
              </button>
            </div>
          )}

          {/* MY MEETINGS & LINKS */}
          {activeTab === "meetings" && (
            bookings.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <Calendar size={30} className="mx-auto text-slate-300" />
                <h2 className="mt-3 text-lg font-bold text-slate-950">No booked consultations yet</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Explore verified experts, pick a time slot, and pay to unlock their meeting link &amp; direct chat.
                </p>
                <Link href="/consultancy" className="vuronix-gradient-btn mt-5 inline-flex h-10 items-center rounded-full px-5 text-xs font-semibold text-white">
                  Explore Consultants →
                </Link>
              </div>
            ) : (
              <div className="grid gap-5 lg:grid-cols-2">
                {bookings.map((b) => {
                  const c = b.consultant || {};
                  const waHref = c.whatsappNumber
                    ? `https://wa.me/${String(c.whatsappNumber).replace(/\D/g, "")}`
                    : "";
                  return (
                    <TiltCard3D key={b._id} intensity={4} lift={-3} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                      <div className="card-3d-depth space-y-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                              <CheckCircle2 size={11} /> Paid &amp; Unlocked
                            </span>
                            <h2 className="mt-2 text-lg font-bold text-slate-950">{c.name || "Consultant"}</h2>
                            <p className="text-xs font-semibold text-[#123c30]">{c.domain}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-base font-extrabold text-slate-950 tabular-nums">
                              ₹{Number(b.totalAmountInr || 0).toLocaleString("en-IN")}
                            </p>
                            <p className="text-[10px] text-slate-500">{b.hours} hr session</p>
                          </div>
                        </div>

                        {/* Meeting Slot & 5-Min Locked / Auto-Generated Shared Link */}
                        <div className="rounded-2xl border border-[#c8d4b4] bg-[#eef1e8]/70 p-3.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-bold text-[#0a2e24]">
                              {b.meetingPlatform === "zoom" ? "Zoom" : "Google Meet"} Session
                            </p>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                b.meetingStatus === "ended"
                                  ? "bg-slate-200 text-slate-600"
                                  : b.meetingStatus === "live"
                                    ? "bg-emerald-600 text-white"
                                    : b.meetingStatus === "ready"
                                      ? "bg-emerald-100 text-emerald-900"
                                      : "bg-amber-100 text-amber-900"
                              }`}
                            >
                              {b.meetingStatus === "ended"
                                ? "Ended"
                                : b.meetingStatus === "live"
                                  ? "Live Now"
                                  : b.meetingStatus === "ready"
                                    ? "Ready to Join"
                                    : "Locked (5m before)"}
                            </span>
                          </div>
                          <p className="mt-0.5 mb-2.5 text-[11px] text-[#3f6354]">
                            {b.slotDate
                              ? `Scheduled: ${b.slotDate} · ${b.slotStart} – ${b.slotEnd} IST`
                              : "Flexible schedule — coordinate in chat below"}
                          </p>
                          <MeetingJoinControl
                            booking={b}
                            consultantId={c._id}
                            showUrl
                            showBookAgain
                            onUnlockDue={() => loadAll(true)}
                          />
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => switchTab("chat", b._id)}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-[11px] font-semibold text-slate-800 hover:border-emerald-600"
                            >
                              <MessageCircle size={12} /> Open Chat
                            </button>
                            {b.meetingStatus !== "ended" && c._id && (
                              <Link
                                href={`/consultancy/${c._id}`}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#c8d4b4] bg-white px-2.5 text-[11px] font-semibold text-[#123c30]"
                              >
                                Book Another (Pay)
                              </Link>
                            )}
                          </div>
                        </div>

                        {/* Unlocked Direct Contact */}
                        <div className="flex flex-wrap gap-2 text-[11px]">
                          {c.email && (
                            <a href={`mailto:${c.email}`} className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:border-emerald-400">
                              <Mail size={11} /> {c.email}
                            </a>
                          )}
                          {c.phone && (
                            <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:border-emerald-400">
                              <Phone size={11} /> {c.phone}
                            </a>
                          )}
                          {waHref && (
                            <a href={waHref} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
                              <MessageCircle size={11} /> WhatsApp
                            </a>
                          )}
                        </div>
                      </div>
                    </TiltCard3D>
                  );
                })}
              </div>
            )
          )}

          {/* 1-ON-1 CHAT */}
          {activeTab === "chat" && (
            <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
              <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Paid Consultations
                </p>
                {bookings.length === 0 ? (
                  <p className="px-2 py-6 text-center text-xs text-slate-500">
                    Book a consultant first to unlock private chat.
                  </p>
                ) : (
                  bookings.map((b) => {
                    const active = String(b._id) === String(selectedBookingId);
                    return (
                      <button
                        key={b._id}
                        type="button"
                        onClick={() => setSelectedBookingId(b._id)}
                        className={`flex w-full flex-col rounded-xl border px-3 py-2.5 text-left transition ${
                          active
                            ? "border-[#c2cfab] bg-[#eef1e8] text-[#0a2e24]"
                            : "border-transparent hover:bg-slate-50"
                        }`}
                      >
                        <span className="truncate text-xs font-bold">{b.consultant?.name || "Consultant"}</span>
                        <span className="truncate text-[10px] text-slate-500">
                          {b.slotDate ? `${b.slotDate} · ${b.slotStart}` : b.consultant?.domain}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              <BookingChatPanel
                bookingId={selectedBookingId}
                title={selectedBooking?.consultant?.name || "Consultation Chat"}
                subtitle={
                  selectedBooking?.slotDate
                    ? `${selectedBooking.slotDate} · ${selectedBooking.slotStart}–${selectedBooking.slotEnd} IST`
                    : selectedBooking?.consultant?.domain || ""
                }
              />
            </div>
          )}

          {/* NOTIFICATIONS */}
          {activeTab === "notifications" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold text-slate-950">Alerts &amp; Meeting Updates</h2>
              {notifications.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500">No notifications yet.</p>
              ) : (
                <div className="mt-3 divide-y divide-slate-100">
                  {notifications.map((n) => (
                    <Link
                      key={n._id}
                      href={n.link || "/client-panel"}
                      className="block py-3 text-xs transition hover:opacity-80"
                    >
                      <p className="font-bold text-slate-950">{n.title}</p>
                      <p className="mt-0.5 text-slate-600">{n.message}</p>
                      <p className="mt-1 text-[10px] text-slate-400">
                        {n.createdAt ? new Date(n.createdAt).toLocaleString("en-IN") : ""}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* PROFILE */}
          {activeTab === "profile" && (
            <form onSubmit={handleSaveProfile} className="max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold text-slate-950">Your Profile Details</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-semibold text-slate-700">
                  Full Name *
                  <input required value={profileForm.name} onChange={(e) => setProfileForm((f) => ({ ...f, name: e.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Email Address
                  <input type="email" value={profileForm.email} onChange={(e) => setProfileForm((f) => ({ ...f, email: e.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Phone Number
                  <input value={profileForm.phone} onChange={(e) => setProfileForm((f) => ({ ...f, phone: e.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  WhatsApp Number
                  <input value={profileForm.whatsappNumber} onChange={(e) => setProfileForm((f) => ({ ...f, whatsappNumber: e.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" />
                </label>
                <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                  City / Location
                  <input value={profileForm.location} onChange={(e) => setProfileForm((f) => ({ ...f, location: e.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" />
                </label>
              </div>
              <button disabled={savingProfile} className="vuronix-gradient-btn h-11 rounded-xl px-6 text-sm font-semibold text-white">
                {savingProfile ? <ButtonLoader label="Saving..." /> : "Save Profile"}
              </button>
            </form>
          )}
          {activeTab === "profile" && (
            <div className="mt-5 max-w-2xl">
              <DeleteAccountCard user={user} sourcePanel="client-panel" />
            </div>
          )}
        </div>
      </PanelShell>

      {/* Real-time Upcoming Meeting Popup + 5-min / 1-min Reminders */}
      <UpcomingMeetingPopup
        bookings={bookings}
        role="client"
        onRefresh={() => loadAll(true)}
        onOpenChat={(bookingId) => switchTab("chat", bookingId)}
      />
    </>
  );
}
