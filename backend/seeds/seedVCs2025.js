const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const mongoose = require("mongoose");
const Investor = require("../models/Investor");

const DEFAULT_JSON_PATH =
  process.argv[2] ||
  "C:/Users/F F/.gemini/antigravity/brain/bc7a5dfb-4b51-408b-9b67-447bd4c56436/scratch/vc2025_clean.json";

const STAGE_TO_TYPE = {
  "early stage venture": "VC Firm",
  venture: "VC Firm",
  seed: "Micro VC",
  "late stage venture": "Growth Equity",
  "private equity": "Private Equity (PE)",
  "post-ipo": "Post-IPO / Public Equity",
  "secondary market": "Secondary Market Investor",
  "convertible note": "Convertible Note Investor",
  debt: "Venture Debt",
  "initial coin offering": "Crypto / Web3 Fund",
  crowdfunding: "Crowdfunding Platform",
  grant: "Government / Grant Agency",
  "non equity assistance": "Non-Equity / Ecosystem Support",
};

function normalizeUrl(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  if (/^www\./i.test(s) || /^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(s)) {
    return `https://${s}`;
  }
  return "";
}

function inferRegions(location) {
  const loc = String(location || "").toLowerCase();
  const regions = new Set();
  if (/(india|maharashtra|karnataka|bengaluru|bangalore|mumbai|delhi|gurgaon|gurugram|noida|hyderabad|pune|chennai|kolkata|ahmedabad|jaipur|telangana|tamil nadu|gujarat|kerala|haryana|uttar pradesh)/.test(loc)) {
    regions.add("India");
  }
  if (/(usa|united states|california|san francisco|palo alto|menlo park|los angeles|new york|nyc|boston|massachusetts|texas|austin|dallas|houston|seattle|washington|chicago|illinois|atlanta|georgia|miami|florida|colorado|denver|ohio|minnesota|connecticut|silicon valley|canada|toronto|vancouver|virginia|north carolina|pennsylvania|utah|arizona|maryland|oregon)/.test(loc)) {
    regions.add("North America");
  }
  if (/(london|uk|united kingdom|england|germany|berlin|hamburg|munich|france|paris|switzerland|zurich|geneva|netherlands|amsterdam|sweden|stockholm|spain|madrid|barcelona|italy|milan|ireland|dublin|europe|denmark|copenhagen|finland|helsinki|norway|oslo|belgium|austria|vienna|poland|luxembourg|portugal|czech|estonia)/.test(loc)) {
    regions.add("Europe");
  }
  if (/(singapore|japan|tokyo|china|beijing|shanghai|shenzhen|hong kong|korea|seoul|indonesia|jakarta|vietnam|thailand|bangkok|malaysia|philippines|taiwan|australia|sydney|melbourne|asia|new zealand)/.test(loc)) {
    regions.add("Asia-Pacific");
  }
  if (/(israel|tel aviv|dubai|uae|united arab emirates|saudi|riyadh|abu dhabi|middle east|mena|cairo|egypt|nigeria|lagos|kenya|nairobi|south africa|qatar|bahrain|jordan)/.test(loc)) {
    regions.add("Middle East & Africa");
  }
  if (/(brazil|sao paulo|mexico|argentina|colombia|chile|latin america|peru)/.test(loc)) {
    regions.add("Latin America");
  }
  if (regions.size === 0) regions.add("Global");
  return Array.from(regions);
}

function inferLifecycleStages(rawStages) {
  const out = new Set();
  for (const s of rawStages) {
    const low = s.toLowerCase();
    if (low.includes("seed") || low.includes("early") || low.includes("grant") || low.includes("non equity") || low.includes("crowdfund")) {
      out.add("MVP");
    } else if (low === "venture" || low.includes("convertible") || low.includes("debt") || low.includes("ico") || low.includes("initial coin")) {
      out.add("In-Market");
    } else if (low.includes("late") || low.includes("private equity") || low.includes("post-ipo") || low.includes("secondary")) {
      out.add("Multi-Round Funded");
    }
  }
  if (out.size === 0) return ["MVP", "In-Market"];
  return Array.from(out);
}

function pickPrimaryType(rawStages) {
  if (!rawStages.length) return "VC Firm";
  // Prefer specific specialized categories when present, else VC Firm
  const priority = [
    "post-ipo",
    "secondary market",
    "initial coin offering",
    "convertible note",
    "non equity assistance",
    "crowdfunding",
    "grant",
    "debt",
    "private equity",
    "late stage venture",
    "early stage venture",
    "venture",
    "seed",
  ];
  const lowered = rawStages.map((s) => s.toLowerCase());
  for (const key of priority) {
    if (lowered.includes(key)) return STAGE_TO_TYPE[key];
  }
  return STAGE_TO_TYPE[lowered[0]] || "VC Firm";
}

async function run() {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is missing in backend/.env");
  if (!fs.existsSync(DEFAULT_JSON_PATH)) {
    throw new Error(`Parsed JSON not found: ${DEFAULT_JSON_PATH}`);
  }

  const rows = JSON.parse(fs.readFileSync(DEFAULT_JSON_PATH, "utf8"));
  const ops = [];
  const seen = new Set();
  let skipped = 0;

  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const name = String(r.name || "").trim();
    if (!name || /startupscribe|10,000\+ investors|join today/i.test(name)) {
      skipped += 1;
      continue;
    }
    const key = name.toLowerCase();
    if (seen.has(key)) {
      skipped += 1;
      continue;
    }
    seen.add(key);

    const rawStages = String(r.investmentStage || "")
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);

    const rawUrl = normalizeUrl(r.url);
    const isLinkedinUrl = /linkedin\.com/i.test(rawUrl);
    const website = isLinkedinUrl ? "" : rawUrl;
    const linkedin = isLinkedinUrl ? rawUrl : "";
    const email = String(r.email || "").trim().toLowerCase();
    const validEmail = email.includes("@") ? email : "";
    const address = String(r.address || "").trim();
    const foundedYear = String(r.foundedYear || "").trim();
    const investments = Math.max(0, Number(r.investments || 0));
    const portfolioOrgs = Math.max(0, Number(r.portfolioOrgs || 0));

    const type = pickPrimaryType(rawStages);
    const categories = Array.from(
      new Set(rawStages.map((s) => STAGE_TO_TYPE[s.toLowerCase()] || s)),
    );

    const metaParts = [];
    if (foundedYear) metaParts.push(`Founded: ${foundedYear}`);
    if (investments > 0) metaParts.push(`Investments: ${investments}`);
    if (portfolioOrgs > 0) metaParts.push(`Portfolio Orgs: ${portfolioOrgs}`);
    if (validEmail) metaParts.push(`Contact: ${validEmail}`);

    const thesis = rawStages.length
      ? `${type} focused on ${rawStages.join(", ")} investments.`
      : `${type} actively deploying capital into high-growth startups.`;
    const bio = [thesis, metaParts.join(" · ")].filter(Boolean).join("\n\n");

    const setFields = {
      type,
      categories,
      stages: rawStages.length ? rawStages : ["Venture"],
      focusLifecycleStages: inferLifecycleStages(rawStages),
      geographicPreferences: inferRegions(address),
      isGlobalPartner: true,
    };
    if (address) setFields.location = address;
    if (website) setFields.website = website;
    if (linkedin) setFields.linkedin = linkedin;
    if (validEmail) setFields.email = validEmail;
    if (investments > 0) setFields.dealsCompleted = investments;

    const onInsertFields = {
      name,
      bio,
      thesis,
      isVerified: false,
      industries: [],
      interests: categories.slice(0, 6),
    };

    ops.push({
      updateOne: {
        filter: { name },
        update: {
          $set: setFields,
          $setOnInsert: onInsertFields,
        },
        upsert: true,
      },
    });
  }

  console.log(`Prepared ${ops.length} unique 2025 VC records (skipped ${skipped} blank/promo/duplicate rows).`);
  await mongoose.connect(process.env.MONGO_URI);

  let upserted = 0;
  let modified = 0;
  let matched = 0;
  for (let i = 0; i < ops.length; i += 250) {
    const chunk = ops.slice(i, i + 250);
    const res = await Investor.bulkWrite(chunk, { ordered: false });
    upserted += res.upsertedCount || 0;
    modified += res.modifiedCount || 0;
    matched += res.matchedCount || 0;
  }

  const totalInvestors = await Investor.countDocuments({});
  const typeCounts = await Investor.aggregate([
    { $group: { _id: "$type", count: { $sum: 1 } } },
    { $sort: { count: -1 } },
  ]);

  console.log(
    `Done! Upserted (new): ${upserted} | Updated existing: ${modified} | Matched: ${matched} | Total investors in DB: ${totalInvestors}`,
  );
  console.log("Type breakdown in DB:", Object.fromEntries(typeCounts.map((t) => [t._id, t.count])));
}

run()
  .catch((err) => {
    console.error("Seed error:", err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
