import { notFound } from "next/navigation";
import Link from "next/link";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import TiltIcon from "@/components/ui/TiltIcon";
import TiltCard3D from "@/components/ui/TiltCard3D";
import ExpressInterestModal from "@/components/projects/ExpressInterestModal";
import { API_URL } from "@/lib/config";
import { formatCurrency, formatFullCurrency, getFundingPercent, getLifecycleBadgeStyle } from "@/lib/format";

async function getProject(slug) {
  try {
    const response = await fetch(`${API_URL}/projects/${slug}`, { cache: "no-store" });
    if (!response.ok) return null;
    const payload = await response.json();
    return payload.data?.project;
  } catch {
    return null;
  }
}

export default async function ProjectDetail({ params }) {
  const { slug } = await params;
  const project = await getProject(slug);
  if (!project) notFound();

  const pct = getFundingPercent(project.fundingRaised, project.fundingRequired);
  const isRecoz = project.originType === "recoz";
  const traction = project.traction || {};
  const rounds = project.fundingRounds || [];

  const tractionItems = [
    ["Monthly Revenue", traction.monthlyRevenue, "CircleDollarSign"],
    ["Active Users / Clients", traction.activeUsers, "Users"],
    ["Growth Rate", traction.growthRateMoM, "TrendingUp"],
    ["Key Milestone", traction.keyMilestone, "Award"],
  ].filter(([, val]) => Boolean(val));

  return (
    <main>
      <PublicNav />
      <div className="border-b border-slate-200 bg-slate-50/70">
        <div className="mx-auto max-w-7xl px-5 py-10 md:px-8">
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
            <Link href="/startups" className="hover:text-slate-900">Startups</Link>
            <span>/</span>
            <span className="text-slate-800">{project.name}</span>
          </div>

          <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="icon-3d-orb flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl text-2xl font-bold text-emerald-400">
                {project.name?.charAt(0)}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-3xl font-semibold text-slate-950 md:text-4xl">{project.name}</h1>
                  {project.isVerified && <TiltIcon iconName="BadgeCheck" className="text-emerald-600" />}
                  {isRecoz ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-950 px-3 py-1 text-xs font-semibold text-emerald-300">
                      <TiltIcon iconName="Sparkles" size={12} /> Recoz Innovations
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700">
                      <TiltIcon iconName="Globe2" size={12} /> External Startup
                    </span>
                  )}
                  <span className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold ${getLifecycleBadgeStyle(project.lifecycleStage)}`}>
                    <TiltIcon iconName="Clock" size={12} /> {project.lifecycleStage || "MVP"}
                  </span>
                </div>
                <p className="mt-2 text-base text-slate-600">{project.tagline || project.shortDescription}</p>
                <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-medium text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <TiltIcon iconName="MapPin" size={14} /> {project.location || "Global"}
                  </span>
                  <span>{project.industry || "Technology"}</span>
                  {project.foundedYear && <span>Founded {project.foundedYear}</span>}
                  {project.cohortName && <span className="text-emerald-700">{project.cohortName}</span>}
                </div>
              </div>
            </div>
          </div>

          {/* 3D Traction Strip */}
          {tractionItems.length > 0 && (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {tractionItems.map(([label, val, iconName]) => (
                <TiltCard3D key={label} intensity={7} lift={-4} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="card-3d-depth flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-slate-500">{label}</p>
                      <p className="mt-1 text-base font-semibold text-slate-950">{val}</p>
                    </div>
                    <TiltIcon iconName={iconName} variant="glass" size={16} className="h-9 w-9 shrink-0 text-emerald-700" />
                  </div>
                </TiltCard3D>
              ))}
            </div>
          )}
        </div>
      </div>

      <section className="mx-auto grid max-w-7xl gap-8 px-5 py-12 md:px-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-10">
          {/* Funding Rounds Timeline */}
          {(rounds.length > 0 || (project.roundsRaisedCount || 0) > 0) && (
            <TiltCard3D intensity={4} lift={-3} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="card-3d-depth flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    <TiltIcon iconName="Clock" size={13} /> Capital History
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-slate-950">
                    Prior Funding Rounds ({project.roundsRaisedCount || rounds.length})
                  </h2>
                </div>
                <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                  {formatCurrency(project.fundingRaised)} Raised to Date
                </span>
              </div>
              {rounds.length > 0 ? (
                <div className="card-3d-depth-sm mt-5 space-y-4">
                  {rounds.map((round, index) => (
                    <div
                      key={`${round.roundName}-${index}`}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-950 text-[11px] font-bold text-emerald-300">
                            {index + 1}
                          </span>
                          <p className="font-semibold text-slate-950">{round.roundName || round.stage}</p>
                          {round.date && <span className="text-xs text-slate-500">· {round.date}</span>}
                        </div>
                        {round.leadInvestors?.length > 0 && (
                          <p className="mt-1 text-xs text-slate-600">
                            Backed by: <strong className="text-slate-800">{round.leadInvestors.join(", ")}</strong>
                          </p>
                        )}
                        {round.notes && <p className="mt-1 text-xs text-slate-500">{round.notes}</p>}
                      </div>
                      <div className="text-left sm:text-right">
                        <p className="text-base font-semibold text-emerald-700">
                          {formatFullCurrency(round.amountRaised)}
                        </p>
                        {round.valuation > 0 && (
                          <p className="text-xs text-slate-500">at {formatCurrency(round.valuation)} val.</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-slate-600">
                  This startup has completed {project.roundsRaisedCount} prior funding round(s).
                </p>
              )}
            </TiltCard3D>
          )}

          {[
            ["Executive Summary", project.fullDescription || project.shortDescription],
            ["Problem Statement", project.problemStatement],
            ["Proposed Solution", project.proposedSolution],
            ["Business Model", project.businessModel],
            ["Market Opportunity", project.marketOpportunity],
            ["Competitive Advantage", project.uniqueValueProposition],
            ["Use of Funds", project.useOfFunds],
          ].map(
            ([title, text]) =>
              text && (
                <section key={title}>
                  <h2 className="text-xl font-semibold text-slate-950">{title}</h2>
                  <p className="mt-3 leading-7 text-slate-600">{text}</p>
                </section>
              ),
          )}

          {project.founder?.name && (
            <section>
              <h2 className="text-xl font-semibold text-slate-950">Leadership & Founder</h2>
              <TiltCard3D intensity={5} lift={-3} className="mt-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="card-3d-depth flex items-start gap-4">
                  <TiltIcon iconName="Users" variant="orb" size={18} className="h-11 w-11 shrink-0" />
                  <div>
                    <p className="font-semibold text-slate-950">{project.founder.name}</p>
                    <p className="text-sm font-medium text-emerald-700">{project.founder.designation}</p>
                    {project.founder.bio && <p className="mt-2 text-sm leading-6 text-slate-600">{project.founder.bio}</p>}
                  </div>
                </div>
              </TiltCard3D>
            </section>
          )}
        </div>

        {/* Sticky 3D Deal Room Sidebar */}
        <aside className="h-fit lg:sticky lg:top-24">
          <TiltCard3D intensity={5} lift={-4} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-md">
            <div className="card-3d-depth flex items-center justify-between">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500">
                  <TiltIcon iconName="Clock" size={13} /> Current Round
                </p>
                <p className="mt-1 text-2xl font-semibold text-slate-950">{project.stage}</p>
              </div>
              <span className="rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                {pct}% Funded
              </span>
            </div>

            <div className="card-3d-depth-sm mt-5">
              <div className="flex justify-between text-xs text-slate-600">
                <span>Raised: <strong className="text-slate-950">{formatFullCurrency(project.fundingRaised)}</strong></span>
                <span>Goal: <strong className="text-slate-950">{formatFullCurrency(project.fundingRequired)}</strong></span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-emerald-600" style={{ width: `${pct}%` }} />
              </div>
            </div>

            <div className="card-3d-depth-sm mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-5 text-sm">
              <div>
                <p className="text-xs text-slate-500">Min. Ticket</p>
                <p className="mt-0.5 font-semibold text-slate-950">
                  {formatFullCurrency(project.minTicketSize || 10000)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Valuation Cap</p>
                <p className="mt-0.5 font-semibold text-slate-950">
                  {project.valuation ? formatCurrency(project.valuation) : "Negotiable"}
                </p>
              </div>
              {project.equityOffered > 0 && (
                <div>
                  <p className="text-xs text-slate-500">Equity Offered</p>
                  <p className="mt-0.5 font-semibold text-slate-950">{project.equityOffered}%</p>
                </div>
              )}
              <div>
                <p className="text-xs text-slate-500">Prior Rounds</p>
                <p className="mt-0.5 font-semibold text-slate-950">{project.roundsRaisedCount || 0}</p>
              </div>
            </div>

            {project.preferredInvestorTypes?.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <p className="text-xs font-medium text-slate-500">Target Investors</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {project.preferredInvestorTypes.map((type) => (
                    <span key={type} className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700">
                      {type}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="card-3d-depth">
              <ExpressInterestModal
                projectId={project._id}
                projectName={project.name}
                stage={project.stage}
                minTicketSize={project.minTicketSize}
              />

              {project.pitchDeckUrl && (
                <a
                  href={project.pitchDeckUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 flex h-11 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 text-sm font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  View Pitch Deck <TiltIcon iconName="FileText" size={15} />
                </a>
              )}

              {project.website && (
                <a
                  href={project.website}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                >
                  Visit Website <TiltIcon iconName="ExternalLink" size={15} />
                </a>
              )}
            </div>
          </TiltCard3D>
        </aside>
      </section>
      <PublicFooter />
    </main>
  );
}
