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
  { value: "external", label: "Project Listing", shortLabel: "Project" },
];

export const INDUSTRIES = ["FinTech", "AI & Data", "HealthTech", "CleanTech", "SaaS", "Logistics"];

export const STAGES = ["Idea", "MVP", "Pre-Seed", "Seed", "Series A", "Series B", "Growth"];

export const BID_TYPES = ["Equity", "SAFE", "Convertible Note", "Debt", "Revenue Share"];

export const BID_STATUSES = [
  { value: "open", label: "Bidding Open", badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  { value: "closing_soon", label: "Closing Soon", badgeClass: "border-amber-200 bg-amber-50 text-amber-800" },
  { value: "closed", label: "Bidding Closed", badgeClass: "border-slate-200 bg-slate-100 text-slate-600" },
];

export const LEADERSHIP_ROLES = [
  { value: "Head of Marketing", label: "Head of Marketing", shortLabel: "Head of Marketing" },
  { value: "HOP", label: "HOP (Head of Product)", shortLabel: "HOP" },
  { value: "HOT", label: "HOT (Head of Technology)", shortLabel: "HOT" },
  { value: "HOD", label: "HOD (Head of Design / Dept.)", shortLabel: "HOD" },
];

export const INVESTOR_TYPE_GROUPS = [
  {
    group: "Early-Stage & Individual",
    types: [
      "Angel Investor",
      "Super Angel",
      "Angel Network",
      "Syndicate",
      "Friends & Family",
    ],
  },
  {
    group: "Institutional & Venture Funds",
    types: [
      "VC Firm",
      "Micro VC",
      "Growth Equity",
      "Private Equity (PE)",
      "Post-IPO / Public Equity",
      "Secondary Market Investor",
      "Hedge Fund",
      "Sovereign Wealth Fund",
    ],
  },
  {
    group: "Corporate & Strategic",
    types: [
      "Corporate Investor",
      "Corporate VC (CVC)",
      "Strategic Investor",
    ],
  },
  {
    group: "Wealth & Allocators",
    types: [
      "Family Office",
      "Endowment / Foundation",
      "Pension Fund",
      "Fund of Funds",
    ],
  },
  {
    group: "Ecosystem & Alternative Capital",
    types: [
      "Accelerator / Incubator",
      "Venture Studio",
      "Crowdfunding Platform",
      "Venture Debt",
      "Convertible Note Investor",
      "Crypto / Web3 Fund",
      "Revenue-Based Financing (RBF)",
      "Impact Investor",
      "Government / Grant Agency",
      "Non-Equity / Ecosystem Support",
      "Bank / NBFC",
    ],
  },
];

export const INVESTOR_TYPES = INVESTOR_TYPE_GROUPS.flatMap((g) => g.types);

export const CONSULTANCY_DOMAINS = [
  "Fundraising & Pitch Strategy",
  "Technology & Architecture",
  "AI / ML & Data Science",
  "Marketing & Growth",
  "Product Management",
  "UI/UX & Design",
  "Legal & Compliance",
  "CA, Tax & Finance",
  "Sales & GTM",
  "Operations & Supply Chain",
  "HR & Talent",
  "Business Strategy",
  "Other",
];

export function getPanelRouteForRole(role) {
  if (role === "admin") return "/admin";
  if (role === "investor") return "/investor-panel";
  if (role === "founder") return "/founder-panel";
  if (role === "cofounder") return "/cofounder-panel";
  if (role === "consultant") return "/consultancy-panel";
  if (role === "client") return "/client-panel";
  return "/user-panel";
}

export function getSafeNextPath(nextParam) {
  if (!nextParam || typeof nextParam !== "string") return null;
  if (!nextParam.startsWith("/") || nextParam.startsWith("//")) return null;
  return nextParam;
}
