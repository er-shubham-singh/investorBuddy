// Single source of truth for Role-Based Pricing, Credit Packs (₹ INR) & Tiered Contact Costs

const WELCOME_BONUS_CREDITS = 60;

const PROFILE_VIEW_COSTS = {
  top: 5, // Top-tier card detail view (one-time unlock per card)
  mid: 3, // Mid-tier card detail view (one-time unlock per card)
  low: 2, // Entry-tier card detail view (one-time unlock per card)
};

const CREDIT_COSTS = {
  top: 10, // Top-tier contacts (Institutional VCs, PE, Family Offices, Senior Advisors)
  mid: 5, // Mid-tier contacts (Micro VCs, Syndicates, Super Angels, Accelerators)
  low: 2, // Entry/low-tier contacts (Individual Angels, Emerging Founders, Users)
  // Backward-compatible defaults
  chatMessage: 2,
  emailOutreach: 10,
};

const CREDIT_TIERS = [
  {
    id: "top",
    label: "Top Tier",
    credits: 10,
    badgeClass: "bg-[#0a2e24] text-[#dce4c9]",
    description:
      "Institutional VCs, Growth / PE, Family Offices, Sovereign Funds, CVC, High-Ticket Investors (₹5 Cr+ or 25+ deals), and Senior Consultants (10+ yrs).",
  },
  {
    id: "mid",
    label: "Mid Tier",
    credits: 5,
    badgeClass: "bg-[#eef3e8] text-[#0a2e24]",
    description:
      "Micro VCs, Syndicates, Super Angels, Accelerators, Venture Debt, Crypto/Web3 Funds, Experienced Consultants (4–9 yrs), YC Founders & Full-time Co-Founders.",
  },
  {
    id: "low",
    label: "Entry Tier",
    credits: 2,
    badgeClass: "bg-slate-100 text-slate-700",
    description:
      "Individual Angel Investors, Emerging Founders, Co-Founders, Startups, Users/Clients, and Entry Consultants.",
  },
];

const TOP_INVESTOR_TYPES = new Set([
  "VC Firm",
  "Growth Equity",
  "Private Equity (PE)",
  "Post-IPO / Public Equity",
  "Hedge Fund",
  "Sovereign Wealth Fund",
  "Corporate VC (CVC)",
  "Family Office",
  "Endowment / Foundation",
  "Pension Fund",
  "Fund of Funds",
  "Bank / NBFC",
]);

const MID_INVESTOR_TYPES = new Set([
  "Micro VC",
  "Super Angel",
  "Angel Network",
  "Syndicate",
  "Corporate Investor",
  "Strategic Investor",
  "Secondary Market Investor",
  "Accelerator / Incubator",
  "Venture Studio",
  "Venture Debt",
  "Convertible Note Investor",
  "Crypto / Web3 Fund",
  "Revenue-Based Financing (RBF)",
  "Impact Investor",
]);

/**
 * Classifies any recipient (investor, founder, consultant, user, external) into
 * Top (10 credits), Mid (5 credits), or Entry/Low (2 credits) — one-time unlock per contact.
 */
function getCreditTierForRecipient(recipientType, doc) {
  if (recipientType === "investor" && doc) {
    const type = String(doc.type || "").trim();
    const deals = Number(doc.dealsCompleted || 0);
    const maxTicket = Number(doc.ticketSize?.max || 0);
    if (TOP_INVESTOR_TYPES.has(type) || deals >= 25 || maxTicket >= 50000000) {
      return { tier: "top", tierLabel: "Top Tier", creditCost: CREDIT_COSTS.top };
    }
    if (MID_INVESTOR_TYPES.has(type) || deals >= 5 || maxTicket >= 10000000) {
      return { tier: "mid", tierLabel: "Mid Tier", creditCost: CREDIT_COSTS.mid };
    }
    return { tier: "low", tierLabel: "Entry Tier", creditCost: CREDIT_COSTS.low };
  }

  if (recipientType === "consultant" && doc) {
    const exp = Number(doc.experienceYears || 0);
    const rate = Number(doc.hourlyRate || doc.feePerHour || 0);
    if (exp >= 10 || rate >= 5000) {
      return { tier: "top", tierLabel: "Top Tier", creditCost: CREDIT_COSTS.top };
    }
    if (exp >= 4 || rate >= 2000) {
      return { tier: "mid", tierLabel: "Mid Tier", creditCost: CREDIT_COSTS.mid };
    }
    return { tier: "low", tierLabel: "Entry Tier", creditCost: CREDIT_COSTS.low };
  }

  if (recipientType === "founder" && doc) {
    if (doc.isFeatured) {
      return { tier: "top", tierLabel: "Top Tier", creditCost: CREDIT_COSTS.top };
    }
    if (doc.company || doc.email) {
      return { tier: "mid", tierLabel: "Mid Tier", creditCost: CREDIT_COSTS.mid };
    }
    return { tier: "low", tierLabel: "Entry Tier", creditCost: CREDIT_COSTS.low };
  }

  if (recipientType === "cofounder" && doc) {
    const skillsCount = Array.isArray(doc.skills) ? doc.skills.length : 0;
    if (doc.availability === "Full-time" && skillsCount >= 3) {
      return { tier: "mid", tierLabel: "Mid Tier", creditCost: CREDIT_COSTS.mid };
    }
    return { tier: "low", tierLabel: "Entry Tier", creditCost: CREDIT_COSTS.low };
  }

  if (recipientType === "external") {
    return { tier: "mid", tierLabel: "Direct Email", creditCost: CREDIT_COSTS.mid };
  }

  // Standard user / startup / client
  return { tier: "low", tierLabel: "Entry Tier", creditCost: CREDIT_COSTS.low };
}

const CREDIT_PLANS = {
  startup: [
    {
      id: "startup_3k",
      roleGroup: "startup",
      name: "Starter Launch",
      priceInr: 3000,
      projectSlots: 1,
      credits: 500,
      badge: "1 Project + 500 Credits",
      tagline: "Perfect for early founders launching their first pitch.",
      features: [
        "List 1 verified startup project",
        "500 outreach credits included",
        "Unlock up to 50 Top Tier (10 cr) contacts once",
        "Or up to 250 Entry Tier (2 cr) contacts once",
        "Pay once per contact — unlimited messages after",
        "Live Socket.IO notifications & mobile alerts",
      ],
    },
    {
      id: "startup_7k",
      roleGroup: "startup",
      name: "Growth Founder",
      priceInr: 7000,
      projectSlots: 1,
      credits: 1500,
      recommended: true,
      badge: "Most Popular",
      tagline: "More credits to actively pitch investors & YC founders.",
      features: [
        "List 1 verified startup project",
        "1,500 outreach credits included",
        "Unlock up to 150 Top Tier (10 cr) contacts once",
        "Or up to 750 Entry Tier (2 cr) contacts once",
        "Priority placement in Admin review queue",
        "Full credit ledger & instant top-up",
      ],
    },
    {
      id: "startup_10k",
      roleGroup: "startup",
      name: "Pro Raise",
      priceInr: 10000,
      projectSlots: 1,
      credits: 3000,
      badge: "Best Value",
      tagline: "Maximum outreach credits for serious fundraising rounds.",
      features: [
        "List 1 verified startup project",
        "3,000 outreach credits included",
        "Unlock up to 300 Top Tier (10 cr) contacts once",
        "Or up to 1,500 Entry Tier (2 cr) contacts once",
        "Featured deal spotlight badge",
        "Direct outreach to VCs, AI Angels & Founders",
      ],
    },
  ],
  investor: [
    {
      id: "investor_2k",
      roleGroup: "investor",
      name: "Angel Pack",
      priceInr: 2000,
      projectSlots: 0,
      credits: 350,
      badge: "Starter",
      tagline: "Reach verified founders & startups directly.",
      features: [
        "350 outreach credits included",
        "Top Tier: 10 cr · Mid: 5 cr · Entry: 2 cr",
        "One-time unlock per contact — unlimited after",
        "Instant low-credit & reply alerts",
      ],
    },
    {
      id: "investor_5k",
      roleGroup: "investor",
      name: "VC Pack",
      priceInr: 5000,
      projectSlots: 0,
      credits: 1000,
      recommended: true,
      badge: "Most Popular",
      tagline: "Built for active angels, syndicates & micro VCs.",
      features: [
        "1,000 outreach credits included",
        "Top Tier: 10 cr · Mid: 5 cr · Entry: 2 cr",
        "Priority founder outreach access",
        "Full transaction & usage history",
      ],
    },
    {
      id: "investor_10k",
      roleGroup: "investor",
      name: "Institutional",
      priceInr: 10000,
      projectSlots: 0,
      credits: 2500,
      badge: "Best Value",
      tagline: "High-volume deal sourcing across the platform.",
      features: [
        "2,500 outreach credits included",
        "Top Tier: 10 cr · Mid: 5 cr · Entry: 2 cr",
        "Direct founder & co-founder messaging",
        "Dedicated billing receipts in ₹ INR",
      ],
    },
  ],
  consultant: [
    {
      id: "consultant_1500",
      roleGroup: "consultant",
      name: "Advisor Starter",
      priceInr: 1500,
      projectSlots: 0,
      credits: 250,
      badge: "Starter",
      tagline: "Connect proactively with startups & founders.",
      features: [
        "250 outreach credits included",
        "Top Tier: 10 cr · Mid: 5 cr · Entry: 2 cr",
        "Pair with scheduled Google Meet / Zoom calls",
      ],
    },
    {
      id: "consultant_3500",
      roleGroup: "consultant",
      name: "Expert Growth",
      priceInr: 3500,
      projectSlots: 0,
      credits: 700,
      recommended: true,
      badge: "Most Popular",
      tagline: "Ideal for consultants growing recurring clients.",
      features: [
        "700 outreach credits included",
        "Top Tier: 10 cr · Mid: 5 cr · Entry: 2 cr",
        "Full credit usage & top-up tracking",
      ],
    },
    {
      id: "consultant_7000",
      roleGroup: "consultant",
      name: "Partner Pack",
      priceInr: 7000,
      projectSlots: 0,
      credits: 1600,
      badge: "Best Value",
      tagline: "High-volume advisory outreach & client follow-ups.",
      features: [
        "1,600 outreach credits included",
        "Top Tier: 10 cr · Mid: 5 cr · Entry: 2 cr",
        "Direct founder & investor outreach access",
      ],
    },
  ],
  client: [
    {
      id: "client_999",
      roleGroup: "client",
      name: "Basic Credits",
      priceInr: 999,
      projectSlots: 0,
      credits: 150,
      badge: "Starter",
      tagline: "Quick credits to message experts, founders & VCs.",
      features: [
        "150 outreach credits included",
        "Top Tier: 10 cr · Mid: 5 cr · Entry: 2 cr",
        "One-time unlock per contact",
      ],
    },
    {
      id: "client_2500",
      roleGroup: "client",
      name: "Standard Credits",
      priceInr: 2500,
      projectSlots: 0,
      credits: 450,
      recommended: true,
      badge: "Most Popular",
      tagline: "Great for networking & follow-up outreach.",
      features: [
        "450 outreach credits included",
        "Top Tier: 10 cr · Mid: 5 cr · Entry: 2 cr",
        "No expiry on purchased credits",
      ],
    },
    {
      id: "client_5000",
      roleGroup: "client",
      name: "Premium Credits",
      priceInr: 5000,
      projectSlots: 0,
      credits: 1000,
      badge: "Best Value",
      tagline: "Maximum networking credits for serious builders.",
      features: [
        "1,000 outreach credits included",
        "Top Tier: 10 cr · Mid: 5 cr · Entry: 2 cr",
        "Instant Razorpay activation",
      ],
    },
  ],
};

function getAllPlans() {
  return Object.values(CREDIT_PLANS).flat();
}

function getPlanById(planId) {
  const clean = String(planId || "").trim();
  return getAllPlans().find((p) => p.id === clean) || null;
}

function getRoleGroupForRole(role) {
  if (role === "investor") return "investor";
  if (role === "consultant") return "consultant";
  if (role === "client") return "client";
  return "startup";
}

function getViewUnlockCost(recipientType, doc) {
  const tierInfo = getCreditTierForRecipient(recipientType, doc);
  const cost = Number(PROFILE_VIEW_COSTS[tierInfo.tier] || PROFILE_VIEW_COSTS.low);
  return {
    tier: tierInfo.tier,
    tierLabel: tierInfo.tierLabel,
    viewCost: cost,
  };
}

module.exports = {
  WELCOME_BONUS_CREDITS,
  PROFILE_VIEW_COSTS,
  CREDIT_COSTS,
  CREDIT_TIERS,
  CREDIT_PLANS,
  getCreditTierForRecipient,
  getViewUnlockCost,
  getAllPlans,
  getPlanById,
  getRoleGroupForRole,
};
