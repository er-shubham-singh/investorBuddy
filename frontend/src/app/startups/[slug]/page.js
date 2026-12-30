import { notFound } from "next/navigation";
import Link from "next/link";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import TiltIcon from "@/components/ui/TiltIcon";
import TiltCard3D from "@/components/ui/TiltCard3D";
import ExpressInterestModal from "@/components/projects/ExpressInterestModal";
import StartupActionsMenu from "@/components/projects/StartupActionsMenu";
import CardViewGate from "@/components/credits/CardViewGate";
import ExpandableText from "@/components/ui/ExpandableText";
import { API_URL } from "@/lib/config";
import {
  formatBidderCount,
  formatCurrency,
  formatFullCurrency,
  getBidStatusMeta,
  getFundingPercent,
  getStageBadgeStyle,
} from "@/lib/format";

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

function normalizeUrl(url) {
  if (!url) return "";
  const trimmed = String(url).trim();
  if (!trimmed) return "";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function getRoleBadgeClass(role) {
  const r = String(role || "").toLowerCase();
  if (r.includes("marketing")) return "border-pink-200 bg-pink-50 text-pink-700";
  if (r === "hop" || r.includes("product")) return "border-violet-200 bg-violet-50 text-violet-700";
  if (r === "hot" || r.includes("tech")) return "border-sky-200 bg-sky-50 text-sky-700";
  if (r === "hod" || r.includes("design")) return "border-amber-200 bg-amber-50 text-amber-800";
  return "border-indigo-200 bg-indigo-50 text-indigo-700";
}

function formatShortDate(dateValue) {
  if (!dateValue) return "";
  try {
    return new Date(dateValue).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

export default async function ProjectDetail({ params }) {
  const { slug } = await params;
  const project = await getProject(slug);
  if (!project) notFound();

  const pct = getFundingPercent(project.fundingRaised, project.fundingRequired);
  const traction = project.traction || {};
  const rounds = project.fundingRounds || [];
  const recentBids = project.recentBids || [];
  const tags = Array.isArray(project.tags) ? project.tags : [];
  const team = Array.isArray(project.team) ? project.team : [];

  const stageLabel = project.stage || "Pre-Seed";
  const bidType = project.bidType || "Equity";
  const bidStatus = project.bidStatus || "open";
  const bidCount = Number(project.bidCount ?? project.interestsCount ?? 0);
  const totalBidAmount = Number(project.totalBidAmount || 0);
  const minBidAmount = Number(project.minBidAmount || project.minTicketSize || 10000);
  const statusMeta = getBidStatusMeta(bidStatus);
  const websiteHref = normalizeUrl(project.website);
  const pitchDeckHref = normalizeUrl(project.pitchDeckUrl);

  const tractionItems = [
    { label: "Monthly Revenue", value: traction.monthlyRevenue, icon: "CircleDollarSign", tone: "emerald" },
    { label: "Active Users / Clients", value: traction.activeUsers, icon: "Users", tone: "indigo" },
    { label: "Growth Rate", value: traction.growthRateMoM, icon: "TrendingUp", tone: "sky" },
    { label: "Key Milestone", value: traction.keyMilestone, icon: "Award", tone: "amber" },
  ].filter((item) => Boolean(item.value));

  const secondaryMemoCards = [
    { title: "Business Model", text: project.businessModel, icon: "Briefcase" },
    { title: "Market Opportunity", text: project.marketOpportunity, icon: "Globe2" },
    { title: "Competitive Advantage", text: project.uniqueValueProposition, icon: "Sparkles" },
    { title: "Use of Funds", text: project.useOfFunds, icon: "Target" },
  ].filter((item) => Boolean(item.text));

  const heroSubtitle = project.tagline || project.shortDescription || "";

  const sectionLinks = [
    { href: "#overview", label: "Overview" },
    { href: "#bidding", label: `Bids (${bidCount})` },
    tractionItems.length > 0 && { href: "#traction", label: "Traction" },
    (rounds.length > 0 || (project.roundsRaisedCount || 0) > 0) && { href: "#funding", label: "Funding" },
    (project.problemStatement || project.proposedSolution || secondaryMemoCards.length > 0) && {
      href: "#memo",
      label: "Deal Memo",
    },
    (project.founder?.name || team.length > 0) && { href: "#team", label: "Leadership" },
  ].filter(Boolean);

  return (
    <main className="min-h-screen bg-slate-50/60">
      <PublicNav />

      <CardViewGate
        recipientType="startup"
        recipientId={String(project._id)}
        title={project.name}
        subtitle={[project.industry, project.stage].filter(Boolean).join(" · ")}
      >
      {/* Editorial Hero Header */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-white">
        <div className="hero-grid pointer-events-none absolute inset-0 opacity-60" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-indigo-400/12 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-emerald-400/12 blur-3xl"
        />

        <div className="relative mx-auto max-w-7xl px-4 pb-7 pt-5 sm:px-5 md:px-8 md:pb-12 md:pt-8">
          {/* Top Breadcrumb Bar */}
          <div className="flex items-center justify-between gap-2">
            <nav className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-slate-500">
              <Link
                href="/startups"
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-white/90 px-3 py-1 text-slate-700 shadow-xs transition hover:border-indigo-300 hover:text-indigo-700"
              >
                ← <span className="hidden sm:inline">All Projects</span>
                <span className="sm:hidden">Back</span>
              </Link>
              <span className="text-slate-300">/</span>
              <span className="truncate font-semibold text-slate-900">{project.name}</span>
            </nav>

            <div className="flex shrink-0 items-center gap-2">
              {project.isVerified && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 sm:px-3 sm:text-xs">
                  <TiltIcon iconName="BadgeCheck" size={13} />
                  <span className="hidden sm:inline">Verified Listing</span>
                  <span className="sm:hidden">Verified</span>
                </span>
              )}
              {websiteHref && (
                <a
                  href={websiteHref}
                  target="_blank"
                  rel="noreferrer"
                  className="hidden items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50/70 px-3.5 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 sm:inline-flex"
                >
                  {project.website.replace(/^https?:\/\//i, "").replace(/\/$/, "")}
                  <TiltIcon iconName="ExternalLink" size={12} />
                </a>
              )}
            </div>
          </div>

          {/* 2-Column Hero */}
          <div className="mt-5 grid items-center gap-6 sm:mt-7 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
            {/* Left Identity Column */}
            <div className="min-w-0">
              {/* One-line Infinite Left-to-Right Loop: Stage, Bidding Status, Bid Type, Industry & Tags */}
              {(() => {
                const baseChips = [
                  {
                    key: "stage",
                    label: stageLabel,
                    icon: "Layers",
                    cls: `border ${getStageBadgeStyle(stageLabel)}`,
                  },
                  {
                    key: "status",
                    label: statusMeta.label,
                    dotClass: statusMeta.dotClass,
                    cls: `border ${statusMeta.badgeClass}`,
                  },
                  bidType && {
                    key: "bidType",
                    label: bidType,
                    cls: "border border-slate-200 bg-white text-slate-700",
                  },
                  project.industry && {
                    key: "industry",
                    label: project.industry,
                    cls: "border border-emerald-200 bg-emerald-50 text-emerald-800",
                  },
                  ...tags.map((t, i) => ({
                    key: `tag-${i}-${t}`,
                    label: `#${t}`,
                    cls: "border border-emerald-200/80 bg-emerald-50/70 text-emerald-800",
                  })),
                ].filter(Boolean);

                // Ensure half-track is rich enough to fill mobile & desktop seamlessly
                const halfChips =
                  baseChips.length < 6 ? [...baseChips, ...baseChips] : baseChips;
                const loopChips = [...halfChips, ...halfChips];

                return (
                  <div className="marquee-mask w-full overflow-hidden py-0.5">
                    <div className="marquee-track-ltr items-center gap-2 pr-2">
                      {loopChips.map((chip, idx) => (
                        <span
                          key={`${chip.key}-${idx}`}
                          aria-hidden={idx >= halfChips.length ? "true" : undefined}
                          className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold sm:text-xs ${chip.cls}`}
                        >
                          {chip.icon && <TiltIcon iconName={chip.icon} size={11} />}
                          {chip.dotClass && (
                            <span className={`h-1.5 w-1.5 rounded-full ${chip.dotClass}`} />
                          )}
                          {chip.label}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Crest + Title */}
              <div className="mt-4 flex items-center gap-3.5 sm:mt-5 sm:gap-4">
                <div className="icon-3d-orb flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl text-xl font-bold text-emerald-300 shadow-lg sm:h-16 sm:w-16 sm:rounded-2xl sm:text-2xl">
                  {project.coverImage ? (
                    <img src={project.coverImage} alt={project.name} className="h-full w-full object-cover" />
                  ) : (
                    project.name?.charAt(0)?.toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <h1 className="break-words text-2xl font-bold tracking-tight text-slate-950 sm:text-4xl lg:text-[42px] lg:leading-[1.1]">
                    {project.name}
                  </h1>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs font-medium text-slate-500">
                    {project.industry && <span>{project.industry}</span>}
                    {project.location && (
                      <span className="inline-flex items-center gap-1">
                        <TiltIcon iconName="MapPin" size={12} /> {project.location}
                      </span>
                    )}
                    {project.foundedYear && <span className="hidden sm:inline">Est. {project.foundedYear}</span>}
                  </div>
                </div>
              </div>

              {/* Subtitle / Pitch (collapsed on mobile with View more) */}
              {heroSubtitle && (
                <ExpandableText
                  text={heroSubtitle}
                  mobileLines={3}
                  minChars={120}
                  className="mt-4 max-w-2xl text-sm leading-6 text-slate-600 sm:mt-5 sm:text-lg sm:leading-7"
                />
              )}

              {/* Hero Action Buttons (Dropdown on mobile, inline row on desktop) */}
              <StartupActionsMenu
                projectName={project.name}
                websiteHref={websiteHref}
                pitchDeckHref={pitchDeckHref}
                bidCount={bidCount}
                ownerUserId={project.ownerUserId || ""}
                ownerName={project.ownerName || project.name}
                ownerCanChat={Boolean(project.ownerCanChat)}
                ownerHasEmail={Boolean(project.ownerHasEmail)}
              />
            </div>

            {/* Right Showcase Frame */}
            <div className="relative">
              <div className="vuronix-surface relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-950 via-indigo-950 to-emerald-950 shadow-xl shadow-indigo-950/15 sm:rounded-3xl sm:shadow-2xl">
                {project.coverImage ? (
                  <img
                    src={project.coverImage}
                    alt={`${project.name} showcase`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="relative flex h-full w-full flex-col items-center justify-center p-8 text-center">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_25%,rgba(16,185,129,0.28),transparent_48%),radial-gradient(circle_at_80%_75%,rgba(99,102,241,0.34),transparent_48%)]" />
                    <span className="relative flex h-20 w-20 items-center justify-center rounded-3xl border border-white/15 bg-white/10 text-4xl font-extrabold text-emerald-300 backdrop-blur-md">
                      {project.name?.charAt(0)?.toUpperCase()}
                    </span>
                    <p className="relative mt-4 text-lg font-semibold text-white">{project.name}</p>
                    <p className="relative mt-1 text-xs font-medium text-slate-300">
                      {project.industry || "Venture"} · {stageLabel} Deal Room
                    </p>
                  </div>
                )}

                {/* Subtle Bottom Overlay Bar */}
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent px-5 pb-4 pt-10 text-white">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-emerald-300">
                      {stageLabel} Round · {bidType}
                    </p>
                    <p className="truncate text-sm font-semibold">
                      {pct}% of {formatCurrency(project.fundingRequired)} goal
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-white/20 bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-md">
                    {bidCount} {bidCount === 1 ? "Bid" : "Bids"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Card Executive KPI Strip (compact 2x2 grid on mobile) */}
          <div className="mt-6 grid grid-cols-2 gap-2.5 sm:mt-8 sm:gap-3 lg:grid-cols-4">
            <TiltCard3D intensity={5} lift={-3} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:rounded-2xl sm:p-4">
              <div className="card-3d-depth flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-slate-500 sm:text-[11px]">Total Bidders</p>
                  <p className="mt-0.5 text-lg font-bold text-slate-950 sm:mt-1 sm:text-2xl">{bidCount}</p>
                  <p className="hidden text-[11px] text-slate-500 sm:block">{bidCount === 1 ? "investor participating" : "investors participating"}</p>
                </div>
                <TiltIcon iconName="Users" variant="glass" size={16} className="hidden h-10 w-10 text-indigo-600 sm:flex" />
              </div>
            </TiltCard3D>

            <TiltCard3D intensity={5} lift={-3} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:rounded-2xl sm:p-4">
              <div className="card-3d-depth flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-slate-500 sm:text-[11px]">Bid Volume</p>
                  <p className="mt-0.5 truncate text-lg font-bold text-emerald-700 sm:mt-1 sm:text-2xl">{formatCurrency(totalBidAmount)}</p>
                  <p className="hidden text-[11px] text-slate-500 sm:block">{bidType} structure</p>
                </div>
                <TiltIcon iconName="TrendingUp" variant="emerald" size={16} className="hidden h-10 w-10 sm:flex" />
              </div>
            </TiltCard3D>

            <TiltCard3D intensity={5} lift={-3} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:rounded-2xl sm:p-4">
              <div className="card-3d-depth flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-slate-500 sm:text-[11px]">Raised / Target</p>
                  <p className="mt-0.5 truncate text-lg font-bold text-slate-950 sm:mt-1 sm:text-2xl">{formatCurrency(project.fundingRaised)}</p>
                  <p className="truncate text-[10px] text-slate-500 sm:text-[11px]">of {formatCurrency(project.fundingRequired)} ({pct}%)</p>
                </div>
                <TiltIcon iconName="Target" variant="glass" size={16} className="hidden h-10 w-10 text-emerald-700 sm:flex" />
              </div>
            </TiltCard3D>

            <TiltCard3D intensity={5} lift={-3} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:rounded-2xl sm:p-4">
              <div className="card-3d-depth flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-slate-500 sm:text-[11px]">Min. Bid</p>
                  <p className="mt-0.5 truncate text-lg font-bold text-slate-950 sm:mt-1 sm:text-2xl">{formatCurrency(minBidAmount)}</p>
                  <p className="truncate text-[10px] text-slate-500 sm:text-[11px]">
                    {project.valuation ? `Cap ${formatCurrency(project.valuation)}` : "Open valuation"}
                  </p>
                </div>
                <TiltIcon iconName="CircleDollarSign" variant="orb" size={16} className="hidden h-10 w-10 text-emerald-300 sm:flex" />
              </div>
            </TiltCard3D>
          </div>
        </div>
      </section>

      {/* Sticky Section Anchor Bar */}
      <div className="border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto px-4 py-2.5 sm:gap-2 sm:px-5 sm:py-3 md:px-8">
          {sectionLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="shrink-0 rounded-full border border-slate-200/80 bg-slate-50/70 px-3 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 sm:border-transparent sm:bg-transparent sm:px-3.5 sm:py-1.5 sm:text-xs"
            >
              {item.label}
            </a>
          ))}
        </div>
      </div>

      {/* Main Content + Sticky Deal Room Sidebar */}
      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:gap-8 sm:px-5 sm:py-10 md:px-8 lg:grid-cols-[1fr_380px] lg:gap-10 lg:py-12">
        <div className="min-w-0 space-y-5 sm:space-y-8">
          {/* Executive Summary */}
          <div
            id="overview"
            className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:rounded-3xl sm:p-6 md:p-8"
          >
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-600 sm:text-xs">
              <TiltIcon iconName="FileText" size={13} /> Executive Summary
            </p>
            <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">
              About {project.name}
            </h2>
            <ExpandableText
              text={
                project.fullDescription ||
                project.shortDescription ||
                project.tagline ||
                `${project.name} is an active ${stageLabel} opportunity in ${project.industry || "technology"} open for investor bids on Investor Ally.`
              }
              mobileLines={4}
              minChars={180}
              className="mt-3 max-w-[70ch] text-sm leading-6 text-slate-600 sm:mt-4 sm:text-[15px] sm:leading-7"
            />
          </div>

          {/* Investor Bidding Orderbook */}
          <div
            id="bidding"
            className="scroll-mt-24 overflow-hidden rounded-3xl border border-indigo-200/80 bg-white shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100 bg-indigo-50/40 px-6 py-5 md:px-8">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-700">
                  <TiltIcon iconName="Users" size={13} /> Live Investor Interest
                </p>
                <h2 className="mt-1 text-xl font-semibold text-slate-950">
                  {formatBidderCount(bidCount)}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-indigo-200 bg-white px-3 py-1 text-xs font-semibold text-indigo-700">
                  {bidType} Round
                </span>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  {formatFullCurrency(totalBidAmount)} Total Bids
                </span>
              </div>
            </div>

            <div className="p-6 md:px-8">
              {recentBids.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {recentBids.map((bid) => (
                    <div
                      key={bid._id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-xs font-bold text-emerald-300">
                          {bid.investorName?.charAt(0)?.toUpperCase() || "I"}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-950">
                            {bid.investorName}
                            {bid.organization ? (
                              <span className="ml-1.5 text-xs font-normal text-slate-500">
                                ({bid.organization})
                              </span>
                            ) : null}
                          </p>
                          <p className="text-xs text-slate-500">
                            {bid.investorType || "Investor"} · {bid.bidType || bidType}
                            {bid.equityPercent > 0 ? ` · ${bid.equityPercent}% equity` : ""}
                            {bid.createdAt ? ` · ${formatShortDate(bid.createdAt)}` : ""}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-emerald-700">
                          {formatFullCurrency(bid.ticketAmount)}
                        </p>
                        <span
                          className={`mt-0.5 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            bid.status === "invested"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-indigo-100 text-indigo-700"
                          }`}
                        >
                          {bid.status === "invested" ? "Committed" : "Active Bid"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-8 text-center">
                  <TiltIcon iconName="CircleDollarSign" variant="glass" size={20} className="h-11 w-11 text-indigo-600" />
                  <p className="mt-3 text-sm font-semibold text-slate-900">
                    {bidCount > 0 ? `${formatBidderCount(bidCount)} (${formatFullCurrency(totalBidAmount)})` : "No public bids yet"}
                  </p>
                  <p className="mt-1 max-w-md text-xs text-slate-500">
                    {bidCount > 0
                      ? "Previous bids have been recorded for this round. Use the deal room panel to submit your own bid."
                      : `Be the first investor to place a ${bidType} bid on ${project.name}.`}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Traction Metrics */}
          {tractionItems.length > 0 && (
            <div id="traction" className="scroll-mt-24 space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Verified Progress</p>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Traction &amp; Highlights</h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {tractionItems.map((item) => (
                  <TiltCard3D
                    key={item.label}
                    intensity={5}
                    lift={-3}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                  >
                    <div className="card-3d-depth flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-slate-500">{item.label}</p>
                        <p className="mt-1.5 text-lg font-bold text-slate-950">{item.value}</p>
                      </div>
                      <TiltIcon iconName={item.icon} variant="glass" size={17} className="h-10 w-10 shrink-0 text-emerald-700" />
                    </div>
                  </TiltCard3D>
                ))}
              </div>
            </div>
          )}

          {/* Problem vs Solution + Deal Memo Cards */}
          {(project.problemStatement || project.proposedSolution || secondaryMemoCards.length > 0) && (
            <div id="memo" className="scroll-mt-24 space-y-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Investment Thesis</p>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Deal Memo</h2>
              </div>

              {(project.problemStatement || project.proposedSolution) && (
                <div className="grid gap-3.5 sm:gap-4 md:grid-cols-2">
                  {project.problemStatement && (
                    <div className="rounded-2xl border border-rose-200/70 bg-white p-5 shadow-xs sm:rounded-3xl sm:p-6">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
                        The Problem
                      </span>
                      <ExpandableText
                        text={project.problemStatement}
                        mobileLines={3}
                        minChars={160}
                        className="mt-3 text-sm leading-6 text-slate-600 sm:leading-7"
                        buttonClassName="text-rose-700"
                      />
                    </div>
                  )}
                  {project.proposedSolution && (
                    <div className="rounded-2xl border border-emerald-200/70 bg-white p-5 shadow-xs sm:rounded-3xl sm:p-6">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                        The Solution
                      </span>
                      <ExpandableText
                        text={project.proposedSolution}
                        mobileLines={3}
                        minChars={160}
                        className="mt-3 text-sm leading-6 text-slate-600 sm:leading-7"
                      />
                    </div>
                  )}
                </div>
              )}

              {secondaryMemoCards.length > 0 && (
                <div className="grid gap-3.5 sm:gap-4 md:grid-cols-2">
                  {secondaryMemoCards.map((card) => (
                    <div
                      key={card.title}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:rounded-3xl sm:p-6"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                          <TiltIcon iconName={card.icon} size={16} />
                        </span>
                        <h3 className="text-base font-semibold text-slate-950">{card.title}</h3>
                      </div>
                      <ExpandableText
                        text={card.text}
                        mobileLines={3}
                        minChars={150}
                        className="mt-3 text-sm leading-6 text-slate-600 sm:leading-7"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Funding Rounds Vertical Timeline */}
          {(rounds.length > 0 || (project.roundsRaisedCount || 0) > 0) && (
            <div
              id="funding"
              className="scroll-mt-24 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs md:p-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    <TiltIcon iconName="Clock" size={13} /> Capital History
                  </p>
                  <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">
                    Prior Funding Rounds ({project.roundsRaisedCount || rounds.length})
                  </h2>
                </div>
                <span className="rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1 text-xs font-semibold text-amber-800">
                  {formatCurrency(project.fundingRaised)} Raised to Date
                </span>
              </div>

              {rounds.length > 0 ? (
                <div className="relative mt-6 space-y-4 pl-8 before:absolute before:bottom-3 before:left-3 before:top-3 before:w-px before:bg-slate-200">
                  {rounds.map((round, index) => (
                    <div
                      key={`${round.roundName}-${index}`}
                      className="relative flex flex-col justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/75 p-4 sm:flex-row sm:items-center"
                    >
                      <span className="absolute -left-8 top-4 flex h-6 w-6 items-center justify-center rounded-full bg-slate-950 text-[11px] font-bold text-emerald-300 ring-4 ring-white">
                        {index + 1}
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-slate-950">{round.roundName || round.stage}</p>
                          {round.date && (
                            <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-slate-500 border border-slate-200">
                              {round.date}
                            </span>
                          )}
                        </div>
                        {round.leadInvestors?.length > 0 && (
                          <p className="mt-1 text-xs text-slate-600">
                            Backed by: <strong className="text-slate-900">{round.leadInvestors.join(", ")}</strong>
                          </p>
                        )}
                        {round.notes && <p className="mt-1 text-xs text-slate-500">{round.notes}</p>}
                      </div>
                      <div className="text-left sm:text-right">
                        <p className="text-base font-bold text-emerald-700">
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
                <p className="mt-4 text-sm text-slate-600">
                  This project has completed {project.roundsRaisedCount} prior funding round(s).
                </p>
              )}
            </div>
          )}

          {/* Leadership & Department Heads */}
          {(project.founder?.name || team.length > 0) && (
            <div id="team" className="scroll-mt-24 space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">The People Behind It</p>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">
                  Leadership &amp; Department Heads
                </h2>
              </div>

              {project.founder?.name && (
                <div className="rounded-3xl border border-slate-900 bg-slate-950 p-6 text-white shadow-lg">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-400/20 text-xl font-bold text-emerald-300 ring-1 ring-emerald-400/40">
                      {project.founder.name.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <span className="inline-block rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                        {project.founder.designation || "Project Lead"}
                      </span>
                      <p className="mt-1.5 text-lg font-semibold text-white">{project.founder.name}</p>
                      {project.founder.bio && (
                        <ExpandableText
                          text={project.founder.bio}
                          mobileLines={3}
                          minChars={140}
                          className="mt-1.5 text-sm leading-6 text-slate-300"
                          buttonClassName="text-emerald-300"
                        />
                      )}
                    </div>
                  </div>
                </div>
              )}

              {team.length > 0 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  {team.map((member, idx) => (
                    <TiltCard3D
                      key={`${member.role}-${member.name}-${idx}`}
                      intensity={5}
                      lift={-3}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                    >
                      <div className="card-3d-depth flex items-start gap-3.5">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-emerald-500 text-sm font-bold text-white shadow-sm">
                          {member.name?.charAt(0)?.toUpperCase() || "T"}
                        </span>
                        <div className="min-w-0">
                          <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${getRoleBadgeClass(member.role)}`}>
                            {member.role}
                          </span>
                          <p className="mt-1.5 font-semibold text-slate-950">{member.name}</p>
                          {member.bio && (
                            <ExpandableText
                              text={member.bio}
                              mobileLines={2}
                              minChars={110}
                              className="mt-1 text-xs leading-5 text-slate-600"
                            />
                          )}
                          {(member.email || member.linkedin) && (
                            <div className="mt-2.5 flex flex-wrap items-center gap-2">
                              {member.email && (
                                <a
                                  href={`mailto:${member.email}`}
                                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700"
                                >
                                  {member.email}
                                </a>
                              )}
                              {member.linkedin && (
                                <a
                                  href={normalizeUrl(member.linkedin)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-700 transition hover:bg-sky-100"
                                >
                                  LinkedIn <TiltIcon iconName="ExternalLink" size={10} />
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </TiltCard3D>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Institutional Deal Room Sidebar */}
        <aside className="h-fit lg:sticky lg:top-24">
          <div className="vuronix-surface overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-950/8">
            <div className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-500" />

            <div className="p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <TiltIcon iconName="Layers" size={12} /> Current Stage
                  </p>
                  <p className="mt-1 text-2xl font-bold tracking-tight text-slate-950">{stageLabel}</p>
                </div>
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${statusMeta.badgeClass}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
                  {statusMeta.label}
                </span>
              </div>

              {/* Funding Progress */}
              <div className="mt-5 rounded-2xl border border-slate-100 bg-slate-50/90 p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-lg font-bold text-slate-950">{formatCurrency(project.fundingRaised)}</span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    {pct}% Funded
                  </span>
                </div>
                <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-emerald-500 to-teal-400 transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Raised so far</span>
                  <span className="font-semibold text-slate-700">Goal {formatFullCurrency(project.fundingRequired)}</span>
                </div>
              </div>

              {/* Key Bid Metrics Grid */}
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-700">Bidders</p>
                  <p className="mt-0.5 text-base font-bold text-slate-950">{bidCount} People</p>
                </div>
                <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">Total Bids</p>
                  <p className="mt-0.5 text-base font-bold text-emerald-800">{formatCurrency(totalBidAmount)}</p>
                </div>
              </div>

              {/* Deal Terms Table */}
              <dl className="mt-5 divide-y divide-slate-100 text-sm">
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-xs text-slate-500">Min. Bid Amount</dt>
                  <dd className="font-semibold text-slate-950">{formatFullCurrency(minBidAmount)}</dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-xs text-slate-500">Bid Type</dt>
                  <dd className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800">{bidType}</dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-xs text-slate-500">Valuation Cap</dt>
                  <dd className="font-semibold text-slate-950">
                    {project.valuation ? formatCurrency(project.valuation) : "Negotiable"}
                  </dd>
                </div>
                {project.equityOffered > 0 && (
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-xs text-slate-500">Equity Offered</dt>
                    <dd className="font-semibold text-slate-950">{project.equityOffered}%</dd>
                  </div>
                )}
                {project.roundsRaisedCount > 0 && (
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-xs text-slate-500">Prior Rounds</dt>
                    <dd className="font-semibold text-slate-950">{project.roundsRaisedCount}</dd>
                  </div>
                )}
              </dl>

              {/* CTA Stack */}
              <ExpressInterestModal
                projectId={project._id}
                projectName={project.name}
                projectSlug={project.slug}
                stage={stageLabel}
                bidType={bidType}
                bidStatus={bidStatus}
                bidCount={bidCount}
                totalBidAmount={totalBidAmount}
                minTicketSize={minBidAmount}
                triggerLabel="Place Bid on This Project"
              />

              {pitchDeckHref && (
                <a
                  href={pitchDeckHref}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 flex h-11 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
                >
                  View Pitch Deck <TiltIcon iconName="FileText" size={15} />
                </a>
              )}

              {websiteHref && (
                <a
                  href={websiteHref}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2.5 flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-800 transition hover:border-indigo-300 hover:bg-slate-50"
                >
                  Visit Project Website <TiltIcon iconName="ExternalLink" size={15} />
                </a>
              )}

              {/* Trust Strip */}
              <div className="mt-5 flex items-center justify-center gap-2 border-t border-slate-100 pt-4 text-[11px] font-medium text-slate-500">
                <TiltIcon iconName="ShieldCheck" size={13} className="text-emerald-600" />
                <span>Admin-verified deal room · INR (₹) bidding</span>
              </div>
            </div>
          </div>
        </aside>
      </section>
      </CardViewGate>

      <PublicFooter />
    </main>
  );
}
