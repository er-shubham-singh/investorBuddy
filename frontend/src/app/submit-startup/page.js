"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import TiltIcon from "@/components/ui/TiltIcon";
import { API_URL, INDUSTRIES, LIFECYCLE_STAGES, STAGES } from "@/lib/config";

export default function SubmitStartupPage() {
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState("register");
  const [originType, setOriginType] = useState("external");
  const [lifecycleStage, setLifecycleStage] = useState("MVP");
  const [stage, setStage] = useState("MVP");
  const [fundingRounds, setFundingRounds] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [createdSlug, setCreatedSlug] = useState("");

  useEffect(() => {
    fetch(`${API_URL}/auth/me`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (payload?.data?.user) setUser(payload.data.user);
      })
      .catch(() => {});
  }, []);

  function addRound() {
    setFundingRounds((prev) => [
      ...prev,
      { roundName: `Round ${prev.length + 1}`, stage: "Pre-Seed", amountRaised: "", valuation: "", date: "", leadInvestors: "" },
    ]);
  }

  function updateRound(index, field, value) {
    setFundingRounds((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  }

  function removeRound(index) {
    setFundingRounds((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    const form = new FormData(event.currentTarget);

    try {
      let activeUser = user;
      if (!activeUser) {
        const email = form.get("accountEmail");
        const password = form.get("accountPassword");
        const endpoint = authMode === "register" ? "/auth/register" : "/auth/login";
        const body =
          authMode === "register"
            ? { name: form.get("founderName") || email.split("@")[0], email, password, role: "founder" }
            : { email, password };

        const authRes = await fetch(`${API_URL}${endpoint}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(body),
        });
        const authPayload = await authRes.json();
        if (!authRes.ok) throw new Error(authPayload.message || "Authentication failed");
        activeUser = authPayload.data.user;
        setUser(activeUser);
      }

      const payload = {
        name: form.get("name"),
        tagline: form.get("tagline"),
        shortDescription: form.get("shortDescription"),
        fullDescription: form.get("fullDescription"),
        originType,
        cohortName: originType === "recoz" ? form.get("cohortName") || "Recoz Innovations Portfolio" : "",
        lifecycleStage,
        stage,
        industry: form.get("industry"),
        location: form.get("location"),
        website: form.get("website"),
        foundedYear: Number(form.get("foundedYear") || new Date().getFullYear()),
        fundingRequired: Number(form.get("fundingRequired") || 0),
        fundingRaised: Number(form.get("fundingRaised") || 0),
        valuation: Number(form.get("valuation") || 0),
        minTicketSize: Number(form.get("minTicketSize") || 10000),
        equityOffered: Number(form.get("equityOffered") || 0),
        roundsRaisedCount: fundingRounds.length || Number(form.get("roundsRaisedCount") || 0),
        fundingRounds,
        traction: {
          monthlyRevenue: form.get("monthlyRevenue") || "",
          activeUsers: form.get("activeUsers") || "",
          growthRateMoM: form.get("growthRateMoM") || "",
          keyMilestone: form.get("keyMilestone") || "",
        },
        problemStatement: form.get("problemStatement"),
        proposedSolution: form.get("proposedSolution"),
        businessModel: form.get("businessModel"),
        marketOpportunity: form.get("marketOpportunity"),
        useOfFunds: form.get("useOfFunds"),
        pitchDeckUrl: form.get("pitchDeckUrl"),
        founder: {
          name: form.get("founderName"),
          designation: form.get("founderDesignation") || "Founder & CEO",
          bio: form.get("founderBio"),
        },
        status: form.get("submitMode") === "draft" ? "draft" : "pending",
      };

      const res = await fetch(`${API_URL}/projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.message || "Unable to submit startup");
      setCreatedSlug(result.data?.project?.slug || "submitted");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <PublicNav />
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-4xl px-5 py-12 md:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            <TiltIcon iconName="Rocket" size={13} /> Open Startup Onboarding
          </span>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
            Register your startup on Investors Buddy
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Whether you are building inside <strong>Recoz Innovations</strong> or operating as an <strong>external independent startup</strong>, submit your MVP, In-Market traction, or Multi-Round growth deal to connect with global investors.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-5 py-10 md:px-8">
        {createdSlug ? (
          <div className="rounded-3xl border border-emerald-200 bg-white p-10 text-center shadow-sm">
            <TiltIcon iconName="CheckCircle2" variant="emerald" float size={30} className="mx-auto h-16 w-16" />
            <h2 className="mt-5 text-2xl font-semibold text-slate-950">Startup Registered Successfully</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
              Your startup dossier is now in your Founder Workspace and queued for quick verification before going live in the Global Deal Room.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link href="/dashboard" className="rounded-full bg-slate-950 px-6 py-3 text-sm font-semibold text-white">
                Open Founder Workspace
              </Link>
              <Link href="/startups" className="rounded-full border border-slate-300 px-6 py-3 text-sm font-semibold text-slate-800">
                Browse Marketplace
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-8">
            {/* 1. Startup Origin */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
              <h2 className="text-lg font-semibold text-slate-950">1. Startup Affiliation & Identity</h2>
              <p className="mt-1 text-xs text-slate-500">Select whether this startup is part of Recoz Innovations or an external venture.</p>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setOriginType("recoz")}
                  className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                    originType === "recoz"
                      ? "border-slate-950 bg-slate-950 text-white shadow-lg"
                      : "border-slate-200 bg-slate-50/70 text-slate-800 hover:border-slate-300"
                  }`}
                >
                  <TiltIcon iconName="Sparkles" size={20} className={originType === "recoz" ? "mt-0.5 text-emerald-400" : "mt-0.5 text-emerald-600"} />
                  <div>
                    <p className="font-semibold">Recoz Innovations Startup</p>
                    <p className={`mt-1 text-xs ${originType === "recoz" ? "text-slate-300" : "text-slate-500"}`}>
                      Incubated, built, or backed under Recoz Innovations cohorts.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setOriginType("external")}
                  className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                    originType === "external"
                      ? "border-emerald-600 bg-emerald-50/70 text-slate-950 ring-1 ring-emerald-600"
                      : "border-slate-200 bg-slate-50/70 text-slate-800 hover:border-slate-300"
                  }`}
                >
                  <TiltIcon iconName="Globe2" size={20} className="mt-0.5 text-emerald-600" />
                  <div>
                    <p className="font-semibold">External / Outside Startup</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Independent startup registering openly for global investor discovery.
                    </p>
                  </div>
                </button>
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-2">
                <label className="text-sm font-medium text-slate-800">
                  Startup Name *
                  <input name="name" required placeholder="e.g., NovaScale AI" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal" />
                </label>
                <label className="text-sm font-medium text-slate-800">
                  One-Line Tagline
                  <input name="tagline" placeholder="Autonomous supply chain intelligence" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal" />
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Industry *
                  <select name="industry" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal">
                    {INDUSTRIES.map((ind) => (
                      <option key={ind} value={ind}>{ind}</option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Location *
                  <input name="location" required placeholder="Bangalore, India / London, UK" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal" />
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Website URL
                  <input name="website" type="url" placeholder="https://yourstartup.com" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal" />
                </label>
                {originType === "recoz" ? (
                  <label className="text-sm font-medium text-slate-800">
                    Recoz Cohort / Lab Name
                    <input name="cohortName" placeholder="Recoz Venture Studio 2026" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal" />
                  </label>
                ) : (
                  <label className="text-sm font-medium text-slate-800">
                    Founded Year
                    <input name="foundedYear" type="number" defaultValue={2025} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal" />
                  </label>
                )}
              </div>

              <label className="mt-4 block text-sm font-medium text-slate-800">
                Short Elevator Pitch (max 280 chars) *
                <textarea
                  name="shortDescription"
                  required
                  maxLength={280}
                  rows="2"
                  placeholder="Concise summary shown on marketplace cards..."
                  className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal"
                />
              </label>
            </div>

            {/* 2. Stage & Multi-Round Funding */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
              <h2 className="text-lg font-semibold text-slate-950">2. Lifecycle Stage & Funding History</h2>
              <p className="mt-1 text-xs text-slate-500">
                Indicate whether you are at MVP, live In-Market, or already backed by 2–3+ funding rounds.
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {LIFECYCLE_STAGES.map((item) => (
                  <button
                    type="button"
                    key={item.value}
                    onClick={() => setLifecycleStage(item.value)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      lifecycleStage === item.value
                        ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <p className="text-sm font-semibold text-slate-950">{item.label}</p>
                    <p className="mt-1 text-xs text-slate-500">{item.description}</p>
                  </button>
                ))}
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-3">
                <label className="text-sm font-medium text-slate-800">
                  Current Round Stage
                  <select value={stage} onChange={(e) => setStage(e.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal">
                    {STAGES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Target Raise (USD) *
                  <input name="fundingRequired" type="number" min="0" required placeholder="500000" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal" />
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Capital Already Raised (USD)
                  <input name="fundingRaised" type="number" min="0" defaultValue="0" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal" />
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Valuation Cap (USD)
                  <input name="valuation" type="number" min="0" placeholder="4000000" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal" />
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Min. Investor Ticket (USD)
                  <input name="minTicketSize" type="number" min="0" defaultValue="10000" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal" />
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Equity Offered (%)
                  <input name="equityOffered" type="number" step="0.5" min="0" max="100" placeholder="10" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal" />
                </label>
              </div>

              {/* Prior Funding Rounds Builder */}
              <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Previous Funding Rounds (Optional)</p>
                    <p className="text-xs text-slate-500">Add prior Pre-Seed, Seed, or Series rounds if already funded.</p>
                  </div>
                  <button
                    type="button"
                    onClick={addRound}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <TiltIcon iconName="Plus" size={14} /> Add Prior Round
                  </button>
                </div>

                {fundingRounds.length > 0 && (
                  <div className="mt-4 space-y-3">
                    {fundingRounds.map((round, idx) => (
                      <div key={idx} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-[1fr_120px_130px_1fr_auto]">
                        <input
                          placeholder="Round name (e.g., Seed)"
                          value={round.roundName}
                          onChange={(e) => updateRound(idx, "roundName", e.target.value)}
                          className="h-10 rounded-lg border border-slate-200 px-3 text-xs"
                        />
                        <input
                          type="number"
                          placeholder="Amount USD"
                          value={round.amountRaised}
                          onChange={(e) => updateRound(idx, "amountRaised", e.target.value)}
                          className="h-10 rounded-lg border border-slate-200 px-3 text-xs"
                        />
                        <input
                          placeholder="YYYY-MM"
                          value={round.date}
                          onChange={(e) => updateRound(idx, "date", e.target.value)}
                          className="h-10 rounded-lg border border-slate-200 px-3 text-xs"
                        />
                        <input
                          placeholder="Lead investors (comma separated)"
                          value={round.leadInvestors}
                          onChange={(e) => updateRound(idx, "leadInvestors", e.target.value)}
                          className="h-10 rounded-lg border border-slate-200 px-3 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => removeRound(idx)}
                          className="flex h-10 w-10 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                        >
                          <TiltIcon iconName="Trash2" size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 3. Traction & Pitch Dossier */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
              <h2 className="text-lg font-semibold text-slate-950">3. Traction, Pitch & Founder</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <input name="monthlyRevenue" placeholder="MRR (e.g., $25K MRR)" className="h-11 rounded-xl border border-slate-200 px-3 text-sm" />
                <input name="activeUsers" placeholder="Users (e.g., 1,200 teams)" className="h-11 rounded-xl border border-slate-200 px-3 text-sm" />
                <input name="growthRateMoM" placeholder="Growth (e.g., 22% MoM)" className="h-11 rounded-xl border border-slate-200 px-3 text-sm" />
                <input name="keyMilestone" placeholder="Key milestone achieved" className="h-11 rounded-xl border border-slate-200 px-3 text-sm" />
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <label className="text-sm font-medium text-slate-800 md:col-span-2">
                  Full Executive Summary
                  <textarea name="fullDescription" rows="3" placeholder="Detailed overview of your product, market, and vision..." className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal" />
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Problem Statement
                  <textarea name="problemStatement" rows="3" className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal" />
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Proposed Solution
                  <textarea name="proposedSolution" rows="3" className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal" />
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Business Model
                  <input name="businessModel" placeholder="B2B SaaS / Marketplace / Transaction fee" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal" />
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Pitch Deck URL (DocSend / Drive / PDF)
                  <input name="pitchDeckUrl" type="url" placeholder="https://..." className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal" />
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Lead Founder Name *
                  <input name="founderName" required defaultValue={user?.name || ""} placeholder="Full name" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal" />
                </label>
                <label className="text-sm font-medium text-slate-800">
                  Founder Designation
                  <input name="founderDesignation" defaultValue="Founder & CEO" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-normal" />
                </label>
                <label className="text-sm font-medium text-slate-800 md:col-span-2">
                  Founder Background
                  <textarea name="founderBio" rows="2" placeholder="Previous startups, domain expertise, engineering/GTM experience..." className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal" />
                </label>
              </div>
            </div>

            {/* 4. Founder Account (if not logged in) */}
            {!user && (
              <div className="rounded-3xl border border-emerald-200 bg-emerald-50/40 p-6 md:p-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-950">4. Founder Account Access</h2>
                    <p className="text-xs text-slate-600">Create a founder workspace or sign in to submit and track investor requests.</p>
                  </div>
                  <div className="flex rounded-full border border-slate-200 bg-white p-1 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setAuthMode("register")}
                      className={`rounded-full px-3 py-1 ${authMode === "register" ? "bg-slate-950 text-white" : "text-slate-600"}`}
                    >
                      New Account
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthMode("login")}
                      className={`rounded-full px-3 py-1 ${authMode === "login" ? "bg-slate-950 text-white" : "text-slate-600"}`}
                    >
                      Existing User
                    </button>
                  </div>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <input name="accountEmail" type="email" required placeholder="Founder email *" className="h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm" />
                  <input name="accountPassword" type="password" required minLength={8} placeholder="Password (8+ chars) *" className="h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm" />
                </div>
              </div>
            )}

            {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}

            <div className="flex flex-wrap items-center justify-between gap-4">
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <span>Submission status:</span>
                <select name="submitMode" className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800">
                  <option value="pending">Submit for Global Publishing</option>
                  <option value="draft">Save as Private Draft</option>
                </select>
              </label>
              <button
                disabled={submitting}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-slate-950 px-8 text-sm font-semibold text-white shadow-lg transition hover:bg-emerald-700 disabled:opacity-60"
              >
                <TiltIcon iconName="Rocket" size={16} /> {submitting ? "Submitting Startup..." : "Submit Startup to Investors Buddy"}
              </button>
            </div>
          </form>
        )}
      </section>
      <PublicFooter />
    </main>
  );
}
