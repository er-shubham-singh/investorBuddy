"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, BadgeCheck, Building2, Search, UserPlus } from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import FilterDrawer, { FilterTriggerButton } from "@/components/ui/FilterDrawer";
import TiltIcon from "@/components/ui/TiltIcon";
import CreditOutreachButtons from "@/components/credits/CreditOutreachButtons";
import ProfileDetailTrigger from "@/components/directory/ProfileDetailTrigger";
import { API_URL, INDUSTRIES } from "@/lib/config";

const ROLE_OPTIONS = ["", "CEO", "CTO", "CFO", "COO", "Owner", "Director"];
const CONTACT_OPTIONS = [
  ["", "All Contacts"],
  ["email", "Mail Available"],
  ["chat", "Chat Available"],
  ["both", "Both Mail & Chat"],
];

export default function CofoundersPage() {
  const [cofounders, setCofounders] = useState([]);
  const [networkProfiles, setNetworkProfiles] = useState([]);
  const [badges, setBadges] = useState([]);
  const [networkIndustries, setNetworkIndustries] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [networkTotal, setNetworkTotal] = useState(0);

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [availability, setAvailability] = useState("");
  const [badge, setBadge] = useState("");
  const [role, setRole] = useState("");
  const [industry, setIndustry] = useState("");
  const [contact, setContact] = useState("");

  const [filterOpen, setFilterOpen] = useState(false);
  const [draftAvail, setDraftAvail] = useState("");
  const [draftBadge, setDraftBadge] = useState("");
  const [draftRole, setDraftRole] = useState("");
  const [draftIndustry, setDraftIndustry] = useState("");
  const [draftContact, setDraftContact] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const activeFilters = [
    availability && { key: "availability", label: availability },
    badge && { key: "badge", label: badge },
    role && { key: "role", label: role },
    industry && { key: "industry", label: industry },
    contact && { key: "contact", label: CONTACT_OPTIONS.find(([v]) => v === contact)?.[1] || contact },
  ].filter(Boolean);

  async function loadAll(opts = {}) {
    const q = opts.search ?? search;
    const avail = opts.availability ?? availability;
    const b = opts.badge ?? badge;
    const rl = opts.role ?? role;
    const ind = opts.industry ?? industry;
    const ct = opts.contact ?? contact;
    const pg = opts.page ?? 1;

    setLoading(true);
    try {
      const cfParams = new URLSearchParams();
      if (q) cfParams.set("search", q);
      if (avail) cfParams.set("availability", avail);

      const netParams = new URLSearchParams();
      netParams.set("excludeBadge", "YC Alumni");
      netParams.set("excludeFounderRole", "1");
      if (q) netParams.set("search", q);
      if (b) netParams.set("badge", b);
      if (rl) netParams.set("role", rl);
      if (ind) netParams.set("industry", ind);
      if (ct) netParams.set("contact", ct);
      netParams.set("page", String(pg));
      netParams.set("limit", "24");

      const [cfRes, netRes] = await Promise.all([
        pg === 1 && !b && !rl && !ind && !ct
          ? fetch(`${API_URL}/cofounders?${cfParams}`)
          : Promise.resolve(null),
        fetch(`${API_URL}/founders?${netParams}`),
      ]);

      if (cfRes && cfRes.ok) {
        const cfData = (await cfRes.json())?.data || {};
        setCofounders(cfData.cofounders || []);
      } else if (b || rl || ind || ct) {
        setCofounders([]);
      }

      if (netRes && netRes.ok) {
        const netData = (await netRes.json())?.data || {};
        setNetworkProfiles(netData.founders || []);
        setBadges(netData.badges || []);
        setNetworkIndustries(netData.industries || []);
        setPage(netData.pagination?.page || pg);
        setPages(netData.pagination?.pages || 1);
        setNetworkTotal(Number(netData.pagination?.total || 0));
      }
    } catch {
      setCofounders([]);
      setNetworkProfiles([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll({ page: 1 });
    fetch(`${API_URL}/auth/me`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((p) => {
        if (p?.data?.user) setUser(p.data.user);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function openFilters() {
    setDraftAvail(availability);
    setDraftBadge(badge);
    setDraftRole(role);
    setDraftIndustry(industry);
    setDraftContact(contact);
    setFilterOpen(true);
  }

  function applyFilters() {
    setAvailability(draftAvail);
    setBadge(draftBadge);
    setRole(draftRole);
    setIndustry(draftIndustry);
    setContact(draftContact);
    setFilterOpen(false);
    loadAll({
      availability: draftAvail,
      badge: draftBadge,
      role: draftRole,
      industry: draftIndustry,
      contact: draftContact,
      page: 1,
    });
  }

  function resetAll() {
    setDraftAvail("");
    setDraftBadge("");
    setDraftRole("");
    setDraftIndustry("");
    setDraftContact("");
    setAvailability("");
    setBadge("");
    setRole("");
    setIndustry("");
    setContact("");
    setFilterOpen(false);
    loadAll({ availability: "", badge: "", role: "", industry: "", contact: "", page: 1 });
  }

  function removeOne(key) {
    const next = {
      availability: key === "availability" ? "" : availability,
      badge: key === "badge" ? "" : badge,
      role: key === "role" ? "" : role,
      industry: key === "industry" ? "" : industry,
      contact: key === "contact" ? "" : contact,
      page: 1,
    };
    if (key === "availability") setAvailability("");
    if (key === "badge") setBadge("");
    if (key === "role") setRole("");
    if (key === "industry") setIndustry("");
    if (key === "contact") setContact("");
    loadAll(next);
  }

  async function handlePublish(event) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    const form = new FormData(event.currentTarget);

    try {
      if (!user) {
        const authRes = await fetch(`${API_URL}/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            name: form.get("name"),
            email: form.get("email"),
            password: form.get("password"),
            role: "cofounder",
          }),
        });
        const authPayload = await authRes.json();
        if (!authRes.ok) throw new Error(authPayload.message || "Registration failed");
        setUser(authPayload.data.user);
      }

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
          industries: [form.get("industry")].filter(Boolean),
          startupInterests: String(form.get("startupInterests") || "").split(",").map((s) => s.trim()).filter(Boolean),
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.message || "Unable to save profile");
      setModalOpen(false);
      loadAll({ page: 1 });
    } catch (err) {
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  }

  const combinedTotal = networkTotal + cofounders.length;

  return (
    <main className="min-h-screen bg-[#fafafa]">
      <PublicNav />
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-col justify-between gap-5 px-4 py-10 sm:px-6 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1d5744]">
              Find My Co-Founder &amp; Leadership Network
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
              Find your complementary co-founder
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              Explore {combinedTotal > 0 ? `${combinedTotal.toLocaleString("en-IN")} ` : ""}co-founders, agency owners, CXOs, e-commerce founders, and IT heads. Looking for YC Alumni? Visit Explore Founder.
            </p>
          </div>
          <button
            onClick={() => setModalOpen(true)}
            className="vuronix-gradient-btn inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-5 text-xs font-semibold text-white"
          >
            <UserPlus size={15} /> Publish Co-Founder Profile
          </button>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadAll({ search, page: 1 });
          }}
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-xs"
        >
          <div className="relative flex flex-1 items-center">
            <Search size={15} className="pointer-events-none absolute left-3 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, skill, company, role, or city..."
              className="h-10 w-full border-0 bg-transparent pl-9 pr-3 text-sm outline-none focus:ring-0"
            />
          </div>
          <FilterTriggerButton count={activeFilters.length} onClick={openFilters} />
          <button className="vuronix-gradient-btn hidden h-10 shrink-0 rounded-lg px-5 text-xs font-semibold text-white sm:inline-flex sm:items-center">
            Search
          </button>
        </form>

        {activeFilters.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {activeFilters.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => removeOne(f.key)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#1d5744]/30 bg-[#eef3e8] px-3 py-1 text-xs font-semibold text-[#0a2e24]"
              >
                <span>{f.label}</span>
                <span className="opacity-70">×</span>
              </button>
            ))}
            <button
              type="button"
              onClick={resetAll}
              className="text-xs font-semibold text-slate-500 hover:text-[#0a2e24]"
            >
              Clear all
            </button>
          </div>
        )}

        <FilterDrawer
          open={filterOpen}
          onClose={() => setFilterOpen(false)}
          title="Filter Find My Co-Founder"
          subtitle="Narrow by category, availability, role & industry"
          onReset={resetAll}
          onApply={applyFilters}
          resetLabel="Reset All"
        >
          {badges.length > 0 && (
            <div>
              <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Category
              </p>
              <div className="flex flex-wrap gap-2">
                {["", ...badges].map((b) => (
                  <button
                    key={b || "all"}
                    type="button"
                    onClick={() => setDraftBadge(b)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      draftBadge === b
                        ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#1d5744]"
                    }`}
                  >
                    {b || "All Categories"}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Availability (Registered Co-Founders)
            </p>
            <div className="flex flex-wrap gap-2">
              {["", "Full-time", "Part-time", "Advisory"].map((opt) => (
                <button
                  key={opt || "all"}
                  type="button"
                  onClick={() => setDraftAvail(opt)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    draftAvail === opt
                      ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#1d5744]"
                  }`}
                >
                  {opt || "All Availability"}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Outreach Availability
            </p>
            <div className="flex flex-wrap gap-2">
              {CONTACT_OPTIONS.map(([val, lbl]) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => setDraftContact(val)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    draftContact === val
                      ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#1d5744]"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Role / Title
            </p>
            <div className="flex flex-wrap gap-2">
              {ROLE_OPTIONS.map((r) => (
                <button
                  key={r || "all"}
                  type="button"
                  onClick={() => setDraftRole(r)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    draftRole === r
                      ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#1d5744]"
                  }`}
                >
                  {r || "All Roles"}
                </button>
              ))}
            </div>
          </div>

          {networkIndustries.length > 0 && (
            <div>
              <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Industry
              </p>
              <select
                value={draftIndustry}
                onChange={(e) => setDraftIndustry(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 outline-none focus:border-[#1d5744]"
              >
                <option value="">All Industries</option>
                {networkIndustries.map((ind) => (
                  <option key={ind} value={ind}>
                    {ind}
                  </option>
                ))}
              </select>
            </div>
          )}
        </FilterDrawer>

        {loading ? (
          <div className="mt-10 text-center text-sm text-slate-500">Loading co-founders &amp; network...</div>
        ) : (
          <div className="mt-7 space-y-8">
            {/* Registered Co-Founder Profiles */}
            {cofounders.length > 0 && (
              <div>
                <h2 className="mb-3 text-sm font-bold text-slate-900">
                  Registered Co-Founders ({cofounders.length})
                </h2>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {cofounders.map((cf) => (
                    <article
                      key={cf._id}
                      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-[#1d5744] hover:shadow-md"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#0a2e24] text-sm font-bold text-[#dce4c9]">
                              {cf.name?.charAt(0)}
                            </div>
                            <div>
                              <ProfileDetailTrigger
                                name={cf.name}
                                subtitle={`${cf.availability || "Full-time"} Co-Founder`}
                                photo={cf.photo}
                                isVerified
                                kind="cofounder"
                                profile={{ ...cf, recipientType: "cofounder", recipientId: cf._id }}
                                className="text-sm text-slate-950"
                              />
                              <p className="inline-flex items-center gap-1 text-xs text-emerald-700">
                                <TiltIcon iconName="Clock" size={12} /> {cf.availability}
                              </p>
                            </div>
                          </div>
                          <TiltIcon iconName="CheckCircle2" size={16} className="text-emerald-600" />
                        </div>
                        <p className="mt-3 line-clamp-2 text-xs leading-5 text-slate-600">{cf.experience}</p>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {(cf.skills || []).slice(0, 5).map((skill) => (
                            <span key={skill} className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                              {skill}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <TiltIcon iconName="MapPin" size={12} /> {cf.location || "Remote"}
                        </span>
                        <CreditOutreachButtons
                          recipientType="cofounder"
                          recipientId={cf._id}
                          recipientName={cf.name}
                          hasEmail={Boolean(cf.hasEmail)}
                          canChat={Boolean(cf.canChat)}
                        />
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {/* Seeded Talent & Leadership Network (115,856+ YC Alumni, Agency Owners, CXOs, CTOs, E-Commerce Founders) */}
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  Co-Founder &amp; Leadership Network ({networkTotal.toLocaleString("en-IN")})
                </h2>
                {pages > 1 && (
                  <span className="text-xs text-slate-500">
                    Page {page} of {pages.toLocaleString("en-IN")}
                  </span>
                )}
              </div>

              {networkProfiles.length > 0 ? (
                <>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {networkProfiles.map((f) => (
                      <article
                        key={f._id}
                        className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:border-[#1d5744] hover:shadow-md"
                      >
                        <div>
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-[#f0f3ee] text-sm font-bold text-[#0a2e24]">
                              {f.name?.charAt(0)?.toUpperCase() || "C"}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1">
                                <ProfileDetailTrigger
                                  name={f.name}
                                  subtitle={f.jobTitle || "Co-Founder / Leader"}
                                  isVerified={Boolean(f.isVerified)}
                                  kind="cofounder"
                                  profile={{ ...f, recipientType: "founder", recipientId: f._id }}
                                  className="text-sm text-slate-900"
                                />
                                {f.isVerified && (
                                  <BadgeCheck size={14} className="shrink-0 text-[#1d6f42]" />
                                )}
                              </div>
                              <p className="truncate text-xs text-slate-500">
                                {f.jobTitle || "Founder"}
                              </p>
                            </div>
                          </div>

                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {f.badge && (
                              <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                {f.badge}
                              </span>
                            )}
                            {f.industry && (
                              <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                                {f.industry}
                              </span>
                            )}
                          </div>

                          {f.description && (
                            <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                              {f.description}
                            </p>
                          )}
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                          <span className="inline-flex min-w-0 items-center gap-1 truncate font-medium">
                            <Building2 size={12} className="shrink-0 text-slate-400" />
                            <span className="truncate">{f.company || "Independent"}</span>
                          </span>
                          <CreditOutreachButtons
                            recipientType="founder"
                            recipientId={f._id}
                            recipientName={f.name}
                            hasEmail={Boolean(f.hasEmail ?? f.email)}
                            canChat={Boolean(f.canChat)}
                          />
                        </div>
                      </article>
                    ))}
                  </div>

                  {pages > 1 && (
                    <div className="mt-8 flex items-center justify-center gap-3">
                      <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => loadAll({ page: page - 1 })}
                        className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 disabled:opacity-40"
                      >
                        <ArrowLeft size={14} /> Previous
                      </button>
                      <span className="text-xs font-semibold text-slate-600">
                        Page {page} of {pages.toLocaleString("en-IN")}
                      </span>
                      <button
                        type="button"
                        disabled={page >= pages}
                        onClick={() => loadAll({ page: page + 1 })}
                        className="vuronix-gradient-btn inline-flex h-10 items-center gap-1.5 rounded-full px-5 text-xs font-semibold text-white disabled:opacity-40"
                      >
                        Next <ArrowRight size={14} />
                      </button>
                    </div>
                  )}
                </>
              ) : (
                !cofounders.length && (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-white py-14 text-center text-sm text-slate-500">
                    No matching co-founder or leadership profiles found.
                  </div>
                )
              )}
            </div>
          </div>
        )}
      </section>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-950">Publish Co-Founder Profile</h2>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-900">
                <TiltIcon iconName="X" size={18} />
              </button>
            </div>
            <form onSubmit={handlePublish} className="mt-4 space-y-3 text-sm">
              <input name="name" defaultValue={user?.name || ""} required placeholder="Full name" className="h-10 w-full rounded-lg border border-slate-200 px-3" />
              {!user && (
                <>
                  <input name="email" type="email" required placeholder="Email address" className="h-10 w-full rounded-lg border border-slate-200 px-3" />
                  <input name="password" type="password" minLength={8} required placeholder="Password (min 8 chars)" className="h-10 w-full rounded-lg border border-slate-200 px-3" />
                </>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <input name="location" required placeholder="City, Country" className="h-10 rounded-lg border border-slate-200 px-3" />
                <select name="availability" className="h-10 rounded-lg border border-slate-200 px-3">
                  <option value="Full-time">Full-time</option>
                  <option value="Part-time">Part-time</option>
                  <option value="Advisory">Advisory</option>
                </select>
              </div>
              <select name="industry" className="h-10 w-full rounded-lg border border-slate-200 px-3">
                {INDUSTRIES.map((ind) => (
                  <option key={ind} value={ind}>{ind}</option>
                ))}
              </select>
              <input name="skills" required placeholder="Skills (comma separated, e.g., AI, React, Growth)" className="h-10 w-full rounded-lg border border-slate-200 px-3" />
              <input name="startupInterests" placeholder="Startup interests (comma separated)" className="h-10 w-full rounded-lg border border-slate-200 px-3" />
              <textarea name="experience" rows="3" required placeholder="Share your background and what you want to build..." className="w-full rounded-lg border border-slate-200 p-3" />
              {message && <p className="text-xs text-red-600">{message}</p>}
              <button disabled={saving} className="vuronix-gradient-btn h-11 w-full rounded-full font-semibold text-white">
                {saving ? "Publishing..." : "Publish Profile"}
              </button>
            </form>
          </div>
        </div>
      )}

      <PublicFooter />
    </main>
  );
}
