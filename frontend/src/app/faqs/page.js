"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, HelpCircle, Search } from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import { PageLoader } from "@/components/ui/Loader";
import { API_URL } from "@/lib/config";

export default function FaqsPage() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [openId, setOpenId] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/cms/items/faq`)
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => {
        const list = p?.data?.items || [];
        setItems(list);
        if (list[0]?._id) setOpenId(list[0]._id);
      })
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
        <div className="mx-auto max-w-4xl px-5 py-14 text-center md:px-8 md:py-20">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700">
            <HelpCircle size={13} /> Help Center &amp; FAQs
          </span>
          <h1 className="mx-auto mt-4 max-w-2xl text-3xl font-bold tracking-tight text-slate-950 sm:text-5xl">
            Frequently asked questions
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm text-slate-600 sm:text-base">
            Quick answers covering startup listings, ₹ INR bidding, pricing, verification, and account access.
          </p>
          <div className="relative mx-auto mt-7 max-w-md">
            <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search questions..."
              className="h-12 w-full rounded-full border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm outline-none focus:border-indigo-400 focus:bg-white"
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 py-10 md:px-8">
        <div className="mb-6 flex gap-1.5 overflow-x-auto pb-1">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                category === cat
                  ? "bg-slate-950 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-indigo-300"
              }`}
            >
              {cat === "all" ? "All Topics" : cat}
            </button>
          ))}
        </div>

        {loading ? (
          <PageLoader title="Loading FAQs" subtitle="Fetching answers..." fullScreen={false} />
        ) : filtered.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
            No matching questions found.
          </p>
        ) : (
          <div className="space-y-3">
            {filtered.map((item) => {
              const isOpen = openId === item._id;
              return (
                <div key={item._id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                  <button
                    type="button"
                    onClick={() => setOpenId(isOpen ? null : item._id)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                  >
                    <div>
                      {item.category && (
                        <span className="mb-1 inline-block text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                          {item.category}
                        </span>
                      )}
                      <p className="text-sm font-bold text-slate-950">{item.title}</p>
                    </div>
                    <ChevronDown size={18} className={`shrink-0 text-slate-400 transition-transform ${isOpen ? "rotate-180 text-indigo-600" : ""}`} />
                  </button>
                  {isOpen && (
                    <p className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-600">
                      {item.description}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-10 rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <p className="text-sm font-bold text-slate-950">Still have a question?</p>
          <p className="mt-1 text-xs text-slate-500">Reach out to our team directly and we&apos;ll help you out.</p>
          <Link href="/contact" className="vuronix-gradient-btn mt-4 inline-flex h-10 items-center rounded-full px-5 text-xs font-semibold text-white">
            Contact Support →
          </Link>
        </div>
      </section>
      <PublicFooter />
    </main>
  );
}
