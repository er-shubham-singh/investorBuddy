"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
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

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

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
        <div className="relative flex flex-1 items-center">
          <span className="pointer-events-none pl-3 text-slate-400">
            <TiltIcon iconName="Search" size={16} />
          </span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search investors, theses, or cities..."
            className="h-10 w-full border-0 bg-transparent px-3 text-sm outline-none focus:ring-0"
          />
        </div>

        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-800 transition hover:border-indigo-400 sm:px-4 sm:text-sm"
        >
          <TiltIcon iconName="Filter" size={15} className="text-indigo-600" />
          <span>Filters</span>
          {activeFilters.length > 0 && (
            <span className="vuronix-gradient-btn flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold text-white">
              {activeFilters.length}
            </span>
          )}
        </button>

        <button
          type="submit"
          className="vuronix-gradient-btn hidden h-10 shrink-0 items-center rounded-xl px-5 text-sm font-semibold text-white sm:inline-flex"
        >
          Search
        </button>
      </form>

      {/* Quick Contact Mode Filter Pills (Mail / Chat / Both) */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Outreach:
        </span>
        {[
          ["", "All Contacts"],
          ["email", "Mail Available"],
          ["chat", "Chat Available"],
          ["both", "Both Mail & Chat"],
        ].map(([val, lbl]) => {
          const active = (query.contact || "") === val;
          return (
            <button
              key={lbl}
              type="button"
              onClick={() =>
                pushQuery({
                  search: query.search || "",
                  type: query.type || "",
                  industry: query.industry || "",
                  lifecycleStage: query.lifecycleStage || "",
                  contact: val,
                })
              }
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                active
                  ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-[#1d5744]"
              }`}
            >
              {lbl}
            </button>
          );
        })}
      </div>

      {/* Quick Investor Type Category Bar */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => pushQuery({ search: query.search || "", type: "", industry: query.industry || "", lifecycleStage: query.lifecycleStage || "" })}
          className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
            !query.type
              ? "border-slate-950 bg-slate-950 text-white"
              : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300"
          }`}
        >
          All Investor Types
        </button>
        {INVESTOR_TYPE_GROUPS.map((grp) => {
          const groupVal = grp.types.join(",");
          const active = query.type === groupVal;
          return (
            <button
              key={grp.group}
              type="button"
              onClick={() =>
                pushQuery({
                  search: query.search || "",
                  type: active ? "" : groupVal,
                  industry: query.industry || "",
                  lifecycleStage: query.lifecycleStage || "",
                })
              }
              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                  : "border-slate-200 bg-white text-slate-600 hover:border-emerald-300"
              }`}
            >
              {grp.group}
            </button>
          );
        })}
      </div>

      {activeFilters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {activeFilters.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => removeFilter(f.key)}
              className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700"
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
            className="text-xs font-semibold text-slate-500 hover:text-indigo-600"
          >
            Clear all
          </button>
        </div>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={handleCancel}
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm md:items-center md:p-4"
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="vuronix-surface flex max-h-[85vh] w-full flex-col rounded-t-3xl border border-slate-200 bg-white shadow-2xl md:max-w-xl md:rounded-3xl"
            >
              <div className="shrink-0 border-b border-slate-200 px-5 pb-4 pt-3">
                <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-300 md:hidden" />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <TiltIcon iconName="Filter" size={17} className="text-indigo-600" />
                    <h2 className="text-lg font-semibold text-slate-950">Filter Global Investors</h2>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setType("");
                        setIndustry("");
                        setLifecycleStage("");
                        setContact("");
                      }}
                      className="text-xs font-semibold text-indigo-600 hover:underline"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={handleCancel}
                      aria-label="Close filter sheet"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500"
                    >
                      <TiltIcon iconName="X" size={15} />
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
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
              </div>

              <div className="grid shrink-0 grid-cols-2 gap-3 border-t border-slate-200 bg-slate-50/90 px-5 py-4">
                <button
                  type="button"
                  onClick={handleCancel}
                  className="h-12 rounded-full border border-slate-300 bg-white text-sm font-semibold text-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApply}
                  className="vuronix-gradient-btn h-12 rounded-full text-sm font-semibold text-white"
                >
                  Apply Filters
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
