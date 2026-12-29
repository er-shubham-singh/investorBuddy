import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, BadgeCheck, Building2, MapPin, Rocket, Users } from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import FoundersFilterBar from "@/components/founders/FoundersFilterBar";
import CreditOutreachButtons from "@/components/credits/CreditOutreachButtons";
import ProfileDetailTrigger from "@/components/directory/ProfileDetailTrigger";
import { API_URL } from "@/lib/config";

const TABS = [
  { id: "all", label: "All" },
  { id: "yc", label: "YC Alumni" },
  { id: "recoz", label: "Ricoz Innovation Alumni" },
  { id: "wtfund", label: "WTFund" },
  { id: "other", label: "Other" },
];

async function getFoundersByTab(searchParams) {
  const tab = TABS.some((t) => t.id === searchParams.tab) ? searchParams.tab : "all";
  const page = Math.max(Number(searchParams.page) || 1, 1);
  const params = new URLSearchParams({ tab, page: String(page), limit: "24" });
  if (searchParams.search) params.set("search", searchParams.search);
  if (searchParams.industry) params.set("industry", searchParams.industry);
  if (searchParams.role) params.set("role", searchParams.role);
  if (searchParams.badge) params.set("stage", searchParams.badge);
  if (searchParams.contact) params.set("contact", searchParams.contact);

  try {
    const r = await fetch(`${API_URL}/founders/startups?${params}`, { cache: "no-store" });
    if (!r.ok) {
      return {
        tab,
        tabCounts: { all: 0, yc: 0, recoz: 0, wtfund: 0, other: 0 },
        founders: [],
        industries: [],
        stages: [],
        pagination: { page: 1, limit: 24, total: 0, pages: 0 },
      };
    }
    const data = (await r.json()).data || {};
    return {
      tab: data.tab || tab,
      tabCounts: data.tabCounts || { all: 0, yc: 0, recoz: 0, wtfund: 0, other: 0 },
      founders: data.founders || [],
      industries: data.industries || [],
      stages: data.stages || [],
      pagination: data.pagination || { page, limit: 24, total: Number(data.total || 0), pages: 1 },
    };
  } catch {
    return {
      tab,
      tabCounts: { all: 0, yc: 0, recoz: 0, wtfund: 0, other: 0 },
      founders: [],
      industries: [],
      stages: [],
      pagination: { page: 1, limit: 24, total: 0, pages: 0 },
    };
  }
}

function buildHref(query, overrides = {}) {
  const merged = { ...query, ...overrides };
  const params = new URLSearchParams();
  if (merged.tab && merged.tab !== "all") params.set("tab", merged.tab);
  if (merged.search) params.set("search", merged.search);
  if (merged.industry) params.set("industry", merged.industry);
  if (merged.role) params.set("role", merged.role);
  if (merged.badge) params.set("badge", merged.badge);
  if (merged.contact) params.set("contact", merged.contact);
  if (merged.page && Number(merged.page) > 1) params.set("page", String(merged.page));
  const qs = params.toString();
  return qs ? `/founders?${qs}` : "/founders";
}

export default async function FoundersPage({ searchParams }) {
  const query = await searchParams;
  const { tab, tabCounts, founders, industries, stages, pagination } = await getFoundersByTab(query);
  const total = Number(pagination.total || 0);
  const page = Number(pagination.page || 1);
  const pages = Number(pagination.pages || 1);
  const startIdx = total > 0 ? (page - 1) * pagination.limit + 1 : 0;
  const endIdx = Math.min(page * pagination.limit, total);
  const allFoundersCount = Number(tabCounts.all || 0) ||
    (Number(tabCounts.yc || 0) +
      Number(tabCounts.recoz || 0) +
      Number(tabCounts.wtfund || 0) +
      Number(tabCounts.other || 0));

  return (
    <main className="min-h-screen bg-[#fafafa]">
      <PublicNav />

      <section className="section-white border-b border-slate-200 py-8 md:py-10">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
          <div className="ia-console-hero rounded-xl border border-slate-200/90 bg-[#f0f3ee] px-6 py-7 sm:px-10 sm:py-9">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <p className="ia-console-check inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1d5744]">
                  <Users size={14} /> Explore Founder
                </p>
                <h1 className="mt-2 text-2xl font-medium tracking-tight text-slate-900 sm:text-3xl">
                  Discover {allFoundersCount > 0 ? `${allFoundersCount.toLocaleString("en-IN")} ` : ""}verified founders across programs
                </h1>
                <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
                  Browse YC Alumni, Ricoz Innovation Alumni, WTFund founders, and self-listed startups on Investor Ally. Looking for agencies, CXOs &amp; IT heads? Visit{" "}
                  <Link href="/co-founders" className="font-semibold text-[#124034] underline">
                    Find My Co-Founder
                  </Link>
                  .
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/submit-startup"
                  className="vuronix-gradient-btn inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold text-white"
                >
                  <Rocket size={13} /> List Your Startup
                </Link>
                <Link
                  href="/co-founders"
                  className="ia-console-outline-btn inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white px-4 text-xs font-semibold text-[#124034] transition hover:border-[#124034]"
                >
                  Find My Co-Founder →
                </Link>
              </div>
            </div>
          </div>

          {/* 5-Tab Bar: Desktop visible; on mobile these chips live inside the Filters drawer */}
          <div className="mt-6 hidden flex-wrap gap-2 border-b border-slate-200 pb-3 md:flex" role="tablist" aria-label="Founder cohorts">
            {TABS.map((t) => {
              const active = tab === t.id;
              const cnt = Number(tabCounts[t.id] || 0);
              return (
                <Link
                  key={t.id}
                  href={`/founders${t.id === "all" ? "" : `?tab=${t.id}`}`}
                  role="tab"
                  aria-selected={active}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition ${
                    active
                      ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-[#1d5744]"
                  }`}
                >
                  <span>{t.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {cnt.toLocaleString("en-IN")}
                  </span>
                </Link>
              );
            })}
          </div>

          <div className="mt-5">
            <FoundersFilterBar
              query={{ ...query, tab }}
              industries={industries}
              badges={tab === "yc" ? [] : stages}
              tabs={TABS}
              tabCounts={tabCounts}
            />
          </div>

          {total > 0 && (
            <p className="mt-4 text-xs text-slate-600">
              Showing <strong className="text-slate-900">{startIdx}–{endIdx}</strong> of{" "}
              <strong className="text-slate-900">{total.toLocaleString("en-IN")}</strong>{" "}
              {TABS.find((t) => t.id === tab)?.label || "founders"}
            </p>
          )}

          {founders.length ? (
            <>
              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {founders.map((f) => (
                  <article
                    key={f._id}
                    className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-[#1d5744] hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex min-w-0 items-center gap-3">
                          {f.photo ? (
                            <img
                              src={f.photo}
                              alt={f.name}
                              className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover"
                            />
                          ) : (
                            <span className="ia-console-check flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-[#f0f3ee] text-sm font-bold text-[#0a2e24]">
                              {f.name?.charAt(0)?.toUpperCase() || "F"}
                            </span>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <ProfileDetailTrigger
                                name={f.name}
                                subtitle={f.designation || "Founder"}
                                photo={f.photo}
                                isVerified={Boolean(f.isVerified)}
                                kind="founder"
                                profile={f}
                                className="text-sm text-slate-900"
                              />
                              {f.isVerified && (
                                <BadgeCheck size={14} className="shrink-0 text-[#1d6f42]" />
                              )}
                            </div>
                            <p className="truncate text-xs font-medium text-slate-500">
                              {f.designation || "Founder"}
                            </p>
                          </div>
                        </div>

                        {f.slug && (
                          <Link
                            href={`/startups/${f.slug}`}
                            className="inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-semibold text-[#0a2e24] transition hover:border-[#1d5744] hover:bg-[#eef3e8]"
                          >
                            Pitch <ArrowUpRight size={11} />
                          </Link>
                        )}
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {f.stage && (
                          <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            {f.stage}
                          </span>
                        )}
                        {f.industry && (
                          <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                            {f.industry}
                          </span>
                        )}
                      </div>

                      {f.bio && (
                        <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-600">
                          {f.bio}
                        </p>
                      )}

                      {f.location && (
                        <p className="mt-2 inline-flex items-center gap-1 text-[11px] text-slate-500">
                          <MapPin size={11} className="shrink-0" />
                          <span className="truncate">{f.location}</span>
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                      {f.slug ? (
                        <Link
                          href={`/startups/${f.slug}`}
                          className="inline-flex min-w-0 items-center gap-1.5 truncate font-semibold text-slate-900 hover:text-[#1d5744]"
                        >
                          <Building2 size={13} className="shrink-0 text-slate-400" />
                          <span className="truncate">{f.startupName}</span>
                        </Link>
                      ) : (
                        <span className="inline-flex min-w-0 items-center gap-1.5 truncate font-medium">
                          <Building2 size={13} className="shrink-0 text-slate-400" />
                          <span className="truncate">{f.startupName || "Startup"}</span>
                        </span>
                      )}

                      <CreditOutreachButtons
                        recipientType={f.recipientType || "founder"}
                        recipientId={f.recipientId || f._id}
                        recipientName={f.name}
                        hasEmail={Boolean(f.hasEmail)}
                        canChat={Boolean(f.canChat)}
                      />
                    </div>
                  </article>
                ))}
              </div>

              {pages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-3">
                  {page > 1 ? (
                    <Link
                      href={buildHref({ ...query, tab }, { page: page - 1 })}
                      className="ia-console-outline-btn inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800"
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
                      href={buildHref({ ...query, tab }, { page: page + 1 })}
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
            <div className="mt-9 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-center">
              <p className="font-semibold text-slate-900">
                {tab === "wtfund"
                  ? "No WTFund founders listed yet"
                  : `No founders found in ${TABS.find((t) => t.id === tab)?.label || "this tab"}`}
              </p>
              <p className="mt-1.5 text-sm text-slate-500">
                {tab === "wtfund"
                  ? "WTFund cohort startups added to Investor Ally will appear here automatically."
                  : "Try clearing filters or list a new startup on Investor Ally."}
              </p>
            </div>
          )}
        </div>
      </section>

      <PublicFooter />
    </main>
  );
}
