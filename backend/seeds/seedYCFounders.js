const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const mongoose = require("mongoose");
const Founder = require("../models/Founder");

const DEFAULT_CSV_PATH =
  process.argv[2] ||
  "C:/Users/F F/.gemini/antigravity/brain/bc7a5dfb-4b51-408b-9b67-447bd4c56436/scratch/yc_founders_2024.csv";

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

async function run() {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is missing in backend/.env");
  if (!fs.existsSync(DEFAULT_CSV_PATH)) {
    throw new Error(`CSV file not found: ${DEFAULT_CSV_PATH}`);
  }

  const rows = parseCsv(fs.readFileSync(DEFAULT_CSV_PATH, "utf8"));
  const ops = [];
  const seen = new Set();
  let skipped = 0;
  let withEmail = 0;

  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const firstName = String(r[0] || "").trim();
    const lastName = String(r[1] || "").trim();
    const name = `${firstName} ${lastName}`.trim();
    if (!name || /startupscribe|10,000\+|join today/i.test(name)) {
      skipped += 1;
      continue;
    }

    const jobTitle = String(r[3] || "").trim() || "Founder";
    const description = String(r[4] || "").trim();
    const rawEmail = String(r[5] || "").trim().toLowerCase();
    const email = rawEmail.includes("@") ? rawEmail : "";
    const company = String(r[6] || "").trim();
    const industry = String(r[7] || "").trim();

    const dedupeKey = `${name.toLowerCase()}|${company.toLowerCase()}`;
    if (seen.has(dedupeKey)) {
      skipped += 1;
      continue;
    }
    seen.add(dedupeKey);
    if (email) withEmail += 1;

    ops.push({
      updateOne: {
        filter: { name, company },
        update: {
          $set: {
            firstName,
            lastName,
            jobTitle,
            description: description || (company ? `${jobTitle} at ${company}` : jobTitle),
            email,
            industry,
            source: "YC Founders 2024",
            badge: "YC Alumni",
            isVerified: true,
            status: "published",
          },
          $setOnInsert: { name, company },
        },
        upsert: true,
      },
    });
  }

  console.log(`Prepared ${ops.length} unique YC Founder records (with emails: ${withEmail}, skipped: ${skipped}).`);
  await mongoose.connect(process.env.MONGO_URI);

  const res = await Founder.bulkWrite(ops, { ordered: false });
  const total = await Founder.countDocuments({});
  console.log(
    `Done! Upserted (new): ${res.upsertedCount || 0} | Updated: ${res.modifiedCount || 0} | Total founders in DB: ${total}`,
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
