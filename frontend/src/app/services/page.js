"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Rocket } from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import { PageLoader } from "@/components/ui/Loader";
import { API_URL } from "@/lib/config";

export default function ServicesPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/cms/items/service`)
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => setItems(p?.data?.items || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="min-h-screen bg-slate-50">
      <PublicNav />
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-5 py-14 text-center md:px-8 md:py-20">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700">
            <Rocket size={13} /> Services &amp; Solutions
          </span>
          <h1 className="mx-auto mt-4 max-w-3xl text-3xl font-bold tracking-tight text-slate-950 sm:text-5xl">
            Everything startups &amp; investors need to connect confidently
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600 sm:text-base">
            Admin-verified project listings, structured ₹ INR bidding, real-time alerts, and dedicated workspaces.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-12 md:px-8">
        {loading ? (
          <PageLoader title="Loading Services" subtitle="Fetching offerings..." fullScreen={false} />
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {items.map((item) => (
              <article key={item._id} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-lg sm:p-7">
                {item.image && (
                  <img src={item.image} alt={item.title} className="mb-5 h-44 w-full rounded-2xl object-cover" />
                )}
                {item.category && (
                  <span className="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-indigo-700">
                    {item.category}
                  </span>
                )}
                <h2 className="mt-4 text-xl font-bold text-slate-950">{item.title}</h2>
                {item.subtitle && <p className="mt-0.5 text-xs font-semibold text-emerald-700">{item.subtitle}</p>}
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{item.description}</p>
                {Array.isArray(item.metadata?.features) && item.metadata.features.length > 0 && (
                  <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                    {item.metadata.features.map((feat) => (
                      <li key={feat} className="flex items-center gap-2 text-xs font-medium text-slate-700">
                        <Check size={14} className="text-emerald-600" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            ))}
          </div>
        )}

        <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:flex-row sm:items-center">
          <div>
            <h3 className="text-lg font-bold text-slate-950">Ready to showcase your startup?</h3>
            <p className="mt-1 text-sm text-slate-600">Explore transparent listing plans starting at ₹10,000.</p>
          </div>
          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
            <Link href="/pricing" className="vuronix-gradient-btn inline-flex h-11 items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold text-white">
              View Pricing <ArrowRight size={15} />
            </Link>
            <Link href="/contact" className="inline-flex h-11 items-center justify-center rounded-full border border-slate-300 px-6 text-sm font-semibold text-slate-800">
              Talk to Team
            </Link>
          </div>
        </div>
      </section>
      <PublicFooter />
    </main>
  );
}
