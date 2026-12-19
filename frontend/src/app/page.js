import Link from "next/link";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import ProjectCard from "@/components/projects/ProjectCard";
import FloatingHero from "@/components/home/FloatingHero";
import HeroVisual from "@/components/home/HeroVisual";
import TiltIcon from "@/components/ui/TiltIcon";
import TiltCard3D from "@/components/ui/TiltCard3D";
import { API_URL, LIFECYCLE_STAGES } from "@/lib/config";
import { formatCurrency } from "@/lib/format";

async function getHomeData() {
  try {
    const [projectsRes, statsRes] = await Promise.all([
      fetch(`${API_URL}/projects?limit=6`, { cache: "no-store" }),
      fetch(`${API_URL}/projects/stats/overview`, { cache: "no-store" }),
    ]);
    const projectsPayload = projectsRes.ok ? await projectsRes.json() : null;
    const statsPayload = statsRes.ok ? await statsRes.json() : null;
    return {
      projects: projectsPayload?.data?.projects || [],
      stats: statsPayload?.data || null,
    };
  } catch {
    return { projects: [], stats: null };
  }
}

const marqueeItems = [
  { label: "Recoz Innovations Portfolio", icon: "Sparkles" },
  { label: "MVP & Prototype Funding", icon: "Rocket" },
  { label: "In-Market Revenue Deals", icon: "TrendingUp" },
  { label: "2–3+ Multi-Round Winners", icon: "Award" },
  { label: "External Startups Open", icon: "Globe2" },
  { label: "Global Angel & VC Network", icon: "Briefcase" },
  { label: "Co-Founder Matchmaking", icon: "Users" },
  { label: "Verified Deal Rooms", icon: "ShieldCheck" },
];

export default async function Home() {
  const { projects, stats } = await getHomeData();

  const metrics = [
    ["Recoz Innovations Startups", stats ? `${stats.recozCount || 0}` : "Live", "Sparkles"],
    ["External Startups Open", stats ? `${stats.externalCount || 0}` : "Open", "Globe2"],
    ["Global Investors", stats ? `${stats.investorsCount || 0}+` : "Worldwide", "Users"],
    ["Capital Raised Tracked", stats?.totalRaised ? formatCurrency(stats.totalRaised) : "Multi-Stage", "CircleDollarSign"],
  ];

  return (
    <main>
      <PublicNav />

      {/* Vuronix-style Floating Surround Hero */}
      <FloatingHero stats={stats} />

      {/* Vuronix-style Animated Capability Marquee (Dark Contrast Band) */}
      <section className="overflow-hidden border-y border-slate-800 bg-slate-950 py-3.5 text-white">
        <div className="marquee-mask mx-auto max-w-7xl overflow-hidden">
          <div className="marquee-track-ltr items-center gap-4">
            {[...marqueeItems, ...marqueeItems].map((item, idx) => (
              <span
                key={`${item.label}-${idx}`}
                className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/15 bg-white/[.06] px-4 py-1.5 text-xs font-semibold text-slate-100"
              >
                <TiltIcon iconName={item.icon} size={14} className="text-emerald-400" />
                {item.label}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Live Ecosystem Metrics (Crisp White) */}
      <section className="section-white border-b border-slate-200 py-6 md:py-8">
        <div className="mx-auto grid max-w-7xl gap-3 px-4 sm:px-5 md:grid-cols-4 md:gap-4 md:px-8">
          {metrics.map(([label, value, iconName]) => (
            <TiltCard3D key={label} intensity={7} lift={-4} className="rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white to-slate-50/90 p-5 shadow-sm">
              <div className="card-3d-depth flex items-center justify-between">
                <div>
                  <p className="text-2xl font-semibold text-slate-950 md:text-3xl">{value}</p>
                  <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</p>
                </div>
                <TiltIcon iconName={iconName} size={18} variant="orb" float className="h-11 w-11 shrink-0" />
              </div>
            </TiltCard3D>
          ))}
        </div>
      </section>

      {/* Dedicated Ecosystem Panels & 3D Network Showcase (Indigo Wash) */}
      <section className="section-indigo border-b border-indigo-100/90 py-10 md:py-14">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 sm:px-5 md:px-8 lg:grid-cols-[1.08fr_.92fr]">
          <div>
            <p className="text-sm font-semibold text-indigo-600">Multi-Panel Platform Architecture</p>
            <h2 className="mt-2 text-3xl font-semibold text-slate-950 md:text-4xl">
              Specialized panels for every role in the deal flow.
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              Switch effortlessly between dedicated workspaces built for Global Investors, Co-Founders, Startup Founders, Recoz Innovations Studio leads, and Platform Admins.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {[
                { title: "Investor Panel", sub: "Track invested capital & commitments", href: "/investor-panel", icon: "CircleDollarSign", variant: "emerald" },
                { title: "Co-Founder Panel", sub: "Publish builder profile & match", href: "/cofounder-panel", icon: "UserPlus", variant: "orb" },
                { title: "Founder Panel", sub: "Manage startups & data rooms", href: "/founder-panel", icon: "Rocket", variant: "orb" },
                { title: "Recoz Studio Panel", sub: "All Recoz Innovations ventures", href: "/recoz-panel", icon: "Sparkles", variant: "emerald" },
                { title: "Admin Panel", sub: "Approvals, verification & analytics", href: "/admin", icon: "ShieldCheck", variant: "orb" },
                { title: "All Panels Hub", sub: "Explore every workspace", href: "/panels", icon: "LayoutDashboard", variant: "glass" },
              ].map((panel) => (
                <TiltCard3D key={panel.title} intensity={7} lift={-4} className="vuronix-surface rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:border-indigo-300">
                  <Link href={panel.href} className="card-3d-depth flex items-center gap-3">
                    <TiltIcon iconName={panel.icon} variant={panel.variant} float size={17} className="h-10 w-10 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-950">{panel.title}</p>
                      <p className="truncate text-xs text-slate-500">{panel.sub}</p>
                    </div>
                  </Link>
                </TiltCard3D>
              ))}
            </div>
          </div>
          <HeroVisual />
        </div>
      </section>

      {/* 3-Stage Funding Lifecycle (Emerald/Teal Tint) */}
      <section className="section-emerald border-b border-emerald-100/90 py-10 md:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-5 md:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="text-sm font-semibold text-indigo-600">Stage-specific capital allocation</p>
              <h2 className="mt-2 text-3xl font-semibold text-slate-950 md:text-4xl">
                Invest across every startup maturity stage
              </h2>
            </div>
            <Link href="/startups" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800 hover:text-indigo-600">
              Browse all stages <TiltIcon iconName="ArrowRight" size={16} />
            </Link>
          </div>

          <div className="mt-9 grid gap-6 md:grid-cols-3">
            {LIFECYCLE_STAGES.map((stage, idx) => {
              const icons = ["Rocket", "TrendingUp", "Award"];
              const count =
                idx === 0
                  ? stats?.mvpCount
                  : idx === 1
                    ? stats?.inMarketCount
                    : stats?.multiRoundCount;
              return (
                <TiltCard3D key={stage.value} intensity={9} lift={-7} className="rounded-3xl border border-slate-200 bg-white shadow-sm hover:border-indigo-300 hover:shadow-xl hover:shadow-indigo-950/10">
                  <Link
                    href={`/startups?lifecycleStage=${encodeURIComponent(stage.value)}`}
                    className="feature-card group flex h-full flex-col justify-between p-6"
                  >
                    <div className="card-3d-depth">
                      <div className="flex items-center justify-between">
                        <TiltIcon
                          iconName={icons[idx]}
                          variant={idx === 1 ? "emerald" : "orb"}
                          float
                          size={21}
                          className="h-12 w-12"
                        />
                        <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${stage.badgeClass}`}>
                          {typeof count === "number" ? `${count} Startups` : stage.shortLabel}
                        </span>
                      </div>
                      <h3 className="mt-5 text-xl font-semibold text-slate-950 group-hover:text-indigo-600">
                        {stage.label}
                      </h3>
                      <p className="mt-2 text-sm leading-6 text-slate-600">{stage.description}</p>
                    </div>
                    <div className="card-3d-depth-sm mt-5 flex items-center gap-1.5 text-sm font-semibold text-indigo-600">
                      Explore {stage.shortLabel} <TiltIcon iconName="ArrowUpRight" size={15} />
                    </div>
                  </Link>
                </TiltCard3D>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recoz Innovations vs External Open Ecosystem (Crisp White) */}
      <section className="section-white border-b border-slate-200 py-10 md:py-14">
        <div className="mx-auto grid max-w-7xl gap-5 px-4 sm:px-5 md:grid-cols-2 md:gap-6 md:px-8">
          <TiltCard3D intensity={7} lift={-6} className="overflow-hidden rounded-3xl border border-slate-900 bg-slate-950 text-white shadow-xl">
            <div className="relative p-8">
              <div className="absolute -right-20 -top-20 h-60 w-60 rounded-full bg-indigo-500/20 blur-3xl" />
              <div className="card-3d-depth flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                  <TiltIcon iconName="Sparkles" size={13} /> Flagship Venture Studio
                </span>
                <TiltIcon iconName="Clock" size={20} float className="text-emerald-300" />
              </div>
              <h3 className="card-3d-depth mt-5 text-2xl font-semibold md:text-3xl">Recoz Innovations Startups</h3>
              <p className="card-3d-depth-sm mt-3 text-sm leading-6 text-slate-300">
                Discover every venture incubated, engineered, and backed within Recoz Innovations — complete with verified traction data, funding round history, and direct founder access for global investors.
              </p>
              <div className="card-3d-depth mt-7 flex flex-wrap gap-3">
                <Link
                  href="/startups?originType=recoz"
                  className="vuronix-gradient-btn inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold text-white"
                >
                  Explore Recoz Portfolio <TiltIcon iconName="ArrowRight" size={16} />
                </Link>
              </div>
            </div>
          </TiltCard3D>

          <TiltCard3D intensity={7} lift={-6} className="overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-indigo-50/50 via-white to-teal-50/60 shadow-sm">
            <div className="relative p-8">
              <div className="card-3d-depth flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 shadow-sm">
                  <TiltIcon iconName="Globe2" size={13} /> Open To External Startups
                </span>
                <TiltIcon iconName="Rocket" size={18} variant="glass" float className="h-10 w-10 text-indigo-700" />
              </div>
              <h3 className="card-3d-depth mt-5 text-2xl font-semibold text-slate-950 md:text-3xl">
                Outside Startups Welcome
              </h3>
              <p className="card-3d-depth-sm mt-3 text-sm leading-6 text-slate-600">
                Building outside Recoz Innovations? Any independent founder worldwide can register on Investors Buddy, showcase their MVP, traction, or prior funding rounds, and raise directly from our global investor network.
              </p>
              <div className="card-3d-depth mt-7 flex flex-wrap gap-3">
                <Link
                  href="/submit-startup"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                >
                  Register External Startup <TiltIcon iconName="ArrowRight" size={16} />
                </Link>
                <Link
                  href="/startups?originType=external"
                  className="inline-flex h-11 items-center rounded-full border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:border-slate-900"
                >
                  View External Deals
                </Link>
              </div>
            </div>
          </TiltCard3D>
        </div>
      </section>

      {/* Featured Startups (Cool Slate Contrast) */}
      <section className="section-slate border-b border-slate-200 py-10 md:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-5 md:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-indigo-600">Curated global deal flow</p>
            <h2 className="mt-2 text-3xl font-semibold text-slate-950 md:text-4xl">Featured startups</h2>
          </div>
          <Link href="/startups" className="hidden items-center gap-2 text-sm font-semibold text-slate-700 hover:text-indigo-600 sm:flex">
            View full marketplace <TiltIcon iconName="ArrowRight" size={16} />
          </Link>
        </div>

        {projects.length ? (
          <div className="mt-9 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <ProjectCard key={project._id} project={project} />
            ))}
          </div>
        ) : (
          <div className="mt-9 rounded-3xl border border-dashed border-slate-300 bg-slate-50 px-6 py-14 text-center">
            <TiltIcon iconName="Search" className="mx-auto text-slate-400" />
            <h3 className="mt-4 font-semibold text-slate-900">Startups loading or awaiting backend connection</h3>
            <p className="mt-2 text-sm text-slate-500">
              Start the backend API & seed script to display live Recoz Innovations and external startups, or register a new startup right away.
            </p>
            <Link
              href="/submit-startup"
              className="mt-5 inline-flex h-10 items-center gap-2 rounded-full bg-slate-950 px-5 text-sm font-semibold text-white"
            >
              Register a startup
            </Link>
          </div>
        )}
        </div>
      </section>

      {/* Global Investor Invitation */}
      <section className="relative overflow-hidden bg-slate-950 py-12 text-white md:py-16">
        <div className="absolute -right-32 -top-36 h-96 w-96 rounded-full bg-indigo-500/15 blur-3xl" />
        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <p className="inline-flex items-center gap-2 text-sm font-semibold text-teal-400">
                <TiltIcon iconName="Globe2" size={16} className="text-teal-300" /> Inviting global investors worldwide
              </p>
              <h2 className="mt-3 max-w-xl text-4xl font-semibold leading-tight">
                One global deal room for Angels, VCs, Family Offices & Syndicates.
              </h2>
              <p className="mt-4 max-w-lg text-sm leading-7 text-slate-300">
                Whether you write $25K MVP checks or lead $5M+ Series A/B rounds, explore curated Recoz Innovations startups and independent global founders in one transparent ecosystem.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/investors"
                  className="vuronix-gradient-btn inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold text-white"
                >
                  Explore Global Investors <TiltIcon iconName="ArrowRight" size={16} />
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex h-11 items-center rounded-full border border-white/20 px-6 text-sm font-semibold text-white hover:bg-white/10"
                >
                  Open Investor Panel
                </Link>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                ["Stage-Verified Deal Flow", "Layers", "MVP, In-Market & Multi-Round tracking"],
                ["Real-Time Deal Timing", "Clock", "Live round velocity & instant deck access"],
                ["Global Geographic Reach", "Globe2", "India, APAC, MENA, Europe & US"],
                ["Co-Founder & Talent Match", "Users", "Connect operators with high-growth teams"],
              ].map(([title, iconName, sub]) => (
                <TiltCard3D key={title} intensity={9} lift={-5} className="rounded-2xl border border-white/10 bg-white/[.05] p-5 backdrop-blur-md">
                  <div className="card-3d-depth">
                    <TiltIcon iconName={iconName} variant="orb" float size={20} className="h-11 w-11 text-emerald-400" />
                    <p className="mt-4 font-semibold text-white">{title}</p>
                    <p className="mt-1 text-xs text-slate-400">{sub}</p>
                  </div>
                </TiltCard3D>
              ))}
            </div>
          </div>
        </div>
      </section>

      <PublicFooter />
    </main>
  );
}
