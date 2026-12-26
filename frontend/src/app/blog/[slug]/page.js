import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, User } from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import { API_URL } from "@/lib/config";

export const dynamic = "force-dynamic";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.investorally.cv").replace(/\/+$/, "");

async function fetchArticle(slug) {
  try {
    const res = await fetch(`${API_URL}/cms/blog/${encodeURIComponent(slug)}`, { cache: "no-store" });
    if (!res.ok) return null;
    const payload = await res.json();
    return payload?.data?.item || null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const article = await fetchArticle(slug);
  if (!article) {
    return {
      title: "Article Not Found",
      robots: { index: false, follow: false },
    };
  }
  const title = article.metadata?.metaTitle || article.title;
  const description = article.metadata?.metaDescription || article.description;
  const canonical = `${SITE_URL}/blog/${article.slug}`;
  const publishedTime = article.publishAt || article.createdAt;
  const keywords = Array.isArray(article.metadata?.keywords)
    ? article.metadata.keywords
    : article.metadata?.focusKeyword
      ? [article.metadata.focusKeyword]
      : undefined;

  return {
    title,
    description,
    keywords,
    alternates: { canonical },
    openGraph: {
      type: "article",
      url: canonical,
      title,
      description,
      siteName: "Investor Ally",
      publishedTime,
      images: article.image ? [{ url: article.image, alt: article.title }] : [{ url: "/og-image.jpg" }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: article.image ? [article.image] : ["/og-image.jpg"],
    },
  };
}

function renderInlineLinks(text) {
  const parts = String(text || "").split(/(\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, i) => {
    const m = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (!m) return part;
    const label = m[1];
    const href = m[2];
    const isInternal = href.startsWith("/");
    if (isInternal) {
      return (
        <Link key={i} href={href} className="font-semibold text-[#124034] underline decoration-[#124034]/40 underline-offset-2 hover:text-[#0a2e24]">
          {label}
        </Link>
      );
    }
    return (
      <a key={i} href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#124034] underline">
        {label}
      </a>
    );
  });
}

function ArticleBody({ content }) {
  const blocks = String(content || "")
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <div className="space-y-5 text-[15px] leading-7 text-slate-700">
      {blocks.map((block, idx) => {
        if (block.startsWith("## ")) {
          return (
            <h2 key={idx} className="pt-3 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
              {block.slice(3)}
            </h2>
          );
        }
        if (block.startsWith("### ")) {
          return (
            <h3 key={idx} className="pt-2 text-lg font-bold text-slate-900">
              {block.slice(4)}
            </h3>
          );
        }
        const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
        if (lines.length > 0 && lines.every((l) => l.startsWith("- "))) {
          return (
            <ul key={idx} className="list-disc space-y-2 pl-6 text-slate-700">
              {lines.map((line, li) => (
                <li key={li}>{renderInlineLinks(line.slice(2))}</li>
              ))}
            </ul>
          );
        }
        return <p key={idx}>{renderInlineLinks(block)}</p>;
      })}
    </div>
  );
}

export default async function BlogDetailPage({ params }) {
  const { slug } = await params;
  const article = await fetchArticle(slug);
  if (!article) notFound();

  const publishedDate = article.publishAt
    ? new Date(article.publishAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    : article.metadata?.publishedDate || "2026";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.metadata?.metaDescription || article.description,
    image: article.image || `${SITE_URL}/og-image.jpg`,
    datePublished: article.publishAt || article.createdAt,
    dateModified: article.updatedAt || article.publishAt || article.createdAt,
    author: {
      "@type": "Person",
      name: article.metadata?.author || "Investor Ally Editorial",
    },
    publisher: {
      "@type": "Organization",
      name: "Investor Ally",
      url: SITE_URL,
      logo: { "@type": "ImageObject", url: `${SITE_URL}/IALogo.png` },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${SITE_URL}/blog/${article.slug}`,
    },
  };

  return (
    <main className="min-h-screen bg-[#fafafa]">
      <PublicNav />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <section className="mx-auto max-w-3xl px-5 py-10 md:px-8">
        <Link href="/blog" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d5744] hover:underline">
          <ArrowLeft size={14} /> Back to Blog &amp; Insights
        </Link>

        <article className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {article.image && (
            <img src={article.image} alt={article.title} className="aspect-video w-full rounded-none object-cover" />
          )}
          <div className="p-6 sm:p-10">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span className="rounded-full bg-[#eef3e8] px-3 py-1 font-semibold text-[#0a2e24]">
                {article.category || "Insights"}
              </span>
              <span className="inline-flex items-center gap-1">
                <User size={13} /> {article.metadata?.author || "Investor Ally Editorial"}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar size={13} /> {publishedDate}
              </span>
              {article.metadata?.readTime && <span>· {article.metadata.readTime}</span>}
            </div>

            <h1 className="mt-5 text-2xl font-bold leading-tight text-slate-950 sm:text-4xl">
              {article.title}
            </h1>
            <p className="mt-4 text-base font-medium leading-relaxed text-slate-600">
              {article.description}
            </p>

            <div className="mt-7 border-t border-slate-100 pt-7">
              <ArticleBody content={article.content || article.description} />
            </div>

            {/* Clean Internal Conversion CTA */}
            <div className="mt-10 rounded-xl border border-[#0a2e24]/15 bg-[#f0f3ee] p-6">
              <p className="text-xs font-bold uppercase tracking-wider text-[#1d5744]">Next Step</p>
              <h2 className="mt-1 text-lg font-bold text-[#0a2e24]">
                Ready to connect with verified investors or raise your round?
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Explore 2,480+ investors, list your startup, or learn fundraising step by step on Investor Ally.
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <Link href="/submit-startup" className="vuronix-gradient-btn inline-flex h-10 items-center rounded-lg px-5 text-xs font-bold text-white">
                  Submit Startup
                </Link>
                <Link href="/investors" className="inline-flex h-10 items-center rounded-lg border border-[#0a2e24] bg-white px-5 text-xs font-bold text-[#0a2e24]">
                  Browse Investors
                </Link>
                <Link href="/courses" className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-5 text-xs font-bold text-slate-700">
                  Explore Courses
                </Link>
              </div>
            </div>
          </div>
        </article>
      </section>
      <PublicFooter />
    </main>
  );
}
