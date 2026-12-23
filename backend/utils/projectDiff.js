const TRACKED_SCALAR_FIELDS = [
  ["name", "Project Name"],
  ["tagline", "Tagline"],
  ["shortDescription", "Short Pitch"],
  ["fullDescription", "Executive Summary"],
  ["originType", "Origin Type"],
  ["cohortName", "Cohort / Studio"],
  ["industry", "Industry"],
  ["location", "Location"],
  ["website", "Website URL"],
  ["coverImage", "Thumbnail Image"],
  ["foundedYear", "Founded Year"],
  ["stage", "Stage Status"],
  ["lifecycleStage", "Lifecycle Stage"],
  ["bidType", "Bid Type"],
  ["fundingRequired", "Target Raise (₹)"],
  ["fundingRaised", "Funding Raised (₹)"],
  ["valuation", "Valuation (₹)"],
  ["minBidAmount", "Min Bid (₹)"],
  ["equityOffered", "Equity Offered (%)"],
  ["pitchDeckUrl", "Pitch Deck URL"],
  ["problemStatement", "Problem Statement"],
  ["proposedSolution", "Proposed Solution"],
  ["businessModel", "Business Model"],
  ["marketOpportunity", "Market Opportunity"],
  ["uniqueValueProposition", "Competitive Advantage"],
  ["useOfFunds", "Use of Funds"],
  ["status", "Status"],
];

function formatValueForStorage(field, val) {
  if (val === undefined || val === null || val === "") return "";
  if (field === "coverImage") {
    const str = String(val);
    if (str.startsWith("data:image/")) {
      return `data:image-updated:${str.length}`;
    }
    return str;
  }
  return typeof val === "string" ? val.trim() : val;
}

function formatImageDisplay(val, isNew) {
  if (!val) return "(None)";
  const str = String(val);
  if (str.startsWith("data:image/")) {
    return str;
  }
  return str;
}

function normalizeTeamForDiff(team) {
  if (!Array.isArray(team)) return [];
  return team
    .filter((m) => m && (m.name || m.role))
    .map((m) => ({
      role: String(m.role || "").trim(),
      name: String(m.name || "").trim(),
      email: String(m.email || "").trim().toLowerCase(),
      linkedin: String(m.linkedin || "").trim(),
      bio: String(m.bio || "").trim(),
    }));
}

function summarizeTeam(list) {
  if (!Array.isArray(list) || list.length === 0) return "(None)";
  return list
    .map((m) => {
      const extras = [m.email, m.linkedin ? "LinkedIn" : ""].filter(Boolean).join(", ");
      return `${m.role}: ${m.name}${extras ? ` (${extras})` : ""}`;
    })
    .join(" · ");
}

function summarizeRounds(rounds) {
  if (!Array.isArray(rounds) || rounds.length === 0) return "(None)";
  return rounds
    .map((r) => `${r.roundName || r.stage || "Round"}: ₹${Number(r.amountRaised || 0).toLocaleString("en-IN")}`)
    .join(" · ");
}

function computeProjectChanges(existingDoc, nextPayload) {
  if (!existingDoc || !nextPayload) return [];
  const existing = typeof existingDoc.toObject === "function" ? existingDoc.toObject() : existingDoc;
  const changes = [];

  for (const [field, label] of TRACKED_SCALAR_FIELDS) {
    if (!(field in nextPayload)) continue;
    const prevRaw = existing[field];
    const nextRaw = nextPayload[field];

    if (field === "coverImage") {
      const prevStr = String(prevRaw || "").trim();
      const nextStr = String(nextRaw || "").trim();
      if (prevStr !== nextStr) {
        changes.push({
          field,
          label,
          oldValue: formatImageDisplay(prevStr, false),
          newValue: formatImageDisplay(nextStr, true),
        });
      }
      continue;
    }

    const prevNorm = formatValueForStorage(field, prevRaw);
    const nextNorm = formatValueForStorage(field, nextRaw);
    if (String(prevNorm) !== String(nextNorm)) {
      changes.push({
        field,
        label,
        oldValue: prevNorm === "" ? "(Empty)" : prevNorm,
        newValue: nextNorm === "" ? "(Empty)" : nextNorm,
      });
    }
  }

  // Nested: traction
  if (nextPayload.traction && typeof nextPayload.traction === "object") {
    const tractionFields = [
      ["monthlyRevenue", "Monthly Revenue (MRR)"],
      ["activeUsers", "Active Users"],
      ["growthRateMoM", "Growth Rate"],
      ["keyMilestone", "Key Milestone"],
    ];
    for (const [key, label] of tractionFields) {
      if (!(key in nextPayload.traction)) continue;
      const prevVal = String(existing.traction?.[key] || "").trim();
      const nextVal = String(nextPayload.traction[key] || "").trim();
      if (prevVal !== nextVal) {
        changes.push({
          field: `traction.${key}`,
          label,
          oldValue: prevVal || "(Empty)",
          newValue: nextVal || "(Empty)",
        });
      }
    }
  }

  // Nested: founder
  if (nextPayload.founder && typeof nextPayload.founder === "object") {
    const founderFields = [
      ["name", "Project Lead Name"],
      ["designation", "Lead Designation"],
      ["bio", "Lead Bio"],
    ];
    for (const [key, label] of founderFields) {
      if (!(key in nextPayload.founder)) continue;
      const prevVal = String(existing.founder?.[key] || "").trim();
      const nextVal = String(nextPayload.founder[key] || "").trim();
      if (prevVal !== nextVal) {
        changes.push({
          field: `founder.${key}`,
          label,
          oldValue: prevVal || "(Empty)",
          newValue: nextVal || "(Empty)",
        });
      }
    }
  }

  // Tags
  if (Array.isArray(nextPayload.tags)) {
    const prevTags = Array.isArray(existing.tags) ? existing.tags : [];
    if (JSON.stringify(prevTags) !== JSON.stringify(nextPayload.tags)) {
      changes.push({
        field: "tags",
        label: "Project Tags",
        oldValue: prevTags.length ? prevTags.map((t) => `#${t}`).join(", ") : "(None)",
        newValue: nextPayload.tags.length ? nextPayload.tags.map((t) => `#${t}`).join(", ") : "(None)",
      });
    }
  }

  // Team
  if (Array.isArray(nextPayload.team)) {
    const prevTeam = normalizeTeamForDiff(existing.team);
    const nextTeam = normalizeTeamForDiff(nextPayload.team);
    if (JSON.stringify(prevTeam) !== JSON.stringify(nextTeam)) {
      changes.push({
        field: "team",
        label: "Leadership & Team",
        oldValue: summarizeTeam(prevTeam),
        newValue: summarizeTeam(nextTeam),
      });
    }
  }

  // Funding rounds
  if (Array.isArray(nextPayload.fundingRounds)) {
    const prevRounds = Array.isArray(existing.fundingRounds) ? existing.fundingRounds : [];
    const stripIds = (list) =>
      list.map((r) => ({
        roundName: String(r.roundName || "").trim(),
        stage: String(r.stage || "").trim(),
        amountRaised: Number(r.amountRaised || 0),
        date: String(r.date || "").trim(),
        leadInvestors: Array.isArray(r.leadInvestors) ? r.leadInvestors : [],
      }));
    if (JSON.stringify(stripIds(prevRounds)) !== JSON.stringify(stripIds(nextPayload.fundingRounds))) {
      changes.push({
        field: "fundingRounds",
        label: "Prior Funding Rounds",
        oldValue: summarizeRounds(prevRounds),
        newValue: summarizeRounds(nextPayload.fundingRounds),
      });
    }
  }

  return changes;
}

module.exports = { computeProjectChanges };
