export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1";

export const LIFECYCLE_STAGES = [
  {
    value: "MVP",
    label: "MVP & Prototype",
    shortLabel: "MVP Stage",
    description: "Early builders validating product-market fit, pilots, and initial angel checks.",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
  },
  {
    value: "In-Market",
    label: "In-Market & Traction",
    shortLabel: "In-Market",
    description: "Live startups with paying customers, recurring revenue, and Pre-Seed/Seed momentum.",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    value: "Multi-Round Funded",
    label: "Multi-Round Funded",
    shortLabel: "2–3+ Rounds",
    description: "Proven ventures with 2–3+ prior funding rounds scaling Series A/B & global expansion.",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
];

export const ORIGIN_TYPES = [
  { value: "recoz", label: "Recoz Innovations", shortLabel: "Recoz Portfolio" },
  { value: "external", label: "External Startup", shortLabel: "Open Global Startup" },
];

export const INDUSTRIES = ["FinTech", "AI & Data", "HealthTech", "CleanTech", "SaaS", "Logistics"];

export const STAGES = ["Idea", "MVP", "Pre-Seed", "Seed", "Series A", "Series B", "Growth"];

export function getPanelRouteForRole(role) {
  if (role === "admin") return "/admin";
  if (role === "investor") return "/investor-panel";
  if (role === "cofounder") return "/cofounder-panel";
  if (role === "founder") return "/founder-panel";
  return "/dashboard";
}
