const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const mongoose = require("mongoose");
const Investor = require("../models/Investor");

// Default CSV path can be overridden with: node backend/seeds/seedVCsFromSheet.js /path/to/file.csv
const DEFAULT_CSV_PATH =
  process.argv[2] ||
  "C:/Users/F F/.gemini/antigravity/brain/bc7a5dfb-4b51-408b-9b67-447bd4c56436/scratch/all_vcs_part1.csv";

const TYPE_MAP = {
  "venture fund": "VC Firm",
  "vc firm": "VC Firm",
  "micro vc": "Micro VC",
  accelerator: "Accelerator / Incubator",
  incubator: "Accelerator / Incubator",
  "corporate vc": "Corporate VC (CVC)",
  "corporate investor": "Corporate Investor",
  "angel network": "Angel Network",
  "angel investor": "Angel Investor",
  "family office": "Family Office",
  "growth equity": "Growth Equity",
  "private equity": "Private Equity (PE)",
  "venture debt": "Venture Debt",
  syndicate: "Syndicate",
};

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.replace(/\r$/, ""));
    rows.push(row);
  }
  return rows;
}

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
  if (/(india|bangalore|bengaluru|mumbai|delhi|gurgaon|gurugram|noida|hyderabad|pune|chennai|kolkata|ahmedabad|jaipur)/.test(loc)) {
    regions.add("India");
  }
  if (/(usa|united states|california|san francisco|palo alto|menlo park|los angeles|new york|nyc|boston|massachusetts|texas|austin|dallas|houston|seattle|washington|chicago|illinois|atlanta|georgia|miami|florida|colorado|denver|ohio|cleveland|minneapolis|minnesota|connecticut|greenwich|silicon valley|mountain view|san jose|redwood|berkeley|canada|toronto|vancouver)/.test(loc)) {
    regions.add("North America");
  }
  if (/(london|uk|united kingdom|germany|berlin|hamburg|munich|france|paris|switzerland|zurich|geneva|netherlands|amsterdam|sweden|stockholm|spain|madrid|barcelona|italy|milan|ireland|dublin|europe|denmark|copenhagen|finland|helsinki|norway|oslo|belgium|austria|vienna|poland|luxembourg)/.test(loc)) {
    regions.add("Europe");
  }
  if (/(singapore|japan|tokyo|china|beijing|shanghai|shenzhen|hong kong|korea|seoul|indonesia|jakarta|vietnam|thailand|bangkok|malaysia|philippines|taiwan|australia|sydney|melbourne|asia)/.test(loc)) {
    regions.add("Asia-Pacific");
  }
  if (/(israel|tel aviv|dubai|uae|saudi|riyadh|abu dhabi|middle east|mena|cairo|egypt|nigeria|lagos|kenya|nairobi|south africa)/.test(loc)) {
    regions.add("Middle East & Africa");
  }
  if (/(brazil|sao paulo|mexico|argentina|colombia|chile|latin america)/.test(loc)) {
    regions.add("Latin America");
  }
  if (regions.size === 0) regions.add("Global");
  return Array.from(regions);
}

function inferLifecycleStages(stages) {
  const out = new Set();
  for (const s of stages) {
    const low = s.toLowerCase();
    if (low.includes("pre-seed") || low === "seed" || low.includes("angel")) out.add("MVP");
    else if (low.includes("series a") || low.includes("series b")) out.add("In-Market");
    else if (low.includes("series c") || low.includes("series d") || low.includes("growth") || low.includes("late")) {
      out.add("Multi-Round Funded");
    }
  }
  if (out.size === 0) return ["MVP", "In-Market"];
  return Array.from(out);
}

async function run() {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is missing in backend/.env");
  if (!fs.existsSync(DEFAULT_CSV_PATH)) {
    throw new Error(`CSV file not found: ${DEFAULT_CSV_PATH}`);
  }

  const raw = fs.readFileSync(DEFAULT_CSV_PATH, "utf8");
  const rows = parseCsv(raw);
  if (rows.length < 2) throw new Error("CSV appears empty.");

  const ops = [];
  const seen = new Set();
  let skipped = 0;

  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const contactName = String(r[0] || "").trim();
    const website = normalizeUrl(r[1]);
    const companyName = String(r[2] || "").trim();
    const foundingYear = String(r[4] || "").trim();
    const rawFocus = String(r[5] || "").trim();
    const rawStage = String(r[6] || "").trim();
    const rawType = String(r[7] || "").trim().toLowerCase();
    const linkedin = normalizeUrl(r[8]);
    const location = String(r[9] || "").trim().replace(/,([^ ])/g, ", $1");
    const exits = Number(String(r[10] || "").replace(/[^\d]/g, "")) || 0;
    const investments = Number(String(r[11] || "").replace(/[^\d]/g, "")) || 0;
    const rawPortfolio = String(r[12] || "").trim();
    const twitter = normalizeUrl(r[13]);
    const description = String(r[14] || "").trim();

    if (!companyName && !contactName) {
      skipped += 1;
      continue;
    }
    if (/startupscribe|10,000\+ investors|join today/i.test(`${contactName} ${companyName}`)) {
      skipped += 1;
      continue;
    }

    const name = companyName || contactName;
    const dedupeKey = name.toLowerCase();
    if (seen.has(dedupeKey)) {
      skipped += 1;
      continue;
    }
    seen.add(dedupeKey);

    const industries = Array.from(
      new Set(
        rawFocus
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
      ),
    ).slice(0, 12);

    const stages = Array.from(
      new Set(
        rawStage
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
      ),
    );

    const portfolio = Array.from(
      new Set(
        rawPortfolio
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
      ),
    ).slice(0, 25);

    const metaParts = [];
    if (contactName && companyName) metaParts.push(`Key Contact: ${contactName}`);
    if (foundingYear && /^\d{4}$/.test(foundingYear)) metaParts.push(`Founded: ${foundingYear}`);
    if (investments > 0) metaParts.push(`Investments: ${investments}`);
    if (exits > 0) metaParts.push(`Exits: ${exits}`);
    if (twitter) metaParts.push(`Twitter: ${twitter}`);

    const bio = [description, metaParts.join(" · ")].filter(Boolean).join("\n\n");
    const thesis =
      description ||
      `${TYPE_MAP[rawType] || "VC Firm"} investing in ${stages.join(", ") || "multiple stages"}${industries.length ? ` across ${industries.slice(0, 4).join(", ")}` : ""}.`;

    const doc = {
      name,
      type: TYPE_MAP[rawType] || "VC Firm",
      bio,
      thesis,
      website,
      linkedin,
      location,
      industries,
      interests: industries.slice(0, 8),
      stages,
      focusLifecycleStages: inferLifecycleStages(stages),
      geographicPreferences: inferRegions(location),
      portfolio,
      dealsCompleted: investments,
      isGlobalPartner: true,
    };

    ops.push({
      updateOne: {
        filter: { name: doc.name },
        update: {
          $set: doc,
          $setOnInsert: { isVerified: false },
        },
        upsert: true,
      },
    });
  }

  console.log(`Prepared ${ops.length} unique VC records (skipped ${skipped} blank/promo/duplicate rows).`);
  await mongoose.connect(process.env.MONGO_URI);

  // Bulk upsert in chunks of 250 for reliability & speed
  let upserted = 0;
  let modified = 0;
  let matched = 0;
  for (let i = 0; i < ops.length; i += 250) {
    const chunk = ops.slice(i, i + 250);
    const result = await Investor.bulkWrite(chunk, { ordered: false });
    upserted += result.upsertedCount || 0;
    modified += result.modifiedCount || 0;
    matched += result.matchedCount || 0;
  }

  const totalInvestors = await Investor.countDocuments({});
  console.log(
    `Done! Upserted (new): ${upserted} | Updated existing: ${modified} | Matched: ${matched} | Total investors in DB: ${totalInvestors}`,
  );
}

run()
  .catch((err) => {
    console.error("Seed error:", err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
