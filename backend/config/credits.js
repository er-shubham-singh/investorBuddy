// Single source of truth for Role-Based Pricing & Credit Packs (₹ INR)

const CREDIT_COSTS = {
  chatMessage: 5, // One-time unlock per contact for unlimited chat
  emailOutreach: 10, // One-time unlock per contact for unlimited direct email
};

const CREDIT_PLANS = {
  startup: [
    {
      id: "startup_3k",
      roleGroup: "startup",
      name: "Starter Launch",
      priceInr: 3000,
      projectSlots: 1,
      credits: 100,
      badge: "1 Project + Credits",
      tagline: "Perfect for early founders launching their first pitch.",
      features: [
        "List 1 verified startup project",
        "100 outreach credits included",
        "Unlock up to 20 contacts for unlimited chat (5 cr once each)",
        "Or unlock up to 10 contacts for direct email (10 cr once each)",
        "Access Investors (2,480+), AI Angels & YC Founders",
        "Live Socket.IO notifications & mobile alerts",
      ],
    },
    {
      id: "startup_7k",
      roleGroup: "startup",
      name: "Growth Founder",
      priceInr: 7000,
      projectSlots: 1,
      credits: 300,
      recommended: true,
      badge: "Most Popular",
      tagline: "More credits to actively pitch investors & YC founders.",
      features: [
        "List 1 verified startup project",
        "300 outreach credits included",
        "Unlock up to 60 contacts for unlimited chat (5 cr once each)",
        "Or unlock up to 30 contacts for direct email (10 cr once each)",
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
      credits: 600,
      badge: "Best Value",
      tagline: "Maximum outreach credits for serious fundraising rounds.",
      features: [
        "List 1 verified startup project",
        "600 outreach credits included",
        "Unlock up to 120 contacts for unlimited chat (5 cr once each)",
        "Or unlock up to 60 contacts for direct email (10 cr once each)",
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
      credits: 100,
      badge: "Starter",
      tagline: "Reach verified founders & startups directly.",
      features: [
        "100 outreach credits included",
        "Chat directly with startups & YC founders",
        "1-click email outreach via verified mail",
        "Instant low-credit & reply alerts",
      ],
    },
    {
      id: "investor_5k",
      roleGroup: "investor",
      name: "VC Pack",
      priceInr: 5000,
      projectSlots: 0,
      credits: 300,
      recommended: true,
      badge: "Most Popular",
      tagline: "Built for active angels, syndicates & micro VCs.",
      features: [
        "300 outreach credits included",
        "Up to 60 chat messages or 30 direct emails",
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
      credits: 750,
      badge: "Best Value",
      tagline: "High-volume deal sourcing across the platform.",
      features: [
        "750 outreach credits included",
        "Up to 150 chat messages or 75 direct emails",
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
      credits: 75,
      badge: "Starter",
      tagline: "Connect proactively with startups & founders.",
      features: [
        "75 outreach credits included",
        "Send direct proposals via chat & email",
        "Pair with scheduled Google Meet / Zoom calls",
      ],
    },
    {
      id: "consultant_3500",
      roleGroup: "consultant",
      name: "Expert Growth",
      priceInr: 3500,
      projectSlots: 0,
      credits: 200,
      recommended: true,
      badge: "Most Popular",
      tagline: "Ideal for consultants growing recurring clients.",
      features: [
        "200 outreach credits included",
        "Up to 40 direct chat messages or 20 emails",
        "Full credit usage & top-up tracking",
      ],
    },
    {
      id: "consultant_7000",
      roleGroup: "consultant",
      name: "Partner Pack",
      priceInr: 7000,
      projectSlots: 0,
      credits: 500,
      badge: "Best Value",
      tagline: "High-volume advisory outreach & client follow-ups.",
      features: [
        "500 outreach credits included",
        "Up to 100 chat messages or 50 emails",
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
      credits: 40,
      badge: "Starter",
      tagline: "Quick credits to message experts, founders & VCs.",
      features: [
        "40 outreach credits included",
        "Chat directly across directories",
        "1-click verified email outreach",
      ],
    },
    {
      id: "client_2500",
      roleGroup: "client",
      name: "Standard Credits",
      priceInr: 2500,
      projectSlots: 0,
      credits: 120,
      recommended: true,
      badge: "Most Popular",
      tagline: "Great for networking & follow-up outreach.",
      features: [
        "120 outreach credits included",
        "Up to 24 chat messages or 12 emails",
        "No expiry on purchased credits",
      ],
    },
    {
      id: "client_5000",
      roleGroup: "client",
      name: "Premium Credits",
      priceInr: 5000,
      projectSlots: 0,
      credits: 300,
      badge: "Best Value",
      tagline: "Maximum networking credits for serious builders.",
      features: [
        "300 outreach credits included",
        "Up to 60 chat messages or 30 emails",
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

module.exports = {
  CREDIT_COSTS,
  CREDIT_PLANS,
  getAllPlans,
  getPlanById,
  getRoleGroupForRole,
};
