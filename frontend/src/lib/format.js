export function formatCurrency(amount) {
  const num = Number(amount || 0);
  if (num >= 1000000) return `$${(num / 1000000).toFixed(num % 1000000 === 0 ? 0 : 1)}M`;
  if (num >= 1000) return `$${Math.round(num / 1000)}K`;
  return `$${num.toLocaleString()}`;
}

export function formatFullCurrency(amount) {
  return `$${Number(amount || 0).toLocaleString()}`;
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
