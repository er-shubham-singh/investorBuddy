"use client";

import { useState } from "react";
import TiltIcon from "@/components/ui/TiltIcon";
import { API_URL, INDUSTRIES, LIFECYCLE_STAGES, STAGES } from "@/lib/config";

export default function CreateProject() {
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [fundingRounds, setFundingRounds] = useState([]);

  function addRound() {
    setFundingRounds((prev) => [
      ...prev,
      { roundName: `Round ${prev.length + 1}`, stage: "Pre-Seed", amountRaised: "", valuation: "", date: "", leadInvestors: "" },
    ]);
  }

  function updateRound(index, field, value) {
    setFundingRounds((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  }

  async function submit(event) {
    event.preventDefault();
    setMessage("");
    setIsError(false);
    const form = new FormData(event.currentTarget);

    const payload = {
      name: form.get("name"),
      slug: form.get("slug"),
      tagline: form.get("tagline"),
      originType: form.get("originType"),
      cohortName: form.get("cohortName"),
      lifecycleStage: form.get("lifecycleStage"),
      stage: form.get("stage"),
      industry: form.get("industry"),
      location: form.get("location"),
      website: form.get("website"),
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
      shortDescription: form.get("shortDescription"),
      fullDescription: form.get("fullDescription"),
      problemStatement: form.get("problemStatement"),
      proposedSolution: form.get("proposedSolution"),
      businessModel: form.get("businessModel"),
      founder: {
        name: form.get("founderName"),
        designation: form.get("founderDesignation"),
      },
      status: form.get("status"),
      isFeatured: form.get("isFeatured") === "on",
      isVerified: form.get("isVerified") === "on",
    };

    const r = await fetch(`${API_URL}/projects`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    });
    const p = await r.json();
    if (r.ok) {
      setMessage("Startup saved successfully");
      setFundingRounds([]);
      event.currentTarget.reset();
    } else {
      setIsError(true);
      setMessage(p.message || "Unable to save startup");
    }
  }

  return (
    <div>
      <header className="border-b border-slate-200 bg-white px-5 py-5 md:px-8">
        <h1 className="text-xl font-semibold text-slate-950">Add Startup (Recoz Innovations or External)</h1>
      </header>
      <form onSubmit={submit} className="m-5 max-w-4xl space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:m-8 md:p-7">
        <div className="grid gap-5 md:grid-cols-2">
          <label className="text-sm font-medium">
            Startup Origin
            <select name="originType" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3">
              <option value="recoz">Recoz Innovations Startup</option>
              <option value="external">External Startup</option>
            </select>
          </label>
          <label className="text-sm font-medium">
            Lifecycle Stage
            <select name="lifecycleStage" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3">
              {LIFECYCLE_STAGES.map((l) => (
                <option key={l.value} value={l.value}>{l.label}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Startup name *
            <input name="name" required className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3" />
          </label>
          <label className="text-sm font-medium">
            Project slug (optional)
            <input name="slug" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3" />
          </label>
          <label className="text-sm font-medium">
            Tagline
            <input name="tagline" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3" />
          </label>
          <label className="text-sm font-medium">
            Cohort / Studio Name
            <input name="cohortName" placeholder="Recoz Innovations Cohort" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3" />
          </label>
          <label className="text-sm font-medium">
            Industry
            <select name="industry" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3">
              {INDUSTRIES.map((i) => (
                <option key={i} value={i}>{i}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Location
            <input name="location" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3" />
          </label>
          <label className="text-sm font-medium">
            Funding Round
            <select name="stage" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3">
              {STAGES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Funding Target (USD)
            <input name="fundingRequired" type="number" min="0" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3" />
          </label>
          <label className="text-sm font-medium">
            Funding Raised So Far (USD)
            <input name="fundingRaised" type="number" min="0" defaultValue="0" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3" />
          </label>
          <label className="text-sm font-medium">
            Valuation (USD)
            <input name="valuation" type="number" min="0" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3" />
          </label>
          <label className="text-sm font-medium">
            Monthly Revenue (MRR)
            <input name="monthlyRevenue" placeholder="$25K MRR" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3" />
          </label>
          <label className="text-sm font-medium">
            Active Users
            <input name="activeUsers" placeholder="1,200 clients" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3" />
          </label>
          <label className="text-sm font-medium">
            Founder Name
            <input name="founderName" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3" />
          </label>
          <label className="text-sm font-medium">
            Founder Designation
            <input name="founderDesignation" defaultValue="Founder & CEO" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3" />
          </label>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">Prior Funding Rounds</span>
            <button type="button" onClick={addRound} className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white">
              <TiltIcon iconName="Plus" size={14} /> Add Round
            </button>
          </div>
          {fundingRounds.length > 0 && (
            <div className="mt-3 space-y-2">
              {fundingRounds.map((round, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_120px_110px_1fr_auto]">
                  <input placeholder="Round Name" value={round.roundName} onChange={(e) => updateRound(idx, "roundName", e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs" />
                  <input type="number" placeholder="Amount USD" value={round.amountRaised} onChange={(e) => updateRound(idx, "amountRaised", e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs" />
                  <input placeholder="YYYY-MM" value={round.date} onChange={(e) => updateRound(idx, "date", e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs" />
                  <input placeholder="Lead Investors" value={round.leadInvestors} onChange={(e) => updateRound(idx, "leadInvestors", e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs" />
                  <button type="button" onClick={() => setFundingRounds((p) => p.filter((_, i) => i !== idx))} className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 bg-white text-red-600">
                    <TiltIcon iconName="Trash2" size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <label className="text-sm font-medium md:col-span-2">
            Short description *
            <textarea name="shortDescription" required rows="2" className="mt-2 w-full rounded-xl border border-slate-200 p-3" />
          </label>
          <label className="text-sm font-medium md:col-span-2">
            Full description
            <textarea name="fullDescription" rows="4" className="mt-2 w-full rounded-xl border border-slate-200 p-3" />
          </label>
          <label className="text-sm font-medium">
            Problem statement
            <textarea name="problemStatement" rows="3" className="mt-2 w-full rounded-xl border border-slate-200 p-3" />
          </label>
          <label className="text-sm font-medium">
            Proposed solution
            <textarea name="proposedSolution" rows="3" className="mt-2 w-full rounded-xl border border-slate-200 p-3" />
          </label>
          <label className="text-sm font-medium">
            Save as
            <select name="status" defaultValue="published" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3">
              <option value="published">Published</option>
              <option value="pending">Pending approval</option>
              <option value="draft">Draft</option>
            </select>
          </label>
          <div className="flex items-end gap-6 pb-2">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" name="isVerified" defaultChecked className="h-4 w-4 accent-emerald-600" /> Verified Startup
            </label>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" name="isFeatured" className="h-4 w-4 accent-emerald-600" /> Featured on Home
            </label>
          </div>
        </div>

        {message && (
          <p className={`text-sm font-medium ${isError ? "text-red-600" : "text-emerald-700"}`}>{message}</p>
        )}
        <button className="h-11 rounded-xl bg-slate-950 px-6 text-sm font-semibold text-white hover:bg-emerald-700">
          Save Startup
        </button>
      </form>
    </div>
  );
}
