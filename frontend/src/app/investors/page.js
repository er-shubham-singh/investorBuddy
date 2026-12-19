import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import TiltIcon from "@/components/ui/TiltIcon";
import TiltCard3D from "@/components/ui/TiltCard3D";
import InvestorOnboardModal from "@/components/investors/InvestorOnboardModal";
import InvestorsFilterBar from "@/components/investors/InvestorsFilterBar";
import { API_URL } from "@/lib/config";
import { formatCurrency } from "@/lib/format";

async function getInvestors(searchParams) {
  const params = new URLSearchParams();
  if (searchParams.search) params.set("search", searchParams.search);
  if (searchParams.type) params.set("type", searchParams.type);
  if (searchParams.industry) params.set("industry", searchParams.industry);
  if (searchParams.lifecycleStage) params.set("lifecycleStage", searchParams.lifecycleStage);
  try {
    const r = await fetch(`${API_URL}/investors?${params}`, { cache: "no-store" });
    if (!r.ok) return [];
    return (await r.json()).data?.investors || [];
  } catch {
    return [];
  }
}

export default async function InvestorsPage({ searchParams }) {
  const query = await searchParams;
  const investors = await getInvestors(query);

  return (
    <main>
      <PublicNav />
      <section className="section-indigo border-b border-slate-200">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-5 px-5 py-10 md:flex-row md:items-end md:px-8">
          <div>
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700">
              <TiltIcon iconName="Clock" size={15} className="text-slate-900" /> Global Investor Network
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
              Worldwide capital backing every stage
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              Angels, VC firms, family offices, and global syndicates actively exploring Recoz Innovations ventures and independent startups.
            </p>
          </div>
          <InvestorOnboardModal />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-8 md:px-8">
        <InvestorsFilterBar query={query} />

        {investors.length ? (
          <div className="mt-7 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {investors.map((investor) => (
              <TiltCard3D
                key={investor._id}
                as="article"
                intensity={8}
                lift={-6}
                className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-sm hover:border-emerald-300 hover:shadow-xl hover:shadow-emerald-950/10"
              >
                <div className="card-3d-depth">
                  <div className="flex items-center gap-4">
                    <div className="icon-3d-orb flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-lg font-bold text-emerald-400">
                      {investor.name?.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate font-semibold text-slate-950">{investor.name}</p>
                        {investor.isVerified && <TiltIcon iconName="BadgeCheck" size={16} className="shrink-0 text-emerald-600" />}
                      </div>
                      <p className="text-xs font-medium text-slate-500">{investor.type}</p>
                    </div>
                  </div>

                  {investor.thesis && (
                    <p className="mt-4 line-clamp-3 text-sm leading-6 text-slate-600">{investor.thesis}</p>
                  )}

                  {investor.focusLifecycleStages?.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {investor.focusLifecycleStages.map((st) => (
                        <span key={st} className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                          {st}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-4 rounded-2xl bg-slate-50 p-3 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Ticket Range</span>
                      <strong className="text-slate-950">
                        {investor.ticketSize?.min || investor.ticketSize?.max
                          ? `${formatCurrency(investor.ticketSize.min || 0)} – ${formatCurrency(investor.ticketSize.max || 0)}`
                          : "Flexible"}
                      </strong>
                    </div>
                    {investor.industries?.length > 0 && (
                      <p className="mt-1.5 text-slate-500">
                        Sectors: <span className="text-slate-800">{investor.industries.join(" · ")}</span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="card-3d-depth-sm mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <TiltIcon iconName="MapPin" size={13} /> {investor.location || "Global"}
                  </span>
                  {investor.geographicPreferences?.length > 0 && (
                    <span className="truncate pl-2 font-medium text-slate-600">
                      {investor.geographicPreferences.slice(0, 2).join(", ")}
                    </span>
                  )}
                </div>
              </TiltCard3D>
            ))}
          </div>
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
