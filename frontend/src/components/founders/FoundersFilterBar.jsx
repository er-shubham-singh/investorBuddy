"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import FilterDrawer, { FilterTriggerButton } from "@/components/ui/FilterDrawer";

const ROLE_OPTIONS = ["", "Founder", "CEO", "CTO", "COO", "CPO", "Owner"];
const CONTACT_OPTIONS = [
  ["", "All Contacts"],
  ["email", "Mail Available"],
  ["chat", "Chat Available"],
  ["both", "Both Mail & Chat"],
];

export default function FoundersFilterBar({
  query = {},
  industries = [],
  badges = [],
  tabs = [],
  tabCounts = {},
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const [search, setSearch] = useState(query.search || "");
  const [draftTab, setDraftTab] = useState(query.tab || "all");
  const [draftRole, setDraftRole] = useState(query.role || "");
  const [draftIndustry, setDraftIndustry] = useState(query.industry || "");
  const [draftBadge, setDraftBadge] = useState(query.badge || "");
  const [draftContact, setDraftContact] = useState(query.contact || "");

  useEffect(() => {
    setSearch(query.search || "");
    setDraftTab(query.tab || "all");
    setDraftRole(query.role || "");
    setDraftIndustry(query.industry || "");
    setDraftBadge(query.badge || "");
    setDraftContact(query.contact || "");
  }, [query.search, query.tab, query.role, query.industry, query.badge, query.contact]);

  const activeTabObj = tabs.find((t) => t.id === (query.tab || "all"));
  const contactLabel = CONTACT_OPTIONS.find(([v]) => v === (query.contact || ""))?.[1];
  const activeFilters = [
    query.tab && query.tab !== "all" && activeTabObj && { key: "tab", label: activeTabObj.label, mobileOnly: true },
    query.badge && { key: "badge", label: query.badge },
    query.role && { key: "role", label: query.role },
    query.industry && { key: "industry", label: query.industry },
    query.contact && { key: "contact", label: contactLabel || query.contact },
  ].filter(Boolean);

  function pushQuery(next, tabOverride) {
    const nextTab = tabOverride !== undefined ? tabOverride : query.tab || "all";
    const params = new URLSearchParams();
    if (nextTab && nextTab !== "all") params.set("tab", nextTab);
    Object.entries(next).forEach(([k, v]) => {
      if (v && k !== "tab") params.set(k, v);
    });
    const qs = params.toString();
    router.push(qs ? `/founders?${qs}` : "/founders");
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    pushQuery({
      search: search.trim(),
      role: query.role || "",
      industry: query.industry || "",
      badge: query.badge || "",
      contact: query.contact || "",
    });
  }

  function openDrawer() {
    setDraftTab(query.tab || "all");
    setDraftRole(query.role || "");
    setDraftIndustry(query.industry || "");
    setDraftBadge(query.badge || "");
    setDraftContact(query.contact || "");
    setOpen(true);
  }

  function applyFilters() {
    setOpen(false);
    const tabChanged = draftTab !== (query.tab || "all");
    pushQuery(
      {
        search: search.trim(),
        role: draftRole,
        industry: draftIndustry,
        badge: tabChanged && draftTab === "yc" ? "" : draftBadge,
        contact: draftContact,
      },
      draftTab,
    );
  }

  function resetAll() {
    setDraftTab("all");
    setDraftRole("");
    setDraftIndustry("");
    setDraftBadge("");
    setDraftContact("");
    setOpen(false);
    pushQuery({ search: search.trim() }, "all");
  }

  function removeOne(key) {
    if (key === "tab") {
      pushQuery(
        {
          search: query.search || "",
          role: query.role || "",
          industry: query.industry || "",
          badge: query.badge || "",
          contact: query.contact || "",
        },
        "all",
      );
      return;
    }
    pushQuery({
      search: query.search || "",
      role: key === "role" ? "" : query.role || "",
      industry: key === "industry" ? "" : query.industry || "",
      badge: key === "badge" ? "" : query.badge || "",
      contact: key === "contact" ? "" : query.contact || "",
    });
  }

  return (
    <div className="space-y-3">
      <form
        onSubmit={handleSearchSubmit}
        className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs"
      >
        <div className="relative flex flex-1 items-center">
          <Search size={15} className="pointer-events-none absolute left-3 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search founder, agency, company, or industry..."
            className="h-10 w-full border-0 bg-transparent pl-9 pr-3 text-sm outline-none focus:ring-0"
          />
        </div>

        <FilterTriggerButton
          count={activeFilters.length}
          onClick={openDrawer}
        />

        <button
          type="submit"
          className={`vuronix-gradient-btn h-10 shrink-0 items-center rounded-xl px-4 text-xs font-semibold text-white sm:px-5 ${
            search.trim() ? "inline-flex" : "hidden sm:inline-flex"
          }`}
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
              onClick={() => removeOne(f.key)}
              className={`inline-flex items-center gap-1.5 rounded-full border border-[#1d5744]/30 bg-[#eef3e8] px-3 py-1 text-xs font-semibold text-[#0a2e24] ${
                f.mobileOnly ? "md:hidden" : ""
              }`}
            >
              <span>{f.label}</span>
              <span className="opacity-70">×</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => pushQuery({ search: query.search || "" }, "all")}
            className="text-xs font-semibold text-slate-500 hover:text-[#0a2e24]"
          >
            Clear all
          </button>
        </div>
      )}

      <FilterDrawer
        open={open}
        onClose={() => setOpen(false)}
        title="Filter Founders & Agencies"
        subtitle="Narrow by cohort, category, role, industry & outreach"
        onReset={resetAll}
        onApply={applyFilters}
        resetLabel="Reset All"
      >
        {tabs.length > 0 && (
          <div className="md:hidden">
            <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Founder Cohort
            </p>
            <div className="flex flex-wrap gap-2">
              {tabs.map((t) => {
                const active = draftTab === t.id;
                const cnt = Number(tabCounts[t.id] || 0);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDraftTab(t.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#1d5744]"
                    }`}
                  >
                    <span>{t.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        active ? "bg-white/20 text-white" : "bg-white text-slate-600"
                      }`}
                    >
                      {cnt.toLocaleString("en-IN")}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {badges.length > 0 && (
          <div>
            <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Category
            </p>
            <div className="flex flex-wrap gap-2">
              {["", ...badges].map((b) => (
                <button
                  key={b || "all"}
                  type="button"
                  onClick={() => setDraftBadge(b)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    draftBadge === b
                      ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#1d5744]"
                  }`}
                >
                  {b || "All Categories"}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Outreach Availability
          </p>
          <div className="flex flex-wrap gap-2">
            {CONTACT_OPTIONS.map(([val, lbl]) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setDraftContact(val)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  draftContact === val
                    ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#1d5744]"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Role / Title
          </p>
          <div className="flex flex-wrap gap-2">
            {ROLE_OPTIONS.map((r) => (
              <button
                key={r || "all"}
                type="button"
                onClick={() => setDraftRole(r)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  draftRole === r
                    ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#1d5744]"
                }`}
              >
                {r || "All Roles"}
              </button>
            ))}
          </div>
        </div>

        {industries.length > 0 && (
          <div>
            <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Industry
            </p>
            <select
              value={draftIndustry}
              onChange={(e) => setDraftIndustry(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 outline-none focus:border-[#1d5744]"
            >
              <option value="">All Industries</option>
              {industries.map((ind) => (
                <option key={ind} value={ind}>
                  {ind}
                </option>
              ))}
            </select>
          </div>
        )}
      </FilterDrawer>
    </div>
  );
}
