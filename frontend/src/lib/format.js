export function formatCurrency(amount) {
  const num = Number(amount || 0);
  if (num >= 10000000) {
    const cr = num / 10000000;
    return `₹${cr % 1 === 0 ? cr.toFixed(0) : cr.toFixed(cr >= 10 ? 1 : 2)} Cr`;
  }
  if (num >= 100000) {
    const lakh = num / 100000;
    return `₹${lakh % 1 === 0 ? lakh.toFixed(0) : lakh.toFixed(lakh >= 10 ? 1 : 2)} L`;
  }
  if (num >= 1000) {
    return `₹${Math.round(num / 1000)}K`;
  }
  return `₹${num.toLocaleString("en-IN")}`;
}

export function formatFullCurrency(amount) {
  return `₹${Number(amount || 0).toLocaleString("en-IN")}`;
}

export function getFundingPercent(raised, required) {
  const r = Number(raised || 0);
  const req = Number(required || 0);
  if (req <= 0) return 0;
  return Math.min(100, Math.round((r / req) * 100));
}

export function getLifecycleBadgeStyle(lifecycleStage) {
  if (lifecycleStage === "Multi-Round Funded") return "border-amber-200 bg-amber-50 text-amber-800";
  if (lifecycleStage === "In-Market") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  return "border-sky-200 bg-sky-50 text-sky-700";
}

export function getStageBadgeStyle(stage) {
  if (stage === "Pre-Seed") return "border-violet-200 bg-violet-50 text-violet-700";
  if (stage === "Seed") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (stage === "Series A" || stage === "Series B") return "border-amber-200 bg-amber-50 text-amber-800";
  if (stage === "Growth") return "border-indigo-200 bg-indigo-50 text-indigo-700";
  return "border-sky-200 bg-sky-50 text-sky-700";
}

export function getBidStatusMeta(bidStatus) {
  if (bidStatus === "closing_soon") {
    return { label: "Closing Soon", badgeClass: "border-amber-200 bg-amber-50 text-amber-800", dotClass: "bg-amber-500" };
  }
  if (bidStatus === "closed") {
    return { label: "Closed", badgeClass: "border-slate-200 bg-slate-100 text-slate-600", dotClass: "bg-slate-400" };
  }
  return { label: "Bidding Open", badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700", dotClass: "bg-emerald-500" };
}

export function formatBidderCount(count) {
  const n = Math.max(0, Number(count || 0));
  if (n === 0) return "No bids yet";
  if (n === 1) return "Bidded by 1 investor";
  return `Bidded by ${n} investors`;
}
