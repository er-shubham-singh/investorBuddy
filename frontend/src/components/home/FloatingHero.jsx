"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import TiltIcon from "@/components/ui/TiltIcon";
import TiltCard3D from "@/components/ui/TiltCard3D";
import MyProjectsLink from "@/components/projects/MyProjectsLink";
import { formatCurrency } from "@/lib/format";

export default function FloatingHero({ stats }) {
  const shouldReduceMotion = useReducedMotion();

  const floatingChips = [
    // Left column (4 staggered chips)
    {
      position: "lg:left-2 lg:top-4 xl:left-6",
      href: "/startups?stage=Pre-Seed",
      icon: "Sparkles",
      variant: "orb",
      title: "Pre-Seed Projects",
      sub: stats ? `${stats.mvpCount || 0} Early Deals` : "Early Stage",
      delay: 0,
      yRange: [0, -7, 0],
      rotateRange: [-1.4, 0.9, -1.4],
    },
    {
      position: "lg:left-0 lg:top-28 xl:left-2",
      href: "/startups?lifecycleStage=MVP",
      icon: "Zap",
      variant: "glass",
      title: "MVP & Seed",
      sub: stats ? `${stats.mvpCount || 0} Early Stage` : "Prototype Stage",
      delay: 0.25,
      yRange: [0, 7, 0],
      rotateRange: [1.1, -0.8, 1.1],
    },
    {
      position: "lg:left-0 lg:bottom-28 xl:left-2",
      href: "/co-founders",
      icon: "Users",
      variant: "emerald",
      title: "Co-Founder Match",
      sub: "Builders Network",
      delay: 0.5,
      yRange: [0, -7, 0],
      rotateRange: [-1, 1.1, -1],
    },
    {
      position: "lg:left-4 lg:bottom-4 xl:left-10",
      href: "/startups?lifecycleStage=Multi-Round+Funded",
      icon: "Clock",
      variant: "glass",
      title: "MVP → 3+ Rounds",
      sub: stats?.totalRaised ? formatCurrency(stats.totalRaised) : "Multi-Stage",
      delay: 0.35,
      yRange: [0, 8, 0],
      rotateRange: [1.2, -1.2, 1.2],
    },

    // Right column (4 staggered chips)
    {
      position: "lg:right-2 lg:top-4 xl:right-6",
      href: "/investors",
      icon: "Globe2",
      variant: "emerald",
      title: "Global Investors",
      sub: stats ? `${stats.investorsCount || 0}+ Funds` : "Worldwide",
      delay: 0.4,
      yRange: [0, -8, 0],
      rotateRange: [1.4, -0.9, 1.4],
    },
    {
      position: "lg:right-0 lg:top-28 xl:right-2",
      href: "/startups?lifecycleStage=In-Market",
      icon: "TrendingUp",
      variant: "orb",
      title: "In-Market Traction",
      sub: stats ? `${stats.inMarketCount || 0} Live Deals` : "Revenue Stage",
      delay: 0.15,
      yRange: [0, 7, 0],
      rotateRange: [-1.1, 0.9, -1.1],
    },
    {
      position: "lg:right-0 lg:bottom-28 xl:right-2",
      href: "/investor-panel",
      icon: "ShieldCheck",
      variant: "glass",
      title: "Verified Deal Rooms",
      sub: "Direct Data Room",
      delay: 0.55,
      yRange: [0, -7, 0],
      rotateRange: [1, -1, 1],
    },
    {
      position: "lg:right-4 lg:bottom-4 xl:right-10",
      href: "/submit-startup",
      icon: "Rocket",
      variant: "orb",
      title: "External Startups",
      sub: stats ? `${stats.externalCount || 0} Open` : "Register & Raise",
      delay: 0.6,
      yRange: [0, 8, 0],
      rotateRange: [-1.2, 1.2, -1.2],
    },
  ];

  return (
    <section className="relative overflow-hidden border-b border-slate-200/70 pb-8 pt-6 md:pb-14 md:pt-10">
      {/* Grid & Ambient Pastel Orbs */}
      <div className="hero-grid absolute inset-0 opacity-75" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-10 h-80 w-80 rounded-full bg-indigo-400/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-12 h-80 w-80 rounded-full bg-teal-400/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-300/10 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-5 md:px-8">
        <div className="relative mx-auto flex max-w-7xl flex-col items-center justify-center py-2 lg:min-h-[430px] lg:px-52 lg:py-10 xl:px-60">
          {/* Desktop Surround Floating Compact Chips */}
          {floatingChips.map((chip) => (
            <motion.div
              key={chip.title}
              className={`hidden lg:block lg:absolute lg:z-20 ${chip.position}`}
              animate={
                shouldReduceMotion
                  ? undefined
                  : { y: chip.yRange, rotateZ: chip.rotateRange }
              }
              transition={
                shouldReduceMotion
                  ? undefined
                  : { duration: 5 + chip.delay, repeat: Infinity, ease: "easeInOut", delay: chip.delay }
              }
            >
              <TiltCard3D
                intensity={10}
                lift={-4}
                className="vuronix-surface rounded-full border border-indigo-200/80 bg-white/90 px-3 py-1.5 shadow-[0_10px_26px_-8px_rgba(79,70,229,0.22)] backdrop-blur-xl"
              >
                <Link href={chip.href} className="card-3d-depth flex items-center gap-2.5 whitespace-nowrap">
                  <TiltIcon
                    iconName={chip.icon}
                    variant={chip.variant}
                    float
                    size={14}
                    className="h-7 w-7 shrink-0 !rounded-full"
                  />
                  <div className="pr-1 leading-tight">
                    <p className="text-xs font-semibold text-slate-900">{chip.title}</p>
                    <p className="text-[10px] font-medium text-indigo-600">{chip.sub}</p>
                  </div>
                </Link>
              </TiltCard3D>
            </motion.div>
          ))}

          {/* Centered Hero Content */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: "easeOut" }}
            className="relative z-10 mx-auto max-w-2xl text-center"
          >
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-white/90 px-3.5 py-1 text-xs font-semibold text-indigo-700 shadow-sm backdrop-blur-md">
              <TiltIcon iconName="Sparkles" size={14} className="text-indigo-600" />
              <span>Verified Project Exchange &amp; Investor Bidding</span>
            </div>

            <h1 className="text-4xl font-semibold leading-[1.06] tracking-tight text-slate-950 sm:text-5xl md:text-6xl">
              Every startup stage meets{" "}
              <span className="vuronix-gradient-text">smart capital.</span>
            </h1>

            <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
              Discover admin-verified projects across <strong className="font-semibold text-slate-900">Pre-Seed</strong>, <strong className="font-semibold text-slate-900">Seed</strong>, and <strong className="font-semibold text-slate-900">Multi-Round</strong> stages — place bids in <strong className="font-semibold text-slate-900">₹ INR</strong> or submit your own project to raise.
            </p>

            <div className="mx-auto mt-6 grid w-full max-w-md grid-cols-2 gap-2.5 sm:max-w-none sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-3">
              <Link
                href="/startups"
                className="vuronix-gradient-btn inline-flex h-11 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold text-white transition hover:-translate-y-0.5 sm:h-12 sm:gap-2 sm:px-7 sm:text-sm"
              >
                Explore Startups <TiltIcon iconName="ArrowRight" size={15} />
              </Link>
              <Link
                href="/submit-startup"
                className="vuronix-surface inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-indigo-200 bg-white/90 px-3 text-xs font-semibold text-indigo-900 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-400 sm:h-12 sm:gap-2 sm:px-6 sm:text-sm"
              >
                <TiltIcon iconName="Plus" size={15} className="text-indigo-600" /> Add Your Project
              </Link>
              <MyProjectsLink variant="hero" className="col-span-2 sm:col-span-1" />
              <Link
                href="/investor-panel"
                className="vuronix-surface col-span-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-slate-200 bg-white/90 px-5 text-sm font-semibold text-slate-700 transition hover:-translate-y-0.5 hover:border-indigo-300 hover:text-indigo-700 sm:h-12 sm:w-auto"
              >
                <TiltIcon iconName="CircleDollarSign" size={16} className="text-teal-600" /> Investor Panel
              </Link>
            </div>
          </motion.div>

          {/* Mobile / Tablet Continuous Left-to-Right Moving Chips */}
          <div className="mt-6 w-full space-y-2 overflow-hidden lg:hidden">
            <div className="marquee-mask overflow-hidden">
              <div className="marquee-track-ltr items-center gap-2.5 py-1">
                {[...floatingChips.slice(0, 4), ...floatingChips.slice(0, 4)].map((chip, idx) => (
                  <Link
                    key={`row1-${chip.title}-${idx}`}
                    href={chip.href}
                    className="vuronix-surface inline-flex shrink-0 items-center gap-2 rounded-full border border-indigo-200/80 bg-white/95 px-3 py-1.5 shadow-sm backdrop-blur-md"
                  >
                    <TiltIcon iconName={chip.icon} variant={chip.variant} size={13} className="h-6 w-6 shrink-0 !rounded-full" />
                    <span className="text-xs font-semibold text-slate-900">{chip.title}</span>
                    <span className="text-[10px] font-medium text-indigo-600">· {chip.sub}</span>
                  </Link>
                ))}
              </div>
            </div>

            <div className="marquee-mask overflow-hidden">
              <div className="marquee-track-ltr-slow items-center gap-2.5 py-1">
                {[...floatingChips.slice(4, 8), ...floatingChips.slice(4, 8)].map((chip, idx) => (
                  <Link
                    key={`row2-${chip.title}-${idx}`}
                    href={chip.href}
                    className="vuronix-surface inline-flex shrink-0 items-center gap-2 rounded-full border border-indigo-200/80 bg-white/95 px-3 py-1.5 shadow-sm backdrop-blur-md"
                  >
                    <TiltIcon iconName={chip.icon} variant={chip.variant} size={13} className="h-6 w-6 shrink-0 !rounded-full" />
                    <span className="text-xs font-semibold text-slate-900">{chip.title}</span>
                    <span className="text-[10px] font-medium text-indigo-600">· {chip.sub}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
