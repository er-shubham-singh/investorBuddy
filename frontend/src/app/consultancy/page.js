"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  BadgeCheck,
  Briefcase,
  CheckCircle2,
  Clock,
  GraduationCap,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import TiltCard3D from "@/components/ui/TiltCard3D";
import TiltIcon from "@/components/ui/TiltIcon";
import { PageLoader } from "@/components/ui/Loader";
import { API_URL, CONSULTANCY_DOMAINS } from "@/lib/config";

const AVAILABILITY_META = {
  Available: { dot: "bg-emerald-500", text: "text-emerald-700", bar: "from-emerald-500 via-teal-400 to-sky-400" },
  Limited: { dot: "bg-amber-500", text: "text-amber-700", bar: "from-amber-400 via-orange-400 to-sky-400" },
  Booked: { dot: "bg-slate-400", text: "text-slate-600", bar: "from-slate-400 via-slate-300 to-slate-200" },
};

function getInitials(name) {
  return String(name || "IA")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

export default function ConsultancyDirectoryPage() {
  const [consultants, setConsultants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [domain, setDomain] = useState("");
  const [availability, setAvailability] = useState("");
  const [maxFee, setMaxFee] = useState("");
  const [minExp, setMinExp] = useState("");
  const [sort, setSort] = useState("featured");

  // Right-side drawer state & draft values
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftDomain, setDraftDomain] = useState("");
  const [draftAvailability, setDraftAvailability] = useState("");
  const [draftMaxFee, setDraftMaxFee] = useState("");
  const [draftMinExp, setDraftMinExp] = useState("");
  const [draftSort, setDraftSort] = useState("featured");

  async function loadConsultants(overrides = {}) {
    const fDomain = overrides.domain ?? domain;
    const fSearch = overrides.search ?? search;
    const fAvail = overrides.availability ?? availability;
    const fMaxFee = overrides.maxFee ?? maxFee;
    const fMinExp = overrides.minExp ?? minExp;
    const fSort = overrides.sort ?? sort;

    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (fDomain) params.set("domain", fDomain);
      if (fSearch.trim()) params.set("search", fSearch.trim());
      if (fAvail) params.set("availability", fAvail);
      if (fMaxFee) params.set("maxFee", fMaxFee);
      if (fMinExp) params.set("minExp", fMinExp);
      if (fSort) params.set("sort", fSort);
      const r = await fetch(`${API_URL}/consultancy?${params}`, { credentials: "include" });
      if (r.ok) {
        const p = await r.json();
        setConsultants(p?.data?.consultants || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadConsultants();
  }, [domain, availability, maxFee, minExp, sort]);

  useEffect(() => {
    document.body.style.overflow = filterOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [filterOpen]);

  function openFilterDrawer() {
    setDraftDomain(domain);
    setDraftAvailability(availability);
    setDraftMaxFee(maxFee);
    setDraftMinExp(minExp);
    setDraftSort(sort);
    setFilterOpen(true);
  }

  function applyFilters() {
    setDomain(draftDomain);
    setAvailability(draftAvailability);
    setMaxFee(draftMaxFee);
    setMinExp(draftMinExp);
    setSort(draftSort);
    setFilterOpen(false);
  }

  function resetAllFilters() {
    setDraftDomain("");
    setDraftAvailability("");
    setDraftMaxFee("");
    setDraftMinExp("");
    setDraftSort("featured");
  }

  function clearAppliedFilters() {
    setDomain("");
    setAvailability("");
    setMaxFee("");
    setMinExp("");
    setSort("featured");
  }

  const activeFilters = [
    domain && { key: "domain", label: domain, clear: () => setDomain("") },
    availability && { key: "availability", label: availability, clear: () => setAvailability("") },
    maxFee && { key: "maxFee", label: `≤ ₹${Number(maxFee).toLocaleString("en-IN")}/hr`, clear: () => setMaxFee("") },
    minExp && { key: "minExp", label: `${minExp}+ yrs exp`, clear: () => setMinExp("") },
  ].filter(Boolean);

  const minFee = useMemo(() => {
    if (!consultants.length) return 0;
    return Math.min(...consultants.map((c) => Number(c.hourlyFeeInr || 0)).filter((n) => n > 0));
  }, [consultants]);

  const uniqueDomainsCount = useMemo(
    () => new Set(consultants.map((c) => c.domain).filter(Boolean)).size,
    [consultants],
  );

  return (
    <main className="min-h-screen bg-slate-50/70">
      <PublicNav />

      {/* Elevated Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 left-1/4 h-80 w-[620px] rounded-full bg-indigo-500/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-1/4 h-64 w-96 rounded-full bg-emerald-500/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.28]"
          style={{
            backgroundImage: "radial-gradient(rgba(100,116,139,0.22) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />

        <div className="relative mx-auto max-w-7xl px-5 py-10 md:px-8 md:py-12">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white/75 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-700 shadow-xs backdrop-blur-md">
                <TiltIcon iconName="Sparkles" size={13} className="text-indigo-600" />
                Verified Expert Consultancy
              </span>
              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
                Book industry experts{" "}
                <span className="vuronix-gradient-text">by the hour.</span>
              </h1>
              <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-[15px]">
                Direct 1-on-1 guidance from startup CAs, ex-VC principals, CTOs, legal counsel, and growth leaders.
                Every expert&apos;s contact stays privately locked until you book.
              </p>

              {/* Micro Trust Stats */}
              <div className="mt-5 flex flex-wrap items-center gap-2.5 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/75 px-3 py-1.5 font-semibold text-slate-800 backdrop-blur-md">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  {consultants.length} Verified Experts
                </span>
                {uniqueDomainsCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/75 px-3 py-1.5 font-semibold text-slate-700 backdrop-blur-md">
                    <Briefcase size={12} className="text-indigo-600" />
                    {uniqueDomainsCount} Domains
                  </span>
                )}
                {minFee > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/75 px-3 py-1.5 font-semibold text-slate-700 backdrop-blur-md">
                    Starting ₹{minFee.toLocaleString("en-IN")}/hr
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/70 px-3 py-1.5 font-semibold text-emerald-800 backdrop-blur-md">
                  <ShieldCheck size={13} /> Razorpay Protected
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/consultancy-panel"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-slate-300/90 bg-white/85 px-5 text-xs font-semibold text-slate-800 backdrop-blur-md transition hover:border-indigo-300 hover:bg-white sm:text-sm"
              >
                Consultants Dashboard
              </Link>
              <Link
                href="/consultancy/register"
                className="vuronix-gradient-btn inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-xs font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg sm:text-sm"
              >
                <Plus size={16} /> Become a Consultant
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl space-y-6 px-5 py-8 md:px-8">
        {/* Search & Right-Side Filter Trigger Bar */}
        <div className="space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadConsultants({ search });
            }}
            className="flex flex-col gap-2 rounded-2xl border border-slate-200/90 bg-white/90 p-2 shadow-sm backdrop-blur-md sm:flex-row sm:items-center"
          >
            <div className="relative flex flex-1 items-center">
              <Search size={16} className="pointer-events-none absolute left-3.5 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, expertise, skill (e.g., GST, Pitch Deck, AWS, AI)..."
                className="h-11 w-full rounded-xl bg-transparent pl-10 pr-3 text-sm text-slate-900 outline-none placeholder:text-slate-400"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="vuronix-gradient-btn h-10 flex-1 rounded-xl px-5 text-xs font-semibold text-white transition hover:-translate-y-0.5 sm:flex-none"
              >
                Search
              </button>
            </div>
          </form>

          {/* Compact Row: Active Field Chips (left) + Filter Icon Button (opposite right) */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              {activeFilters.length === 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-950 bg-slate-950 px-3.5 py-1.5 text-xs font-semibold text-white">
                  All Fields
                </span>
              ) : (
                <>
                  {activeFilters.map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={f.clear}
                      className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                    >
                      <span>{f.label}</span>
                      <X size={12} />
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={clearAppliedFilters}
                    className="text-xs font-semibold text-slate-500 hover:text-indigo-600"
                  >
                    Clear all
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={openFilterDrawer}
              aria-label="Open filters"
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 shadow-xs transition hover:border-indigo-300 hover:text-indigo-700"
            >
              <SlidersHorizontal size={14} className="text-indigo-600" />
              <span>Filters</span>
              {activeFilters.length > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-indigo-600 px-1.5 text-[10px] font-bold text-white">
                  {activeFilters.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Result Count Line */}
        {!loading && consultants.length > 0 && (
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Showing <strong className="text-slate-900">{consultants.length}</strong>{" "}
              {domain ? `${domain} ` : ""}expert{consultants.length === 1 ? "" : "s"}
            </span>
            {domain && (
              <button
                type="button"
                onClick={() => setDomain("")}
                className="font-semibold text-indigo-600 hover:underline"
              >
                Clear filter
              </button>
            )}
          </div>
        )}

        {/* Redesigned Consultant Cards Grid */}
        {loading ? (
          <PageLoader title="Loading Experts" subtitle="Finding verified consultants..." fullScreen={false} />
        ) : consultants.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <TiltIcon
              iconName="Briefcase"
              variant="glass"
              float
              size={24}
              className="mx-auto h-14 w-14 rounded-2xl border border-slate-200/70 bg-white/60 text-slate-500 backdrop-blur-md"
            />
            <h2 className="mt-4 text-lg font-bold text-slate-900">No consultants found</h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Try another search or register your expertise to start taking paid hourly bookings.
            </p>
            <div className="mt-5 flex justify-center gap-2.5">
              {domain && (
                <button
                  type="button"
                  onClick={() => setDomain("")}
                  className="h-10 rounded-full border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700"
                >
                  Show All Fields
                </button>
              )}
              <Link
                href="/consultancy/register"
                className="vuronix-gradient-btn inline-flex h-10 items-center gap-1.5 rounded-full px-5 text-xs font-semibold text-white"
              >
                <Plus size={14} /> Register as Consultant
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {consultants.map((c) => {
              const locked = !c.unlocked;
              const avail = AVAILABILITY_META[c.availability] || AVAILABILITY_META.Available;
              const topEdu = Array.isArray(c.education) && c.education[0] ? c.education[0] : null;
              const certCount = Array.isArray(c.certifications) ? c.certifications.length : 0;
              const extraSkills = Math.max(0, (c.skills?.length || 0) - 3);

              return (
                <TiltCard3D
                  key={c._id}
                  as="article"
                  intensity={6}
                  lift={-5}
                  className="group flex h-full flex-col overflow-hidden rounded-[26px] border border-slate-200/90 bg-white shadow-[0_8px_30px_-18px_rgba(15,23,42,0.18)] transition-colors hover:border-indigo-300 hover:shadow-[0_22px_45px_-20px_rgba(79,70,229,0.22)]"
                >
                  {/* Subtle Top Accent Bar */}
                  <div className={`h-1 w-full bg-gradient-to-r ${avail.bar}`} />

                  <div className="card-3d-depth flex flex-1 flex-col p-5">
                    {/* Header: Avatar + Name + Availability */}
                    <div className="flex items-start gap-3.5">
                      <div className="relative shrink-0">
                        <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-slate-900 via-indigo-900 to-slate-800 text-base font-extrabold tracking-tight text-white shadow-sm">
                          {c.photo ? (
                            <img src={c.photo} alt={c.name} className="h-full w-full object-cover" />
                          ) : (
                            getInitials(c.name)
                          )}
                        </div>
                        <span
                          title={c.availability || "Available"}
                          className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white ${avail.dot}`}
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <h2 className="truncate text-[16px] font-bold tracking-tight text-slate-950 transition-colors group-hover:text-indigo-700">
                            {c.name}
                          </h2>
                          {c.isVerified && (
                            <BadgeCheck size={16} className="shrink-0 text-emerald-600" />
                          )}
                        </div>
                        <p className="truncate text-xs font-semibold text-indigo-600">{c.domain}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                          <span className="font-medium text-slate-700">{c.experienceYears}+ yrs exp</span>
                          {c.location && (
                            <span className="inline-flex items-center gap-0.5 truncate">
                              <MapPin size={10} className="shrink-0" />
                              {c.location.split(",")[0]}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Current Role & Company */}
                    {(c.currentRole || c.company) && (
                      <p className="mt-3 truncate text-[11px] font-medium text-slate-500">
                        {[c.currentRole, c.company].filter(Boolean).join(" · ")}
                      </p>
                    )}

                    {/* Concise Headline */}
                    <p className="mt-2 line-clamp-2 text-[13px] leading-5 text-slate-700">
                      {c.headline}
                    </p>

                    {/* Education / Certificate Highlight Badges */}
                    {(topEdu || certCount > 0) && (
                      <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                        {topEdu && (
                          <span className="inline-flex max-w-full items-center gap-1 truncate rounded-lg border border-slate-200/80 bg-slate-50 px-2 py-0.5 font-medium text-slate-700">
                            <GraduationCap size={12} className="shrink-0 text-sky-600" />
                            <span className="truncate">
                              {topEdu.degree}
                              {topEdu.institution ? ` · ${topEdu.institution.split(",")[0]}` : ""}
                            </span>
                          </span>
                        )}
                        {certCount > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200/70 bg-emerald-50/70 px-2 py-0.5 font-semibold text-emerald-700">
                            <Award size={11} className="shrink-0" />
                            {certCount} Cert{certCount > 1 ? "s" : ""}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Compact Skills Row */}
                    {c.skills?.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {c.skills.slice(0, 3).map((skill) => (
                          <span
                            key={skill}
                            className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600"
                          >
                            {skill}
                          </span>
                        ))}
                        {extraSkills > 0 && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
                            +{extraSkills}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Frosted Blurred Contact Privacy Strip */}
                    <div className="relative mt-auto pt-4">
                      <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-50/80 px-3 py-2.5">
                        {locked ? (
                          <>
                            <div
                              className="flex select-none items-center justify-between gap-2 text-[11px] text-slate-500 blur-[4px] opacity-70"
                              aria-hidden="true"
                            >
                              <span className="inline-flex items-center gap-1 truncate">
                                <Mail size={12} className="text-indigo-500" />
                                {c.contactPreview?.email || "e••••@••••.com"}
                              </span>
                              <span className="inline-flex shrink-0 items-center gap-1">
                                <Phone size={12} className="text-emerald-500" />
                                {c.contactPreview?.phone || "+91 ••••• •••00"}
                              </span>
                            </div>
                            <div className="absolute inset-0 flex items-center justify-center bg-white/45 backdrop-blur-[2px]">
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/85 px-3 py-1 text-[11px] font-bold text-slate-800 shadow-xs backdrop-blur-md">
                                <Lock size={11} className="text-amber-600" />
                                Direct contact locked
                              </span>
                            </div>
                          </>
                        ) : (
                          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-emerald-700">
                            <span className="inline-flex items-center gap-1.5">
                              <CheckCircle2 size={13} />
                              Unlocked — Contact Ready
                            </span>
                            <div className="flex items-center gap-1.5 text-emerald-600">
                              {c.hasEmail && <Mail size={12} />}
                              {c.hasPhone && <Phone size={12} />}
                              {c.hasWhatsapp && <MessageCircle size={12} />}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Clean Bottom Footer: Hourly Fee + Primary CTA */}
                  <div className="card-3d-depth-sm flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5">
                    <div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-lg font-extrabold tracking-tight text-slate-950 tabular-nums">
                          ₹{Number(c.hourlyFeeInr || 0).toLocaleString("en-IN")}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-400">/hr</span>
                      </div>
                      <p className="flex items-center gap-1 text-[10px] font-medium text-slate-500">
                        <Clock size={10} />
                        {c.responseTime || "Within 24 hours"}
                      </p>
                    </div>

                    <Link
                      href={`/consultancy/${c._id}`}
                      className={`inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold transition ${
                        locked
                          ? "vuronix-gradient-btn text-white shadow-sm hover:-translate-y-0.5 hover:shadow-md"
                          : "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                      }`}
                    >
                      <span>{locked ? "Book & Unlock" : "View Contact"}</span>
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                </TiltCard3D>
              );
            })}
          </div>
        )}

        {/* Compact How It Works Trust Strip */}
        <div className="mt-10 grid gap-4 rounded-3xl border border-slate-200/80 bg-white/80 p-5 shadow-sm backdrop-blur-md sm:grid-cols-3 sm:p-6">
          {[
            {
              step: "01",
              title: "Choose a Verified Expert",
              desc: "Filter by domain, experience, education, certifications, and hourly fee.",
              iconName: "Search",
              color: "text-indigo-600",
            },
            {
              step: "02",
              title: "Book Hourly via Razorpay",
              desc: "Payments stay protected in the Admin account with weekly expert payouts.",
              iconName: "ShieldCheck",
              color: "text-emerald-600",
            },
            {
              step: "03",
              title: "Instant Contact Unlock",
              desc: "Immediately reveal Email, Phone, WhatsApp & meeting link after payment.",
              iconName: "CheckCircle2",
              color: "text-sky-600",
            },
          ].map((item) => (
            <div key={item.step} className="flex items-start gap-3.5">
              <TiltIcon
                iconName={item.iconName}
                variant="glass"
                size={18}
                className={`h-11 w-11 shrink-0 rounded-2xl border border-slate-200/70 bg-white/60 backdrop-blur-md ${item.color}`}
              />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Step {item.step}
                </p>
                <p className="mt-0.5 text-sm font-bold text-slate-950">{item.title}</p>
                <p className="mt-0.5 text-xs leading-5 text-slate-500">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <PublicFooter />

      {/* Right-Side Full-Height (h-screen) Filter Drawer */}
      <AnimatePresence>
        {filterOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setFilterOpen(false)}
            className="fixed inset-0 z-[100] flex justify-end bg-slate-950/50 backdrop-blur-xs"
          >
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              aria-label="Filter consultants"
              className="flex h-dvh w-full max-w-sm flex-col border-l border-slate-200 bg-white shadow-2xl"
            >
              {/* Drawer Header */}
              <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 text-indigo-600">
                    <SlidersHorizontal size={15} />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-slate-950">Filter Consultants</h2>
                    <p className="text-[11px] text-slate-500">Narrow by field, fee, availability &amp; experience</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setFilterOpen(false)}
                  aria-label="Close filter drawer"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  <X size={15} />
                </button>
              </div>

              {/* Drawer Scrollable Options */}
              <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5">
                {/* Expertise Domain */}
                <div>
                  <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Expertise Field
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setDraftDomain("")}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                        draftDomain === ""
                          ? "border-slate-950 bg-slate-950 text-white"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300"
                      }`}
                    >
                      All Fields
                    </button>
                    {CONSULTANCY_DOMAINS.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDraftDomain(d)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                          draftDomain === d
                            ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300"
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Availability */}
                <div>
                  <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Availability
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      ["", "Any"],
                      ["Available", "Available"],
                      ["Limited", "Limited"],
                      ["Booked", "Booked"],
                    ].map(([val, lbl]) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => setDraftAvailability(val)}
                        className={`h-9 rounded-xl border text-xs font-semibold transition ${
                          draftAvailability === val
                            ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Max Hourly Fee */}
                <div>
                  <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Max Hourly Fee (₹ INR)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      ["", "Any fee"],
                      ["2000", "≤ ₹2,000"],
                      ["3000", "≤ ₹3,000"],
                      ["4000", "≤ ₹4,000"],
                      ["5000", "≤ ₹5,000"],
                    ].map(([val, lbl]) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => setDraftMaxFee(val)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                          draftMaxFee === val
                            ? "border-sky-600 bg-sky-50 text-sky-800"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:border-sky-300"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Minimum Experience */}
                <div>
                  <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Minimum Experience
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      ["", "Any"],
                      ["5", "5+ yrs"],
                      ["8", "8+ yrs"],
                      ["10", "10+ yrs"],
                      ["12", "12+ yrs"],
                    ].map(([val, lbl]) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => setDraftMinExp(val)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                          draftMinExp === val
                            ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sort By */}
                <div>
                  <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Sort Results By
                  </p>
                  <select
                    value={draftSort}
                    onChange={(e) => setDraftSort(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 outline-none focus:border-indigo-500"
                  >
                    <option value="featured">Featured &amp; Verified</option>
                    <option value="feeLow">Hourly Fee: Low → High</option>
                    <option value="feeHigh">Hourly Fee: High → Low</option>
                    <option value="experience">Most Experienced</option>
                    <option value="newest">Newest Profiles</option>
                  </select>
                </div>
              </div>

              {/* Drawer Sticky Footer */}
              <div className="grid shrink-0 grid-cols-2 gap-3 border-t border-slate-200 bg-slate-50 px-5 py-4">
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="h-11 rounded-full border border-slate-300 bg-white text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
                >
                  Reset All
                </button>
                <button
                  type="button"
                  onClick={applyFilters}
                  className="vuronix-gradient-btn h-11 rounded-full text-xs font-semibold text-white transition hover:-translate-y-0.5"
                >
                  Apply Filters
                </button>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
