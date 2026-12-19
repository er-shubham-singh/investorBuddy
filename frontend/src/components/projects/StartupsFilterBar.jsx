"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import TiltIcon from "@/components/ui/TiltIcon";
import { INDUSTRIES, LIFECYCLE_STAGES, STAGES } from "@/lib/config";

const SORT_OPTIONS = [
  { value: "featured", label: "Featured first" },
  { value: "newest", label: "Newest listed" },
  { value: "mostFunded", label: "Most capital raised" },
  { value: "mostRounds", label: "Most rounds raised" },
];

export default function StartupsFilterBar({ query = {}, facets = null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const [search, setSearch] = useState(query.search || "");
  const [originType, setOriginType] = useState(query.originType || "");
  const [lifecycleStage, setLifecycleStage] = useState(query.lifecycleStage || "");
  const [industry, setIndustry] = useState(query.industry || "");
  const [stage, setStage] = useState(query.stage || "");
  const [sort, setSort] = useState(query.sort || "featured");

  useEffect(() => {
    setSearch(query.search || "");
    setOriginType(query.originType || "");
    setLifecycleStage(query.lifecycleStage || "");
    setIndustry(query.industry || "");
    setStage(query.stage || "");
    setSort(query.sort || "featured");
  }, [query.search, query.originType, query.lifecycleStage, query.industry, query.stage, query.sort]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const activeFilters = [
    query.originType && {
      key: "originType",
      label: query.originType === "recoz" ? "Recoz Innovations" : "External Startups",
    },
    query.lifecycleStage && { key: "lifecycleStage", label: query.lifecycleStage },
    query.industry && { key: "industry", label: query.industry },
    query.stage && { key: "stage", label: query.stage },
    query.sort && query.sort !== "featured" && {
      key: "sort",
      label: SORT_OPTIONS.find((s) => s.value === query.sort)?.label || query.sort,
    },
  ].filter(Boolean);

  function pushQuery(nextValues) {
    const params = new URLSearchParams();
    Object.entries(nextValues).forEach(([k, v]) => {
      if (v && !(k === "sort" && v === "featured")) params.set(k, v);
    });
    const str = params.toString();
    router.push(str ? `/startups?${str}` : "/startups");
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    pushQuery({
      search: search.trim(),
      originType: query.originType || "",
      lifecycleStage: query.lifecycleStage || "",
      industry: query.industry || "",
      stage: query.stage || "",
      sort: query.sort || "featured",
    });
  }

  function handleCancel() {
    setOriginType(query.originType || "");
    setLifecycleStage(query.lifecycleStage || "");
    setIndustry(query.industry || "");
    setStage(query.stage || "");
    setSort(query.sort || "featured");
    setOpen(false);
  }

  function handleApply() {
    setOpen(false);
    pushQuery({
      search: search.trim(),
      originType,
      lifecycleStage,
      industry,
      stage,
      sort,
    });
  }

  function handleResetDraft() {
    setOriginType("");
    setLifecycleStage("");
    setIndustry("");
    setStage("");
    setSort("featured");
  }

  function removeAppliedFilter(key) {
    const current = {
      search: query.search || "",
      originType: query.originType || "",
      lifecycleStage: query.lifecycleStage || "",
      industry: query.industry || "",
      stage: query.stage || "",
      sort: query.sort || "featured",
    };
    current[key] = key === "sort" ? "featured" : "";
    pushQuery(current);
  }

  const originOptions = [
    { value: "", label: "All Startups", count: facets ? facets.recozCount + facets.externalCount : null },
    { value: "recoz", label: "Recoz Innovations", count: facets?.recozCount },
    { value: "external", label: "External Startups", count: facets?.externalCount },
  ];

  const lifecycleOptions = [
    { value: "", label: "All Stages" },
    ...LIFECYCLE_STAGES.map((s) => ({
      value: s.value,
      label: s.shortLabel,
      count:
        s.value === "MVP"
          ? facets?.mvpCount
          : s.value === "In-Market"
            ? facets?.inMarketCount
            : facets?.multiRoundCount,
    })),
  ];

  return (
    <div className="space-y-3">
      {/* Compact Search & Bottom-Sheet Filter Trigger */}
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
            placeholder="Search startups, sector, city..."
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

      {/* Active Filter Chips Row */}
      {activeFilters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {activeFilters.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => removeAppliedFilter(f.key)}
              className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
            >
              <span>{f.label}</span>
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

      {/* Bottom-to-Up Professional Filter Sheet */}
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
              className="vuronix-surface flex max-h-[88vh] w-full flex-col rounded-t-3xl border border-slate-200 bg-white shadow-2xl md:max-w-2xl md:rounded-3xl"
            >
              {/* Drag Handle & Sheet Header */}
              <div className="shrink-0 border-b border-slate-200 px-5 pb-4 pt-3">
                <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-300 md:hidden" />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <TiltIcon iconName="Filter" size={17} className="text-indigo-600" />
                    <h2 className="text-lg font-semibold text-slate-950">Filter Startups</h2>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleResetDraft}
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

              {/* Scrollable Filter Sections */}
              <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
                {/* 1. Startup Origin */}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Startup Origin
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {originOptions.map((opt) => {
                      const active = originType === opt.value;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => setOriginType(opt.value)}
                          className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                            active
                              ? "vuronix-gradient-btn border-transparent text-white"
                              : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300"
                          }`}
                        >
                          <span>{opt.label}</span>
                          {typeof opt.count === "number" && (
                            <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${active ? "bg-white/20 text-white" : "bg-slate-200/70 text-slate-600"}`}>
                              {opt.count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Lifecycle Stage */}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Lifecycle Stage
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {lifecycleOptions.map((opt) => {
                      const active = lifecycleStage === opt.value;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => setLifecycleStage(opt.value)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
                            active
                              ? "border-emerald-500 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-500"
                              : "border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300"
                          }`}
                        >
                          <span>{opt.label}</span>
                          {typeof opt.count === "number" && (
                            <span className="text-[10px] opacity-75">({opt.count})</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Industry */}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Industry
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setIndustry("")}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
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
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                          industry === ind
                            ? "border-indigo-500 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-500"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300"
                        }`}
                      >
                        {ind}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 4. Funding Round */}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Funding Round
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setStage("")}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                        stage === ""
                          ? "border-indigo-500 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-500"
                          : "border-slate-200 bg-slate-50 text-slate-700"
                      }`}
                    >
                      All rounds
                    </button>
                    {STAGES.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStage(st)}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                          stage === st
                            ? "border-indigo-500 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-500"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300"
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5. Sort By */}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Sort By
                  </p>
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    {SORT_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setSort(opt.value)}
                        className={`rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                          sort === opt.value
                            ? "border-indigo-500 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-500"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Sticky Bottom Cancel & Apply Footer */}
              <div className="grid shrink-0 grid-cols-2 gap-3 border-t border-slate-200 bg-slate-50/90 px-5 py-4">
                <button
                  type="button"
                  onClick={handleCancel}
                  className="h-12 rounded-full border border-slate-300 bg-white text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApply}
                  className="vuronix-gradient-btn h-12 rounded-full text-sm font-semibold text-white transition hover:brightness-105"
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
