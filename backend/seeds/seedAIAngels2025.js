const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const mongoose = require("mongoose");
const Investor = require("../models/Investor");

const DEFAULT_CSV_PATH =
  process.argv[2] ||
  "C:/Users/F F/.gemini/antigravity/brain/bc7a5dfb-4b51-408b-9b67-447bd4c56436/scratch/ai_angel_investors_2025.csv";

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

function cleanDescription(raw) {
  return String(raw || "")
    // Strip markdown links like [Quora](/organization/quora) -> Quora
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    // Remove wiki footnote numbers like [1]
    .replace(/\[\d+\]/g, "")
    // Collapse mojibake smart quotes cleanly
    .replace(/Ã¢â‚¬Å“|Ã¢â‚¬Â\x9d|Ã¢â‚¬Â/g, '"')
    .replace(/Ã¢â‚¬â„¢/g, "'")
    .replace(/\s+/g, " ")
    .trim();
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

async function run() {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is missing in backend/.env");
  if (!fs.existsSync(DEFAULT_CSV_PATH)) {
    throw new Error(`CSV file not found: ${DEFAULT_CSV_PATH}`);
  }

  const rows = parseCsv(fs.readFileSync(DEFAULT_CSV_PATH, "utf8"));
  const ops = [];
  const seen = new Set();
  let skipped = 0;

  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const fn = String(r[0] || "").trim();
    const ln = String(r[1] || "").trim();
    const name = `${fn} ${ln}`.replace(/\s+/g, " ").trim();
    if (!name || /startupscribe|10,000\+|join today|top 620/i.test(name)) {
      skipped += 1;
      continue;
    }

    const key = name.toLowerCase();
    if (seen.has(key)) {
      skipped += 1;
      continue;
    }
    seen.add(key);

    const jobTitle = String(r[2] || "").trim();
    const rawDesc = cleanDescription(r[3]);
    const company = String(r[4] || "").trim();
    const socialUrl = normalizeUrl(r[5]);
    const linkedin = /linkedin\.com/i.test(socialUrl) ? socialUrl : "";
    const website = socialUrl && !linkedin ? socialUrl : "";

    const roleLine = [jobTitle, company && `at ${company}`].filter(Boolean).join(" ");
    const thesis =
      rawDesc ||
      (roleLine ? `${name} — ${roleLine}. Active AI angel investor.` : `${name} — Active AI angel investor.`);

    const bio = [roleLine ? `Role: ${roleLine}` : "", rawDesc].filter(Boolean).join("\n\n");

    const setFields = {
      type: "Angel Investor",
      categories: ["AI Angel Investor", "Angel Investor"],
      industries: ["AI & Data", "AI & Machine Learning"],
      interests: ["AI Angel", "Angel Investing", ...(company ? [company] : [])],
      stages: ["Pre-Seed", "Seed", "Angel"],
      focusLifecycleStages: ["MVP", "In-Market"],
      geographicPreferences: ["Global"],
      isGlobalPartner: true,
      thesis,
      bio,
    };
    if (linkedin) setFields.linkedin = linkedin;
    if (website) setFields.website = website;
    if (company) setFields.portfolio = [company];

    ops.push({
      updateOne: {
        filter: { name },
        update: {
          $set: setFields,
          $setOnInsert: { name, isVerified: false },
        },
        upsert: true,
      },
    });
  }

  console.log(`Prepared ${ops.length} unique AI Angel Investor records (skipped ${skipped} blank/promo/duplicate rows).`);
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
  const totalAngels = await Investor.countDocuments({ type: "Angel Investor" });
  console.log(
    `Done! Upserted (new): ${upserted} | Updated: ${modified} | Matched: ${matched} | Angel Investors: ${totalAngels} | Total investors in DB: ${totalInvestors}`,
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
