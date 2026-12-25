"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Banknote,
  Briefcase,
  CheckCircle2,
  Clock,
  Landmark,
  RefreshCw,
  Send,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import TiltCard3D from "@/components/ui/TiltCard3D";
import TiltIcon from "@/components/ui/TiltIcon";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";

const PIE_COLORS = ["#0284c7", "#4f46e5"];

export default function AdminPayoutsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("ledger");

  const [payoutModal, setPayoutModal] = useState(null); // { recipientUserId, recipientType, name, suggestedAmount }
  const [amountInr, setAmountInr] = useState("");
  const [periodLabel, setPeriodLabel] = useState("");
  const [referenceId, setReferenceId] = useState("");
  const [notes, setNotes] = useState("");
  const [markPaid, setMarkPaid] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const r = await fetch(`${API_URL}/admin/payouts/overview`, { credentials: "include" });
      if (r.ok) {
        const p = (await r.json())?.data || null;
        setData(p);
        if (p?.currentWeekLabel) setPeriodLabel(p.currentWeekLabel);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function openCreatePayout(recipient) {
    setPayoutModal(recipient);
    setAmountInr(String(recipient.suggestedAmount || ""));
    setPeriodLabel(data?.currentWeekLabel || "");
    setReferenceId("");
    setNotes("");
    setMarkPaid(true);
  }

  async function handleCreatePayout(e) {
    e.preventDefault();
    if (!payoutModal) return;
    setSubmitting(true);
    try {
      const r = await fetch(`${API_URL}/admin/payouts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          recipientUserId: payoutModal.recipientUserId,
          recipientType: payoutModal.recipientType,
          amountInr: Number(amountInr || 0),
          periodLabel,
          referenceId,
          notes,
          markPaid,
        }),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to create payout.");
      toast.success(p.message || "Weekly payout recorded!");
      setPayoutModal(null);
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleProcess(payoutId, status) {
    let ref = "";
    if (status === "paid") {
      ref = window.prompt("Enter UTR / Bank / UPI Reference ID (optional):") || "";
    }
    const r = await fetch(`${API_URL}/admin/payouts/${payoutId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status, referenceId: ref }),
    });
    if (r.ok) {
      toast.success(`Payout marked as ${status}.`);
      loadAll();
    } else {
      toast.error("Unable to update payout.");
    }
  }

  const s = data?.summary || {};

  return (
    <div>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-5 md:px-8">
        <div>
          <h1 className="text-xl font-semibold text-slate-950">Revenue &amp; Weekly Payouts</h1>
          <p className="text-xs text-slate-500">
            Track where every payment enters the Admin account &amp; issue weekly withdrawals to Consultants and Investors
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-indigo-300"
        >
          <RefreshCw size={13} /> Refresh
        </button>
      </header>

      <section className="space-y-6 p-4 sm:p-5 md:p-8">
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Loading treasury ledger &amp; weekly payouts...
          </div>
        ) : (
          <>
            {/* 3D KPI Strip */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
              {[
                { label: "Total Received", value: s.totalReceivedInr, sub: "In Admin account", color: "text-slate-950", iconName: "CircleDollarSign", iconColor: "text-emerald-600" },
                { label: "Consultancy Gross", value: s.consultancyGrossInr, sub: `${s.commissionPercent ?? 10}% platform fee`, color: "text-sky-700", iconName: "Sparkles", iconColor: "text-sky-600" },
                { label: "Startup Listings", value: s.startupRevenueInr, sub: "100% platform revenue", color: "text-indigo-700", iconName: "Briefcase", iconColor: "text-indigo-600" },
                { label: "Outstanding Payable", value: s.outstandingPayableInr, sub: `Pending req: ₹${Number(s.pendingPayoutsInr || 0).toLocaleString("en-IN")}`, color: "text-amber-700", iconName: "Clock", iconColor: "text-amber-600" },
                { label: "Total Paid Out", value: s.totalPaidOutInr, sub: `Retained: ₹${Number(s.adminRetainedInr || 0).toLocaleString("en-IN")}`, color: "text-emerald-700", iconName: "CheckCircle2", iconColor: "text-emerald-600" },
              ].map((kpi) => (
                <TiltCard3D
                  key={kpi.label}
                  intensity={7}
                  lift={-5}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:border-indigo-300 hover:shadow-lg"
                >
                  <div className="card-3d-depth">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold text-slate-500">{kpi.label}</p>
                      <TiltIcon iconName={kpi.iconName} variant="glass" size={15} className={`h-8 w-8 shrink-0 rounded-xl border border-slate-200/70 bg-white/55 backdrop-blur-md ${kpi.iconColor}`} />
                    </div>
                    <p className={`mt-2 text-2xl font-bold tabular-nums ${kpi.color}`}>
                      ₹{Number(kpi.value || 0).toLocaleString("en-IN")}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{kpi.sub}</p>
                  </div>
                </TiltCard3D>
              ))}
            </div>

            {/* 3D Revenue Source Graphs */}
            <div className="grid gap-6 lg:grid-cols-3">
              <TiltCard3D intensity={4} lift={-3} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
                <div className="card-3d-depth">
                  <h2 className="text-sm font-bold text-slate-950">Incoming Payments (Last 14 Days)</h2>
                  <p className="text-xs text-slate-500">Breakdown by revenue source: Consultancy vs Startup Listings</p>
                  <div className="mt-4 h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data?.revenueTrend || []}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="consultancy" name="Consultancy (₹)" stackId="a" fill="#0284c7" />
                        <Bar dataKey="startupListings" name="Startup Listings (₹)" stackId="a" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </TiltCard3D>

              <TiltCard3D intensity={4} lift={-3} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="card-3d-depth">
                  <h2 className="text-sm font-bold text-slate-950">Where Money Came From</h2>
                  <p className="text-xs text-slate-500">Total share by payment source</p>
                  <div className="mt-4 h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={data?.revenueBySource || []} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                          {(data?.revenueBySource || []).map((_, idx) => (
                            <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </TiltCard3D>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap gap-2">
              {[
                ["ledger", `Incoming Payments (${(data?.incomingLedger || []).length})`],
                ["consultants", `Consultant Wallets (${(data?.consultantWallets || []).length})`],
                ["investors", `Investor Payouts (${(data?.investorAccounts || []).length})`],
                ["queue", `Weekly Payout Queue (${(data?.payouts || []).length})`],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`h-9 rounded-xl border px-3.5 text-xs font-semibold transition ${
                    tab === id
                      ? "border-slate-950 bg-slate-950 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Incoming Payments Ledger */}
            {tab === "ledger" && (
              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Source</th>
                      <th className="px-4 py-3">From (Payer)</th>
                      <th className="px-4 py-3">For Item</th>
                      <th className="px-4 py-3">Gross</th>
                      <th className="px-4 py-3">Admin Keeps</th>
                      <th className="px-4 py-3">Payable Out</th>
                      <th className="px-4 py-3">Date / Ref</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data?.incomingLedger || []).length === 0 ? (
                      <tr><td colSpan="7" className="px-4 py-12 text-center text-slate-500">No payments received yet.</td></tr>
                    ) : (
                      data.incomingLedger.map((row) => (
                        <tr key={row._id}>
                          <td className="px-4 py-3">
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${row.source === "consultancy" ? "bg-sky-50 text-sky-700" : "bg-indigo-50 text-indigo-700"}`}>
                              {row.sourceLabel}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-bold text-slate-950">{row.payerName}</p>
                            <p className="text-[11px] text-slate-500">{row.payerEmail}</p>
                          </td>
                          <td className="px-4 py-3 text-slate-700">{row.itemLabel}</td>
                          <td className="px-4 py-3 font-bold tabular-nums">₹{Number(row.grossInr || 0).toLocaleString("en-IN")}</td>
                          <td className="px-4 py-3 text-emerald-700 tabular-nums">₹{Number(row.platformFeeInr || 0).toLocaleString("en-IN")}</td>
                          <td className="px-4 py-3 text-amber-700 tabular-nums">₹{Number(row.netPayableInr || 0).toLocaleString("en-IN")}</td>
                          <td className="px-4 py-3 text-[11px] text-slate-500">
                            <p>{row.paidAt ? new Date(row.paidAt).toLocaleDateString("en-IN") : "—"}</p>
                            <p className="font-mono">{row.referenceId}</p>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* Consultant Wallets */}
            {tab === "consultants" && (
              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                <table className="w-full min-w-[820px] text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Consultant</th>
                      <th className="px-4 py-3">Gross</th>
                      <th className="px-4 py-3">Fee</th>
                      <th className="px-4 py-3">Net Earned</th>
                      <th className="px-4 py-3">Paid Out</th>
                      <th className="px-4 py-3">Available</th>
                      <th className="px-4 py-3">UPI / Bank</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data?.consultantWallets || []).map((c) => (
                      <tr key={c.consultantId}>
                        <td className="px-4 py-3">
                          <p className="font-bold text-slate-950">{c.name}</p>
                          <p className="text-[11px] text-slate-500">{c.domain} · {c.bookingsCount} bookings</p>
                        </td>
                        <td className="px-4 py-3 tabular-nums">₹{Number(c.grossEarnedInr).toLocaleString("en-IN")}</td>
                        <td className="px-4 py-3 text-slate-500 tabular-nums">₹{Number(c.platformFeeInr).toLocaleString("en-IN")}</td>
                        <td className="px-4 py-3 font-semibold tabular-nums">₹{Number(c.netEarnedInr).toLocaleString("en-IN")}</td>
                        <td className="px-4 py-3 text-emerald-700 tabular-nums">₹{Number(c.paidOutInr).toLocaleString("en-IN")}</td>
                        <td className="px-4 py-3 font-bold text-amber-700 tabular-nums">₹{Number(c.availableBalanceInr).toLocaleString("en-IN")}</td>
                        <td className="px-4 py-3 text-[11px] text-slate-600">
                          {c.payoutDetails?.upiId || c.payoutDetails?.accountNumber || <span className="text-red-500">Not set</span>}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {c.userId ? (
                            <button
                              type="button"
                              onClick={() =>
                                openCreatePayout({
                                  recipientUserId: c.userId,
                                  recipientType: "consultant",
                                  name: c.name,
                                  suggestedAmount: c.availableBalanceInr || 0,
                                })
                              }
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-950 px-3 text-[11px] font-semibold text-white hover:bg-emerald-700"
                            >
                              <Send size={11} /> Pay Weekly
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-400">No login linked</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Investor Payouts */}
            {tab === "investors" && (
              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Investor</th>
                      <th className="px-4 py-3">Contact</th>
                      <th className="px-4 py-3">Total Paid Out</th>
                      <th className="px-4 py-3">Pending</th>
                      <th className="px-4 py-3">UPI / Bank</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data?.investorAccounts || []).length === 0 ? (
                      <tr><td colSpan="6" className="px-4 py-12 text-center text-slate-500">No investor accounts found.</td></tr>
                    ) : (
                      data.investorAccounts.map((inv) => (
                        <tr key={inv.userId}>
                          <td className="px-4 py-3 font-bold text-slate-950">{inv.name}</td>
                          <td className="px-4 py-3 text-slate-500">{inv.email || inv.phone || "—"}</td>
                          <td className="px-4 py-3 font-semibold text-emerald-700 tabular-nums">₹{Number(inv.paidOutInr).toLocaleString("en-IN")}</td>
                          <td className="px-4 py-3 text-amber-700 tabular-nums">₹{Number(inv.pendingInr).toLocaleString("en-IN")}</td>
                          <td className="px-4 py-3 text-[11px] text-slate-600">
                            {inv.payoutDetails?.upiId || inv.payoutDetails?.accountNumber || "Manual / Not set"}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                openCreatePayout({
                                  recipientUserId: inv.userId,
                                  recipientType: "investor",
                                  name: inv.name,
                                  suggestedAmount: 0,
                                })
                              }
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-[11px] font-semibold text-white hover:bg-emerald-700"
                            >
                              <Landmark size={11} /> Issue Payout
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* Weekly Payout Queue */}
            {tab === "queue" && (
              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Recipient</th>
                      <th className="px-4 py-3">Week / Period</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3">Method / UTR</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data?.payouts || []).length === 0 ? (
                      <tr><td colSpan="6" className="px-4 py-12 text-center text-slate-500">No payouts recorded yet.</td></tr>
                    ) : (
                      data.payouts.map((p) => (
                        <tr key={p._id}>
                          <td className="px-4 py-3">
                            <p className="font-bold text-slate-950">{p.recipientName}</p>
                            <p className="text-[10px] font-semibold uppercase text-indigo-600">{p.recipientType}</p>
                          </td>
                          <td className="px-4 py-3 text-slate-700">{p.periodLabel}</td>
                          <td className="px-4 py-3 font-bold text-slate-950 tabular-nums">₹{Number(p.amountInr).toLocaleString("en-IN")}</td>
                          <td className="px-4 py-3 text-[11px] text-slate-600">
                            <p>{p.payoutDetails?.upiId || p.payoutDetails?.accountNumber || p.payoutMethod?.toUpperCase()}</p>
                            {p.referenceId && <p className="font-mono text-emerald-700">Ref: {p.referenceId}</p>}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                p.status === "paid"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : p.status === "rejected"
                                    ? "bg-red-100 text-red-700"
                                    : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {p.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {p.status === "pending" || p.status === "processing" ? (
                              <div className="inline-flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleProcess(p._id, "paid")}
                                  className="h-8 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                                >
                                  Mark Paid
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleProcess(p._id, "rejected")}
                                  className="h-8 rounded-lg border border-red-200 px-2.5 text-[11px] font-semibold text-red-600 hover:bg-red-50"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400">
                                {p.paidAt ? new Date(p.paidAt).toLocaleDateString("en-IN") : "Done"}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>

      {/* Issue Weekly Payout Modal */}
      {payoutModal && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <form onSubmit={handleCreatePayout} className="relative w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setPayoutModal(null)}
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500"
            >
              <X size={14} />
            </button>
            <div className="flex items-center gap-2.5">
              <Wallet size={20} className="text-emerald-600" />
              <div>
                <h3 className="text-base font-bold text-slate-950">Send Weekly Payout</h3>
                <p className="text-xs text-slate-500">
                  To: <strong>{payoutModal.name}</strong> ({payoutModal.recipientType})
                </p>
              </div>
            </div>
            <label className="block text-xs font-semibold text-slate-700">
              Amount (₹ INR) *
              <input required type="number" min={1} value={amountInr} onChange={(e) => setAmountInr(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold" />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Weekly Period Label
              <input value={periodLabel} onChange={(e) => setPeriodLabel(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              UTR / Transaction Ref ID
              <input value={referenceId} onChange={(e) => setReferenceId(e.target.value)} placeholder="e.g., UTR123456789" className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-mono" />
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input type="checkbox" checked={markPaid} onChange={(e) => setMarkPaid(e.target.checked)} className="h-4 w-4 accent-emerald-600" />
              Mark immediately as Paid (already transferred)
            </label>
            <button disabled={submitting} className="vuronix-gradient-btn h-11 w-full rounded-xl text-sm font-semibold text-white">
              {submitting ? "Recording..." : "Save Weekly Payout"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
