const SiteContent = require("../models/SiteContent");
const CmsItem = require("../models/CmsItem");

const DEFAULT_PAGES = {
  about: {
    eyebrow: "About Investor Ally",
    heading: "One independent platform connecting promising projects with verified investors.",
    description:
      "Investor Ally gives ambitious startup teams a transparent, admin-verified marketplace across Pre-Seed, Seed, and growth stages — enabling investors to discover, evaluate, and bid confidently in ₹ INR.",
    mission:
      "Empower early-stage and growth-stage startups with fair access to verified capital, while giving investors structured, trustworthy deal flow.",
    vision:
      "Become India's most trusted digital venture exchange where every startup listing is verified and every bid is transparent.",
    bannerImage: "",
    achievements: [
      { label: "Verification Process", value: "100% Admin-Reviewed" },
      { label: "Bidding Currency", value: "₹ INR Transparent" },
      { label: "Startup Stages", value: "Pre-Seed to Growth" },
    ],
    journey: [
      { year: "Phase 1", title: "Marketplace Foundation", text: "Built a dedicated, independent discovery platform for Pre-Seed, Seed, and Multi-Round ventures." },
      { year: "Phase 2", title: "Structured ₹ INR Bidding", text: "Launched investor-only bidding controls, live outbid alerts, and dedicated Startup & Investor panels." },
      { year: "Phase 3", title: "Payments & CMS Platform", text: "Added Razorpay listing checkout, Admin coupons, inquiry inbox, and full dynamic content management." },
    ],
    team: [
      { name: "Admin & Verification Team", role: "Due Diligence", bio: "Reviews every startup submission and edit before going live to investors." },
      { name: "Investor Relations", role: "Capital Partnerships", bio: "Supports angels, syndicates, and VC funds discovering curated deals." },
      { name: "Startup Success", role: "Onboarding & Growth", bio: "Helps teams structure thumbnails, leadership roles, pitch decks, and tags." },
    ],
  },
  contact: {
    heading: "Contact our team",
    subheading: "Reach out regarding project listings, investor onboarding, bidding support, or strategic partnerships.",
    email: "support@investorally.cv",
    phone: "+91 98765 43210",
    address: "Bengaluru, Karnataka, India",
    hours: "Mon – Sat · 9:30 AM – 6:30 PM IST",
  },
  privacy: {
    title: "Privacy Policy",
    lastUpdated: "December 2026",
    sections: [
      {
        heading: "1. Information We Collect",
        body: "We collect information you provide directly when creating a Startup or Investor account (name, email or mobile number, profile details, company information), submitting projects, placing bids, sending contact inquiries, or applying for open roles.",
      },
      {
        heading: "2. How We Use Your Information",
        body: "Your data is used to operate your account, verify startup submissions, process listing payments securely via Razorpay, deliver bid and approval notifications, respond to inquiries, and improve platform reliability.",
      },
      {
        heading: "3. Security & Third-Party Services",
        body: "We use encrypted session tokens, password hashing (bcrypt), Firebase authentication for Google Sign-In, Cloudinary for media storage, and Razorpay for checkout. We never store raw card or banking credentials on our servers.",
      },
      {
        heading: "4. Your Choices & Deletion",
        body: "You may update your profile details anytime from your Startup or Investor Panel, or contact our team to request account updates or removal.",
      },
    ],
  },
  terms: {
    title: "Terms of Service",
    lastUpdated: "December 2026",
    sections: [
      {
        heading: "1. Platform Role",
        body: "Investor Ally is an independent venture discovery and bidding platform. We verify listings for completeness prior to publication, but we do not provide financial, legal, or investment advice.",
      },
      {
        heading: "2. Startup Submissions & Edits",
        body: "Startup accounts are responsible for the accuracy of project details, financials, team information, thumbnails, and website links. Every new submission and edit is subject to Admin approval before appearing live.",
      },
      {
        heading: "3. Investor Bidding",
        body: "Only registered Investor accounts may submit bids in ₹ INR. Investors should conduct independent due diligence before entering any legally binding investment agreement.",
      },
      {
        heading: "4. Listing Fees & Coupons",
        body: "Startup listing fees start at ₹10,000 (one-time per project) via Razorpay, unless reduced or waived by a valid Admin-issued coupon code.",
      },
    ],
  },
};

const DEFAULT_ITEMS = [
  // Services
  {
    collectionType: "service",
    title: "Verified Startup Listing",
    subtitle: "Launch to curated investors",
    category: "For Startups",
    description: "Showcase your project with thumbnail artwork, live website URL, funding goal, leadership roles, pitch deck, and custom tags after Admin review.",
    icon: "Rocket",
    order: 1,
    metadata: { features: ["Admin verification badge", "Thumbnail & website showcase", "Team & custom tag profiles"] },
  },
  {
    collectionType: "service",
    title: "Structured ₹ INR Bidding",
    subtitle: "Investor-only deal flow",
    category: "For Investors",
    description: "Verified investors browse Pre-Seed to Growth deals, submit bids in Indian Rupees (₹), track active pipelines, and receive instant outbid alerts.",
    icon: "CircleDollarSign",
    order: 2,
    metadata: { features: ["Real-time outbid alerts", "Dedicated portfolio view", "Stage & bid-type filters"] },
  },
  {
    collectionType: "service",
    title: "Admin Review & Governance",
    subtitle: "Trusted marketplace quality",
    category: "Platform",
    description: "Every new listing and every owner edit passes through Before → After diff review in the Admin Console before appearing publicly.",
    icon: "ShieldCheck",
    order: 3,
    metadata: { features: ["Field-level change diffs", "Safe re-approval workflow", "Direct inquiry inbox"] },
  },
  {
    collectionType: "service",
    title: "Featured Deal Spotlights",
    subtitle: "Boost visibility & traction",
    category: "Growth",
    description: "Stand out on the marketplace homepage and investor searches with featured placement plans starting from ₹25,000.",
    icon: "Sparkles",
    order: 4,
    metadata: { features: ["Priority review queue", "Homepage featured badge", "Enhanced bidder insights"] },
  },
  // Blogs
  {
    collectionType: "blog",
    title: "How to Prepare a Pre-Seed Listing That Attracts Serious Investors",
    slug: "prepare-pre-seed-listing-for-investors",
    category: "Fundraising",
    description: "A practical checklist covering concise positioning, verified team credentials, realistic ₹ INR asks, and pitch deck clarity.",
    content: "Investors evaluate clarity, conviction, and team credibility within the first 60 seconds.\n\nStart with a crisp one-line tagline, add a real thumbnail and clickable product website, and list your core leadership roles (Head of Marketing, HOP, HOT, HOD) with LinkedIn links and relevant experience.\n\nFinally, keep your funding ask realistic in ₹ INR, explain how capital will be deployed, and respond promptly when bids arrive.",
    icon: "FileText",
    order: 1,
    metadata: { author: "Investor Ally Editorial", readTime: "4 min read", publishedDate: "Dec 2026" },
  },
  {
    collectionType: "blog",
    title: "Understanding Equity, SAFE, and Convertible Note Bids in India",
    slug: "understanding-equity-safe-convertible-bids-india",
    category: "Investor Guide",
    description: "Compare the most common early-stage deal instruments supported inside Investor Ally bidding rooms.",
    content: "Choosing the right instrument protects both founders and early backers.\n\nEquity rounds establish a priced valuation upfront. SAFE instruments simplify early checks by deferring valuation to the next priced round. Convertible notes behave similarly while including interest and maturity terms.\n\nAlways consult qualified legal and tax advisors before executing definitive investment agreements.",
    icon: "TrendingUp",
    order: 2,
    metadata: { author: "Capital Insights Team", readTime: "5 min read", publishedDate: "Dec 2026" },
  },
  {
    collectionType: "blog",
    title: "Why Admin-Verified Deal Rooms Build Higher Investor Confidence",
    slug: "why-admin-verified-deal-rooms-build-trust",
    category: "Platform News",
    description: "Inside our field-level review process that ensures every update stays transparent and accurate for bidders.",
    content: "Trust compounds faster when data stays clean.\n\nOn Investor Ally, every new startup submission and every subsequent edit routes through our Admin approval workflow with clear Before → After field diffs.\n\nThis reduces noise for investors while giving legitimate startups a stronger, more credible signal.",
    icon: "ShieldCheck",
    order: 3,
    metadata: { author: "Product Team", readTime: "3 min read", publishedDate: "Dec 2026" },
  },
  // Careers
  {
    collectionType: "career",
    title: "Startup Onboarding Associate",
    category: "Operations",
    description: "Help early-stage founders polish listings, verify website/deck details, and coordinate smooth admin reviews.",
    order: 1,
    metadata: { location: "Bengaluru / Remote", jobType: "Full-Time", experience: "1–3 years", compensation: "Competitive" },
  },
  {
    collectionType: "career",
    title: "Investor Relations Intern",
    category: "Partnerships",
    description: "Support angel investor outreach, curate weekly deal digests, and coordinate introductions across India.",
    order: 2,
    metadata: { location: "Remote (India)", jobType: "Internship", experience: "0–1 years", compensation: "Paid Stipend" },
  },
  {
    collectionType: "career",
    title: "Full-Stack Engineer (Next.js / Node)",
    category: "Engineering",
    description: "Build fast, responsive marketplace workflows, real-time alerts, and admin CMS tooling on Next.js and MongoDB.",
    order: 3,
    metadata: { location: "Hybrid / Remote", jobType: "Full-Time", experience: "2–4 years", compensation: "Competitive + ESOP" },
  },
  // Partners
  {
    collectionType: "partner",
    title: "Razorpay",
    category: "Payments Partner",
    description: "Secure checkout infrastructure powering startup listing fees in ₹ INR.",
    order: 1,
    metadata: { badge: "Technology" },
  },
  {
    collectionType: "partner",
    title: "India Seed Network",
    category: "Angel Collective",
    description: "Syndicate network exploring verified Pre-Seed & Seed deals.",
    order: 2,
    metadata: { badge: "Investor Network" },
  },
  {
    collectionType: "partner",
    title: "Founders Circle Labs",
    category: "Incubator Alliance",
    description: "Supporting cohort startups from MVP validation to live fundraising.",
    order: 3,
    metadata: { badge: "Accelerator" },
  },
  {
    collectionType: "partner",
    title: "Vertex Digital Ventures",
    category: "Strategic Partner",
    description: "Early-stage advisory and sector intelligence across AI, SaaS & FinTech.",
    order: 4,
    metadata: { badge: "Advisory" },
  },
  // Testimonials
  {
    collectionType: "testimonial",
    title: "Aarav Kulkarni",
    subtitle: "Founder, FinFlow Labs",
    category: "Startup",
    description: "Listing on Investor Ally gave our Pre-Seed round immediate credibility. The verification badge and team section helped three serious angels reach out within the first week.",
    order: 1,
    metadata: { rating: 5, company: "FinFlow Labs", role: "Founder" },
  },
  {
    collectionType: "testimonial",
    title: "Meera Nair",
    subtitle: "Angel Investor, Mumbai",
    category: "Investor",
    description: "Having clean ₹ INR bid tracking and instant outbid notifications makes Investor Ally far easier to use than scattered spreadsheets and WhatsApp groups.",
    order: 2,
    metadata: { rating: 5, company: "Independent Angel", role: "Investor" },
  },
  {
    collectionType: "testimonial",
    title: "Rohan Verma",
    subtitle: "Head of Product, GridSense AI",
    category: "Startup",
    description: "Updating our traction metrics and leadership team took two minutes, and Admin re-approval kept investors confident that every figure on the page was accurate.",
    order: 3,
    metadata: { rating: 5, company: "GridSense AI", role: "HOP" },
  },
  // FAQs
  {
    collectionType: "faq",
    title: "How do I list my startup project on Investor Ally?",
    category: "Startups",
    description: "Create a Startup account (using email, mobile number, or Google), click Add Project, fill in your details, thumbnail, website URL, and leadership team, and submit for Admin verification.",
    order: 1,
  },
  {
    collectionType: "faq",
    title: "What is the minimum fee to list a project?",
    category: "Pricing & Payments",
    description: "The minimum one-time listing fee is ₹10,000 via Razorpay under the Starter Listing plan. If you have a valid Admin coupon code (such as a 100% off launch coupon), you can apply it at checkout.",
    order: 2,
  },
  {
    collectionType: "faq",
    title: "Can anyone place bids on startup projects?",
    category: "Investors",
    description: "No — only registered Investor accounts can place bids in ₹ INR. Startup and Investor views are kept strictly separate to maintain clarity and security.",
    order: 3,
  },
  {
    collectionType: "faq",
    title: "What happens when I edit my published project?",
    category: "Startups",
    description: "Any edit made by a project owner moves the listing to Pending Re-Approval with a clear Before → After diff for the Admin team. Once approved, it goes live again automatically.",
    order: 4,
  },
  {
    collectionType: "faq",
    title: "Will I be notified if another investor outbids me?",
    category: "Investors",
    description: "Yes. Whenever a higher, lower, or matched bid lands on a project you've bid on, you receive a live alert inside your Alert Center and Investor Panel.",
    order: 5,
  },
];

let seedPromise = null;

async function ensureCmsDefaults() {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    try {
      for (const [key, data] of Object.entries(DEFAULT_PAGES)) {
        const exists = await SiteContent.findOne({ key }).lean();
        if (!exists) {
          await SiteContent.create({ key, data });
        }
      }
      const existingCount = await CmsItem.countDocuments();
      if (existingCount === 0) {
        await CmsItem.insertMany(DEFAULT_ITEMS);
        console.log("Seeded default CMS content across all pages");
      }
    } catch (err) {
      console.error("CMS seed check skipped:", err.message);
    } finally {
      seedPromise = null;
    }
  })();
  return seedPromise;
}

module.exports = {
  DEFAULT_PAGES,
  DEFAULT_ITEMS,
  ensureCmsDefaults,
};
