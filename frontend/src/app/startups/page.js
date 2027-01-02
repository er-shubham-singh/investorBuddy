import Link from "next/link";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import StartupsFilterBar from "@/components/projects/StartupsFilterBar";
import StartupsInfiniteGrid from "@/components/projects/StartupsInfiniteGrid";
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
  params.set("page", "1");
  params.set("limit", "15");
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
  const { projects, pagination, facets } = await getProjects(query);

  return (
    <main className="min-w-0 overflow-x-clip">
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

        <StartupsInfiniteGrid
          initialProjects={projects}
          initialPagination={pagination}
          query={query}
        />
      </section>
      <PublicFooter />
    </main>
  );
}
