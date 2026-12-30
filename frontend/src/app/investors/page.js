import Link from "next/link";
import { ArrowLeft, ArrowRight, ExternalLink, Globe } from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import TiltIcon from "@/components/ui/TiltIcon";
import TiltCard3D from "@/components/ui/TiltCard3D";
import InvestorOnboardModal from "@/components/investors/InvestorOnboardModal";
import InvestorsFilterBar from "@/components/investors/InvestorsFilterBar";
import CreditOutreachButtons from "@/components/credits/CreditOutreachButtons";
import ProfileDetailTrigger from "@/components/directory/ProfileDetailTrigger";
import { API_URL } from "@/lib/config";
import { formatCurrency } from "@/lib/format";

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
    <main className="w-full min-w-0 overflow-x-hidden">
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
            <div className="mt-5 grid w-full grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
              {investors.map((investor) => (
                <TiltCard3D
                  key={investor._id}
                  as="article"
                  intensity={8}
                  lift={-6}
                  className="flex w-full min-w-0 flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-emerald-300 hover:shadow-xl hover:shadow-emerald-950/10 sm:p-6"
                >
                  <div className="card-3d-depth min-w-0">
                    <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                      <div className="icon-3d-orb flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-base font-bold text-emerald-400 sm:h-14 sm:w-14 sm:text-lg">
                        {investor.name?.charAt(0)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <ProfileDetailTrigger
                            name={investor.name}
                            subtitle={investor.type}
                            photo={investor.photo || investor.companyLogo}
                            isVerified={Boolean(investor.isVerified)}
                            kind="investor"
                            profile={{ ...investor, recipientType: "investor", recipientId: investor._id }}
                            className="text-sm text-slate-950"
                          />
                          {investor.isVerified && <TiltIcon iconName="BadgeCheck" size={16} className="shrink-0 text-emerald-600" />}
                        </div>
                        <p className="text-xs font-medium text-slate-500">{investor.type}</p>
                      </div>
                    </div>

                    {investor.thesis && (
                      <p className="mt-4 line-clamp-3 break-words text-sm leading-6 text-slate-600">{investor.thesis}</p>
                    )}

                    {investor.focusLifecycleStages?.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {investor.focusLifecycleStages.map((st) => (
                          <span key={st} className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                            {st}
                          </span>
                        ))}
                        {investor.dealsCompleted > 0 && (
                          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                            {investor.dealsCompleted} deals
                          </span>
                        )}
                      </div>
                    )}

                    <div className="mt-4 min-w-0 rounded-2xl bg-slate-50 p-3 text-xs">
                      <div className="flex flex-wrap justify-between gap-1 text-slate-600">
                        <span>Ticket Range</span>
                        <strong className="text-slate-950">
                          {investor.ticketSize?.min || investor.ticketSize?.max
                            ? `${formatCurrency(investor.ticketSize.min || 0)} – ${formatCurrency(investor.ticketSize.max || 0)}`
                            : "Flexible"}
                        </strong>
                      </div>
                      {investor.industries?.length > 0 && (
                        <p className="mt-1.5 line-clamp-2 break-words text-slate-500">
                          Sectors: <span className="text-slate-800">{investor.industries.slice(0, 5).join(" · ")}</span>
                        </p>
                      )}
                      {investor.portfolio?.length > 0 && (
                        <p className="mt-1 line-clamp-1 break-words text-slate-500">
                          Portfolio: <span className="text-slate-800">{investor.portfolio.slice(0, 3).join(", ")}</span>
                          {investor.portfolio.length > 3 && ` +${investor.portfolio.length - 3}`}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="card-3d-depth-sm mt-4 flex min-w-0 flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 text-xs text-slate-500 sm:mt-5 sm:pt-4">
                    <span className="inline-flex min-w-0 items-center gap-1 truncate">
                      <TiltIcon iconName="MapPin" size={13} className="shrink-0" />
                      <span className="truncate">{investor.location || "Global"}</span>
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <CreditOutreachButtons
                        recipientType="investor"
                        recipientId={investor._id}
                        recipientName={investor.name}
                        hasEmail={Boolean(investor.hasEmail ?? investor.email)}
                        canChat={Boolean(investor.canChat)}
                      />
                      {investor.website && (
                        <a
                          href={investor.website}
                          target="_blank"
                          rel="noreferrer"
                          title="Visit website"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-emerald-400 hover:text-emerald-700"
                        >
                          <Globe size={13} />
                        </a>
                      )}
                      {investor.linkedin && (
                        <a
                          href={investor.linkedin}
                          target="_blank"
                          rel="noreferrer"
                          title="Open LinkedIn"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-emerald-400 hover:text-emerald-700"
                        >
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                  </div>
                </TiltCard3D>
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
