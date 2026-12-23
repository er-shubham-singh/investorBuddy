"use client";

import { formatFullCurrency } from "@/lib/format";

const CURRENCY_FIELDS = new Set(["fundingRequired", "fundingRaised", "valuation", "minBidAmount"]);

function renderValue(field, value, isNew) {
  if (value === undefined || value === null || value === "" || value === "(Empty)" || value === "(None)") {
    return <span className="italic text-slate-400">(Empty)</span>;
  }

  if (field === "coverImage") {
    const str = String(value);
    if (str.startsWith("http") || str.startsWith("data:image/")) {
      return (
        <img
          src={str}
          alt={isNew ? "New thumbnail" : "Previous thumbnail"}
          className="mt-1 h-16 w-24 rounded-lg border border-slate-200 object-cover"
        />
      );
    }
    return <span className="text-xs">{str}</span>;
  }

  if (CURRENCY_FIELDS.has(field) && !Number.isNaN(Number(value))) {
    return <span>{formatFullCurrency(Number(value))}</span>;
  }

  if (field === "website" || field === "pitchDeckUrl") {
    const href = /^https?:\/\//i.test(String(value)) ? String(value) : `https://${value}`;
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="break-all underline decoration-dotted hover:opacity-80"
      >
        {String(value)}
      </a>
    );
  }

  return <span className="whitespace-pre-line break-words">{String(value)}</span>;
}

export default function ProjectChangesDiff({ changes = [], submittedAt, compact = false }) {
  if (!Array.isArray(changes) || changes.length === 0) {
    return (
      <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/50 px-3.5 py-2.5 text-xs text-indigo-800">
        Project owner submitted updates for Admin re-approval. Open <strong>Edit</strong> to inspect full project details before approving.
      </div>
    );
  }

  const formattedDate = submittedAt
    ? new Date(submittedAt).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  return (
    <div className="overflow-hidden rounded-2xl border border-indigo-200 bg-indigo-50/35">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 bg-indigo-50/80 px-4 py-2">
        <p className="text-xs font-semibold text-indigo-900">
          Updated Fields ({changes.length}) — Before → After
        </p>
        {formattedDate && (
          <span className="text-[11px] font-medium text-indigo-600">Updated {formattedDate}</span>
        )}
      </div>

      <div className={`divide-y divide-indigo-100/80 ${compact ? "max-h-60 overflow-y-auto" : ""}`}>
        {changes.map((item, idx) => (
          <div
            key={`${item.field}-${idx}`}
            className="grid gap-2 px-4 py-2.5 text-xs sm:grid-cols-[150px_1fr_1fr] sm:items-start"
          >
            <p className="font-semibold text-slate-800">{item.label || item.field}</p>

            <div className="rounded-lg border border-red-200/70 bg-red-50/60 px-2.5 py-1.5 text-red-900/80">
              <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wider text-red-600">
                Previous
              </span>
              <div className="line-through decoration-red-400/70">
                {renderValue(item.field, item.oldValue, false)}
              </div>
            </div>

            <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/80 px-2.5 py-1.5 text-emerald-950">
              <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                New Value
              </span>
              <div className="font-medium">
                {renderValue(item.field, item.newValue, true)}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
