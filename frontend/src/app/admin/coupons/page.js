"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Percent,
  Plus,
  RefreshCw,
  Sparkles,
  Ticket,
  Trash2,
} from "lucide-react";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState([]);
  const [summary, setSummary] = useState({ total: 0, active: 0, totalRedemptions: 0 });
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const [form, setForm] = useState({
    code: "",
    description: "",
    discountType: "percent",
    discountValue: "100",
    minOrderAmountInr: "0",
    maxUses: "0",
    expiresAt: "",
  });

  async function loadCoupons(silent = false) {
    if (!silent) setLoading(true);
    try {
      const r = await fetch(`${API_URL}/admin/coupons`, { credentials: "include" });
      if (!r.ok) throw new Error("Unable to load coupons");
      const p = await r.json();
      setCoupons(p?.data?.coupons || []);
      if (p?.data?.summary) setSummary(p.data.summary);
    } catch (err) {
      toast.error(err.message || "Unable to fetch coupon codes.");
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    loadCoupons();
  }, []);

  async function handleCreate(event) {
    event.preventDefault();
    if (!form.code.trim()) {
      toast.error("Please enter a coupon code.");
      return;
    }
    setCreating(true);
    try {
      const r = await fetch(`${API_URL}/admin/coupons`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          code: form.code.trim().toUpperCase(),
          description: form.description.trim(),
          discountType: form.discountType,
          discountValue: Number(form.discountValue || 0),
          minOrderAmountInr: Number(form.minOrderAmountInr || 0),
          maxUses: Number(form.maxUses || 0),
          expiresAt: form.expiresAt || null,
          isActive: true,
        }),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to create coupon");
      toast.success(p.message || "Coupon created!", { title: "Coupon added" });
      setForm({
        code: "",
        description: "",
        discountType: "percent",
        discountValue: "100",
        minOrderAmountInr: "0",
        maxUses: "0",
        expiresAt: "",
      });
      await loadCoupons(true);
    } catch (err) {
      toast.error(err.message || "Unable to create coupon.");
    } finally {
      setCreating(false);
    }
  }

  async function handleToggleActive(coupon) {
    setBusyId(coupon._id);
    try {
      const r = await fetch(`${API_URL}/admin/coupons/${coupon._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ isActive: !coupon.isActive }),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to update coupon");
      toast.success(
        `Coupon "${coupon.code}" ${!coupon.isActive ? "activated" : "paused"}.`,
      );
      await loadCoupons(true);
    } catch (err) {
      toast.error(err.message || "Update failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(coupon) {
    if (!window.confirm(`Delete coupon "${coupon.code}"?`)) return;
    setBusyId(coupon._id);
    try {
      const r = await fetch(`${API_URL}/admin/coupons/${coupon._id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to delete coupon");
      toast.success(p.message || "Coupon deleted.");
      await loadCoupons(true);
    } catch (err) {
      toast.error(err.message || "Delete failed.");
    } finally {
      setBusyId(null);
    }
  }

  function handleCopy(code) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(code).then(() => {
        toast.success(`Copied coupon code "${code}"`);
      }).catch(() => {});
    }
  }

  if (loading) {
    return (
      <PageLoader
        title="Loading Coupon Codes"
        subtitle="Fetching active discounts & redemptions..."
        fullScreen={false}
      />
    );
  }

  return (
    <div className="space-y-6 p-5 md:p-8">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            <Ticket size={13} /> Discounts &amp; Promotions
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 md:text-3xl">
            Coupon Codes
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Create percentage or flat ₹ INR discount coupons for startup project listings (including 100% off waivers).
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadCoupons()}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
        >
          <RefreshCw size={14} /> Refresh
        </button>
      </header>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Total Coupons", value: summary.total, icon: Ticket, iconClass: "bg-indigo-50 text-indigo-600" },
          { label: "Active Coupons", value: summary.active, icon: CheckCircle2, iconClass: "bg-emerald-50 text-emerald-600" },
          { label: "Total Redemptions", value: summary.totalRedemptions, icon: Sparkles, iconClass: "bg-amber-50 text-amber-600" },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div>
                <p className="text-xs font-semibold text-slate-500">{kpi.label}</p>
                <p className="mt-1.5 text-2xl font-bold text-slate-950 tabular-nums">{kpi.value}</p>
              </div>
              <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${kpi.iconClass}`}>
                <Icon size={20} />
              </span>
            </div>
          );
        })}
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Create Coupon Card */}
        <form
          onSubmit={handleCreate}
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm xl:col-span-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-4 sm:px-6">
            <div>
              <h2 className="text-base font-bold text-slate-950">Create New Coupon</h2>
              <p className="text-xs text-slate-500">Applies on project listing checkout</p>
            </div>
            <button
              type="button"
              onClick={() =>
                setForm({
                  code: `LAUNCH100`,
                  description: "100% off startup project listing fee",
                  discountType: "percent",
                  discountValue: "100",
                  minOrderAmountInr: "0",
                  maxUses: "0",
                  expiresAt: "",
                })
              }
              className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
            >
              Quick Fill 100% Off
            </button>
          </div>

          <div className="space-y-4 p-4 sm:p-6">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Coupon Code <span className="text-red-500">*</span>
              </label>
              <input
                required
                value={form.code}
                onChange={(e) =>
                  setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))
                }
                placeholder="e.g. WELCOME100"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-bold uppercase tracking-wider text-slate-950 outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Discount Type
                </label>
                <select
                  value={form.discountType}
                  onChange={(e) => setForm((f) => ({ ...f, discountType: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm outline-none focus:border-indigo-500 focus:bg-white"
                >
                  <option value="percent">Percentage (%)</option>
                  <option value="flat">Flat Amount (₹ INR)</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Discount Value <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                    {form.discountType === "percent" ? <Percent size={13} /> : "₹"}
                  </span>
                  <input
                    required
                    type="number"
                    min="1"
                    max={form.discountType === "percent" ? 100 : undefined}
                    value={form.discountValue}
                    onChange={(e) => setForm((f) => ({ ...f, discountValue: e.target.value }))}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-8 pr-3 text-sm font-bold text-slate-950 outline-none focus:border-indigo-500 focus:bg-white"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Min Order (₹ INR)
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.minOrderAmountInr}
                  onChange={(e) => setForm((f) => ({ ...f, minOrderAmountInr: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Max Uses <span className="font-normal text-slate-400">(0 = unlimited)</span>
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.maxUses}
                  onChange={(e) => setForm((f) => ({ ...f, maxUses: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Expiry Date <span className="font-normal text-slate-400">(Optional)</span>
              </label>
              <input
                type="date"
                value={form.expiresAt}
                onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Description <span className="font-normal text-slate-400">(Optional)</span>
              </label>
              <input
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="e.g. Launch promo — free startup listing"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>

            <button
              disabled={creating}
              className="vuronix-gradient-btn flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:opacity-65"
            >
              {creating ? (
                <ButtonLoader label="Creating coupon..." />
              ) : (
                <>
                  <Plus size={16} /> Create Coupon Code
                </>
              )}
            </button>
          </div>
        </form>

        {/* Coupons List */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm xl:col-span-7">
          <div className="border-b border-slate-100 px-6 py-4">
            <h2 className="text-base font-bold text-slate-950">All Coupons ({coupons.length})</h2>
            <p className="text-xs text-slate-500">
              Share active coupon codes with startups to discount or fully waive their listing fee.
            </p>
          </div>

          {coupons.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <Ticket size={24} className="mx-auto text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-800">No coupons yet</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {coupons.map((c) => {
                const is100 = c.discountType === "percent" && Number(c.discountValue) === 100;
                const isBusy = busyId === c._id;
                return (
                  <div
                    key={c._id}
                    className="flex flex-col gap-3 p-5 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy(c.code)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-indigo-300 bg-indigo-50 px-3 py-1 font-mono text-sm font-extrabold tracking-wider text-indigo-700 transition hover:bg-indigo-100"
                        >
                          {c.code}
                          <Copy size={12} />
                        </button>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            is100
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {c.discountType === "percent"
                            ? `${c.discountValue}% OFF`
                            : `₹${Number(c.discountValue).toLocaleString("en-IN")} OFF`}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            c.isActive
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-slate-200 bg-slate-100 text-slate-500"
                          }`}
                        >
                          {c.isActive ? "Active" : "Paused"}
                        </span>
                      </div>

                      {c.description && (
                        <p className="mt-1.5 text-xs text-slate-600">{c.description}</p>
                      )}

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                        <span>
                          Used: <strong className="text-slate-800">{c.usedCount || 0}</strong> /{" "}
                          {c.maxUses > 0 ? c.maxUses : "∞"}
                        </span>
                        {c.minOrderAmountInr > 0 && (
                          <span>Min order: ₹{c.minOrderAmountInr.toLocaleString("en-IN")}</span>
                        )}
                        {c.expiresAt && (
                          <span>
                            Expires:{" "}
                            {new Date(c.expiresAt).toLocaleDateString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 sm:justify-end">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleActive(c)}
                        className={`h-9 flex-1 rounded-xl border px-3 text-xs font-semibold transition disabled:opacity-60 sm:flex-none ${
                          c.isActive
                            ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        }`}
                      >
                        {c.isActive ? "Pause" : "Activate"}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(c)}
                        aria-label={`Delete ${c.code}`}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-700 transition hover:bg-red-100 disabled:opacity-60"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
