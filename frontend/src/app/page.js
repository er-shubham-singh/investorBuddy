import Link from "next/link";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import ProjectCard from "@/components/projects/ProjectCard";
import JobCardCompact from "@/components/jobs/JobCardCompact";
import FloatingHero from "@/components/home/FloatingHero";
import TiltIcon from "@/components/ui/TiltIcon";
import TiltCard3D from "@/components/ui/TiltCard3D";
import { API_URL, LIFECYCLE_STAGES } from "@/lib/config";
import { formatCurrency } from "@/lib/format";

async function getHomeData() {
  try {
    const [projectsRes, statsRes, coursesRes, eventsRes, jobsRes] = await Promise.all([
      fetch(`${API_URL}/projects?limit=6`, { cache: "no-store" }),
      fetch(`${API_URL}/projects/stats/overview`, { cache: "no-store" }),
      fetch(`${API_URL}/courses`, { cache: "no-store" }),
      fetch(`${API_URL}/events?scope=upcoming`, { cache: "no-store" }),
      fetch(`${API_URL}/jobs`, { cache: "no-store" }),
    ]);
    const projectsPayload = projectsRes.ok ? await projectsRes.json() : null;
    const statsPayload = statsRes.ok ? await statsRes.json() : null;
    const coursesPayload = coursesRes.ok ? await coursesRes.json() : null;
    const eventsPayload = eventsRes.ok ? await eventsRes.json() : null;
    const jobsPayload = jobsRes.ok ? await jobsRes.json() : null;

    const projects = projectsPayload?.data?.projects || [];
    const stats = statsPayload?.data || null;
    const totalProjects = Number(
      projectsPayload?.data?.pagination?.total ??
        projectsPayload?.data?.total ??
        stats?.publishedCount ??
        projects.length,
    );
    const allCourses = coursesPayload?.data?.courses || [];
    const allEvents = eventsPayload?.data?.events || [];
    const allJobs = jobsPayload?.data?.jobs || [];

    return {
      projects,
      totalProjects,
      stats,
      courses: allCourses.slice(0, 3),
      totalCourses: allCourses.length,
      events: allEvents.slice(0, 3),
      totalEvents: allEvents.length,
      jobs: allJobs.slice(0, 3),
      totalJobs: allJobs.length,
    };
  } catch {
    return {
      projects: [],
      totalProjects: 0,
      stats: null,
      courses: [],
      totalCourses: 0,
      events: [],
      totalEvents: 0,
      jobs: [],
      totalJobs: 0,
    };
  }
}

const marqueeItems = [
  { label: "Admin-Verified Projects", icon: "ShieldCheck" },
  { label: "Pre-Seed & Seed Deals", icon: "Rocket" },
  { label: "In-Market Revenue Deals", icon: "TrendingUp" },
  { label: "Multi-Round Growth", icon: "Award" },
  { label: "Direct Bidding in ₹ INR", icon: "CircleDollarSign" },
  { label: "Angel & VC Network", icon: "Briefcase" },
  { label: "Live Website Previews", icon: "Globe2" },
  { label: "Verified Deal Rooms", icon: "Sparkles" },
];

export default async function Home() {
  const { projects, totalProjects, stats, courses, totalCourses, events, totalEvents, jobs, totalJobs } = await getHomeData();
  const hasMoreProjects = totalProjects > projects.length || projects.length >= 6;
  const hasMoreCourses = totalCourses > courses.length;
  const hasMoreEvents = totalEvents > events.length;
  const hasMoreJobs = totalJobs > jobs.length;

  const metrics = [
    ["Verified Projects", stats ? `${stats.publishedCount || 0}` : "Live", "Sparkles"],
    ["Early Stage Deals", stats ? `${(stats.mvpCount || 0) + (stats.inMarketCount || 0)}` : "Open", "Rocket"],
    ["Registered Investors", stats ? `${stats.investorsCount || 0}+` : "Worldwide", "Users"],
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

      {/* Dual Value Section: Investors vs Project Creators */}
      <section className="section-white border-b border-slate-200 py-10 md:py-14">
        <div className="mx-auto grid max-w-7xl gap-5 px-4 sm:px-5 md:grid-cols-2 md:gap-6 md:px-8">
          <TiltCard3D intensity={7} lift={-6} className="overflow-hidden rounded-3xl border border-slate-900 bg-slate-950 text-white shadow-xl">
            <div className="relative p-8">
              <div className="absolute -right-20 -top-20 h-60 w-60 rounded-full bg-indigo-500/20 blur-3xl" />
              <div className="card-3d-depth flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                  <TiltIcon iconName="Sparkles" size={13} /> For Investors
                </span>
                <TiltIcon iconName="CircleDollarSign" size={20} float className="text-emerald-300" />
              </div>
              <h3 className="card-3d-depth mt-5 text-2xl font-semibold md:text-3xl">Bid on Verified Projects</h3>
              <p className="card-3d-depth-sm mt-3 text-sm leading-6 text-slate-300">
                Browse admin-verified projects across Pre-Seed, Seed, and growth stages — inspect live bidder counts, deal terms, leadership, and place bids directly in ₹ INR.
              </p>
              <div className="card-3d-depth mt-7 flex flex-wrap gap-3">
                <Link
                  href="/startups"
                  className="vuronix-gradient-btn inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold text-white"
                >
                  Explore Projects <TiltIcon iconName="ArrowRight" size={16} />
                </Link>
              </div>
            </div>
          </TiltCard3D>

          <TiltCard3D intensity={7} lift={-6} className="overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-indigo-50/50 via-white to-teal-50/60 shadow-sm">
            <div className="relative p-8">
              <div className="card-3d-depth flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 shadow-sm">
                  <TiltIcon iconName="Rocket" size={13} /> For Project Creators
                </span>
                <TiltIcon iconName="Plus" size={18} variant="glass" float className="h-10 w-10 text-indigo-700" />
              </div>
              <h3 className="card-3d-depth mt-5 text-2xl font-semibold text-slate-950 md:text-3xl">
                List &amp; Showcase Your Project
              </h3>
              <p className="card-3d-depth-sm mt-3 text-sm leading-6 text-slate-600">
                Add your project with a thumbnail image, live website URL, leadership team, tags, and funding target. After admin verification, it goes live for investors to bid on.
              </p>
              <div className="card-3d-depth mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link
                  href="/submit-startup"
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-indigo-700 sm:w-auto"
                >
                  Add Your Project <TiltIcon iconName="ArrowRight" size={16} />
                </Link>
                <Link
                  href="/my-projects"
                  className="inline-flex h-11 w-full items-center justify-center rounded-full border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:border-slate-900 sm:w-auto"
                >
                  My Projects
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
            <Link href="/startups" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-indigo-600">
              View all <TiltIcon iconName="ArrowRight" size={16} />
            </Link>
          </div>

          {projects.length ? (
            <>
              <div className="mt-9 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {projects.map((project) => (
                  <ProjectCard key={project._id} project={project} />
                ))}
              </div>
              {hasMoreProjects && (
                <div className="mt-10 flex justify-center">
                  <Link
                    href="/startups"
                    className="vuronix-gradient-btn inline-flex h-11 items-center gap-2 rounded-full px-7 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5"
                  >
                    Explore More Startups
                    {totalProjects > projects.length ? ` (${totalProjects - projects.length} more)` : ""}
                    <TiltIcon iconName="ArrowRight" size={16} />
                  </Link>
                </div>
              )}
            </>
          ) : (
            <div className="mt-9 rounded-3xl border border-dashed border-slate-300 bg-slate-50 px-6 py-14 text-center">
              <TiltIcon iconName="Search" className="mx-auto text-slate-400" />
              <h3 className="mt-4 font-semibold text-slate-900">Startups loading or awaiting backend connection</h3>
              <p className="mt-2 text-sm text-slate-500">
                Start the backend API to display live verified projects, or add a new project right away.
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

      {/* Courses Preview (limited to 3 + Explore More button) */}
      {courses.length > 0 && (
        <section className="section-white border-b border-slate-200 py-10 md:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-5 md:px-8">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#1d5744]">Investor Ally Academy</p>
                <h2 className="mt-2 text-3xl font-semibold text-slate-950 md:text-4xl">Featured courses</h2>
              </div>
              <Link href="/courses" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-[#0a2e24]">
                View all <TiltIcon iconName="ArrowRight" size={16} />
              </Link>
            </div>

            <div className="mt-9 grid gap-6 md:grid-cols-3">
              {courses.map((course) => (
                <Link
                  key={course._id}
                  href={`/courses/${course.slug}`}
                  className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-[#1d5744] hover:shadow-lg"
                >
                  <div className="relative aspect-video w-full overflow-hidden rounded-none bg-[#0a2e24]">
                    {course.thumbnail ? (
                      <img
                        src={course.thumbnail}
                        alt={course.title}
                        className="h-full w-full rounded-none object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : null}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#1d5744]">
                      {course.category} · {course.level}
                    </p>
                    <h3 className="mt-1.5 line-clamp-2 text-base font-bold text-slate-950 group-hover:text-[#0a2e24]">
                      {course.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">{course.instructorName}</p>
                    <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                      <span className="text-base font-extrabold text-slate-950 tabular-nums">
                        {Number(course.priceInr || 0) === 0 ? "Free" : `₹${Number(course.priceInr).toLocaleString("en-IN")}`}
                      </span>
                      <span className="font-semibold text-[#1d5744]">Syllabus PDF →</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {hasMoreCourses && (
              <div className="mt-10 flex justify-center">
                <Link
                  href="/courses"
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-[#0a2e24] bg-white px-7 text-sm font-semibold text-[#0a2e24] transition hover:bg-[#0a2e24] hover:text-white"
                >
                  Explore More Courses ({totalCourses - courses.length} more)
                  <TiltIcon iconName="ArrowRight" size={16} />
                </Link>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Upcoming Events Preview (limited to 3 + Explore More button) */}
      {events.length > 0 && (
        <section className="section-emerald border-b border-emerald-100/90 py-10 md:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-5 md:px-8">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#1d5744]">Pitch days, workshops &amp; meetups</p>
                <h2 className="mt-2 text-3xl font-semibold text-slate-950 md:text-4xl">Upcoming events</h2>
              </div>
              <Link href="/events" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-[#0a2e24]">
                View all <TiltIcon iconName="ArrowRight" size={16} />
              </Link>
            </div>

            <div className="mt-9 grid gap-6 md:grid-cols-3">
              {events.map((ev) => (
                <Link
                  key={ev._id}
                  href={`/events/${ev.slug}`}
                  className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-[#1d5744] hover:shadow-lg"
                >
                  <div className="relative aspect-video w-full overflow-hidden rounded-none bg-[#0a2e24]">
                    {ev.bannerImage ? (
                      <img
                        src={ev.bannerImage}
                        alt={ev.title}
                        className="h-full w-full rounded-none object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : null}
                    <span className="absolute left-3 top-3 rounded bg-white/95 px-2.5 py-1 text-[11px] font-bold text-[#0a2e24] shadow">
                      {new Date(ev.startAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#1d5744]">
                      {ev.category} · {ev.mode}
                    </p>
                    <h3 className="mt-1.5 line-clamp-2 text-base font-bold text-slate-950 group-hover:text-[#0a2e24]">
                      {ev.title}
                    </h3>
                    <p className="mt-1 truncate text-xs text-slate-500">{ev.venue}</p>
                    <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                      <span className="text-slate-600">{Number(ev.attendeesCount || 0)} attending</span>
                      <span className="font-semibold text-[#1d5744]">Attend Free →</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {hasMoreEvents && (
              <div className="mt-10 flex justify-center">
                <Link
                  href="/events"
                  className="vuronix-gradient-btn inline-flex h-11 items-center gap-2 rounded-full px-7 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5"
                >
                  Explore More Events ({totalEvents - events.length} more)
                  <TiltIcon iconName="ArrowRight" size={16} />
                </Link>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Open Jobs & Internships (Small Compact Cards) */}
      {jobs.length > 0 && (
        <section className="section-white border-b border-slate-200 py-10 md:py-14">
          <div className="mx-auto max-w-[1440px] px-2.5 sm:px-5 lg:px-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#1d5744]">Careers &amp; Hiring</p>
                <h2 className="mt-1.5 text-3xl font-semibold text-slate-950 md:text-4xl">
                  Open Jobs &amp; Internships
                </h2>
              </div>
              <Link
                href="/jobs"
                className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-[#0a2e24]"
              >
                View all <TiltIcon iconName="ArrowRight" size={16} />
              </Link>
            </div>

            <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {jobs.map((job) => (
                <JobCardCompact key={job._id} job={job} />
              ))}
            </div>

            {hasMoreJobs && (
              <div className="mt-8 flex justify-center">
                <Link
                  href="/jobs"
                  className="vuronix-gradient-btn inline-flex h-11 items-center gap-2 rounded-full px-7 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5"
                >
                  Explore More Jobs ({totalJobs - jobs.length} more)
                  <TiltIcon iconName="ArrowRight" size={16} />
                </Link>
              </div>
            )}
          </div>
        </section>
      )}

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
                Whether you write ₹10 Lakh MVP checks or lead ₹5 Cr+ Series A/B rounds, explore curated, admin-verified projects in one transparent bidding marketplace.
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
