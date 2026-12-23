"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ChevronDown,
  CreditCard,
  IndianRupee,
  Lock,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import ProjectPaymentModal from "@/components/payments/ProjectPaymentModal";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";
import {
  DEFAULT_LISTING_PLANS,
  MIN_LISTING_PRICE_INR,
  formatInrPrice,
} from "@/lib/plans";

const FAQS = [
  {
    q: "What is the minimum payment required to list a startup project?",
    a: "The minimum listing fee is ₹10,000 (one-time per project) under the Starter Listing plan. You can also choose Growth Featured (₹25,000), Scale Pro (₹50,000), or any custom amount of ₹10,000 and above.",
  },
  {
    q: "What happens after I complete my Razorpay payment?",
    a: "Your payment is verified securely via HMAC-SHA256 signature verification. Your project is marked as Paid immediately, featured plans receive featured placement automatically, and your listing stays in the Admin verification queue before going live.",
  },
  {
    q: "Which payment methods are supported?",
    a: "Through Razorpay Checkout, startups can pay using UPI, Credit/Debit Cards, NetBanking, and supported Wallets — all in Indian Rupees (₹ INR).",
  },
  {
    q: "Is investor bidding free or paid?",
    a: "Listing fees apply only to startups adding a project to Investors Buddy. Verified investors can browse deals and place bids in ₹ INR.",
  },
];

const COMPARISON_ROWS = [
  ["Verified marketplace listing", true, true, true],
  ["Thumbnail, website & pitch deck", true, true, true],
  ["Leadership team & custom tags", true, true, true],
  ["Open to investor bids (₹ INR)", true, true, true],
  ["Featured homepage badge", false, true, true],
  ["Priority admin review queue", false, true, true],
  ["Top deal-room spotlight", false, false, true],
  ["Direct inquiry coordination", false, false, true],
];

export default function PricingPage() {
  const [plans, setPlans] = useState(DEFAULT_LISTING_PLANS);
  const [testMode, setTestMode] = useState(true);
  const [user, setUser] = useState(null);
  const [projects, setProjects] = useState([]);
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState("growth");
  const [customAmount, setCustomAmount] = useState(String(MIN_LISTING_PRICE_INR));
  const [openFaq, setOpenFaq] = useState(0);

  async function loadContext() {
    try {
      const plansRes = await fetch(`${API_URL}/payments/plans`);
      if (plansRes.ok) {
        const pPayload = await plansRes.json();
        if (Array.isArray(pPayload?.data?.plans) && pPayload.data.plans.length) {
          setPlans(pPayload.data.plans);
        }
        if (typeof pPayload?.data?.testMode === "boolean") {
          setTestMode(pPayload.data.testMode);
        }
      }

      const meRes = await fetch(`${API_URL}/auth/me`, { credentials: "include" });
      if (meRes.ok) {
        const mePayload = await meRes.json();
        setUser(mePayload?.data?.user || null);
        const projRes = await fetch(`${API_URL}/projects/mine`, {
          credentials: "include",
        });
        if (projRes.ok) {
          const projPayload = await projRes.json();
          setProjects(projPayload?.data?.projects || []);
        }
      }
    } catch {
      // keep defaults
    }
  }

  useEffect(() => {
    loadContext();
  }, []);

  function handleSelectPlan(planId) {
    if (!user) {
      toast.info("Please log in to your Startup account to pay for a project listing.", {
        title: "Login required",
      });
      window.location.href = "/login?mode=user&next=/pricing";
      return;
    }
    const unpaid = projects.filter(
      (p) => p.paymentStatus !== "paid" && p.accessRole !== "team",
    );
    if (unpaid.length === 0) {
      toast.warning(
        "Add a startup project first (or select an unpaid project) to proceed with payment.",
        {
          title: "No unpaid project",
          action: {
            label: "Add Project →",
            onClick: () => {
              window.location.href = "/submit-startup";
            },
          },
        },
      );
      return;
    }
    setSelectedPlanId(planId);
    setPayModalOpen(true);
  }

  function handleCustomCheckout(event) {
    event.preventDefault();
    const numeric = Math.round(Number(customAmount || 0));
    if (!Number.isFinite(numeric) || numeric < MIN_LISTING_PRICE_INR) {
      toast.error(
        `Minimum startup listing fee is ${formatInrPrice(MIN_LISTING_PRICE_INR)}.`,
        { title: "Amount too low" },
      );
      return;
    }
    handleSelectPlan("custom");
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <PublicNav />

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 left-1/2 h-[380px] w-[760px] -translate-x-1/2 rounded-full bg-indigo-500/12 blur-3xl"
        />
        <div className="relative mx-auto max-w-6xl px-4 py-12 text-center sm:px-5 md:px-8 md:py-20">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700">
            <IndianRupee size={13} /> Startup Listing Plans · Min {formatInrPrice(MIN_LISTING_PRICE_INR)}
          </span>
          <h1 className="mx-auto mt-4 max-w-3xl text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl lg:text-5xl">
            Simple, transparent pricing for{" "}
            <span className="vuronix-gradient-text">startups ready to raise</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            List your startup project with a one-time fee starting at{" "}
            <strong className="text-slate-900">{formatInrPrice(MIN_LISTING_PRICE_INR)}</strong>.
            Reach verified investors, showcase your team &amp; website, and receive structured bids in ₹ INR.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={15} className="text-emerald-600" /> Admin-verified listings
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Lock size={15} className="text-indigo-600" /> Secured by Razorpay
            </span>
            {testMode && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                Razorpay Test Mode Active
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Pricing Cards */}
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-5 md:px-8 md:py-14">
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {plans.map((plan) => {
            const isPopular = Boolean(plan.popular);
            return (
              <article
                key={plan.id}
                className={`relative flex flex-col overflow-hidden rounded-[24px] border bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-xl sm:rounded-[28px] sm:p-7 ${
                  isPopular
                    ? "border-indigo-500 shadow-indigo-950/10 ring-2 ring-indigo-500/15"
                    : "border-slate-200"
                }`}
              >
                {isPopular && (
                  <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-400" />
                )}

                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide ${
                      isPopular
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {isPopular ? <Sparkles size={11} /> : <Zap size={11} />}
                    {plan.badge}
                  </span>
                </div>

                <h2 className="mt-5 text-2xl font-bold text-slate-950">{plan.name}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                  {plan.description}
                </p>

                <div className="mt-6 flex items-baseline gap-2 border-y border-slate-100 py-5">
                  <span className="text-4xl font-extrabold tracking-tight text-slate-950 tabular-nums">
                    {formatInrPrice(plan.amountInr)}
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    one-time / project
                  </span>
                </div>

                <ul className="mt-6 flex-1 space-y-3">
                  {plan.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2.5 text-sm text-slate-700"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                        <Check size={12} strokeWidth={3} />
                      </span>
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => handleSelectPlan(plan.id)}
                  className={`mt-8 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold transition ${
                    isPopular
                      ? "vuronix-gradient-btn text-white hover:-translate-y-0.5"
                      : "bg-slate-950 text-white hover:bg-indigo-700"
                  }`}
                >
                  <CreditCard size={16} />
                  Choose {plan.name.split(" ")[0]}
                  <ArrowRight size={15} />
                </button>
              </article>
            );
          })}
        </div>

        {/* Custom Amount Card (Min ₹10,000) */}
        <div className="mt-8 overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm">
          <div className="grid items-center gap-6 p-5 sm:p-7 md:grid-cols-[1.2fr_0.8fr] md:p-8">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700">
                Flexible Contribution
              </span>
              <h3 className="mt-3 text-2xl font-bold text-slate-950">
                Pay a custom listing amount
              </h3>
              <p className="mt-1.5 max-w-xl text-sm text-slate-600">
                Enter any amount starting from{" "}
                <strong className="text-slate-900">{formatInrPrice(MIN_LISTING_PRICE_INR)}</strong>.
                Amounts of {formatInrPrice(25000)} or more automatically unlock{" "}
                <strong>Featured</strong> placement on the marketplace.
              </p>
            </div>

            <form onSubmit={handleCustomCheckout} className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-bold text-slate-400">
                  ₹
                </span>
                <input
                  type="number"
                  min={MIN_LISTING_PRICE_INR}
                  step="500"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                  placeholder="10000"
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-4 text-base font-bold text-slate-950 outline-none focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                />
              </div>
              <button
                type="submit"
                className="vuronix-gradient-btn inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold text-white transition hover:-translate-y-0.5"
              >
                Pay via Razorpay
                <ArrowRight size={15} />
              </button>
            </form>
          </div>
        </div>

        {/* Comparison Table */}
        <div className="mt-14 overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-6 py-5">
            <h2 className="text-lg font-bold text-slate-950">Compare plans</h2>
            <p className="text-xs text-slate-500">
              Every plan includes verified listing status and structured ₹ INR investor bidding.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Feature</th>
                  <th className="px-6 py-3.5 text-center">Starter (₹10,000)</th>
                  <th className="px-6 py-3.5 text-center text-indigo-700">Growth (₹25,000)</th>
                  <th className="px-6 py-3.5 text-center">Scale (₹50,000)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {COMPARISON_ROWS.map(([feature, starter, growth, scale]) => (
                  <tr key={feature} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-medium text-slate-800">{feature}</td>
                    {[starter, growth, scale].map((included, i) => (
                      <td key={i} className="px-6 py-3.5 text-center">
                        {included ? (
                          <span className="mx-auto inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                            <Check size={13} strokeWidth={3} />
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* FAQ */}
        <div className="mx-auto mt-14 max-w-3xl">
          <h2 className="text-center text-2xl font-bold text-slate-950">
            Frequently asked questions
          </h2>
          <div className="mt-6 space-y-3">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-slate-900"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      size={17}
                      className={`shrink-0 text-slate-400 transition-transform ${
                        isOpen ? "rotate-180 text-indigo-600" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-600">
                      {faq.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Enterprise CTA */}
        <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-7 md:mt-14">
          <div>
            <h3 className="text-lg font-bold text-slate-950">
              Launching multiple startups or need a custom package?
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Talk to our team for multi-project bundles, incubator cohorts, or custom investor outreach.
            </p>
          </div>
          <Link
            href="/contact"
            className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-slate-950 px-6 text-sm font-semibold text-white transition hover:bg-indigo-700 sm:w-auto"
          >
            Contact Sales <ArrowRight size={15} />
          </Link>
        </div>
      </section>

      <ProjectPaymentModal
        open={payModalOpen}
        onClose={() => setPayModalOpen(false)}
        projects={projects}
        initialPlanId={selectedPlanId}
        onPaid={() => loadContext()}
      />

      <PublicFooter />
    </main>
  );
}
