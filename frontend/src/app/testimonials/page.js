"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MessageSquareQuote, Star } from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import { PageLoader } from "@/components/ui/Loader";
import { API_URL } from "@/lib/config";

export default function TestimonialsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/cms/items/testimonial`)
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
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-700">
            <MessageSquareQuote size={13} /> Testimonials &amp; Reviews
          </span>
          <h1 className="mx-auto mt-4 max-w-3xl text-3xl font-bold tracking-tight text-slate-950 sm:text-5xl">
            Stories from startups &amp; investors using Investor Ally
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600 sm:text-base">
            Real feedback on verified listings, structured ₹ INR bidding, and transparent deal rooms.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-12 md:px-8">
        {loading ? (
          <PageLoader title="Loading Reviews" subtitle="Fetching testimonials..." fullScreen={false} />
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const rating = Math.min(5, Math.max(1, Number(item.metadata?.rating || 5)));
              return (
                <article key={item._id} className="flex flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex items-center gap-1 text-amber-400">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        size={15}
                        fill={i < rating ? "currentColor" : "none"}
                        className={i < rating ? "text-amber-400" : "text-slate-200"}
                      />
                    ))}
                  </div>
                  <p className="mt-4 flex-1 text-sm leading-relaxed text-slate-700">
                    &ldquo;{item.description}&rdquo;
                  </p>
                  <div className="mt-5 flex items-center gap-3 border-t border-slate-100 pt-4">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-indigo-600 to-emerald-500 text-xs font-bold text-white">
                      {item.image ? (
                        <img src={item.image} alt={item.title} className="h-full w-full object-cover" />
                      ) : (
                        item.title?.charAt(0)
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-950">{item.title}</p>
                      <p className="truncate text-xs text-slate-500">{item.subtitle || item.category}</p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <div className="mt-12 text-center">
          <Link href="/register" className="vuronix-gradient-btn inline-flex h-11 items-center rounded-full px-7 text-sm font-semibold text-white">
            Join Investor Ally Today →
          </Link>
        </div>
      </section>
      <PublicFooter />
    </main>
  );
}
