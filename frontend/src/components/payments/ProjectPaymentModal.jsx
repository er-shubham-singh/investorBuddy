"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  CreditCard,
  IndianRupee,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
  Ticket,
  X,
} from "lucide-react";
import { ButtonLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";
import {
  DEFAULT_LISTING_PLANS,
  MIN_LISTING_PRICE_INR,
  formatInrPrice,
} from "@/lib/plans";
import { openRazorpayCheckout } from "@/lib/razorpay";

export default function ProjectPaymentModal({
  open,
  onClose,
  projects = [],
  initialProject = null,
  initialPlanId = "starter",
  onPaid,
}) {
  const unpaidProjects = projects.filter(
    (p) => p.paymentStatus !== "paid" && p.accessRole !== "team",
  );
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [selectedPlanId, setSelectedPlanId] = useState(initialPlanId || "starter");
  const [customAmount, setCustomAmount] = useState(String(MIN_LISTING_PRICE_INR));
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialProject?._id) {
      setSelectedProjectId(initialProject._id);
    } else if (unpaidProjects[0]?._id) {
      setSelectedProjectId(unpaidProjects[0]._id);
    }
    if (initialPlanId) {
      setSelectedPlanId(initialPlanId);
    }
    setCouponInput("");
    setAppliedCoupon(null);
  }, [open, initialProject?._id, initialPlanId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Re-validate applied coupon when plan or custom amount changes
  useEffect(() => {
    if (!appliedCoupon) return;
    const base =
      selectedPlanId === "custom"
        ? Math.round(Number(customAmount || 0))
        : (DEFAULT_LISTING_PLANS.find((pl) => pl.id === selectedPlanId)?.amountInr || 0);
    if (base < MIN_LISTING_PRICE_INR) return;
    let discount = 0;
    if (appliedCoupon.discountType === "percent") {
      discount = Math.round((base * Number(appliedCoupon.discountValue || 0)) / 100);
    } else {
      discount = Math.round(Number(appliedCoupon.discountValue || 0));
    }
    discount = Math.min(base, Math.max(0, discount));
    const finalAmt = Math.max(0, base - discount);
    setAppliedCoupon((prev) =>
      prev
        ? {
            ...prev,
            originalAmountInr: base,
            discountAmountInr: discount,
            finalAmountInr: finalAmt,
            isFree: finalAmt === 0,
          }
        : null,
    );
  }, [selectedPlanId, customAmount]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;

  const activeProject =
    initialProject ||
    unpaidProjects.find((p) => p._id === selectedProjectId) ||
    unpaidProjects[0] ||
    null;

  const selectedPlan =
    selectedPlanId === "custom"
      ? {
          id: "custom",
          name: "Custom Listing Plan",
          amountInr: Math.round(Number(customAmount || 0)),
        }
      : DEFAULT_LISTING_PLANS.find((pl) => pl.id === selectedPlanId) ||
        DEFAULT_LISTING_PLANS[0];

  const baseAmount = Number(selectedPlan?.amountInr || 0);
  const isBaseValid =
    Number.isFinite(baseAmount) && baseAmount >= MIN_LISTING_PRICE_INR;
  const discountAmount = appliedCoupon ? Number(appliedCoupon.discountAmountInr || 0) : 0;
  const finalAmount = isBaseValid ? Math.max(0, baseAmount - discountAmount) : 0;
  const isFree = isBaseValid && finalAmount === 0 && Boolean(appliedCoupon);

  async function handleApplyCoupon() {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      toast.error("Please enter a coupon code first.");
      return;
    }
    if (!isBaseValid) {
      toast.error(`Select a plan or enter at least ${formatInrPrice(MIN_LISTING_PRICE_INR)}.`);
      return;
    }
    setCheckingCoupon(true);
    try {
      const r = await fetch(`${API_URL}/payments/validate-coupon`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          code,
          planId: selectedPlanId,
          customAmountInr: selectedPlanId === "custom" ? baseAmount : undefined,
        }),
      });
      const p = await r.json();
      if (!r.ok) {
        setAppliedCoupon(null);
        throw new Error(p.message || "Invalid coupon code");
      }
      setAppliedCoupon(p.data);
      toast.success(p.message || `Coupon "${code}" applied!`, {
        title: p.data?.isFree ? "100% Discount Applied" : "Coupon Applied",
      });
    } catch (err) {
      toast.error(err.message || "Invalid coupon code.");
    } finally {
      setCheckingCoupon(false);
    }
  }

  async function handlePay() {
    if (!activeProject?._id) {
      toast.warning("Please add a project first before completing checkout.", {
        title: "No project selected",
      });
      return;
    }
    if (!isBaseValid) {
      toast.error(
        `Minimum listing amount is ${formatInrPrice(MIN_LISTING_PRICE_INR)}.`,
        { title: "Invalid amount" },
      );
      return;
    }

    setProcessing(true);
    try {
      const orderRes = await fetch(`${API_URL}/payments/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          projectId: activeProject._id,
          planId: selectedPlanId,
          customAmountInr: selectedPlanId === "custom" ? baseAmount : undefined,
          couponCode: appliedCoupon?.code || "",
        }),
      });
      const orderPayload = await orderRes.json();
      if (!orderRes.ok) {
        throw new Error(orderPayload.message || "Unable to complete checkout.");
      }

      const data = orderPayload.data;

      // 100% OFF COUPON — Instant free listing activation!
      if (data?.freeCheckout) {
        toast.success(
          orderPayload.message || "100% coupon applied! Your listing is marked Paid.",
          { title: "Listing Activated (₹0)" },
        );
        onPaid?.(data.project, data.payment);
        onClose?.();
        return;
      }

      // Paid / partially discounted Razorpay checkout
      const result = await openRazorpayCheckout({
        keyId: data.keyId,
        orderId: data.orderId,
        amount: data.amount,
        currency: data.currency || "INR",
        name: "Investors Buddy",
        description: `${data.plan.name} — ${data.project.name}${data.couponCode ? ` (${data.couponCode})` : ""}`,
        prefill: data.prefill,
        notes: {
          project: data.project.name,
          plan: data.plan.name,
          coupon: data.couponCode || "",
        },
        onDismiss: () => {
          toast.info("Payment window closed. You can complete payment anytime.", {
            title: "Payment cancelled",
          });
        },
        onSuccess: async (rzpResponse) => {
          const verifyRes = await fetch(`${API_URL}/payments/verify`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(rzpResponse),
          });
          const verifyPayload = await verifyRes.json();
          if (!verifyRes.ok) {
            throw new Error(verifyPayload.message || "Payment verification failed.");
          }
          toast.success(
            verifyPayload.message ||
              `Payment of ${formatInrPrice(data.amountInr)} verified!`,
            { title: "Payment successful" },
          );
          onPaid?.(verifyPayload.data?.project, verifyPayload.data?.payment);
          onClose?.();
        },
      });

      if (result?.dismissed) return;
    } catch (err) {
      toast.error(err.message || "Payment could not be completed.", {
        title: "Payment failed",
      });
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[130] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-[28px] border border-slate-200 bg-white shadow-2xl sm:rounded-[28px]">
        <div className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-400" />

        <div className="p-5 sm:p-7">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment modal"
            className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X size={15} />
          </button>

          <div className="flex items-center gap-3 pr-8">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <CreditCard size={21} />
            </span>
            <div>
              <h2 className="text-xl font-bold text-slate-950">Pay Listing Fee</h2>
              <p className="text-xs text-slate-500">
                Secure Razorpay checkout · Minimum{" "}
                <strong className="text-slate-800">
                  {formatInrPrice(MIN_LISTING_PRICE_INR)}
                </strong>{" "}
                per project
              </p>
            </div>
          </div>

          {/* Project Selector */}
          <div className="mt-5">
            {initialProject ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Selected Project
                  </p>
                  <p className="text-sm font-bold text-slate-950">
                    {initialProject.name}
                  </p>
                </div>
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                  Payment Pending
                </span>
              </div>
            ) : unpaidProjects.length > 0 ? (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Choose Unpaid Project
                </label>
                <select
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
                >
                  {unpaidProjects.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} ({p.stage || "Pre-Seed"})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4">
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    No unpaid project found
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Add your startup project first, then complete the listing payment.
                  </p>
                </div>
                <Link
                  href="/submit-startup"
                  className="vuronix-gradient-btn inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white"
                >
                  <Plus size={14} /> Add Project
                </Link>
              </div>
            )}
          </div>

          {/* Plans Grid */}
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {DEFAULT_LISTING_PLANS.map((plan) => {
              const selected = selectedPlanId === plan.id;
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => setSelectedPlanId(plan.id)}
                  className={`relative flex flex-col rounded-2xl border p-4 text-left transition ${
                    selected
                      ? "border-indigo-500 bg-indigo-50/50 ring-2 ring-indigo-500/20"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  {plan.popular && (
                    <span className="mb-2 inline-flex w-fit items-center gap-1 rounded-full bg-indigo-600 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                      <Sparkles size={9} /> Popular
                    </span>
                  )}
                  <p className="text-xs font-bold text-slate-950">{plan.name}</p>
                  <p className="mt-1 text-xl font-extrabold text-slate-950 tabular-nums">
                    {formatInrPrice(plan.amountInr)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-500">one-time fee</p>
                  <ul className="mt-3 space-y-1">
                    {plan.features.slice(0, 2).map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-1.5 text-[10px] leading-snug text-slate-600"
                      >
                        <Check size={11} className="mt-0.5 shrink-0 text-emerald-600" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                  {selected && (
                    <CheckCircle2
                      size={16}
                      className="absolute right-3 top-3 text-indigo-600"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Custom Amount Option */}
          <div
            className={`mt-3 rounded-2xl border p-3.5 transition ${
              selectedPlanId === "custom"
                ? "border-emerald-500 bg-emerald-50/40 ring-2 ring-emerald-500/15"
                : "border-slate-200 bg-slate-50/60"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSelectedPlanId("custom")}
                className="flex items-center gap-2 text-left text-xs font-bold text-slate-900"
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                    selectedPlanId === "custom"
                      ? "border-emerald-600 bg-emerald-600"
                      : "border-slate-300 bg-white"
                  }`}
                >
                  {selectedPlanId === "custom" && (
                    <span className="h-1.5 w-1.5 rounded-full bg-white" />
                  )}
                </span>
                Custom Amount (Minimum {formatInrPrice(MIN_LISTING_PRICE_INR)})
              </button>
              {selectedPlanId === "custom" && (
                <div className="relative w-full sm:w-40">
                  <IndianRupee
                    size={13}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="number"
                    min={MIN_LISTING_PRICE_INR}
                    step="500"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-sm font-bold text-slate-950 outline-none focus:border-emerald-500"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Coupon Code Input */}
          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Ticket size={14} className="text-indigo-600" />
                Have a coupon code?
              </label>
              {appliedCoupon && (
                <button
                  type="button"
                  onClick={() => {
                    setAppliedCoupon(null);
                    setCouponInput("");
                  }}
                  className="text-[11px] font-semibold text-red-600 hover:underline"
                >
                  Remove
                </button>
              )}
            </div>

            {appliedCoupon ? (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-emerald-800">
                  <CheckCircle2 size={14} />
                  {appliedCoupon.code} applied (
                  {appliedCoupon.discountType === "percent"
                    ? `${appliedCoupon.discountValue}% off`
                    : `${formatInrPrice(appliedCoupon.discountValue)} off`}
                  )
                </span>
                <span className="font-extrabold text-emerald-700">
                  − {formatInrPrice(discountAmount)}
                </span>
              </div>
            ) : (
              <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleApplyCoupon();
                    }
                  }}
                  placeholder="Enter coupon code"
                  className="h-10 w-full flex-1 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold uppercase tracking-wider text-slate-900 outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  disabled={checkingCoupon || !couponInput.trim()}
                  onClick={handleApplyCoupon}
                  className="h-10 w-full shrink-0 rounded-xl bg-slate-950 px-4 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50 sm:w-auto"
                >
                  {checkingCoupon ? <ButtonLoader label="..." size="xs" /> : "Apply"}
                </button>
              </div>
            )}
          </div>

          {/* Breakdown & Submit Button */}
          <div className="mt-5 border-t border-slate-100 pt-5">
            {appliedCoupon && (
              <div className="mb-3 space-y-1 text-xs">
                <div className="flex items-center justify-between text-slate-500">
                  <span>{selectedPlan.name}</span>
                  <span className="tabular-nums line-through">
                    {formatInrPrice(baseAmount)}
                  </span>
                </div>
                <div className="flex items-center justify-between font-semibold text-emerald-700">
                  <span>Coupon Discount ({appliedCoupon.code})</span>
                  <span className="tabular-nums">− {formatInrPrice(discountAmount)}</span>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[11px] text-slate-500">Total payable amount</p>
                <p
                  className={`text-2xl font-extrabold tabular-nums ${
                    isFree ? "text-emerald-600" : "text-slate-950"
                  }`}
                >
                  {!isBaseValid
                    ? "—"
                    : isFree
                      ? "₹0 (FREE)"
                      : formatInrPrice(finalAmount)}
                </p>
                <p className="flex items-center gap-1 text-[10px] text-slate-500">
                  <Lock size={10} className="text-emerald-600" />
                  {isFree
                    ? "100% waived via coupon — no Razorpay charge needed"
                    : "Secured by Razorpay · Test Mode Active"}
                </p>
              </div>

              <button
                type="button"
                disabled={processing || !activeProject || !isBaseValid}
                onClick={handlePay}
                className="vuronix-gradient-btn inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-7 text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:pointer-events-none disabled:opacity-60 sm:w-auto"
              >
                {processing ? (
                  <ButtonLoader
                    label={isFree ? "Activating..." : "Opening Razorpay..."}
                  />
                ) : isFree ? (
                  <>
                    <CheckCircle2 size={16} />
                    Complete Free Listing
                  </>
                ) : (
                  <>
                    <ShieldCheck size={16} />
                    Pay {isBaseValid ? formatInrPrice(finalAmount) : ""} Now
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
