"use client";

import { useEffect, useState } from "react";
import TiltIcon from "@/components/ui/TiltIcon";
import { API_URL, INDUSTRIES, INVESTOR_TYPE_GROUPS, LIFECYCLE_STAGES, STAGES } from "@/lib/config";

export default function InvestorOnboardModal() {
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState("register");
  const [selectedLifecycle, setSelectedLifecycle] = useState(["MVP", "In-Market", "Multi-Round Funded"]);
  const [selectedIndustries, setSelectedIndustries] = useState(["FinTech", "AI & Data"]);
  const [selectedStages, setSelectedStages] = useState(["MVP", "Pre-Seed", "Seed", "Series A"]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!open) return;
    fetch(`${API_URL}/auth/me`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((p) => {
        if (p?.data?.user) setUser(p.data.user);
      })
      .catch(() => {});
  }, [open]);

  function toggleItem(list, setList, value) {
    setList(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    const form = new FormData(event.currentTarget);

    try {
      if (!user) {
        const email = form.get("email");
        const password = form.get("password");
        const endpoint = authMode === "register" ? "/auth/register" : "/auth/login";
        const authBody =
          authMode === "register"
            ? { name: form.get("name"), email, password, role: "investor" }
            : { email, password };
        const authRes = await fetch(`${API_URL}${endpoint}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(authBody),
        });
        const authPayload = await authRes.json();
        if (!authRes.ok) throw new Error(authPayload.message || "Authentication failed");
        setUser(authPayload.data.user);
      }

      const res = await fetch(`${API_URL}/investors/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: form.get("name"),
          type: form.get("type"),
          location: form.get("location"),
          thesis: form.get("thesis"),
          bio: form.get("bio"),
          industries: selectedIndustries,
          stages: selectedStages,
          focusLifecycleStages: selectedLifecycle,
          geographicPreferences: String(form.get("regions") || "Global")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          ticketSize: {
            min: Number(form.get("minTicket") || 25000),
            max: Number(form.get("maxTicket") || 500000),
          },
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.message || "Unable to save investor profile");
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <button
        onClick={() => {
          setDone(false);
          setOpen(true);
        }}
        className="inline-flex h-11 items-center gap-2 rounded-full bg-slate-950 px-5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-emerald-700"
      >
        <TiltIcon iconName="Globe2" size={16} /> Join as Global Investor
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl md:p-8">
            <button
              onClick={() => setOpen(false)}
              className="absolute right-5 top-5 rounded-full border border-slate-200 p-2 text-slate-500 hover:bg-slate-100"
            >
              <TiltIcon iconName="X" size={16} />
            </button>

            {done ? (
              <div className="py-8 text-center">
                <TiltIcon iconName="CheckCircle2" variant="emerald" float size={28} className="mx-auto h-14 w-14" />
                <h3 className="mt-4 text-2xl font-semibold text-slate-950">Global Investor Profile Active</h3>
                <p className="mt-2 text-sm text-slate-600">
                  Your investor thesis is live on Investor Ally. You can now explore and bid on verified projects across every stage.
                </p>
                <div className="mt-6 flex justify-center gap-3">
                  <button
                    onClick={() => window.location.reload()}
                    className="rounded-full bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white"
                  >
                    Refresh Directory
                  </button>
                </div>
              </div>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  <TiltIcon iconName="Globe2" size={12} /> Global Investor Network
                </span>
                <h3 className="mt-3 text-2xl font-semibold text-slate-950">Register Your Investor Thesis</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Connect with verified projects across Pre-Seed, Seed, and Multi-Round growth stages.
                </p>

                <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input name="name" required defaultValue={user?.name || ""} placeholder="Investor / Firm Name *" className="h-11 rounded-xl border border-slate-200 px-3 text-sm" />
                    <select name="type" className="h-11 rounded-xl border border-slate-200 px-3 text-sm">
                      {INVESTOR_TYPE_GROUPS.map((grp) => (
                        <optgroup key={grp.group} label={grp.group}>
                          {grp.types.map((t) => (
                            <option key={t} value={t}>{t}</option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                    <input name="location" required placeholder="Primary City & Country *" className="h-11 rounded-xl border border-slate-200 px-3 text-sm" />
                    <input name="regions" defaultValue="India, Global" placeholder="Target Regions (comma separated)" className="h-11 rounded-xl border border-slate-200 px-3 text-sm" />
                    <input name="minTicket" type="number" defaultValue={25000} placeholder="Min Ticket (₹ INR)" className="h-11 rounded-xl border border-slate-200 px-3 text-sm" />
                    <input name="maxTicket" type="number" defaultValue={1000000} placeholder="Max Ticket (₹ INR)" className="h-11 rounded-xl border border-slate-200 px-3 text-sm" />
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-slate-700">Target Startup Lifecycle Stages</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {LIFECYCLE_STAGES.map((l) => (
                        <button
                          type="button"
                          key={l.value}
                          onClick={() => toggleItem(selectedLifecycle, setSelectedLifecycle, l.value)}
                          className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                            selectedLifecycle.includes(l.value) ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-slate-200 text-slate-600"
                          }`}
                        >
                          {l.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-slate-700">Industries of Interest</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {INDUSTRIES.map((ind) => (
                        <button
                          type="button"
                          key={ind}
                          onClick={() => toggleItem(selectedIndustries, setSelectedIndustries, ind)}
                          className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                            selectedIndustries.includes(ind) ? "border-slate-950 bg-slate-950 text-white" : "border-slate-200 text-slate-600"
                          }`}
                        >
                          {ind}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-slate-700">Preferred Funding Rounds</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {STAGES.map((st) => (
                        <button
                          type="button"
                          key={st}
                          onClick={() => toggleItem(selectedStages, setSelectedStages, st)}
                          className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                            selectedStages.includes(st) ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-slate-200 text-slate-600"
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>

                  <textarea name="thesis" rows="2" placeholder="Investment thesis (e.g., Backing technical founders across B2B AI & FinTech)..." className="w-full rounded-xl border border-slate-200 p-3 text-sm" />

                  {!user && (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <p className="text-xs font-semibold text-slate-700">Account Credentials</p>
                        <div className="flex gap-2 text-xs font-semibold">
                          <button type="button" onClick={() => setAuthMode("register")} className={authMode === "register" ? "text-emerald-700 underline" : "text-slate-500"}>New Investor</button>
                          <button type="button" onClick={() => setAuthMode("login")} className={authMode === "login" ? "text-emerald-700 underline" : "text-slate-500"}>Existing Account</button>
                        </div>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input name="email" type="email" required placeholder="Work Email *" className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm" />
                        <input name="password" type="password" required minLength={8} placeholder="Password (8+ chars) *" className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm" />
                      </div>
                    </div>
                  )}

                  {error && <p className="text-sm font-medium text-red-600">{error}</p>}

                  <button
                    disabled={submitting}
                    className="h-12 w-full rounded-xl bg-slate-950 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {submitting ? "Saving Profile..." : "Publish Global Investor Profile"}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
