"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, Clock, Compass, Rocket, TrendingUp, Users } from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import { API_URL } from "@/lib/config";

const FALLBACK = {
  eyebrow: "About Investor Ally",
  heading: "One independent platform connecting promising projects with verified investors.",
  description:
    "Investor Ally gives ambitious startup teams a transparent, admin-verified marketplace across Pre-Seed, Seed, and growth stages — enabling investors to discover, evaluate, and bid confidently in ₹ INR.",
  mission:
    "Empower early-stage and growth-stage startups with fair access to verified capital, while giving investors structured, trustworthy deal flow.",
  vision:
    "Become India's most trusted digital venture exchange where every startup listing is verified and every bid is transparent.",
  bannerImage: "",
  achievements: [
    { label: "Verification Process", value: "100% Admin-Reviewed" },
    { label: "Bidding Currency", value: "₹ INR Transparent" },
    { label: "Startup Stages", value: "Pre-Seed to Growth" },
  ],
  journey: [
    { year: "Phase 1", title: "Marketplace Foundation", text: "Built a dedicated, independent discovery platform for Pre-Seed, Seed, and Multi-Round ventures." },
    { year: "Phase 2", title: "Structured ₹ INR Bidding", text: "Launched investor-only bidding controls, live outbid alerts, and dedicated Startup & Investor panels." },
    { year: "Phase 3", title: "Payments & CMS Platform", text: "Added Razorpay listing checkout, Admin coupons, inquiry inbox, and full dynamic content management." },
  ],
  team: [
    { name: "Admin & Verification Team", role: "Due Diligence", bio: "Reviews every startup submission and edit before going live to investors." },
    { name: "Investor Relations", role: "Capital Partnerships", bio: "Supports angels, syndicates, and VC funds discovering curated deals." },
    { name: "Startup Success", role: "Onboarding & Growth", bio: "Helps teams structure thumbnails, leadership roles, pitch decks, and tags." },
  ],
};

export default function AboutPage() {
  const [content, setContent] = useState(FALLBACK);

  useEffect(() => {
    fetch(`${API_URL}/cms/pages/about`)
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => {
        if (p?.data?.content) {
          setContent({ ...FALLBACK, ...p.data.content });
        }
      })
      .catch(() => {});
  }, []);

  return (
    <main className="min-h-screen bg-slate-50">
      <PublicNav />
      <section className="mx-auto max-w-6xl px-5 py-14 md:px-8 md:py-20">
        <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
          <Clock size={14} /> {content.eyebrow}
        </p>
        <h1 className="mt-3 max-w-4xl text-3xl font-bold tracking-tight text-slate-950 sm:text-5xl">
          {content.heading}
        </h1>
        <p className="mt-5 max-w-3xl text-base leading-8 text-slate-600 sm:text-lg">
          {content.description}
        </p>

        {content.bannerImage && (
          <img
            src={content.bannerImage}
            alt="About Investor Ally"
            className="mt-8 h-64 w-full rounded-3xl border border-slate-200 object-cover shadow-sm sm:h-80"
          />
        )}

        {/* Mission & Vision */}
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Compass size={20} />
            </span>
            <h2 className="mt-4 text-lg font-bold text-slate-950">Our Mission</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{content.mission}</p>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Award size={20} />
            </span>
            <h2 className="mt-4 text-lg font-bold text-slate-950">Our Vision</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{content.vision}</p>
          </div>
        </div>

        {/* Achievements */}
        {Array.isArray(content.achievements) && content.achievements.length > 0 && (
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {content.achievements.map((ach, idx) => (
              <div key={idx} className="rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm">
                <p className="text-lg font-bold text-indigo-700">{ach.value}</p>
                <p className="mt-0.5 text-xs font-medium text-slate-500">{ach.label}</p>
              </div>
            ))}
          </div>
        )}

        {/* Journey */}
        {Array.isArray(content.journey) && content.journey.length > 0 && (
          <div className="mt-12">
            <h2 className="text-2xl font-bold text-slate-950">Our Journey</h2>
            <div className="mt-5 grid gap-5 md:grid-cols-3">
              {content.journey.map((step, idx) => {
                const Icon = idx === 0 ? Rocket : idx === 1 ? TrendingUp : Award;
                return (
                  <div key={idx} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold text-indigo-700">
                        {step.year}
                      </span>
                      <Icon size={18} className="text-emerald-600" />
                    </div>
                    <h3 className="mt-4 text-base font-bold text-slate-950">{step.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{step.text}</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Team */}
        {Array.isArray(content.team) && content.team.length > 0 && (
          <div className="mt-12">
            <h2 className="flex items-center gap-2 text-2xl font-bold text-slate-950">
              <Users size={22} className="text-indigo-600" /> Our Team
            </h2>
            <div className="mt-5 grid gap-5 md:grid-cols-3">
              {content.team.map((member, idx) => (
                <div key={idx} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                  <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    {member.role}
                  </span>
                  <h3 className="mt-3 text-base font-bold text-slate-950">{member.name}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{member.bio}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-12 flex flex-wrap gap-3">
          <Link href="/startups" className="vuronix-gradient-btn rounded-full px-6 py-3 text-sm font-semibold text-white">
            Explore Startups
          </Link>
          <Link href="/services" className="rounded-full border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 hover:border-indigo-300">
            View Services
          </Link>
          <Link href="/careers" className="rounded-full border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 hover:border-indigo-300">
            Careers
          </Link>
        </div>
      </section>
      <PublicFooter />
    </main>
  );
}
