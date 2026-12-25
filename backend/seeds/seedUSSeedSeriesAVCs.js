const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const mongoose = require("mongoose");
const Investor = require("../models/Investor");

const DEFAULT_CSV_PATH =
  process.argv[2] ||
  "C:/Users/F F/.gemini/antigravity/brain/bc7a5dfb-4b51-408b-9b67-447bd4c56436/scratch/seed_series_a_us_vcs.csv";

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
  const unseenTypes = new Set();
  let skipped = 0;
  let withEmails = 0;

  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const contactName = String(r[0] || "").trim();
    const rawEmail = String(r[1] || "").trim().toLowerCase();
    const email = rawEmail.includes("@") ? rawEmail : "";
    const website = normalizeUrl(r[2]);
    const companyName = String(r[3] || "").trim();
    const rawFocus = String(r[4] || "").trim();
    const year = String(r[5] || "").trim();
    const description = String(r[6] || "").trim();
    const rawStage = String(r[7] || "").trim();
    const rawType = String(r[8] || "").trim().toLowerCase();
    const linkedin = normalizeUrl(r[9]);
    const location = String(r[10] || "").trim().replace(/,([^ ])/g, ", $1");
    const exits = Number(String(r[11] || "").replace(/[^\d]/g, "")) || 0;
    const investments = Number(String(r[12] || "").replace(/[^\d]/g, "")) || 0;
    const rawPortfolio = String(r[13] || "").replace(/"/g, "").trim();
    const twitter = normalizeUrl(r[14]);

    if (!companyName && !contactName) {
      skipped += 1;
      continue;
    }
    if (/startupscribe|10,000\+ investors|join today/i.test(`${contactName} ${companyName}`)) {
      skipped += 1;
      continue;
    }

    const name = companyName || contactName;
    const key = name.toLowerCase();
    if (seen.has(key)) {
      skipped += 1;
      continue;
    }
    seen.add(key);

    if (rawType && !TYPE_MAP[rawType]) unseenTypes.add(rawType);
    const type = TYPE_MAP[rawType] || "VC Firm";

    const industries = Array.from(
      new Set(rawFocus.split(",").map((x) => x.trim()).filter(Boolean)),
    ).slice(0, 12);

    const stages = Array.from(
      new Set(rawStage.split(",").map((x) => x.trim()).filter(Boolean)),
    );

    const portfolio = Array.from(
      new Set(rawPortfolio.split(",").map((x) => x.trim()).filter(Boolean)),
    ).slice(0, 25);

    const metaParts = [];
    if (contactName && companyName) metaParts.push(`Key Contact: ${contactName}`);
    if (email) {
      metaParts.push(`Email: ${email}`);
      withEmails += 1;
    }
    if (/^\d{4}$/.test(year)) metaParts.push(`Founded: ${year}`);
    if (investments > 0) metaParts.push(`Investments: ${investments}`);
    if (exits > 0) metaParts.push(`Exits: ${exits}`);
    if (twitter) metaParts.push(`Twitter: ${twitter}`);

    const bio = [description, metaParts.join(" · ")].filter(Boolean).join("\n\n");
    const thesis =
      description ||
      `${type} focused on ${stages.join(", ") || "Seed & Series A"}${industries.length ? ` across ${industries.slice(0, 4).join(", ")}` : ""}.`;

    const setFields = {
      type,
      bio,
      thesis,
      stages: stages.length ? stages : ["Pre-Seed", "Seed", "Series A"],
      focusLifecycleStages: inferLifecycleStages(stages),
      geographicPreferences: ["North America"],
      isGlobalPartner: true,
    };
    if (website) setFields.website = website;
    if (linkedin) setFields.linkedin = linkedin;
    if (email) setFields.email = email;
    if (location) setFields.location = location;
    if (industries.length) {
      setFields.industries = industries;
      setFields.interests = industries.slice(0, 8);
    }
    if (portfolio.length) setFields.portfolio = portfolio;
    if (investments > 0) setFields.dealsCompleted = investments;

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

  console.log(
    `Prepared ${ops.length} unique US VC records (emails: ${withEmails}, skipped: ${skipped}, unseenTypes: ${JSON.stringify([...unseenTypes])}).`,
  );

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
