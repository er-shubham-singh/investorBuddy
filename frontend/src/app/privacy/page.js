"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import { PageLoader } from "@/components/ui/Loader";
import { API_URL } from "@/lib/config";

export default function PrivacyPage() {
  const [content, setContent] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/cms/pages/privacy`)
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => setContent(p?.data?.content || null))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="min-h-screen bg-slate-50">
      <PublicNav />
      <section className="mx-auto max-w-3xl px-5 py-14 md:px-8">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Link href="/privacy" className="rounded-full bg-slate-950 px-3.5 py-1.5 font-semibold text-white">
            Privacy Policy
          </Link>
          <Link href="/terms" className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 font-semibold text-slate-700 hover:border-indigo-300">
            Terms of Service
          </Link>
        </div>

        {loading ? (
          <PageLoader title="Loading Privacy Policy" subtitle="Fetching legal information..." fullScreen={false} />
        ) : (
          <article className="mt-6 rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-10">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <ShieldCheck size={20} />
              </span>
              <div>
                <h1 className="text-2xl font-bold text-slate-950 sm:text-3xl">
                  {content?.title || "Privacy Policy"}
                </h1>
                <p className="text-xs text-slate-500">
                  Last updated: {content?.lastUpdated || "December 2026"}
                </p>
              </div>
            </div>

            <div className="mt-8 space-y-6">
              {(content?.sections || []).map((sec, idx) => (
                <div key={idx} className="border-t border-slate-100 pt-5 first:border-t-0 first:pt-0">
                  <h2 className="text-base font-bold text-slate-950">{sec.heading}</h2>
                  <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-600">{sec.body}</p>
                </div>
              ))}
            </div>
          </article>
        )}
      </section>
      <PublicFooter />
    </main>
  );
}
