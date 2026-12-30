"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import FilterDrawer, { FilterTriggerButton } from "@/components/ui/FilterDrawer";
import TiltIcon from "@/components/ui/TiltIcon";
import { INDUSTRIES, INVESTOR_TYPE_GROUPS, LIFECYCLE_STAGES } from "@/lib/config";

export default function InvestorsFilterBar({ query = {} }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const [search, setSearch] = useState(query.search || "");
  const [type, setType] = useState(query.type || "");
  const [industry, setIndustry] = useState(query.industry || "");
  const [lifecycleStage, setLifecycleStage] = useState(query.lifecycleStage || "");
  const [contact, setContact] = useState(query.contact || "");

  useEffect(() => {
    setSearch(query.search || "");
    setType(query.type || "");
    setIndustry(query.industry || "");
    setLifecycleStage(query.lifecycleStage || "");
    setContact(query.contact || "");
  }, [query.search, query.type, query.industry, query.lifecycleStage, query.contact]);

  const contactLabelMap = {
    email: "Has Email",
    chat: "Has Chat",
    both: "Mail & Chat",
  };

  const activeFilters = [
    query.type && { key: "type", label: query.type },
    query.industry && { key: "industry", label: query.industry },
    query.lifecycleStage && { key: "lifecycleStage", label: query.lifecycleStage },
    query.contact && { key: "contact", label: contactLabelMap[query.contact] || query.contact },
  ].filter(Boolean);

  function pushQuery(nextValues) {
    const params = new URLSearchParams();
    Object.entries(nextValues).forEach(([k, v]) => {
      if (v) params.set(k, v);
    });
    const str = params.toString();
    router.push(str ? `/investors?${str}` : "/investors");
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    pushQuery({
      search: search.trim(),
      type: query.type || "",
      industry: query.industry || "",
      lifecycleStage: query.lifecycleStage || "",
      contact: query.contact || "",
    });
  }

  function handleCancel() {
    setType(query.type || "");
    setIndustry(query.industry || "");
    setLifecycleStage(query.lifecycleStage || "");
    setContact(query.contact || "");
    setOpen(false);
  }

  function handleApply() {
    setOpen(false);
    pushQuery({
      search: search.trim(),
      type,
      industry,
      lifecycleStage,
      contact,
    });
  }

  function removeFilter(key) {
    const next = {
      search: query.search || "",
      type: query.type || "",
      industry: query.industry || "",
      lifecycleStage: query.lifecycleStage || "",
      contact: query.contact || "",
    };
    next[key] = "";
    pushQuery(next);
  }

  return (
    <div className="space-y-3">
      <form
        onSubmit={handleSearchSubmit}
        className="vuronix-surface flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm"
      >
        <div className="relative flex min-w-0 flex-1 items-center">
          <span className="pointer-events-none shrink-0 pl-3 text-slate-400">
            <TiltIcon iconName="Search" size={16} />
          </span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search investors, theses, or cities..."
            className="h-10 min-w-0 w-full border-0 bg-transparent px-2.5 text-sm outline-none focus:ring-0"
          />
        </div>

        <FilterTriggerButton
          count={activeFilters.length}
          onClick={() => setOpen(true)}
        />

        <button
          type="submit"
          className="vuronix-gradient-btn hidden h-10 shrink-0 items-center rounded-xl px-5 text-sm font-semibold text-white sm:inline-flex"
        >
          Search
        </button>
      </form>

      {activeFilters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {activeFilters.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => removeFilter(f.key)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#1d5744]/30 bg-[#eef3e8] px-3 py-1 text-xs font-semibold text-[#0a2e24]"
            >
              <span>
                {f.key === "type" && f.label.includes(",")
                  ? INVESTOR_TYPE_GROUPS.find((g) => g.types.join(",") === f.label)?.group || "Multiple Types"
                  : f.label}
              </span>
              <span className="text-xs leading-none opacity-75">×</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => pushQuery({ search: query.search || "" })}
            className="text-xs font-semibold text-slate-500 hover:text-[#0a2e24]"
          >
            Clear all
          </button>
        </div>
      )}

      <FilterDrawer
        open={open}
        onClose={handleCancel}
        title="Filter Global Investors"
        subtitle="Narrow by outreach, type, stage & sector"
        onReset={() => {
          setType("");
          setIndustry("");
          setLifecycleStage("");
          setContact("");
        }}
        onApply={handleApply}
        resetLabel="Reset"
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Contact / Outreach Availability</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {[
              ["", "All Contacts"],
              ["email", "Mail Available"],
              ["chat", "Chat Available"],
              ["both", "Both Mail & Chat"],
            ].map(([val, lbl]) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setContact(val)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                  contact === val
                    ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Investor Type (All Categories)</p>
          <div className="mt-2.5">
            <button
              type="button"
              onClick={() => setType("")}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                type === ""
                  ? "vuronix-gradient-btn border-transparent text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700"
              }`}
            >
              All investor types
            </button>
          </div>
          <div className="mt-3 space-y-3">
            {INVESTOR_TYPE_GROUPS.map((grp) => (
              <div key={grp.group}>
                <p className="mb-1.5 text-[11px] font-bold text-slate-500">{grp.group}</p>
                <div className="flex flex-wrap gap-1.5">
                  {grp.types.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setType(t)}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                        type === t
                          ? "vuronix-gradient-btn border-transparent text-white"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Target Lifecycle Stage</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setLifecycleStage("")}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                lifecycleStage === ""
                  ? "border-emerald-500 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-500"
                  : "border-slate-200 bg-slate-50 text-slate-700"
              }`}
            >
              All stages
            </button>
            {LIFECYCLE_STAGES.map((l) => (
              <button
                key={l.value}
                type="button"
                onClick={() => setLifecycleStage(l.value)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                  lifecycleStage === l.value
                    ? "border-emerald-500 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-500"
                    : "border-slate-200 bg-slate-50 text-slate-700"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Sector Focus</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setIndustry("")}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                industry === ""
                  ? "border-indigo-500 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-500"
                  : "border-slate-200 bg-slate-50 text-slate-700"
              }`}
            >
              All industries
            </button>
            {INDUSTRIES.map((ind) => (
              <button
                key={ind}
                type="button"
                onClick={() => setIndustry(ind)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                  industry === ind
                    ? "border-indigo-500 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-500"
                    : "border-slate-200 bg-slate-50 text-slate-700"
                }`}
              >
                {ind}
              </button>
            ))}
          </div>
        </div>
      </FilterDrawer>
    </div>
  );
}
