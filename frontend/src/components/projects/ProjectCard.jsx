import Link from "next/link";
import TiltIcon from "@/components/ui/TiltIcon";
import TiltCard3D from "@/components/ui/TiltCard3D";
import { formatCurrency, getFundingPercent, getLifecycleBadgeStyle } from "@/lib/format";

export default function ProjectCard({ project }) {
  const pct = getFundingPercent(project.fundingRaised, project.fundingRequired);
  const isRecoz = project.originType === "recoz";
  const lifecycleLabel = project.lifecycleStage || "MVP";
  const roundsCount = Number(project.roundsRaisedCount || 0);

  return (
    <TiltCard3D
      as="article"
      intensity={8}
      lift={-6}
      className="group flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-4 shadow-sm hover:border-emerald-300 hover:shadow-2xl hover:shadow-emerald-950/10"
    >
      <div>
        <div className="project-card-art relative flex h-44 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-slate-100 via-white to-emerald-50">
          {project.coverImage ? (
            <img
              src={project.coverImage}
              alt={project.name}
              className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
            />
          ) : (
            <>
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_25%,rgba(16,185,129,.22),transparent_38%),radial-gradient(circle_at_80%_75%,rgba(59,130,246,.16),transparent_34%)]" />
              <span className="card-3d-depth relative flex h-14 w-14 items-center justify-center rounded-2xl icon-3d-orb text-lg font-bold text-emerald-400 transition duration-500 group-hover:rotate-[-8deg] group-hover:scale-110">
                {project.name?.charAt(0)}
              </span>
            </>
          )}

          <div className="card-3d-depth-sm absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
            {isRecoz ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 shadow">
                <TiltIcon iconName="Sparkles" size={11} /> Recoz Innovations
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-sm">
                <TiltIcon iconName="Globe2" size={11} /> External Startup
              </span>
            )}
          </div>

          {project.isVerified && (
            <span className="card-3d-depth-sm absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 shadow">
              <TiltIcon iconName="BadgeCheck" size={13} /> Verified
            </span>
          )}

          <div className="card-3d-depth-sm absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
            <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold shadow-sm ${getLifecycleBadgeStyle(lifecycleLabel)}`}>
              <TiltIcon iconName="Clock" size={11} /> {lifecycleLabel}
            </span>
            {roundsCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-950/85 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
                {roundsCount} {roundsCount === 1 ? "Round" : "Rounds"} Raised
              </span>
            )}
          </div>
        </div>

        <div className="card-3d-depth-sm px-2 pt-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-slate-950 transition group-hover:text-emerald-700">
                {project.name}
              </h3>
              <p className="text-xs font-medium text-slate-400">
                {project.industry || "Technology"} · {project.stage || "Seed"}
              </p>
            </div>
            {project.traction?.monthlyRevenue && (
              <span className="shrink-0 rounded-xl bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 shadow-xs">
                {project.traction.monthlyRevenue}
              </span>
            )}
          </div>

          <p className="mt-2.5 line-clamp-2 min-h-10 text-sm leading-5 text-slate-600">
            {project.shortDescription}
          </p>

          <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50/80 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-500">
                Raised <strong className="text-slate-900">{formatCurrency(project.fundingRaised)}</strong>
              </span>
              <span className="font-semibold text-emerald-700">
                Target {formatCurrency(project.fundingRequired)}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="card-3d-depth-sm mt-4 flex items-center justify-between border-t border-slate-100 px-2 pb-1 pt-3.5">
        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
          <TiltIcon iconName="MapPin" size={13} /> {project.location || "Global"}
        </span>
        <Link
          href={`/startups/${project.slug}`}
          className="inline-flex items-center gap-1 text-sm font-semibold text-slate-900 transition group-hover:text-emerald-700"
        >
          Deal room <TiltIcon iconName="ArrowUpRight" size={15} />
        </Link>
      </div>
    </TiltCard3D>
  );
}
