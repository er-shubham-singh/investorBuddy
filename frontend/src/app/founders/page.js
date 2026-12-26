import Link from "next/link";
import { ArrowLeft, ArrowRight, BadgeCheck, Building2, Mail, Search, Users } from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import CreditOutreachButtons from "@/components/credits/CreditOutreachButtons";
import { API_URL } from "@/lib/config";

async function getFounders(searchParams) {
  const params = new URLSearchParams();
  if (searchParams.search) params.set("search", searchParams.search);
  if (searchParams.industry) params.set("industry", searchParams.industry);
  if (searchParams.role) params.set("role", searchParams.role);
  if (searchParams.contact) params.set("contact", searchParams.contact);
  const page = Math.max(Number(searchParams.page) || 1, 1);
  params.set("page", String(page));
  params.set("limit", "24");

  try {
    const r = await fetch(`${API_URL}/founders?${params}`, { cache: "no-store" });
    if (!r.ok) return { founders: [], industries: [], pagination: { page: 1, limit: 24, total: 0, pages: 0 } };
    const data = (await r.json()).data || {};
    return {
      founders: data.founders || [],
      industries: data.industries || [],
      pagination: data.pagination || { page, limit: 24, total: 0, pages: 0 },
    };
  } catch {
    return { founders: [], industries: [], pagination: { page: 1, limit: 24, total: 0, pages: 0 } };
  }
}

function buildHref(query, overrides = {}) {
  const merged = { ...query, ...overrides };
  const params = new URLSearchParams();
  if (merged.search) params.set("search", merged.search);
  if (merged.industry) params.set("industry", merged.industry);
  if (merged.role) params.set("role", merged.role);
  if (merged.contact) params.set("contact", merged.contact);
  if (merged.page && Number(merged.page) > 1) params.set("page", String(merged.page));
  const qs = params.toString();
  return qs ? `/founders?${qs}` : "/founders";
}

export default async function FoundersPage({ searchParams }) {
  const query = await searchParams;
  const { founders, industries, pagination } = await getFounders(query);
  const total = Number(pagination.total || 0);
  const page = Number(pagination.page || 1);
  const pages = Number(pagination.pages || 1);
  const startIdx = total > 0 ? (page - 1) * pagination.limit + 1 : 0;
  const endIdx = Math.min(page * pagination.limit, total);

  return (
    <main className="min-h-screen">
      <PublicNav />

      <section className="section-white border-b border-slate-200 py-8 md:py-10">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
          <div className="ia-console-hero rounded-2xl border border-slate-200/90 bg-[#f0f3ee] px-6 py-7 sm:px-10 sm:py-9">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <p className="ia-console-check inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1d5744]">
                  <Users size={14} /> YC Founders Directory
                </p>
                <h1 className="mt-2 text-2xl font-medium tracking-tight text-slate-900 sm:text-3xl">
                  Discover {total > 0 ? `${total.toLocaleString("en-IN")} ` : ""}verified founders &amp; operators
                </h1>
                <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
                  Connect with YC alumni founders, CEOs, CTOs, and builders across software, fintech, AI, healthcare, and consumer startups.
                </p>
              </div>
              <Link
                href="/co-founders"
                className="ia-console-outline-btn inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white px-4 text-xs font-semibold text-[#124034] transition hover:border-[#124034]"
              >
                Co-Founder Match →
              </Link>
            </div>
          </div>

          {/* Search & Filters */}
          <form
            action="/founders"
            method="GET"
            className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-3 sm:grid-cols-[1fr_150px_170px_170px_auto]"
          >
            <div className="relative flex items-center">
              <Search size={15} className="pointer-events-none absolute left-3.5 text-slate-400" />
              <input
                name="search"
                defaultValue={query.search || ""}
                placeholder="Search founder, company, role, or industry..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm outline-none focus:border-[#1d5744] focus:bg-white"
              />
            </div>

            <select
              name="role"
              defaultValue={query.role || ""}
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-[#1d5744]"
            >
              <option value="">All Roles</option>
              <option value="Founder">Founder</option>
              <option value="CEO">CEO</option>
              <option value="CTO">CTO</option>
              <option value="COO">COO</option>
              <option value="CPO">CPO</option>
            </select>

            <select
              name="industry"
              defaultValue={query.industry || ""}
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-[#1d5744]"
            >
              <option value="">All Industries</option>
              {industries.map((ind) => (
                <option key={ind} value={ind}>
                  {ind}
                </option>
              ))}
            </select>

            <select
              name="contact"
              defaultValue={query.contact || ""}
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-[#1d5744]"
            >
              <option value="">All Contacts</option>
              <option value="email">Mail Available</option>
              <option value="chat">Chat Available</option>
              <option value="both">Both Mail &amp; Chat</option>
            </select>

            <button
              type="submit"
              className="vuronix-gradient-btn h-10 rounded-xl px-5 text-xs font-semibold text-white"
            >
              Filter
            </button>
          </form>

          {/* Quick Contact Mode Filter Pills */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Outreach:
            </span>
            {[
              ["", "All Contacts"],
              ["email", "Mail Available"],
              ["chat", "Chat Available"],
              ["both", "Both Mail & Chat"],
            ].map(([val, lbl]) => {
              const active = (query.contact || "") === val;
              return (
                <Link
                  key={lbl}
                  href={buildHref(query, { contact: val, page: 1 })}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-[#1d5744]"
                  }`}
                >
                  {lbl}
                </Link>
              );
            })}
          </div>

          {total > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <p>
                Showing <strong className="text-slate-900">{startIdx}–{endIdx}</strong> of{" "}
                <strong className="text-slate-900">{total.toLocaleString("en-IN")}</strong> founders
              </p>
              {(query.search || query.role || query.industry || query.contact) && (
                <Link href="/founders" className="font-semibold text-[#1d5744] hover:underline">
                  Clear filters
                </Link>
              )}
            </div>
          )}

          {founders.length ? (
            <>
              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {founders.map((f) => (
                  <article
                    key={f._id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-[#1d5744] hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="ia-console-check flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-[#0a2e24]">
                            {f.name?.charAt(0)?.toUpperCase() || "F"}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <h2 className="truncate text-sm font-semibold text-slate-900">
                                {f.name}
                              </h2>
                              {f.isVerified && (
                                <BadgeCheck size={14} className="ia-console-check shrink-0 text-[#1d6f42]" />
                              )}
                            </div>
                            <p className="truncate text-xs font-medium text-slate-500">
                              {f.jobTitle || "Founder"}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {f.badge && (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            {f.badge}
                          </span>
                        )}
                        {f.industry && (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                            {f.industry}
                          </span>
                        )}
                      </div>

                      {f.description && (
                        <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-600">
                          {f.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                      <span className="inline-flex min-w-0 items-center gap-1.5 truncate font-medium">
                        <Building2 size={13} className="shrink-0 text-slate-400" />
                        <span className="truncate">{f.company || "YC Startup"}</span>
                      </span>
                      <CreditOutreachButtons
                        recipientType="founder"
                        recipientId={f._id}
                        recipientName={f.name}
                        hasEmail={Boolean(f.hasEmail ?? f.email)}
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
                      href={buildHref(query, { page: page - 1 })}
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
                      href={buildHref(query, { page: page + 1 })}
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
            <div className="mt-9 rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
              <p className="font-semibold text-slate-900">No founders match your search</p>
              <p className="mt-1.5 text-sm text-slate-500">Try clearing filters or searching another keyword.</p>
            </div>
          )}
        </div>
      </section>

      <PublicFooter />
    </main>
  );
}
