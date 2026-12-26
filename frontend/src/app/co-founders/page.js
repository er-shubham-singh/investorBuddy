"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import FilterDrawer, { FilterTriggerButton } from "@/components/ui/FilterDrawer";
import TiltIcon from "@/components/ui/TiltIcon";
import TiltCard3D from "@/components/ui/TiltCard3D";
import CreditOutreachButtons from "@/components/credits/CreditOutreachButtons";
import { API_URL, INDUSTRIES } from "@/lib/config";

export default function CofoundersPage() {
  const [cofounders, setCofounders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [availability, setAvailability] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftAvailability, setDraftAvailability] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function loadCofounders(q = search, avail = availability) {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set("search", q);
    if (avail) params.set("availability", avail);
    try {
      const res = await fetch(`${API_URL}/cofounders?${params}`);
      const payload = res.ok ? await res.json() : null;
      setCofounders(payload?.data?.cofounders || []);
    } catch {
      setCofounders([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCofounders("", "");
    fetch(`${API_URL}/auth/me`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((p) => {
        if (p?.data?.user) setUser(p.data.user);
      })
      .catch(() => {});
  }, []);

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
      loadCofounders();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <PublicNav />
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-5 py-12 md:flex-row md:items-end md:px-8">
          <div>
            <p className="text-sm font-semibold text-emerald-700">Co-founder Network</p>
            <h1 className="mt-2 text-4xl font-semibold tracking-tight text-slate-950">
              Find your complementary founding partner
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              Connect builders, engineers, and commercial operators with growing projects and startups.
            </p>
          </div>
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-slate-950 px-5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <TiltIcon iconName="UserPlus" size={16} /> Publish Co-Founder Profile
          </button>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-10 md:px-8">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadCofounders(search, availability);
          }}
          className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs"
        >
          <div className="relative flex flex-1 items-center">
            <Search size={15} className="pointer-events-none absolute left-3 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by skill (e.g., AI, Python, GTM) or city..."
              className="h-10 w-full border-0 bg-transparent pl-9 pr-3 text-sm outline-none focus:ring-0"
            />
          </div>
          <FilterTriggerButton
            count={availability ? 1 : 0}
            onClick={() => {
              setDraftAvailability(availability);
              setFilterOpen(true);
            }}
          />
          <button className="vuronix-gradient-btn hidden h-10 shrink-0 rounded-xl px-5 text-xs font-semibold text-white sm:inline-flex sm:items-center">
            Search
          </button>
        </form>

        {availability && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAvailability("");
                loadCofounders(search, "");
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#1d5744]/30 bg-[#eef3e8] px-3 py-1 text-xs font-semibold text-[#0a2e24]"
            >
              <span>{availability}</span>
              <span className="opacity-70">×</span>
            </button>
          </div>
        )}

        <FilterDrawer
          open={filterOpen}
          onClose={() => setFilterOpen(false)}
          title="Filter Co-Founders"
          subtitle="Narrow by commitment & availability"
          onReset={() => {
            setDraftAvailability("");
            setAvailability("");
            setFilterOpen(false);
            loadCofounders(search, "");
          }}
          onApply={() => {
            setAvailability(draftAvailability);
            setFilterOpen(false);
            loadCofounders(search, draftAvailability);
          }}
          resetLabel="Reset All"
        >
          <div>
            <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Availability
            </p>
            <div className="flex flex-wrap gap-2">
              {["", "Full-time", "Part-time", "Advisory"].map((opt) => (
                <button
                  key={opt || "all"}
                  type="button"
                  onClick={() => setDraftAvailability(opt)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    draftAvailability === opt
                      ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#1d5744]"
                  }`}
                >
                  {opt || "All Availability"}
                </button>
              ))}
            </div>
          </div>
        </FilterDrawer>

        {loading ? (
          <div className="mt-10 text-center text-sm text-slate-500">Loading co-founder profiles...</div>
        ) : cofounders.length ? (
          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {cofounders.map((cf) => (
              <TiltCard3D key={cf._id} as="article" intensity={8} lift={-6} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm hover:border-emerald-300 hover:shadow-xl">
                <div className="card-3d-depth flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="icon-3d-orb flex h-12 w-12 items-center justify-center rounded-2xl font-bold text-emerald-400">
                      {cf.name?.charAt(0)}
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-950">{cf.name}</h3>
                      <p className="inline-flex items-center gap-1 text-xs text-emerald-700">
                        <TiltIcon iconName="Clock" size={12} /> {cf.availability}
                      </p>
                    </div>
                  </div>
                  <TiltIcon iconName="CheckCircle2" size={17} className="text-emerald-600" />
                </div>
                <p className="card-3d-depth-sm mt-4 text-sm leading-6 text-slate-600">{cf.experience}</p>
                <div className="card-3d-depth-sm mt-4 flex flex-wrap gap-1.5">
                  {(cf.skills || []).map((skill) => (
                    <span key={skill} className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700">
                      {skill}
                    </span>
                  ))}
                </div>
                <div className="card-3d-depth-sm mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1 truncate">
                    <TiltIcon iconName="MapPin" size={13} /> {cf.location || "Remote"}
                  </span>
                  <CreditOutreachButtons
                    recipientType="cofounder"
                    recipientId={cf._id}
                    recipientName={cf.name}
                    hasEmail={Boolean(cf.hasEmail)}
                    canChat={Boolean(cf.canChat)}
                    compact
                  />
                </div>
              </TiltCard3D>
            ))}
          </div>
        ) : (
          <div className="mt-9 rounded-3xl border border-dashed border-slate-300 bg-white py-16 text-center">
            <p className="font-semibold text-slate-900">No co-founder profiles match your search</p>
            <p className="mt-2 text-sm text-slate-500">Be the first to publish your builder profile.</p>
          </div>
        )}
      </section>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <button onClick={() => setModalOpen(false)} className="absolute right-5 top-5 rounded-full border border-slate-200 p-2 text-slate-500">
              <TiltIcon iconName="X" size={16} />
            </button>
            <h3 className="text-xl font-semibold text-slate-950">Publish Co-Founder Profile</h3>
            <form onSubmit={handlePublish} className="mt-4 space-y-3">
              <input name="name" required defaultValue={user?.name || ""} placeholder="Full name *" className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" />
              {!user && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <input name="email" type="email" required placeholder="Email *" className="h-11 rounded-xl border border-slate-200 px-3 text-sm" />
                  <input name="password" type="password" required minLength={8} placeholder="Password (8+ chars) *" className="h-11 rounded-xl border border-slate-200 px-3 text-sm" />
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <input name="location" placeholder="City & Country" className="h-11 rounded-xl border border-slate-200 px-3 text-sm" />
                <select name="availability" className="h-11 rounded-xl border border-slate-200 px-3 text-sm">
                  <option>Full-time</option>
                  <option>Part-time</option>
                  <option>Advisory</option>
                </select>
              </div>
              <select name="industry" className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm">
                {INDUSTRIES.map((i) => (
                  <option key={i} value={i}>{i}</option>
                ))}
              </select>
              <input name="skills" required placeholder="Skills (comma separated: AI, React, Sales)" className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" />
              <input name="startupInterests" placeholder="Interests (e.g., B2B SaaS, CleanTech)" className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" />
              <textarea name="experience" required rows="3" placeholder="Brief experience & background..." className="w-full rounded-xl border border-slate-200 p-3 text-sm" />
              {message && <p className="text-sm text-red-600">{message}</p>}
              <button disabled={saving} className="h-11 w-full rounded-xl bg-slate-950 text-sm font-semibold text-white">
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
