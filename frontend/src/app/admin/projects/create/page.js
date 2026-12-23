"use client";

import { useState } from "react";
import Link from "next/link";
import TiltIcon from "@/components/ui/TiltIcon";
import ThumbnailField from "@/components/projects/ThumbnailField";
import TeamAndTagsFields from "@/components/projects/TeamAndTagsFields";
import { ButtonLoader, OverlayLoader } from "@/components/ui/Loader";
import { API_URL, BID_STATUSES, BID_TYPES, INDUSTRIES, LIFECYCLE_STAGES, STAGES } from "@/lib/config";

export default function CreateProject() {
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [coverImage, setCoverImage] = useState("");
  const [website, setWebsite] = useState("");
  const [team, setTeam] = useState([]);
  const [tags, setTags] = useState([]);
  const [fundingRounds, setFundingRounds] = useState([]);
  const [initialBids, setInitialBids] = useState([]);

  const FIELD_LABELS = {
    name: "Project Name",
    website: "Project Website URL",
    initialBids: "Initial Bid Entries",
    team: "Leadership Team",
  };

  function clearFieldError(key) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function focusField(fieldKey) {
    if (typeof document === "undefined") return;
    const el = document.querySelector(`[data-field="${fieldKey}"]`) || document.querySelector(`[name="${fieldKey}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      if (typeof el.focus === "function") setTimeout(() => el.focus(), 200);
    }
  }

  function addRound() {
    setFundingRounds((prev) => [
      ...prev,
      { roundName: `Round ${prev.length + 1}`, stage: "Pre-Seed", amountRaised: "", valuation: "", date: "", leadInvestors: "" },
    ]);
  }

  function updateRound(index, field, value) {
    setFundingRounds((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  }

  function addInitialBid() {
    setInitialBids((prev) => [
      ...prev,
      { investorName: "", ticketAmount: "", bidType: "Equity", equityPercent: "", status: "pending" },
    ]);
  }

  function updateInitialBid(index, field, value) {
    setInitialBids((prev) => prev.map((b, i) => (i === index ? { ...b, [field]: value } : b)));
  }

  async function submit(event) {
    event.preventDefault();
    setMessage("");
    setIsError(false);
    const form = new FormData(event.currentTarget);

    const nextErrors = {};
    if (!String(form.get("name") || "").trim()) {
      nextErrors.name = "Please enter the Project Name.";
    }
    if (website.trim()) {
      const normalizedUrl = /^https?:\/\//i.test(website.trim()) ? website.trim() : `https://${website.trim()}`;
      try {
        new URL(normalizedUrl);
      } catch {
        nextErrors.website = "Please enter a valid website URL (e.g., https://example.com).";
      }
    }
    const badBidIdx = initialBids.findIndex((b) => {
      const hasName = Boolean(b.investorName && b.investorName.trim());
      const hasAmt = Number(b.ticketAmount || 0) > 0;
      return (hasName && !hasAmt) || (!hasName && hasAmt);
    });
    if (badBidIdx !== -1) {
      nextErrors.initialBids = `Initial bid row #${badBidIdx + 1} needs both Investor Name and Bid Amount > 0.`;
    }
    const badTeamIdx = team.findIndex((m) => {
      const hasRole = Boolean(m.role && m.role.trim() && m.role !== "__custom__");
      const hasName = Boolean(m.name && m.name.trim());
      return (hasRole && !hasName) || (!hasRole && hasName);
    });
    if (badTeamIdx !== -1) {
      nextErrors.team = `Team Member #${badTeamIdx + 1} needs both role and person's name.`;
    } else {
      const badTeamEmailIdx = team.findIndex((m) => m.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email.trim()));
      if (badTeamEmailIdx !== -1) {
        nextErrors.team = `Team Member #${badTeamEmailIdx + 1} has an invalid email address.`;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      focusField(Object.keys(nextErrors)[0]);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    const payload = {
      name: form.get("name"),
      slug: form.get("slug"),
      tagline: form.get("tagline"),
      originType: "external",
      lifecycleStage: form.get("lifecycleStage"),
      stage: form.get("stage"),
      bidStatus: form.get("bidStatus"),
      bidType: form.get("bidType"),
      minBidAmount: Number(form.get("minBidAmount") || 10000),
      adminBidAdjustCount: Number(form.get("adminBidAdjustCount") || 0),
      adminBidAdjustAmount: Number(form.get("adminBidAdjustAmount") || 0),
      initialBids: initialBids.filter((b) => b.investorName && Number(b.ticketAmount || 0) > 0),
      industry: form.get("industry"),
      location: form.get("location"),
      website: website.trim(),
      coverImage: coverImage.trim(),
      fundingRequired: Number(form.get("fundingRequired") || 0),
      fundingRaised: Number(form.get("fundingRaised") || 0),
      valuation: Number(form.get("valuation") || 0),
      minTicketSize: Number(form.get("minBidAmount") || 10000),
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
      team: team
        .filter((m) => m.name?.trim() && m.role?.trim() && m.role !== "__custom__")
        .map(({ name, role, email, linkedin, bio }) => ({
          name: name.trim(),
          role: role.trim(),
          email: (email || "").trim().toLowerCase(),
          linkedin: (linkedin || "").trim(),
          bio: (bio || "").trim(),
        })),
      tags,
      status: form.get("status"),
      isFeatured: form.get("isFeatured") === "on",
      isVerified: form.get("isVerified") === "on",
    };

    try {
      const r = await fetch(`${API_URL}/projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const p = await r.json();
      if (r.ok) {
        setMessage("Project and bid details saved successfully!");
        setFundingRounds([]);
        setInitialBids([]);
        setCoverImage("");
        setWebsite("");
        setTeam([]);
        setTags([]);
        event.currentTarget.reset();
      } else {
        setIsError(true);
        setMessage(p.message || "Unable to save project");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      {submitting && <OverlayLoader title="Creating Project..." subtitle="Saving thumbnail, bid details & settings" />}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-5 md:px-8">
        <div>
          <h1 className="text-xl font-semibold text-slate-950">Add Project & Bid Details</h1>
          <p className="text-xs text-slate-500">Configure thumbnail, website URL, stage (Pre-Seed/Seed/Series), bid type, bidder count, and initial bid records</p>
        </div>
        <Link href="/admin/projects" className="text-xs font-semibold text-indigo-600 hover:underline">
          ← Back to Projects
        </Link>
      </header>

      <form onSubmit={submit} noValidate className="m-5 max-w-4xl space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:m-8 md:p-7">
        <ThumbnailField value={coverImage} onChange={setCoverImage} label="Project Thumbnail Image" />

        <div className="grid gap-5 md:grid-cols-2">
          <label className="text-sm font-medium md:col-span-2">
            Project Website URL
            <div className="mt-2 flex items-center gap-2">
              <input
                type="text"
                data-field="website"
                aria-invalid={Boolean(fieldErrors.website)}
                value={website}
                onChange={(e) => {
                  setWebsite(e.target.value);
                  clearFieldError("website");
                }}
                placeholder="https://projectwebsite.com"
                className={`h-11 w-full rounded-xl border px-3 outline-none transition ${
                  fieldErrors.website ? "border-red-400 bg-red-50/40" : "border-slate-200"
                }`}
              />
              {website.trim() && (
                <a
                  href={/^https?:\/\//i.test(website.trim()) ? website.trim() : `https://${website.trim()}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-11 shrink-0 items-center rounded-xl border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700"
                >
                  Open ↗
                </a>
              )}
            </div>
            {fieldErrors.website && (
              <span className="mt-1 block text-xs font-medium text-red-600">{fieldErrors.website}</span>
            )}
          </label>
          <label className="text-sm font-medium">
            Project Stage Status *
            <select name="stage" defaultValue="Pre-Seed" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3">
              {STAGES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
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
            Industry
            <select name="industry" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3">
              {INDUSTRIES.map((i) => (
                <option key={i} value={i}>{i}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Project name <span className="text-red-500">*</span>
            <input
              name="name"
              data-field="name"
              aria-invalid={Boolean(fieldErrors.name)}
              onChange={() => clearFieldError("name")}
              className={`mt-2 h-11 w-full rounded-xl border px-3 outline-none transition ${
                fieldErrors.name ? "border-red-400 bg-red-50/40" : "border-slate-200"
              }`}
            />
            {fieldErrors.name && (
              <span className="mt-1 block text-xs font-medium text-red-600">{fieldErrors.name}</span>
            )}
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
            Location
            <input name="location" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3" />
          </label>
          <label className="text-sm font-medium">
            Funding Target (₹ INR)
            <input name="fundingRequired" type="number" min="0" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3" />
          </label>
          <label className="text-sm font-medium">
            Funding Raised So Far (₹ INR)
            <input name="fundingRaised" type="number" min="0" defaultValue="0" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3" />
          </label>
          <label className="text-sm font-medium">
            Valuation (₹ INR)
            <input name="valuation" type="number" min="0" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3" />
          </label>
          <label className="text-sm font-medium">
            Equity Offered (%)
            <input name="equityOffered" type="number" step="0.1" min="0" max="100" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3" />
          </label>
          <label className="text-sm font-medium">
            Monthly Revenue (MRR)
            <input name="monthlyRevenue" placeholder="₹2 L MRR" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3" />
          </label>
          <label className="text-sm font-medium">
            Active Users
            <input name="activeUsers" placeholder="1,200 clients" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3" />
          </label>
          <label className="text-sm font-medium">
            Founder / Lead Name
            <input name="founderName" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3" />
          </label>
          <label className="text-sm font-medium">
            Founded Year
            <input name="foundedYear" type="number" defaultValue={2026} className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3" />
          </label>
        </div>

        {/* Dedicated Bidding Configuration Block */}
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-950">Bidding Details Setup</h2>
              <p className="text-xs text-slate-500">
                Set how many people have already bidded, total bid amount, bid type, and minimum bid amount.
              </p>
            </div>
            <button
              type="button"
              onClick={addInitialBid}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <TiltIcon iconName="Plus" size={14} /> Add Bid Record
            </button>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <label className="text-xs font-semibold text-slate-700">
              Bidding Status
              <select name="bidStatus" defaultValue="open" className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-normal">
                {BID_STATUSES.map((bs) => (
                  <option key={bs.value} value={bs.value}>{bs.label}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Bid Type
              <select name="bidType" defaultValue="Equity" className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-normal">
                {BID_TYPES.map((bt) => (
                  <option key={bt} value={bt}>{bt}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Min Bid (₹ INR)
              <input name="minBidAmount" type="number" min="0" defaultValue="10000" className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-normal" />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Already Bidded (People)
              <input name="adminBidAdjustCount" type="number" min="0" defaultValue="0" className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-normal" />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Total Bid Amt (₹ INR)
              <input name="adminBidAdjustAmount" type="number" min="0" defaultValue="0" className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-normal" />
            </label>
          </div>

          {initialBids.length > 0 && (
            <div className="mt-4 space-y-2 border-t border-indigo-200/70 pt-3">
              <p className="text-xs font-semibold text-slate-700">Individual Bid Entries (optional)</p>
              {initialBids.map((bid, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_120px_130px_90px_110px_auto]">
                  <input
                    placeholder="Investor Name *"
                    value={bid.investorName}
                    onChange={(e) => updateInitialBid(idx, "investorName", e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                  <input
                    type="number"
                    min="1"
                    placeholder="Amount ₹ *"
                    value={bid.ticketAmount}
                    onChange={(e) => updateInitialBid(idx, "ticketAmount", e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                  <select
                    value={bid.bidType}
                    onChange={(e) => updateInitialBid(idx, "bidType", e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                  >
                    {BID_TYPES.map((bt) => <option key={bt} value={bt}>{bt}</option>)}
                  </select>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="Eq %"
                    value={bid.equityPercent}
                    onChange={(e) => updateInitialBid(idx, "equityPercent", e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                  <select
                    value={bid.status}
                    onChange={(e) => updateInitialBid(idx, "status", e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                  >
                    <option value="pending">Active Bid</option>
                    <option value="invested">Invested</option>
                    <option value="connected">Connected</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setInitialBids((prev) => prev.filter((_, i) => i !== idx))}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 bg-white text-red-600"
                  >
                    <TiltIcon iconName="Trash2" size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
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
                  <input type="number" placeholder="Amount ₹" value={round.amountRaised} onChange={(e) => updateRound(idx, "amountRaised", e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs" />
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

        <div data-field="team">
          <TeamAndTagsFields
            team={team}
            onTeamChange={(next) => {
              setTeam(next);
              clearFieldError("team");
            }}
            tags={tags}
            onTagsChange={setTags}
          />
          {fieldErrors.team && (
            <p className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
              {fieldErrors.team}
            </p>
          )}
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <label className="text-sm font-medium md:col-span-2">
            Short description <span className="text-xs font-normal text-slate-400">(Optional)</span>
            <textarea
              name="shortDescription"
              data-field="shortDescription"
              rows="2"
              className="mt-2 w-full rounded-xl border border-slate-200 p-3 outline-none transition focus:border-indigo-400"
            />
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

        {fieldErrors.initialBids && (
          <p data-field="initialBids" className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
            {fieldErrors.initialBids}
          </p>
        )}

        {Object.keys(fieldErrors).length > 0 && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800">
            <p className="font-semibold">
              Please fix these missing or invalid {Object.keys(fieldErrors).length === 1 ? "field" : "fields"}:
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {Object.entries(fieldErrors).map(([key, msg]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => focusField(key)}
                  title={msg}
                  className="rounded-full border border-red-300 bg-white px-3 py-1 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                >
                  {FIELD_LABELS[key] || key} →
                </button>
              ))}
            </div>
          </div>
        )}

        {message && (
          <p className={`text-sm font-medium ${isError ? "text-red-600" : "text-emerald-700"}`}>{message}</p>
        )}
        <button
          disabled={submitting}
          className="h-11 rounded-xl bg-slate-950 px-6 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-65"
        >
          {submitting ? <ButtonLoader label="Saving Project..." /> : "Save Project & Bid Details"}
        </button>
      </form>
    </div>
  );
}
