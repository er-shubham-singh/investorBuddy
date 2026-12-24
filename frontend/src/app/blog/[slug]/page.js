"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Calendar, FileText, User } from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import { PageLoader } from "@/components/ui/Loader";
import { API_URL } from "@/lib/config";

export default function BlogDetailPage() {
  const params = useParams();
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/cms/blog/${params.slug}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => setArticle(p?.data?.item || null))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [params.slug]);

  return (
    <main className="min-h-screen bg-slate-50">
      <PublicNav />
      <section className="mx-auto max-w-3xl px-5 py-12 md:px-8">
        <Link href="/blog" className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline">
          <ArrowLeft size={14} /> Back to Blog &amp; Insights
        </Link>

        {loading ? (
          <PageLoader title="Loading Article" subtitle="Fetching full post..." fullScreen={false} />
        ) : !article ? (
          <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-12 text-center">
            <FileText size={28} className="mx-auto text-slate-300" />
            <h1 className="mt-3 text-xl font-bold text-slate-950">Article not found</h1>
            <Link href="/blog" className="mt-5 inline-flex rounded-full bg-slate-950 px-5 py-2.5 text-xs font-semibold text-white">
              Browse All Articles
            </Link>
          </div>
        ) : (
          <article className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            {article.image && (
              <img src={article.image} alt={article.title} className="h-64 w-full object-cover sm:h-80" />
            )}
            <div className="p-6 sm:p-10">
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span className="rounded-full bg-indigo-50 px-3 py-1 font-semibold text-indigo-700">
                  {article.category || "Insights"}
                </span>
                <span className="inline-flex items-center gap-1">
                  <User size={13} /> {article.metadata?.author || "Investor Ally Team"}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar size={13} /> {article.metadata?.publishedDate || "2026"}
                </span>
                {article.metadata?.readTime && <span>· {article.metadata.readTime}</span>}
              </div>

              <h1 className="mt-5 text-2xl font-bold leading-tight text-slate-950 sm:text-4xl">
                {article.title}
              </h1>
              <p className="mt-4 text-base font-medium leading-relaxed text-slate-600">
                {article.description}
              </p>

              <div className="mt-7 space-y-4 border-t border-slate-100 pt-7 text-sm leading-7 text-slate-700 whitespace-pre-line">
                {article.content || article.description}
              </div>
            </div>
          </article>
        )}
      </section>
      <PublicFooter />
    </main>
  );
}
