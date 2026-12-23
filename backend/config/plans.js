const MIN_LISTING_PRICE_INR = 10000;

const LISTING_PLANS = [
  {
    id: "starter",
    name: "Starter Listing",
    badge: "Minimum Plan",
    amountInr: 10000,
    description: "Get your verified startup listed and open to investor bids in ₹ INR.",
    features: [
      "Verified startup listing on marketplace",
      "Thumbnail, live website & pitch deck links",
      "Leadership team & custom project tags",
      "Open to investor bids in ₹ INR",
      "Standard admin verification queue",
    ],
  },
  {
    id: "growth",
    name: "Growth Featured",
    badge: "Most Popular",
    popular: true,
    amountInr: 25000,
    description: "Stand out to active angel investors & VCs with featured visibility.",
    features: [
      "Everything in Starter Listing",
      "Featured badge on homepage & marketplace",
      "Priority admin verification & edit review",
      "Enhanced bidder activity analytics",
      "Highlighted listing in investor searches",
    ],
  },
  {
    id: "scale",
    name: "Scale Pro",
    badge: "Maximum Reach",
    amountInr: 50000,
    description: "Full fundraising showcase built for high-momentum rounds.",
    features: [
      "Everything in Growth Featured",
      "Top deal-room spotlight placement",
      "Priority support & edit re-approvals",
      "Direct investor inquiry coordination",
      "Dedicated onboarding review call",
    ],
  },
];

function getPlanById(planId) {
  return LISTING_PLANS.find((plan) => plan.id === planId) || null;
}

module.exports = {
  MIN_LISTING_PRICE_INR,
  LISTING_PLANS,
  getPlanById,
};
