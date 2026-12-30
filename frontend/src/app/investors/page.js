import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import TiltIcon from "@/components/ui/TiltIcon";
import InvestorOnboardModal from "@/components/investors/InvestorOnboardModal";
import InvestorsFilterBar from "@/components/investors/InvestorsFilterBar";
import InvestorCard from "@/components/investors/InvestorCard";
import { API_URL } from "@/lib/config";

async function getInvestors(searchParams) {
  const params = new URLSearchParams();
  if (searchParams.search) params.set("search", searchParams.search);
  if (searchParams.type) params.set("type", searchParams.type);
  if (searchParams.industry) params.set("industry", searchParams.industry);
  if (searchParams.lifecycleStage) params.set("lifecycleStage", searchParams.lifecycleStage);
  if (searchParams.region) params.set("region", searchParams.region);
  if (searchParams.contact) params.set("contact", searchParams.contact);
  const page = Math.max(Number(searchParams.page) || 1, 1);
  params.set("page", String(page));
  params.set("limit", "18");
  try {
    const r = await fetch(`${API_URL}/investors?${params}`, { cache: "no-store" });
    if (!r.ok) return { investors: [], pagination: { page: 1, limit: 18, total: 0, pages: 0 } };
    const data = (await r.json()).data || {};
    return {
      investors: data.investors || [],
      pagination: data.pagination || { page, limit: 18, total: 0, pages: 0 },
    };
  } catch {
    return { investors: [], pagination: { page: 1, limit: 18, total: 0, pages: 0 } };
  }
}

function buildPageHref(query, targetPage) {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.type) params.set("type", query.type);
  if (query.industry) params.set("industry", query.industry);
  if (query.lifecycleStage) params.set("lifecycleStage", query.lifecycleStage);
  if (query.region) params.set("region", query.region);
  if (query.contact) params.set("contact", query.contact);
  params.set("page", String(targetPage));
  return `/investors?${params.toString()}`;
}

export default async function InvestorsPage({ searchParams }) {
  const query = await searchParams;
  const { investors, pagination } = await getInvestors(query);
  const total = Number(pagination.total || 0);
  const page = Number(pagination.page || 1);
  const pages = Number(pagination.pages || 1);
  const startIdx = total > 0 ? (page - 1) * pagination.limit + 1 : 0;
  const endIdx = Math.min(page * pagination.limit, total);

  return (
    <main className="w-full min-w-0 overflow-x-clip">
      <PublicNav />
      <section className="section-indigo border-b border-slate-200">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-3 py-7 sm:px-5 sm:py-10 md:flex-row md:items-end md:px-8">
          <div>
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700">
              <TiltIcon iconName="Clock" size={15} className="text-slate-900" /> Global Investor Network
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
              Worldwide capital backing every stage
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              Angels, VC firms, family offices, corporate VCs, accelerators, and syndicates actively discovering and backing startups.
            </p>
          </div>
          <InvestorOnboardModal />
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl min-w-0 px-3 py-5 sm:px-5 sm:py-8 md:px-8">
        <InvestorsFilterBar query={query} />

        {total > 0 && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <p>
              Showing <strong className="text-slate-950">{startIdx}–{endIdx}</strong> of{" "}
              <strong className="text-slate-950">{total.toLocaleString("en-IN")}</strong> investors
            </p>
            {pages > 1 && (
              <p className="font-medium">
                Page {page} of {pages}
              </p>
            )}
          </div>
        )}

        {investors.length ? (
          <>
            <div className="mt-5 grid w-full grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2 lg:grid-cols-3">
              {investors.map((investor) => (
                <InvestorCard key={investor._id} investor={investor} />
              ))}
            </div>

            {pages > 1 && (
              <div className="mt-10 flex items-center justify-center gap-3">
                {page > 1 ? (
                  <Link
                    href={buildPageHref(query, page - 1)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:border-[#1d5744]"
                  >
                    <ArrowLeft size={14} /> Previous
                  </Link>
                ) : (
                  <span className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-4 text-xs font-semibold text-slate-400">
                    <ArrowLeft size={14} /> Previous
                  </span>
                )}

                <span className="text-xs font-semibold text-slate-600">
                  Page {page} of {pages}
                </span>

                {page < pages ? (
                  <Link
                    href={buildPageHref(query, page + 1)}
                    className="vuronix-gradient-btn inline-flex h-10 items-center gap-1.5 rounded-full px-5 text-xs font-semibold text-white"
                  >
                    Next <ArrowRight size={14} />
                  </Link>
                ) : (
                  <span className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-4 text-xs font-semibold text-slate-400">
                    Next <ArrowRight size={14} />
                  </span>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="mt-9 rounded-3xl border border-dashed border-slate-300 py-16 text-center">
            <p className="font-semibold text-slate-900">No matching global investors yet</p>
            <p className="mt-2 text-sm text-slate-500">
              Try another filter or register your investor thesis to appear in the global directory.
            </p>
          </div>
        )}
      </section>
      <PublicFooter />
    </main>
  );
}
