import Link from "next/link";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import ProjectCard from "@/components/projects/ProjectCard";
import StartupsFilterBar from "@/components/projects/StartupsFilterBar";
import MyProjectsLink from "@/components/projects/MyProjectsLink";
import TiltIcon from "@/components/ui/TiltIcon";
import { API_URL } from "@/lib/config";

async function getProjects(searchParams) {
  const params = new URLSearchParams();
  if (searchParams.search) params.set("search", searchParams.search);
  if (searchParams.industry) params.set("industry", searchParams.industry);
  if (searchParams.stage) params.set("stage", searchParams.stage);
  if (searchParams.lifecycleStage) params.set("lifecycleStage", searchParams.lifecycleStage);
  if (searchParams.originType) params.set("originType", searchParams.originType);
  if (searchParams.sort) params.set("sort", searchParams.sort);
  params.set("limit", "24");
  try {
    const response = await fetch(`${API_URL}/projects?${params}`, { cache: "no-store" });
    if (!response.ok) return { projects: [], pagination: null, facets: null };
    const payload = await response.json();
    return payload.data || { projects: [], pagination: null, facets: null };
  } catch {
    return { projects: [], pagination: null, facets: null };
  }
}

export default async function StartupsPage({ searchParams }) {
  const query = await searchParams;
  const { projects, facets } = await getProjects(query);

  return (
    <main className="min-w-0 overflow-x-hidden">
      <PublicNav />
      <section className="section-indigo border-b border-slate-200">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-3 py-7 sm:px-5 sm:py-10 md:flex-row md:items-end md:px-8">
          <div>
            <p className="text-sm font-semibold text-emerald-700">Global Startup Marketplace</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
              Explore investment opportunities
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              Browse admin-verified projects across Pre-Seed, Seed, and growth stages — compare bid activity and place bids directly in ₹ INR.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <MyProjectsLink />
            <Link
              href="/submit-startup"
              className="vuronix-gradient-btn inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold text-white transition hover:-translate-y-0.5"
            >
              <TiltIcon iconName="Plus" size={16} /> Add Your Project
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl min-w-0 px-3 py-5 sm:px-5 sm:py-8 md:px-8">
        <StartupsFilterBar query={query} facets={facets} />

        {projects.length ? (
          <div className="mt-5 grid w-full grid-cols-1 gap-4 sm:mt-7 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <ProjectCard key={project._id} project={project} />
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-slate-50 py-16 text-center">
            <TiltIcon iconName="Search" className="mx-auto text-slate-400" />
            <p className="mt-3 font-semibold text-slate-900">No matching startups found</p>
            <p className="mt-2 text-sm text-slate-500">
              Try clearing a filter or register a new startup on Investor Ally.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Link href="/startups" className="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700">
                Reset filters
              </Link>
              <Link href="/submit-startup" className="rounded-full bg-slate-950 px-4 py-2 text-xs font-semibold text-white">
                Register Startup
              </Link>
            </div>
          </div>
        )}
      </section>
      <PublicFooter />
    </main>
  );
}
