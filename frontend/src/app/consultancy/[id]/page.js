"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Award,
  BadgeCheck,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  GraduationCap,
  Link2,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Video,
} from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import MeetingJoinControl from "@/components/consultancy/MeetingJoinControl";
import CardViewGate from "@/components/credits/CardViewGate";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function ConsultantDetailPage({ params }) {
  const { id } = use(params);
  const [consultant, setConsultant] = useState(null);
  const [booking, setBooking] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const [hours, setHours] = useState(1);
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [preferredDate, setPreferredDate] = useState("");
  const [preferredStart, setPreferredStart] = useState("11:00");
  const [meetingPlatform, setMeetingPlatform] = useState("google_meet");
  const [topic, setTopic] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [paying, setPaying] = useState(false);
  const [showRebookForm, setShowRebookForm] = useState(false);
  const [pastBookingCount, setPastBookingCount] = useState(0);

  async function loadData() {
    setLoading(true);
    try {
      const [meRes, cRes] = await Promise.all([
        fetch(`${API_URL}/auth/me`, { credentials: "include" }),
        fetch(`${API_URL}/consultancy/${id}`, { credentials: "include" }),
      ]);
      if (meRes.ok) setUser((await meRes.json())?.data?.user || null);
      if (cRes.ok) {
        const p = await cRes.json();
        const item = p?.data?.consultant || null;
        setConsultant(item);
        setBooking(p?.data?.booking || null);
        setPastBookingCount(Number(p?.data?.pastBookingCount || 0));
        if (item?.minHours) setHours(item.minHours);
      } else {
        setConsultant(null);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [id]);

  async function handleUnlockPay(event) {
    event.preventDefault();
    if (!user) {
      toast.info("Please log in or create a User account to book and unlock this consultant.");
      window.location.href = `/login?mode=client&next=${encodeURIComponent(`/consultancy/${id}`)}`;
      return;
    }

    setPaying(true);
    try {
      const orderRes = await fetch(`${API_URL}/consultancy/${id}/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          hours,
          slotId: selectedSlotId,
          preferredDate: selectedSlotId ? "" : preferredDate,
          preferredStart: selectedSlotId ? "" : preferredStart,
          meetingPlatform,
          topic: topic.trim(),
          couponCode: couponCode.trim(),
        }),
      });
      const orderPayload = await orderRes.json();
      if (!orderRes.ok) throw new Error(orderPayload.message || "Unable to start booking checkout.");

      // Instant 100% coupon unlock
      if (orderPayload.data?.freeUnlock) {
        setConsultant(orderPayload.data.consultant);
        setBooking(orderPayload.data.booking);
        setShowRebookForm(false);
        setSelectedSlotId("");
        toast.success(orderPayload.message || "Contact details unlocked!", { title: "Booked" });
        return;
      }

      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded || !window.Razorpay) {
        throw new Error("Could not load Razorpay checkout. Please check your internet connection.");
      }

      const data = orderPayload.data;
      const rzp = new window.Razorpay({
        key: data.keyId,
        amount: data.amountPaise,
        currency: data.currency || "INR",
        name: "Investor Ally Consultancy",
        description: `${data.hours} hr session with ${data.consultantName}`,
        order_id: data.orderId,
        prefill: data.prefill,
        theme: { color: "#4f46e5" },
        handler: async (response) => {
          try {
            const vRes = await fetch(`${API_URL}/consultancy/${id}/verify-payment`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify(response),
            });
            const vPayload = await vRes.json();
            if (!vRes.ok) throw new Error(vPayload.message || "Payment verification failed.");
            setConsultant(vPayload.data.consultant);
            setBooking(vPayload.data.booking);
            setShowRebookForm(false);
            setSelectedSlotId("");
            toast.success(vPayload.message || "Payment confirmed!", {
              title: "Booking Confirmed",
            });
          } catch (err) {
            toast.error(err.message || "Verification failed.");
          }
        },
      });
      rzp.on("payment.failed", (resp) => {
        toast.error(resp?.error?.description || "Payment was cancelled or failed.");
      });
      rzp.open();
    } catch (err) {
      toast.error(err.message || "Checkout failed.");
    } finally {
      setPaying(false);
    }
  }

  const totalFee = Number(consultant?.hourlyFeeInr || 0) * Number(hours || 1);
  const unlocked = Boolean(consultant?.unlocked);
  const openSlots = (consultant?.timeSlots || []).filter((s) => !s.isBooked);
  const selectedSlot = openSlots.find((s) => s._id === selectedSlotId) || null;
  const platformLocked =
    selectedSlot && selectedSlot.allowedPlatform && selectedSlot.allowedPlatform !== "both"
      ? selectedSlot.allowedPlatform
      : "";
  const waHref = consultant?.contact?.whatsappNumber
    ? `https://wa.me/${String(consultant.contact.whatsappNumber).replace(/\D/g, "")}`
    : "";

  return (
    <main className="min-h-screen bg-slate-50/70">
      <PublicNav />

      <section className="mx-auto max-w-6xl px-5 py-8 md:px-8">
        <Link
          href="/consultancy"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft size={14} /> Back to All Consultants
        </Link>

        {loading ? (
          <PageLoader title="Loading Consultant Profile" subtitle="Checking access & hourly fee..." fullScreen={false} />
        ) : !consultant ? (
          <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-12 text-center">
            <h1 className="text-xl font-bold text-slate-900">Consultant not found</h1>
            <Link href="/consultancy" className="mt-4 inline-block text-sm font-semibold text-indigo-600 hover:underline">
              Browse available consultants →
            </Link>
          </div>
        ) : (
          <CardViewGate
            recipientType="consultant"
            recipientId={String(consultant._id)}
            title={consultant.name}
            subtitle={[consultant.domain, consultant.currentRole].filter(Boolean).join(" · ")}
          >
          <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
            {/* Left: Profile & Expertise */}
            <div className="space-y-6">
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
                <div className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-400" />
                <div className="p-6 sm:p-8">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="flex h-18 w-18 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 to-emerald-500 text-2xl font-bold text-white shadow-md">
                        {consultant.photo ? (
                          <img src={consultant.photo} alt={consultant.name} className="h-full w-full object-cover" />
                        ) : (
                          consultant.name?.charAt(0)?.toUpperCase()
                        )}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
                            {consultant.name}
                          </h1>
                          {consultant.isVerified && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                              <BadgeCheck size={13} /> Verified Expert
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-sm font-semibold text-indigo-700">{consultant.domain}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {[consultant.currentRole, consultant.company].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-right">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Hourly Fee</p>
                      <p className="text-2xl font-extrabold text-slate-950 tabular-nums">
                        ₹{Number(consultant.hourlyFeeInr || 0).toLocaleString("en-IN")}
                      </p>
                    </div>
                  </div>

                  <p className="mt-5 text-base font-medium text-slate-800">{consultant.headline}</p>

                  <div className="mt-5 flex flex-wrap gap-3 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 font-semibold">
                      <Briefcase size={13} className="text-indigo-600" /> {consultant.experienceYears}+ Years Experience
                    </span>
                    {consultant.location && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 font-semibold">
                        <MapPin size={13} className="text-emerald-600" /> {consultant.location}
                      </span>
                    )}
                    {consultant.languages?.length > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 font-semibold">
                        <Globe size={13} className="text-sky-600" /> {consultant.languages.join(", ")}
                      </span>
                    )}
                    {consultant.responseTime && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-800">
                        <Clock size={13} /> Replies {consultant.responseTime.toLowerCase()}
                      </span>
                    )}
                  </div>

                  {consultant.consultationModes?.length > 0 && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="font-bold uppercase tracking-wider text-slate-400">Modes:</span>
                      {consultant.consultationModes.map((mode) => (
                        <span key={mode} className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 font-semibold text-sky-800">
                          {mode}
                        </span>
                      ))}
                      {consultant.portfolioUrl && (
                        <a
                          href={consultant.portfolioUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="ml-auto inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline"
                        >
                          Portfolio <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                  )}

                  {consultant.bio && (
                    <div className="mt-6 border-t border-slate-100 pt-5">
                      <h2 className="text-sm font-bold text-slate-950">About &amp; Experience</h2>
                      <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-600">
                        {consultant.bio}
                      </p>
                    </div>
                  )}

                  {consultant.highlights && (
                    <div className="mt-5 border-t border-slate-100 pt-5">
                      <h2 className="text-sm font-bold text-slate-950">Key Achievements</h2>
                      <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-600">
                        {consultant.highlights}
                      </p>
                    </div>
                  )}

                  {consultant.skills?.length > 0 && (
                    <div className="mt-5 border-t border-slate-100 pt-5">
                      <h2 className="text-sm font-bold text-slate-950">Areas of Expertise</h2>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {consultant.skills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {consultant.industriesServed?.length > 0 && (
                    <div className="mt-5 border-t border-slate-100 pt-5">
                      <h2 className="text-sm font-bold text-slate-950">Industries Served</h2>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {consultant.industriesServed.map((ind) => (
                          <span key={ind} className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
                            {ind}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {consultant.workExperience?.length > 0 && (
                    <div className="mt-5 border-t border-slate-100 pt-5">
                      <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-950">
                        <Briefcase size={15} className="text-indigo-600" /> Work Experience
                      </h2>
                      <div className="mt-3 space-y-3">
                        {consultant.workExperience.map((exp, idx) => (
                          <div key={idx} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <p className="text-sm font-bold text-slate-950">{exp.title}</p>
                                <p className="text-xs font-semibold text-indigo-700">{exp.company}</p>
                              </div>
                              {(exp.startYear || exp.endYear) && (
                                <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                                  {exp.startYear || "—"} – {exp.endYear || "Present"}
                                </span>
                              )}
                            </div>
                            {exp.description && <p className="mt-2 text-xs leading-5 text-slate-600">{exp.description}</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {consultant.education?.length > 0 && (
                    <div className="mt-5 border-t border-slate-100 pt-5">
                      <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-950">
                        <GraduationCap size={16} className="text-sky-600" /> Education &amp; Graduation
                      </h2>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        {consultant.education.map((ed, idx) => (
                          <div key={idx} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                            <p className="text-sm font-bold text-slate-950">{ed.degree}</p>
                            <p className="mt-0.5 text-xs font-semibold text-slate-700">{ed.institution}</p>
                            <p className="mt-1 text-[11px] text-slate-500">
                              {[ed.fieldOfStudy, ed.graduationYear && `Class of ${ed.graduationYear}`].filter(Boolean).join(" · ")}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {consultant.certifications?.length > 0 && (
                    <div className="mt-5 border-t border-slate-100 pt-5">
                      <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-950">
                        <Award size={16} className="text-emerald-600" /> Certifications &amp; Licenses
                      </h2>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        {consultant.certifications.map((cert, idx) => (
                          <div key={idx} className="rounded-2xl border border-emerald-200/70 bg-emerald-50/50 p-4">
                            <p className="text-sm font-bold text-slate-950">{cert.name}</p>
                            <p className="mt-0.5 text-xs text-slate-600">
                              {[cert.issuer, cert.year].filter(Boolean).join(" · ")}
                            </p>
                            {cert.credentialUrl && (
                              <a
                                href={cert.credentialUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline"
                              >
                                Verify Certificate <ExternalLink size={11} />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Locked / Unlocked Contact & Hourly Payment Card */}
            <aside className="space-y-5">
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm lg:sticky lg:top-24">
                <div
                  className={`h-1.5 w-full ${
                    unlocked
                      ? "bg-gradient-to-r from-emerald-500 to-teal-500"
                      : "bg-gradient-to-r from-amber-500 via-indigo-500 to-blue-600"
                  }`}
                />
                <div className="p-6">
                  {unlocked && !showRebookForm ? (
                    <div className="space-y-4">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                          <CheckCircle2 size={20} />
                        </span>
                        <div>
                          <h2 className="text-base font-bold text-slate-950">Active Session Booked</h2>
                          <p className="text-xs text-emerald-700">
                            {consultant.isOwner
                              ? "Viewing your own profile"
                              : booking
                                ? `Paid ${booking.hours} hr session · ₹${Number(booking.totalAmountInr || 0).toLocaleString("en-IN")}`
                                : "Full access active"}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2.5 pt-2">
                        {booking && (
                          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-bold text-emerald-900">
                                {booking.meetingPlatform === "zoom" ? "Zoom" : "Google Meet"} Session
                              </p>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  booking.meetingStatus === "ended"
                                    ? "bg-slate-200 text-slate-600"
                                    : booking.meetingStatus === "live"
                                      ? "bg-emerald-600 text-white"
                                      : booking.meetingStatus === "ready"
                                        ? "bg-emerald-100 text-emerald-900"
                                        : "bg-amber-100 text-amber-900"
                                }`}
                              >
                                {booking.meetingStatus === "ended"
                                  ? "Ended"
                                  : booking.meetingStatus === "live"
                                    ? "Live Now"
                                    : booking.meetingStatus === "ready"
                                      ? "Ready to Join"
                                      : "Locked (5m before)"}
                              </span>
                            </div>
                            {booking.slotDate && (
                              <p className="mt-0.5 mb-2.5 text-[11px] text-emerald-800">
                                {booking.slotDate} · {booking.slotStart} – {booking.slotEnd} IST
                              </p>
                            )}
                            <MeetingJoinControl
                              booking={booking}
                              consultantId={id}
                              showUrl
                              onUnlockDue={loadData}
                            />
                            <div className="mt-2.5 flex flex-wrap gap-2">
                              <Link
                                href={`/client-panel?tab=chat&booking=${booking._id}`}
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-[11px] font-semibold text-slate-900 hover:border-emerald-600"
                              >
                                <MessageCircle size={12} /> Open Chat
                              </Link>
                            </div>
                          </div>
                        )}
                        {!consultant.isOwner && booking && (
                          <button
                            type="button"
                            onClick={() => setShowRebookForm(true)}
                            className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900 transition hover:border-emerald-600 hover:bg-emerald-50"
                          >
                            Book Another Session (Pay Again) →
                          </button>
                        )}
                        {consultant.contact?.email && (
                          <a
                            href={`mailto:${consultant.contact.email}`}
                            className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs font-semibold text-slate-900 transition hover:border-indigo-300 hover:bg-indigo-50"
                          >
                            <span className="inline-flex min-w-0 items-center gap-2">
                              <Mail size={15} className="shrink-0 text-indigo-600" />
                              <span className="truncate">{consultant.contact.email}</span>
                            </span>
                            <ExternalLink size={13} className="shrink-0 text-slate-400" />
                          </a>
                        )}
                        {consultant.contact?.phone && (
                          <a
                            href={`tel:${consultant.contact.phone}`}
                            className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs font-semibold text-slate-900 transition hover:border-emerald-300 hover:bg-emerald-50"
                          >
                            <span className="inline-flex items-center gap-2">
                              <Phone size={15} className="text-emerald-600" />
                              {consultant.contact.phone}
                            </span>
                            <ExternalLink size={13} className="text-slate-400" />
                          </a>
                        )}
                        {waHref && (
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                          >
                            <span className="inline-flex items-center gap-2">
                              <MessageCircle size={15} />
                              Chat on WhatsApp ({consultant.contact.whatsappNumber})
                            </span>
                            <ExternalLink size={13} />
                          </a>
                        )}
                        {consultant.contact?.linkedin && (
                          <a
                            href={consultant.contact.linkedin}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs font-semibold text-slate-900 transition hover:border-sky-300 hover:bg-sky-50"
                          >
                            <span className="inline-flex items-center gap-2">
                              <Link2 size={15} className="text-sky-600" />
                              LinkedIn Profile
                            </span>
                            <ExternalLink size={13} className="text-slate-400" />
                          </a>
                        )}
                        {consultant.contact?.meetingUrl && (
                          <a
                            href={consultant.contact.meetingUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-3 text-xs font-bold text-indigo-800 transition hover:bg-indigo-100"
                          >
                            <span className="inline-flex items-center gap-2">
                              <Video size={15} />
                              Book / Join Meeting Link
                            </span>
                            <ExternalLink size={13} />
                          </a>
                        )}
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleUnlockPay} className="space-y-4">
                      {showRebookForm && (
                        <button
                          type="button"
                          onClick={() => setShowRebookForm(false)}
                          className="text-xs font-semibold text-emerald-700 hover:underline"
                        >
                          ← Back to your active booking
                        </button>
                      )}
                      {pastBookingCount > 0 && !showRebookForm && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900">
                          Your previous session has ended ({pastBookingCount} completed). One payment covers one session — pay again to book a new slot.
                        </div>
                      )}
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                          <Lock size={19} />
                        </span>
                        <div>
                          <h2 className="text-base font-bold text-slate-950">
                            {showRebookForm ? "Book Another Session" : "Contact Details Locked"}
                          </h2>
                          <p className="text-xs text-slate-500">
                            {showRebookForm
                              ? "Each session requires a separate payment & time slot."
                              : "Pay the hourly fee to reveal direct contact info & schedule."}
                          </p>
                        </div>
                      </div>

                      {/* Blurred Contact Preview */}
                      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-4">
                        <div className="select-none space-y-2.5 text-xs blur-[5px] opacity-75" aria-hidden="true">
                          <div className="flex items-center gap-2">
                            <Mail size={14} className="text-indigo-600" />
                            <span>{consultant.contactPreview?.email || "e••••@••••.com"}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Phone size={14} className="text-emerald-600" />
                            <span>{consultant.contactPreview?.phone || "+91 ••••• •••00"}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <MessageCircle size={14} className="text-emerald-600" />
                            <span>{consultant.contactPreview?.whatsappNumber || "+91 ••••• •••00"}</span>
                          </div>
                          {consultant.hasLinkedin && (
                            <div className="flex items-center gap-2">
                              <Link2 size={14} className="text-sky-600" />
                              <span>{consultant.contactPreview?.linkedin}</span>
                            </div>
                          )}
                        </div>
                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/20 px-4 text-center backdrop-blur-[1px]">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-3.5 py-1.5 text-[11px] font-bold text-white shadow-md">
                            <Lock size={12} className="text-amber-400" /> Protected Until Payment
                          </span>
                        </div>
                      </div>

                      {/* Select Available Time Slot OR Pick Custom Date & Time */}
                      {openSlots.length > 0 && (
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Pick an Available Time Slot
                          </label>
                          <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                            {openSlots.map((slot) => {
                              const selected = selectedSlotId === slot._id;
                              return (
                                <button
                                  key={slot._id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedSlotId(selected ? "" : slot._id);
                                    if (!selected) {
                                      if (slot.allowedPlatform === "zoom") setMeetingPlatform("zoom");
                                      else if (slot.allowedPlatform === "google_meet") setMeetingPlatform("google_meet");
                                    }
                                  }}
                                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-[11px] font-semibold transition ${
                                    selected
                                      ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300"
                                  }`}
                                >
                                  <span>{slot.date} · {slot.startTime}–{slot.endTime} IST</span>
                                  <span className="text-[10px] font-medium text-slate-500">
                                    {slot.allowedPlatform === "both" ? "Google Meet / Zoom" : slot.allowedPlatform === "zoom" ? "Zoom" : "Google Meet"}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {openSlots.length === 0 ? (
                        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                          <p className="font-bold">No Time Slots Scheduled Yet</p>
                          <p className="mt-1 text-[11px] leading-5 text-amber-800">
                            This consultant has not published any available consultation slots yet, so bookings are currently closed. Check back once time slots are added.
                          </p>
                        </div>
                      ) : !selectedSlotId && (
                        <div className="grid grid-cols-2 gap-2">
                          <label className="text-[11px] font-semibold text-slate-700">
                            Or Preferred Date
                            <input
                              type="date"
                              value={preferredDate}
                              onChange={(e) => setPreferredDate(e.target.value)}
                              className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-normal outline-none focus:border-emerald-500"
                            />
                          </label>
                          <label className="text-[11px] font-semibold text-slate-700">
                            Start Time (IST)
                            <input
                              type="time"
                              value={preferredStart}
                              onChange={(e) => setPreferredStart(e.target.value)}
                              className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-normal outline-none focus:border-emerald-500"
                            />
                          </label>
                        </div>
                      )}

                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          Meeting Platform (Auto-generated for both sides)
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          {[
                            ["google_meet", "Google Meet"],
                            ["zoom", "Zoom"],
                          ].map(([val, lbl]) => {
                            const lockedOut = Boolean(platformLocked && platformLocked !== val);
                            return (
                              <button
                                key={val}
                                type="button"
                                disabled={lockedOut}
                                onClick={() => setMeetingPlatform(val)}
                                className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                                  meetingPlatform === val
                                    ? "border-slate-950 bg-slate-950 text-white"
                                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300"
                                }`}
                              >
                                <Video size={13} /> {lbl}
                              </button>
                            );
                          })}
                        </div>
                        {(selectedSlot || preferredDate) && (
                          <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-900">
                            <p className="font-bold">
                              Cron-Scheduled {meetingPlatform === "zoom" ? "Zoom" : "Google Meet"} Link
                            </p>
                            <p className="mt-0.5 text-[10px] text-amber-800">
                              {selectedSlot
                                ? `${selectedSlot.date} · ${selectedSlot.startTime}–${selectedSlot.endTime} IST`
                                : `${preferredDate} · ${preferredStart} IST (${hours} hr)`}
                              {" — "}Join stays locked until <strong>5 min before start</strong>, when our scheduler auto-generates the link for <strong>both sides</strong>. One payment = one session.
                            </p>
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          Consultation Duration (Hours)
                        </label>
                        <div className="flex items-center gap-2">
                          {[1, 2, 3, 5].map((h) => {
                            const disabled = h < (consultant.minHours || 1);
                            return (
                              <button
                                key={h}
                                type="button"
                                disabled={disabled}
                                onClick={() => setHours(h)}
                                className={`h-9 flex-1 rounded-xl border text-xs font-bold transition ${
                                  hours === h
                                    ? "border-slate-950 bg-slate-950 text-white"
                                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 disabled:opacity-40"
                                }`}
                              >
                                {h} hr{h > 1 ? "s" : ""}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          What do you need help with? <span className="font-normal text-slate-400">(Optional)</span>
                        </label>
                        <textarea
                          rows="2"
                          value={topic}
                          onChange={(e) => setTopic(e.target.value)}
                          placeholder="e.g., Pitch deck review & Seed round strategy..."
                          className="w-full rounded-xl border border-slate-200 p-2.5 text-xs outline-none focus:border-indigo-400"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          Coupon Code <span className="font-normal text-slate-400">(Optional)</span>
                        </label>
                        <input
                          value={couponCode}
                          onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                          placeholder="Enter coupon code"
                          className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs uppercase outline-none focus:border-indigo-400"
                        />
                      </div>

                      <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs">
                        <span className="text-slate-600">
                          ₹{Number(consultant.hourlyFeeInr || 0).toLocaleString("en-IN")} × {hours} hr{hours > 1 ? "s" : ""}
                        </span>
                        <span className="text-base font-extrabold text-slate-950 tabular-nums">
                          ₹{totalFee.toLocaleString("en-IN")}
                        </span>
                      </div>

                      <button
                        disabled={paying || openSlots.length === 0}
                        className="vuronix-gradient-btn flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {paying ? (
                          <ButtonLoader label="Processing checkout..." />
                        ) : openSlots.length === 0 ? (
                          <>
                            <Clock size={14} />
                            Booking Unavailable (No Time Scheduled)
                          </>
                        ) : (
                          <>
                            <Lock size={14} />
                            Pay ₹{totalFee.toLocaleString("en-IN")} &amp; Unlock Contact
                          </>
                        )}
                      </button>

                      <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
                        <ShieldCheck size={13} className="text-emerald-600" />
                        Secured by Razorpay · Instant unlock after payment
                      </p>
                    </form>
                  )}
                </div>
              </div>
            </aside>
          </div>
          </CardViewGate>
        )}
      </section>

      <PublicFooter />
    </main>
  );
}
