"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe2,
  MapPin,
  Users,
  Video,
} from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";

export default function EventDetailPage() {
  const { slug } = useParams();
  const [loading, setLoading] = useState(true);
  const [event, setEvent] = useState(null);
  const [form, setForm] = useState({ name: "", email: "", phone: "", company: "", role: "", note: "" });
  const [submitting, setSubmitting] = useState(false);
  const [registeredInfo, setRegisteredInfo] = useState(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [evRes, meRes] = await Promise.all([
          fetch(`${API_URL}/events/${encodeURIComponent(slug)}`, { credentials: "include" }),
          fetch(`${API_URL}/auth/me`, { credentials: "include" }),
        ]);
        if (evRes.ok) {
          const ev = (await evRes.json())?.data?.event || null;
          setEvent(ev);
          if (ev?.isRegistered) {
            setRegisteredInfo({ alreadyRegistered: true, meetingUrl: ev.meetingUrl || "" });
          }
        }
        if (meRes.ok) {
          const u = (await meRes.json())?.data?.user;
          if (u) {
            setForm((prev) => ({
              ...prev,
              name: prev.name || u.name || "",
              email: prev.email || u.email || "",
              phone: prev.phone || u.phone || u.whatsappNumber || "",
              company: prev.company || u.company || "",
              role: prev.role || u.designation || u.role || "",
            }));
          }
        }
      } finally {
        setLoading(false);
      }
    }
    if (slug) load();
  }, [slug]);

  async function handleAttend(e) {
    e.preventDefault();
    if (!event) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/events/${event._id}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(form),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.message || "Could not register for event.");
      toast.success(payload.message || "Seat confirmed!");
      setRegisteredInfo({
        alreadyRegistered: false,
        meetingUrl: payload.data?.meetingUrl || event.meetingUrl || "",
      });
      setEvent((prev) =>
        prev
          ? {
              ...prev,
              isRegistered: true,
              attendeesCount: payload.data?.attendeesCount ?? Number(prev.attendeesCount || 0) + 1,
            }
          : prev,
      );
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#fafafa]">
        <PublicNav />
        <PageLoader title="Loading Event" subtitle="Fetching event details & RSVP form..." fullScreen={false} />
        <PublicFooter />
      </main>
    );
  }

  if (!event) {
    return (
      <main className="min-h-screen bg-[#fafafa]">
        <PublicNav />
        <div className="mx-auto max-w-xl px-4 py-24 text-center">
          <h1 className="text-2xl font-bold text-slate-950">Event not found</h1>
          <Link href="/events" className="vuronix-gradient-btn mt-5 inline-flex h-10 items-center rounded-xl px-5 text-xs font-semibold text-white">
            Back to Events
          </Link>
        </div>
        <PublicFooter />
      </main>
    );
  }

  const startDate = new Date(event.startAt);
  const endDate = event.endAt ? new Date(event.endAt) : null;
  const full = event.capacity > 0 && Number(event.attendeesCount || 0) >= event.capacity;

  return (
    <main className="min-h-screen bg-[#fafafa]">
      <PublicNav />

      <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6">
        <Link href="/events" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d5744] hover:underline">
          <ArrowLeft size={14} /> All Events
        </Link>

        <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_380px]">
          {/* Left: Full-bleed square banner + details */}
          <div className="min-w-0">
            <div className="overflow-hidden border border-slate-200 bg-white">
              <div className="relative aspect-video w-full overflow-hidden rounded-none bg-[#0a2e24]">
                {event.bannerImage ? (
                  <img src={event.bannerImage} alt={event.title} className="h-full w-full rounded-none object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0a2e24] via-[#124034] to-slate-900 text-[#dce4c9]">
                    <CalendarDays size={56} />
                  </div>
                )}
              </div>

              <div className="p-6 sm:p-8">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className="rounded-full bg-[#dce4c9] px-3 py-0.5 text-[#0a2e24]">{event.category}</span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-0.5 text-slate-700">
                    {event.mode === "Online" ? <Video size={12} /> : event.mode === "Hybrid" ? <Globe2 size={12} /> : <MapPin size={12} />}
                    {event.mode}
                  </span>
                </div>

                <h1 className="mt-3 text-2xl font-bold leading-tight text-slate-950 sm:text-3xl">{event.title}</h1>
                {event.summary && <p className="mt-2 text-sm text-slate-600">{event.summary}</p>}

                <div className="mt-5 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 sm:grid-cols-2">
                  <p className="flex items-center gap-2">
                    <CalendarDays size={15} className="shrink-0 text-[#1d5744]" />
                    <span>
                      <strong>{startDate.toLocaleDateString("en-IN", { dateStyle: "full" })}</strong>
                    </span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Clock size={15} className="shrink-0 text-[#1d5744]" />
                    <span>
                      {startDate.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                      {endDate ? ` – ${endDate.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}` : ""} ·{" "}
                      {event.timezone || "IST"}
                    </span>
                  </p>
                  <p className="flex items-center gap-2">
                    <MapPin size={15} className="shrink-0 text-[#1d5744]" />
                    <span>{event.venue}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Users size={15} className="shrink-0 text-[#1d5744]" />
                    <span>
                      {Number(event.attendeesCount || 0)} attending
                      {event.capacity > 0 ? ` / ${event.capacity} seats` : " · Open for all"}
                    </span>
                  </p>
                </div>

                {(event.organizerName || event.hostSpeaker) && (
                  <p className="mt-4 text-xs text-slate-600">
                    Hosted by <strong className="text-slate-950">{event.organizerName || "Investor Ally"}</strong>
                    {event.hostSpeaker ? ` · Speaker(s): ${event.hostSpeaker}` : ""}
                  </p>
                )}

                {event.description && (
                  <div className="mt-6 border-t border-slate-100 pt-6">
                    <h2 className="text-base font-bold text-slate-950">About this event</h2>
                    <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">{event.description}</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right: Open-for-all RSVP Form */}
          <aside className="h-fit rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            {registeredInfo ? (
              <div className="text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                  <CheckCircle2 size={24} />
                </div>
                <h2 className="mt-3 text-lg font-bold text-slate-950">You&apos;re going!</h2>
                <p className="mt-1.5 text-xs text-slate-600">
                  Your seat is reserved for <strong>{event.title}</strong>. A confirmation email is sent when configured.
                </p>
                {registeredInfo.meetingUrl && (
                  <a
                    href={registeredInfo.meetingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="vuronix-gradient-btn mt-5 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg text-xs font-bold text-white"
                  >
                    Join Event Link <ExternalLink size={13} />
                  </a>
                )}
              </div>
            ) : !event.registrationOpen ? (
              <div className="py-6 text-center">
                <h2 className="text-base font-bold text-slate-950">Registration Closed</h2>
                <p className="mt-1 text-xs text-slate-500">This event is no longer accepting new attendees.</p>
              </div>
            ) : full ? (
              <div className="py-6 text-center">
                <h2 className="text-base font-bold text-slate-950">Event Full</h2>
                <p className="mt-1 text-xs text-slate-500">All {event.capacity} seats have been reserved.</p>
              </div>
            ) : (
              <form onSubmit={handleAttend} className="space-y-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-950">Attend this event</h2>
                  <p className="mt-0.5 text-xs text-slate-500">Free &amp; open for everyone — no login required.</p>
                </div>

                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Full name *"
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                />
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="Email address *"
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                />
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="Phone / WhatsApp (optional)"
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                />
                <input
                  value={form.company}
                  onChange={(e) => setForm({ ...form, company: e.target.value })}
                  placeholder="Startup / Company (optional)"
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                />
                <input
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  placeholder="Role (Founder, Investor, Student...)"
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                />
                <textarea
                  rows="2"
                  value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                  placeholder="Any question for the host? (optional)"
                  className="w-full rounded-lg border border-slate-200 p-3 text-xs outline-none focus:border-[#1d5744]"
                />

                <button
                  type="submit"
                  disabled={submitting}
                  className="vuronix-gradient-btn flex h-11 w-full items-center justify-center rounded-lg text-sm font-bold text-white"
                >
                  {submitting ? <ButtonLoader label="Registering..." /> : "Reserve Free Seat"}
                </button>
              </form>
            )}
          </aside>
        </div>
      </div>

      <PublicFooter />
    </main>
  );
}
