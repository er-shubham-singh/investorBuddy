"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Lock, Sparkles, X, Zap } from "lucide-react";
import { ButtonLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

const ROLE_LABELS = {
  startup: "Startup",
  investor: "Investor",
  consultant: "Consultant",
  client: "User",
};

/**
 * Reusable Add Credits & Low-Credit Lock popup.
 * Shown whenever a user tries to chat (<5 credits) or send email (<10 credits) with low credits,
 * OR opened from any panel's live Credits badge.
 */
export default function CreditsModal({
  open,
  onClose,
  reason = "",
  requiredCredits = 0,
  currentBalance = 0,
  roleGroup = "startup",
  showRoleSwitcher = false,
  onSuccess = null,
}) {
  const [plansByRole, setPlansByRole] = useState(null);
  const [selectedGroup, setSelectedGroup] = useState(roleGroup || "startup");
  const [couponCode, setCouponCode] = useState("");
  const [payingPlanId, setPayingPlanId] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    if (roleGroup) setSelectedGroup(roleGroup);
  }, [roleGroup]);

  useEffect(() => {
    if (!open) return;
    fetch(`${API_URL}/credits/plans`)
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => {
        if (p?.data?.plansByRole) setPlansByRole(p.data.plansByRole);
      })
      .catch(() => {});
  }, [open]);

  if (!open || !mounted) return null;

  const plans = plansByRole?.[selectedGroup] || [];

  async function handleBuyPlan(plan) {
    setPayingPlanId(plan.id);
    try {
      const orderRes = await fetch(`${API_URL}/credits/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          planId: plan.id,
          couponCode: couponCode.trim(),
        }),
      });
      const orderPayload = await orderRes.json();
      if (orderRes.status === 401) {
        toast.info("Please log in to purchase a credit plan.");
        window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
        return;
      }
      if (!orderRes.ok) throw new Error(orderPayload.message || "Unable to start checkout.");

      if (orderPayload.data?.freeUnlock) {
        toast.success(orderPayload.message || "Credits added!", { title: "Plan Activated" });
        if (onSuccess) onSuccess(orderPayload.data);
        onClose();
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error("Could not load Razorpay checkout.");
      }

      const d = orderPayload.data;
      const rzp = new window.Razorpay({
        key: d.keyId,
        amount: d.amountPaise,
        currency: d.currency || "INR",
        name: "Investor Ally Credits",
        description: `${plan.name} · ${plan.credits} credits${plan.projectSlots ? " + 1 project slot" : ""}`,
        order_id: d.orderId,
        prefill: d.prefill,
        theme: { color: "#0a2e24" },
        handler: async (response) => {
          try {
            const vRes = await fetch(`${API_URL}/credits/verify-payment`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify({
                ...response,
                planId: plan.id,
                couponCode: d.couponCode || "",
              }),
            });
            const vPayload = await vRes.json();
            if (!vRes.ok) throw new Error(vPayload.message || "Verification failed.");
            toast.success(vPayload.message || "Credits added!", { title: "Payment Confirmed" });
            if (onSuccess) onSuccess(vPayload.data);
            onClose();
          } catch (err) {
            toast.error(err.message);
          }
        },
      });
      rzp.on("payment.failed", (resp) => {
        toast.error(resp?.error?.description || "Payment was cancelled.");
      });
      rzp.open();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPayingPlanId("");
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-xs sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-[#f5f7f1] px-5 py-4 sm:px-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                {requiredCredits > 0 ? <Lock size={15} /> : <Zap size={15} />}
              </span>
              <h2 className="text-base font-bold text-slate-950 sm:text-lg">
                {requiredCredits > 0 ? "Credits Low — Top Up to Continue" : "Pricing & Credit Packs"}
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {reason ||
                `Current balance: ${currentBalance} credits. Choose a plan to unlock direct chat, email outreach${selectedGroup === "startup" ? ", and 1 project listing slot" : ""}.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 hover:text-slate-900"
            aria-label="Close credits popup"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          {/* Role Badge (or Switcher for Admin) + Coupon */}
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            {showRoleSwitcher ? (
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(ROLE_LABELS).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedGroup(key)}
                    className={`h-8 rounded-full border px-3.5 text-xs font-semibold transition ${
                      selectedGroup === key
                        ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#1d5744]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              <span className="inline-flex h-8 w-fit items-center rounded-full border border-[#0a2e24]/20 bg-[#f4f7f1] px-3.5 text-xs font-semibold text-[#0a2e24]">
                {ROLE_LABELS[selectedGroup] || "Member"} Plans
              </span>
            )}

            <input
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="Coupon code (optional)"
              className="h-8 w-full rounded-full border border-slate-200 bg-slate-50 px-3.5 text-xs uppercase outline-none focus:border-[#1d5744] sm:w-48"
            />
          </div>

          {/* Compact Tiered Credit Cost Legend */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#f6f8f4] px-3.5 py-2.5 text-[11px]">
            <span className="font-semibold text-slate-700">One-time unlock per contact:</span>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-[#0a2e24] px-2.5 py-0.5 font-bold text-[#dce4c9]">Top: 10 cr</span>
              <span className="rounded-full bg-[#dce4c9] px-2.5 py-0.5 font-bold text-[#0a2e24]">Mid: 5 cr</span>
              <span className="rounded-full bg-white px-2.5 py-0.5 font-bold text-slate-700 border border-slate-200">Entry: 2 cr</span>
            </div>
          </div>

          {/* 3 Plan Cards */}
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                  plan.recommended
                    ? "border-[#0a2e24] bg-[#f4f7f1] shadow-md ring-1 ring-[#0a2e24]/15"
                    : "border-slate-200 bg-white hover:border-[#1d5744]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-950">{plan.name}</span>
                    {plan.badge && (
                      <span className="rounded-full bg-[#dce4c9] px-2 py-0.5 text-[10px] font-bold text-[#0a2e24]">
                        {plan.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-3 text-3xl font-extrabold text-slate-950 tabular-nums">
                    ₹{Number(plan.priceInr).toLocaleString("en-IN")}
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#1d5744] ring-1 ring-emerald-200">
                    <Sparkles size={11} />
                    {plan.credits} Credits{plan.projectSlots ? ` · ${plan.projectSlots} Project` : ""}
                  </p>
                  <p className="mt-2.5 text-xs text-slate-600">{plan.tagline}</p>

                  <ul className="mt-4 space-y-2 text-[11px] text-slate-700">
                    {(plan.features || []).slice(0, 5).map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check size={13} className="mt-0.5 shrink-0 text-[#1d6f42]" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={Boolean(payingPlanId)}
                  onClick={() => handleBuyPlan(plan)}
                  className="vuronix-gradient-btn mt-5 inline-flex h-10 w-full items-center justify-center rounded-xl text-xs font-semibold text-white disabled:opacity-60"
                >
                  {payingPlanId === plan.id ? (
                    <ButtonLoader label="Processing..." />
                  ) : (
                    `Buy ₹${Number(plan.priceInr).toLocaleString("en-IN")} Pack`
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
