"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Sparkles } from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import { PageLoader } from "@/components/ui/Loader";
import { API_URL } from "@/lib/config";

export default function PartnersPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/cms/items/partner`)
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
            <Sparkles size={13} /> Clients &amp; Strategic Partners
          </span>
          <h1 className="mx-auto mt-4 max-w-3xl text-3xl font-bold tracking-tight text-slate-950 sm:text-5xl">
            Trusted by networks, incubators &amp; ecosystem allies
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600 sm:text-base">
            We collaborate with angel collectives, technology providers, and accelerators powering the startup ecosystem.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-12 md:px-8">
        {loading ? (
          <PageLoader title="Loading Partners" subtitle="Fetching alliances..." fullScreen={false} />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {items.map((partner) => (
              <article key={partner._id} className="flex flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-lg">
                <div className="flex h-14 items-center">
                  {partner.image ? (
                    <img src={partner.image} alt={partner.title} className="max-h-12 max-w-full object-contain" />
                  ) : (
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-50 to-emerald-50 text-lg font-extrabold text-indigo-700 ring-1 ring-slate-200">
                      {partner.title?.charAt(0)}
                    </span>
                  )}
                </div>
                <span className="mt-4 inline-flex w-fit rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">
                  {partner.category || "Partner"}
                </span>
                <h2 className="mt-2.5 text-base font-bold text-slate-950">{partner.title}</h2>
                <p className="mt-1.5 flex-1 text-xs leading-relaxed text-slate-600">{partner.description}</p>
                {partner.linkUrl && (
                  <a
                    href={/^https?:\/\//i.test(partner.linkUrl) ? partner.linkUrl : `https://${partner.linkUrl}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    Visit Website <ArrowUpRight size={12} />
                  </a>
                )}
              </article>
            ))}
          </div>
        )}

        <div className="mt-12 rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h3 className="text-xl font-bold text-slate-950">Interested in partnering with Investor Ally?</h3>
          <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
            Let&apos;s explore cohort partnerships, investor networks, or strategic collaborations.
          </p>
          <Link href="/contact" className="vuronix-gradient-btn mt-5 inline-flex h-11 items-center rounded-full px-6 text-sm font-semibold text-white">
            Become a Partner →
          </Link>
        </div>
      </section>
      <PublicFooter />
    </main>
  );
}
