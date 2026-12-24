"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, ChevronRight, Clock, Plus, Rocket } from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import TiltIcon from "@/components/ui/TiltIcon";
import FirebaseAuthButton from "@/components/auth/FirebaseAuthButton";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { API_URL } from "@/lib/config";
import { signOutFirebase } from "@/lib/firebase";
import { formatBidderCount, formatCurrency, getStageBadgeStyle } from "@/lib/format";

export default function UserPanelPage() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [projects, setProjects] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [saving, setSaving] = useState(false);
  const [sendingVerify, setSendingVerify] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");
  const [saveError, setSaveError] = useState(false);

  const [form, setForm] = useState({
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

  async function loadAll() {
    setLoading(true);
    try {
      const meRes = await fetch(`${API_URL}/auth/me`, { credentials: "include" });
      if (!meRes.ok) {
        setUser(null);
        return;
      }
      const mePayload = await meRes.json();
      const activeUser = mePayload?.data?.user;
      setUser(activeUser);
      setForm({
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

      const [projRes, notifRes] = await Promise.all([
        fetch(`${API_URL}/projects/mine`, { credentials: "include" }),
        fetch(`${API_URL}/notifications?audience=user&limit=10`, { credentials: "include" }),
      ]);
      if (projRes.ok) setProjects((await projRes.json())?.data?.projects || []);
      if (notifRes.ok) setNotifications((await notifRes.json())?.data?.notifications || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function focusInput(key) {
    if (typeof document === "undefined") return;
    const el = document.querySelector(`[data-profile-field="${key}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => el.focus(), 180);
    }
  }

  async function handleSendVerifyEmail() {
    const typedEmail = String(form.email || "").trim().toLowerCase();
    const savedEmail = String(user?.email || "").trim().toLowerCase();
    if (!savedEmail) {
      setSaveError(true);
      setSaveMsg("Please enter and save your email address first, then click Verify Email.");
      focusInput("email");
      return;
    }
    if (typedEmail && typedEmail !== savedEmail) {
      setSaveError(true);
      setSaveMsg("You changed your email — click 'Save Profile Details' first to send the code to your new email.");
      return;
    }
    setSendingVerify(true);
    setSaveMsg("");
    setSaveError(false);
    try {
      const r = await fetch(`${API_URL}/auth/send-email-verification`, {
        method: "POST",
        credentials: "include",
      });
      const payload = await r.json();
      if (!r.ok) throw new Error(payload.message || "Unable to send verification email.");
      if (payload.data?.alreadyVerified) {
        setUser((prev) => (prev ? { ...prev, isEmailVerified: true } : prev));
        setSaveMsg("Your email address is already verified!");
      } else {
        window.location.href = `/verify-email?next=${encodeURIComponent("/user-panel")}`;
      }
    } catch (err) {
      setSaveError(true);
      setSaveMsg(err.message);
    } finally {
      setSendingVerify(false);
    }
  }

  async function handleSaveProfile(event) {
    event.preventDefault();
    setSaving(true);
    setSaveMsg("");
    setSaveError(false);
    try {
      const r = await fetch(`${API_URL}/auth/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(form),
      });
      const payload = await r.json();
      if (!r.ok) throw new Error(payload.message || "Unable to save profile");
      const updatedUser = payload.data?.user;
      setUser(updatedUser);
      setForm({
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
      setSaveMsg(payload.message || "Profile details updated successfully!");
    } catch (err) {
      setSaveError(true);
      setSaveMsg(err.message);
    } finally {
      setSaving(false);
    }
  }

  const completion = Number(user?.profileCompletion ?? 0);
  const missingFields = Array.isArray(user?.missingProfileFields) ? user.missingProfileFields : [];
  const publishedCount = projects.filter((p) => p.status === "published").length;
  const pendingCount = projects.filter((p) => p.status === "pending").length;
  const unreadNotifs = notifications.filter((n) => !n.isRead).length;

  return (
    <main className="min-h-screen bg-slate-50/70">
      <PublicNav />

      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-5 py-8 sm:flex-row sm:items-end md:px-8">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600">
              <TiltIcon iconName="Rocket" size={13} /> Startup View Panel
            </p>
            <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-slate-950">
              {user ? `Welcome, ${user.name.split(" ")[0]}` : "Startup Profile Panel"}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Complete your profile, manage your submitted projects &amp; team details, and track approval updates.
            </p>
          </div>
          {user && (
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              <Link
                href="/submit-startup"
                className="vuronix-gradient-btn inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold text-white transition hover:-translate-y-0.5 sm:flex-none sm:px-5"
              >
                <TiltIcon iconName="Plus" size={14} /> Add New Project
              </Link>
              <Link
                href="/investor-panel"
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 sm:flex-none"
              >
                Investor View →
              </Link>
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-8 md:px-8">
        {loading ? (
          <PageLoader title="Loading Startup Panel" subtitle="Fetching your profile completion & projects..." fullScreen={false} />
        ) : !user ? (
          <div className="mx-auto max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <TiltIcon iconName="Lock" variant="orb" float size={22} className="mx-auto h-12 w-12 text-emerald-400" />
            <h2 className="mt-4 text-xl font-semibold text-slate-950">Sign in to open Startup View</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Complete your profile and manage your added projects and team details.
            </p>
            <FirebaseAuthButton label="Continue with Google (Startup)" accountType="user" onSuccess={() => loadAll()} className="mt-5 text-left" />
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <Link href="/login?mode=user&next=/user-panel" className="vuronix-gradient-btn inline-flex h-10 items-center justify-center rounded-xl text-xs font-semibold text-white">
                Startup Login →
              </Link>
              <Link href="/register?mode=user&next=/user-panel" className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800">
                Create Startup Account
              </Link>
            </div>
          </div>
        ) : user.role === "investor" ? (
          <div className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <TiltIcon iconName="Briefcase" variant="emerald" float size={24} className="mx-auto h-14 w-14" />
            <span className="mt-4 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
              Signed in as Investor
            </span>
            <h2 className="mt-3 text-2xl font-semibold text-slate-950">Startup Account Required</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              You are currently signed in as an <strong>Investor</strong> ({user.email || user.phone}). Startup View and Investor View are kept separate — use your Investor Panel to manage your profile, or sign in with a Startup account to add projects.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/dashboard?tab=thesis"
                className="vuronix-gradient-btn inline-flex h-11 items-center justify-center rounded-full px-6 text-sm font-semibold text-white"
              >
                Complete Investor Profile →
              </Link>
              <button
                type="button"
                onClick={async () => {
                  await signOutFirebase();
                  await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
                  window.location.href = "/login?mode=user&next=/user-panel";
                }}
                className="inline-flex h-11 items-center justify-center rounded-full border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                Log in as Startup
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Profile Completion Hero Card */}
            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
              <div className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-500" />
              <div className="grid items-center gap-5 p-4 sm:gap-6 sm:p-6 lg:grid-cols-[1.25fr_0.75fr] lg:gap-8 lg:p-7">
                <div>
                  <div className="flex items-center gap-4">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 to-emerald-500 text-lg font-bold text-white shadow-sm">
                      {user.avatar ? (
                        <img src={user.avatar} alt={user.name} className="h-full w-full object-cover" />
                      ) : (
                        user.name?.charAt(0)?.toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-bold tracking-tight text-slate-950">{user.name}</h2>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            completion === 100
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-slate-200 bg-slate-50 text-slate-700"
                          }`}
                        >
                          {completion === 100 ? "Profile Complete" : `${completion}% Complete`}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2">
                        <p className="truncate text-xs text-slate-500">{user.email || user.phone}</p>
                        {user.email && (
                          user.isEmailVerified ? (
                            <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              ✓ Email Verified
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={sendingVerify}
                              onClick={handleSendVerifyEmail}
                              className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 transition hover:bg-amber-100 disabled:opacity-60"
                            >
                              {sendingVerify ? "Sending..." : "Not Verified · Verify Email →"}
                            </button>
                          )
                        )}
                      </div>
                      {(user.designation || user.company) && (
                        <p className="mt-0.5 text-xs font-medium text-indigo-700">
                          {[user.designation, user.company].filter(Boolean).join(" · ")}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Linear Progress Bar */}
                  <div className="mt-5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">Profile Completion</span>
                      <span className="font-bold text-indigo-600 tabular-nums">{completion}%</span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-blue-500 to-emerald-500 transition-all duration-500"
                        style={{ width: `${completion}%` }}
                      />
                    </div>
                  </div>

                  {/* Missing Fields Chips */}
                  {missingFields.length > 0 ? (
                    <div className="mt-4">
                      <p className="text-[11px] font-medium text-slate-500">
                        Complete these remaining details to reach <strong>100%</strong> and unlock adding projects:
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {missingFields.map((f) => (
                          <button
                            key={f.key}
                            type="button"
                            onClick={() => focusInput(f.key)}
                            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                          >
                            <Plus size={11} className="text-slate-400" />
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="mt-4 text-xs font-semibold text-emerald-700">
                      Awesome! Your profile is 100% complete and ready for investors.
                    </p>
                  )}
                </div>

                {/* Clean Stacked Horizontal Stat Cards */}
                <div className="flex flex-col gap-2.5">
                  <Link
                    href="/my-projects"
                    className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 transition hover:border-indigo-200 hover:bg-slate-50/70"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                        <Rocket size={18} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900">My Projects</p>
                        <p className="text-[11px] text-slate-500">{publishedCount} live on site</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xl font-bold text-slate-950 tabular-nums">{projects.length}</span>
                      <ChevronRight size={15} className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-indigo-500" />
                    </div>
                  </Link>

                  <Link
                    href="/my-projects"
                    className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 transition hover:border-amber-200 hover:bg-slate-50/70"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                        <Clock size={18} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900">In Review</p>
                        <p className="text-[11px] text-slate-500">
                          {pendingCount > 0 ? "Pending admin approval" : "No pending reviews"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xl font-bold text-slate-950 tabular-nums">{pendingCount}</span>
                      <ChevronRight size={15} className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-amber-500" />
                    </div>
                  </Link>

                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          unreadNotifs > 0
                            ? "bg-red-50 text-red-600"
                            : "bg-emerald-50 text-emerald-600"
                        }`}
                      >
                        <Bell size={18} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900">Alerts</p>
                        <p className="text-[11px] text-slate-500">
                          {unreadNotifs > 0 ? `${unreadNotifs} unread update${unreadNotifs === 1 ? "" : "s"}` : "All caught up"}
                        </p>
                      </div>
                    </div>
                    <span className="pr-1 text-xl font-bold text-slate-950 tabular-nums">{unreadNotifs}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Email Verification Action Banner for existing unverified / no-email accounts */}
            {!user.isEmailVerified && (
              <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-amber-950">
                    {user.email
                      ? `Your email (${user.email}) is not verified yet`
                      : "Add & verify your email address"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-amber-800">
                    {user.email
                      ? "Verify your email to receive broadcast updates, project approval alerts, and bid notifications."
                      : "Enter your email in Profile Details below, click Save, and then verify it to receive updates."}
                  </p>
                </div>
                {user.email ? (
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={sendingVerify}
                      onClick={handleSendVerifyEmail}
                      className="inline-flex h-9 items-center justify-center rounded-xl bg-amber-950 px-4 text-xs font-semibold text-white transition hover:bg-slate-900 disabled:opacity-60"
                    >
                      {sendingVerify ? "Sending code..." : "Verify Email Now →"}
                    </button>
                    <Link
                      href="/verify-email?next=/user-panel"
                      className="inline-flex h-9 items-center justify-center rounded-xl border border-amber-300 bg-white px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                    >
                      Have a code?
                    </Link>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => focusInput("email")}
                    className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl bg-amber-950 px-4 text-xs font-semibold text-white transition hover:bg-slate-900"
                  >
                    Add Email →
                  </button>
                )}
              </div>
            )}

            {/* Main 2-Column Workspace: Edit Profile + Projects & Alerts */}
            <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
              {/* Profile Details Form */}
              <form
                onSubmit={handleSaveProfile}
                className="space-y-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 md:p-7"
              >
                <div>
                  <h2 className="text-lg font-bold text-slate-950">Profile Details</h2>
                  <p className="text-xs text-slate-500">
                    Fill in your remaining details to build trust with investors and project collaborators.
                  </p>
                </div>

                {saveMsg && (
                  <p
                    className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
                      saveError
                        ? "border-red-200 bg-red-50 text-red-700"
                        : "border-emerald-200 bg-emerald-50 text-emerald-800"
                    }`}
                  >
                    {saveMsg}
                  </p>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Full Name *
                    <input
                      data-profile-field="name"
                      required
                      value={form.name}
                      onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal outline-none focus:border-indigo-400"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span>Email Address *</span>
                      {user.email ? (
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
                              onClick={handleSendVerifyEmail}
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
                    </span>
                    <input
                      data-profile-field="email"
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                      placeholder="you@example.com"
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal outline-none focus:border-indigo-400"
                    />
                    {user.email && !user.isEmailVerified && (
                      <span className="mt-1 block text-[11px] font-normal text-amber-700">
                        Not verified yet — click <strong>Verify →</strong> to receive a 6-digit code &amp; link.
                      </span>
                    )}
                    {!user.email && (
                      <span className="mt-1 block text-[11px] font-normal text-slate-500">
                        No email added yet. Save your email here to receive a verification link automatically.
                      </span>
                    )}
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Phone Number *
                    <input
                      data-profile-field="phone"
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                      placeholder="+91 98765 43210"
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal outline-none focus:border-indigo-400"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    WhatsApp Number *
                    <input
                      data-profile-field="whatsappNumber"
                      type="tel"
                      value={form.whatsappNumber}
                      onChange={(e) => setForm((f) => ({ ...f, whatsappNumber: e.target.value }))}
                      placeholder="+91 98765 43210"
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal outline-none focus:border-emerald-400"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    City / Location
                    <input
                      data-profile-field="location"
                      value={form.location}
                      onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                      placeholder="Mumbai, India"
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal outline-none focus:border-indigo-400"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Company / Organization
                    <input
                      data-profile-field="company"
                      value={form.company}
                      onChange={(e) => setForm((f) => ({ ...f, company: e.target.value }))}
                      placeholder="Your company or venture"
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal outline-none focus:border-indigo-400"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Role / Designation
                    <input
                      data-profile-field="designation"
                      value={form.designation}
                      onChange={(e) => setForm((f) => ({ ...f, designation: e.target.value }))}
                      placeholder="Product Lead / Founder / Operator"
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal outline-none focus:border-indigo-400"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    LinkedIn URL
                    <input
                      data-profile-field="linkedin"
                      value={form.linkedin}
                      onChange={(e) => setForm((f) => ({ ...f, linkedin: e.target.value }))}
                      placeholder="https://linkedin.com/in/yourprofile"
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal outline-none focus:border-indigo-400"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                    Personal / Company Website
                    <input
                      data-profile-field="website"
                      value={form.website}
                      onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))}
                      placeholder="https://yourwebsite.com"
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal outline-none focus:border-indigo-400"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                    Short Bio
                    <textarea
                      data-profile-field="bio"
                      rows="3"
                      maxLength={600}
                      value={form.bio}
                      onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))}
                      placeholder="Share your experience, skills, or what you are building..."
                      className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal outline-none focus:border-indigo-400"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="vuronix-gradient-btn h-11 w-full rounded-xl px-6 text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:opacity-65 sm:w-auto"
                >
                  {saving ? <ButtonLoader label="Saving Profile..." /> : "Save Profile Details"}
                </button>
              </form>

              {/* Right Column: My Projects & Notifications */}
              <div className="space-y-6">
                {/* My Projects Snapshot */}
                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-slate-950">My Projects ({projects.length})</h2>
                    <Link href="/my-projects" className="text-xs font-semibold text-indigo-600 hover:underline">
                      View all →
                    </Link>
                  </div>

                  {projects.length > 0 ? (
                    <div className="mt-4 space-y-3">
                      {projects.slice(0, 4).map((p) => (
                        <div
                          key={p._id}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-3"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-11 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-500">
                              {p.coverImage ? (
                                <img src={p.coverImage} alt={p.name} className="h-full w-full object-cover" />
                              ) : (
                                p.name?.charAt(0)
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-950">{p.name}</p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                                <span className={`rounded-full border px-2 py-0 text-[10px] font-semibold ${getStageBadgeStyle(p.stage || "Pre-Seed")}`}>
                                  {p.stage || "Pre-Seed"}
                                </span>
                                <span>{formatBidderCount(p.bidCount || 0)}</span>
                                <span className="font-semibold text-emerald-700">{formatCurrency(p.totalBidAmount || 0)}</span>
                              </div>
                            </div>
                          </div>
                          <Link
                            href={p.accessRole === "team" ? `/startups/${p.slug}` : `/submit-startup?edit=${p._id}`}
                            className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50"
                          >
                            {p.accessRole === "team" ? "View" : "Edit"}
                          </Link>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                      <p className="text-xs font-semibold text-slate-700">No projects added yet</p>
                      <Link
                        href="/submit-startup"
                        className="mt-3 inline-flex items-center gap-1 rounded-full bg-slate-950 px-4 py-1.5 text-xs font-semibold text-white"
                      >
                        <TiltIcon iconName="Plus" size={12} /> Add Project
                      </Link>
                    </div>
                  )}
                </div>

                {/* Recent Project Notifications */}
                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="text-base font-bold text-slate-950">Project Updates &amp; Alerts</h2>
                  {notifications.length > 0 ? (
                    <div className="mt-3 divide-y divide-slate-100">
                      {notifications.slice(0, 5).map((n) => (
                        <Link
                          key={n._id}
                          href={n.link || "/my-projects"}
                          className={`block py-3 text-xs transition hover:opacity-80 ${!n.isRead ? "font-medium" : "text-slate-600"}`}
                        >
                          <p className="font-semibold text-slate-950">{n.title}</p>
                          <p className="mt-0.5 text-slate-600">{n.message}</p>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-slate-500">
                      You&apos;ll see alerts here when Admin approves your project or investors place bids on it.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      <PublicFooter />
    </main>
  );
}
