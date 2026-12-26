"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Globe2,
  MapPin,
  Search,
  Users,
  Video,
} from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import { PageLoader } from "@/components/ui/Loader";
import { API_URL } from "@/lib/config";

const MODES = ["All", "Online", "In-Person", "Hybrid"];
const CATEGORIES = ["All", "Pitch Day", "Demo Day", "Webinar", "Workshop", "Networking", "Summit", "AMA"];

export default function EventsPage() {
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState([]);
  const [scope, setScope] = useState("upcoming");
  const [mode, setMode] = useState("All");
  const [category, setCategory] = useState("All");
  const [q, setQ] = useState("");

  async function loadEvents(s = scope, m = mode, c = category, search = q) {
    setLoading(true);
    try {
      const params = new URLSearchParams({ scope: s });
      if (m !== "All") params.set("mode", m);
      if (c !== "All") params.set("category", c);
      if (search.trim()) params.set("q", search.trim());
      const res = await fetch(`${API_URL}/events?${params.toString()}`, { credentials: "include" });
      if (res.ok) {
        const data = (await res.json())?.data || {};
        setEvents(data.events || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEvents("upcoming", "All", "All", "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="min-h-screen bg-[#fafafa]">
      <PublicNav />

      {/* Events Hero */}
      <section className="ia-console-hero border-b border-slate-200 bg-[#f0f3ee]">
        <div className="mx-auto max-w-[1380px] px-4 py-10 sm:px-6 sm:py-12">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <p className="ia-console-check inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1d5744]">
                <CalendarDays size={14} /> Events &amp; Community
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                Startup pitch days, webinars &amp; investor meetups
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                Open for everyone to attend. Reserve your free seat in seconds and receive instant event details &amp; joining links.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadEvents(scope, mode, category, q);
              }}
              className="flex w-full max-w-md items-center gap-2"
            >
              <div className="relative flex-1">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search events, speakers, cities..."
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#1d5744]"
                />
              </div>
              <button type="submit" className="vuronix-gradient-btn h-11 shrink-0 rounded-xl px-5 text-xs font-bold text-white">
                Search
              </button>
            </form>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1380px] px-4 py-8 sm:px-6">
        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: "upcoming", label: "Upcoming" },
              { id: "past", label: "Past Events" },
              { id: "all", label: "All" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setScope(tab.id);
                  loadEvents(tab.id, mode, category, q);
                }}
                className={`h-8 rounded-full border px-4 text-xs font-semibold transition ${
                  scope === tab.id
                    ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:border-[#1d5744]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={mode}
              onChange={(e) => {
                setMode(e.target.value);
                loadEvents(scope, e.target.value, category, q);
              }}
              className="h-8 rounded-full border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 outline-none"
            >
              {MODES.map((m) => (
                <option key={m} value={m}>
                  {m === "All" ? "All Modes" : m}
                </option>
              ))}
            </select>
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                loadEvents(scope, mode, e.target.value, q);
              }}
              className="h-8 rounded-full border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 outline-none"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c === "All" ? "All Types" : c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Events Grid — Full-width Square-Corner Banners */}
        <div className="mt-7">
          {loading ? (
            <PageLoader title="Loading Events" subtitle="Fetching upcoming pitch days & sessions..." fullScreen={false} />
          ) : events.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <CalendarDays size={30} className="mx-auto text-slate-400" />
              <p className="mt-3 text-sm font-semibold text-slate-800">No events found</p>
              <p className="mt-1 text-xs text-slate-500">New events added by our Admin team will appear here for everyone to attend.</p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((ev) => {
                const startDate = new Date(ev.startAt);
                const isPast = startDate.getTime() < Date.now() - 3 * 3600 * 1000;
                const modeIcon = ev.mode === "Online" ? Video : ev.mode === "Hybrid" ? Globe2 : MapPin;
                const ModeIcon = modeIcon;

                return (
                  <article
                    key={ev._id}
                    className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-[#1d5744] hover:shadow-lg"
                  >
                    {/* Full-bleed square-corner banner */}
                    <Link href={`/events/${ev.slug}`} className="relative block aspect-video w-full overflow-hidden rounded-none bg-[#0a2e24]">
                      {ev.bannerImage ? (
                        <img
                          src={ev.bannerImage}
                          alt={ev.title}
                          className="h-full w-full rounded-none object-cover transition duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#0a2e24] via-[#124034] to-slate-900 text-[#dce4c9]">
                          <CalendarDays size={40} />
                        </div>
                      )}

                      <span className="absolute left-3 top-3 rounded bg-white/95 px-2.5 py-1 text-[11px] font-bold text-[#0a2e24] shadow">
                        {startDate.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                      </span>

                      {ev.isRegistered && (
                        <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                          <CheckCircle2 size={11} /> Registered
                        </span>
                      )}
                    </Link>

                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                        <span className="text-[#1d5744]">{ev.category}</span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] text-slate-600">
                          <ModeIcon size={11} /> {ev.mode}
                        </span>
                      </div>

                      <Link href={`/events/${ev.slug}`}>
                        <h2 className="mt-2 line-clamp-2 text-base font-bold leading-snug text-slate-950 group-hover:text-[#0a2e24]">
                          {ev.title}
                        </h2>
                      </Link>
                      {ev.summary && <p className="mt-1.5 line-clamp-2 text-xs text-slate-600">{ev.summary}</p>}

                      <div className="mt-3 space-y-1.5 text-xs text-slate-500">
                        <p className="flex items-center gap-1.5">
                          <Clock size={13} className="shrink-0 text-[#1d5744]" />
                          {startDate.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} · {ev.timezone || "IST"}
                        </p>
                        <p className="flex items-center gap-1.5 truncate">
                          <MapPin size={13} className="shrink-0 text-[#1d5744]" />
                          <span className="truncate">{ev.venue}</span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Users size={13} className="shrink-0 text-[#1d5744]" />
                          <span>
                            {Number(ev.attendeesCount || 0)} attending
                            {ev.spotsLeft !== null ? ` · ${ev.spotsLeft} spots left` : " · Open for all"}
                          </span>
                        </p>
                      </div>

                      <div className="mt-auto pt-4">
                        <Link
                          href={`/events/${ev.slug}`}
                          className="vuronix-gradient-btn flex h-9 w-full items-center justify-center rounded-lg text-xs font-semibold text-white"
                        >
                          {ev.isRegistered
                            ? "View Event Details"
                            : isPast
                              ? "View Recap"
                              : ev.registrationOpen
                                ? "Attend Event (Free)"
                                : "View Details"}
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <PublicFooter />
    </main>
  );
}
