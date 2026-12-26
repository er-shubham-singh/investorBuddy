"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, FileText, Search } from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import FilterDrawer, { FilterTriggerButton } from "@/components/ui/FilterDrawer";
import { PageLoader } from "@/components/ui/Loader";
import { API_URL } from "@/lib/config";

export default function BlogPage() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftCategory, setDraftCategory] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/cms/items/blog`)
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => setItems(p?.data?.items || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(
    () => ["all", ...Array.from(new Set(items.map((i) => i.category).filter(Boolean)))],
    [items],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      return `${item.title} ${item.description} ${item.category}`.toLowerCase().includes(q);
    });
  }, [items, search, category]);

  return (
    <main className="min-h-screen bg-slate-50">
      <PublicNav />
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-5 py-14 text-center md:px-8 md:py-20">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700">
            <FileText size={13} /> Blog &amp; Insights
          </span>
          <h1 className="mx-auto mt-4 max-w-3xl text-3xl font-bold tracking-tight text-slate-950 sm:text-5xl">
            Insights for ambitious startups &amp; smart investors
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600 sm:text-base">
            Guides on fundraising, ₹ INR bidding strategies, market updates, and Investor Ally announcements.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-10 md:px-8">
        <div className="mb-8 space-y-3">
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
            <div className="relative flex flex-1 items-center">
              <Search size={14} className="pointer-events-none absolute left-3 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search articles..."
                className="h-10 w-full border-0 bg-transparent pl-9 pr-3 text-sm outline-none focus:ring-0"
              />
            </div>
            <FilterTriggerButton
              count={category !== "all" ? 1 : 0}
              onClick={() => {
                setDraftCategory(category);
                setFilterOpen(true);
              }}
            />
          </div>

          {category !== "all" && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCategory("all")}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#1d5744]/30 bg-[#eef3e8] px-3 py-1 text-xs font-semibold capitalize text-[#0a2e24]"
              >
                <span>{category}</span>
                <span className="opacity-70">×</span>
              </button>
            </div>
          )}
        </div>

        <FilterDrawer
          open={filterOpen}
          onClose={() => setFilterOpen(false)}
          title="Filter Articles"
          subtitle="Browse insights by topic"
          onReset={() => {
            setDraftCategory("all");
            setCategory("all");
            setFilterOpen(false);
          }}
          onApply={() => {
            setCategory(draftCategory);
            setFilterOpen(false);
          }}
          resetLabel="Reset All"
        >
          <div>
            <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Topic / Category
            </p>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setDraftCategory(cat)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                    draftCategory === cat
                      ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#1d5744]"
                  }`}
                >
                  {cat === "all" ? "All Articles" : cat}
                </button>
              ))}
            </div>
          </div>
        </FilterDrawer>

        {loading ? (
          <PageLoader title="Loading Articles" subtitle="Fetching insights..." fullScreen={false} />
        ) : filtered.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-slate-300 bg-white p-14 text-center text-sm text-slate-500">
            No articles match your search.
          </p>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => (
              <Link
                key={item._id}
                href={`/blog/${item.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:border-indigo-300 hover:shadow-xl"
              >
                {item.image ? (
                  <img src={item.image} alt={item.title} className="h-48 w-full rounded-none object-cover" />
                ) : (
                  <div className="flex h-48 w-full items-center justify-center rounded-none bg-gradient-to-br from-slate-950 via-indigo-950 to-emerald-950 text-emerald-300">
                    <FileText size={30} />
                  </div>
                )}
                <div className="flex flex-1 flex-col p-6">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-semibold text-indigo-700">
                      {item.category || "Insights"}
                    </span>
                    <span className="text-slate-400">{item.metadata?.readTime || "4 min read"}</span>
                  </div>
                  <h2 className="mt-3 text-base font-bold leading-snug text-slate-950 group-hover:text-indigo-700">
                    {item.title}
                  </h2>
                  <p className="mt-2 flex-1 text-xs leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                    <span className="text-slate-500">{item.metadata?.author || "Investor Ally Team"}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-indigo-600">
                      Read <ArrowRight size={12} />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
      <PublicFooter />
    </main>
  );
}
