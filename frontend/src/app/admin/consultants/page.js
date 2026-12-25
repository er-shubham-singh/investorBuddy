"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, CheckCircle2, Trash2 } from "lucide-react";
import TiltCard3D from "@/components/ui/TiltCard3D";
import TiltIcon from "@/components/ui/TiltIcon";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";

export default function AdminConsultantsPage() {
  const [consultants, setConsultants] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, published: 0, paidBookings: 0, totalRevenueInr: 0 });
  const [loading, setLoading] = useState(true);

  async function loadAll() {
    setLoading(true);
    try {
      const r = await fetch(`${API_URL}/admin/consultants`, { credentials: "include" });
      if (r.ok) {
        const p = (await r.json())?.data || {};
        setConsultants(p.consultants || []);
        setBookings(p.bookings || []);
        setStats(p.stats || {});
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function updateConsultant(id, body) {
    const r = await fetch(`${API_URL}/admin/consultants/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(body),
    });
    if (r.ok) {
      toast.success("Consultant updated.");
      loadAll();
    } else {
      toast.error("Unable to update consultant.");
    }
  }

  async function deleteConsultant(id, name) {
    if (!window.confirm(`Remove consultant "${name}"?`)) return;
    const r = await fetch(`${API_URL}/admin/consultants/${id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (r.ok) {
      toast.success("Consultant removed.");
      loadAll();
    } else {
      toast.error("Unable to remove consultant.");
    }
  }

  return (
    <div>
      <header className="border-b border-slate-200 bg-white px-5 py-5 md:px-8">
        <h1 className="text-xl font-semibold text-slate-950">Consultancy &amp; Experts</h1>
        <p className="text-xs text-slate-500">
          Approve expert registrations, verify profiles, and track paid hourly contact unlocks
        </p>
      </header>

      <section className="space-y-6 p-4 sm:p-5 md:p-8">
        {/* 3D KPI Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Total Consultants", val: stats.total || 0, iconName: "Users", color: "text-sky-600" },
            { label: "Pending Approval", val: stats.pending || 0, iconName: "Clock", color: "text-amber-600" },
            { label: "Paid Bookings", val: stats.paidBookings || 0, iconName: "CheckCircle2", color: "text-emerald-600" },
            { label: "Total Revenue", val: `₹${Number(stats.totalRevenueInr || 0).toLocaleString("en-IN")}`, iconName: "CircleDollarSign", color: "text-indigo-600" },
          ].map((kpi) => (
            <TiltCard3D key={kpi.label} intensity={7} lift={-5} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:border-sky-300 hover:shadow-lg">
              <div className="card-3d-depth">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-500">{kpi.label}</p>
                  <TiltIcon iconName={kpi.iconName} variant="glass" size={15} className={`h-8 w-8 shrink-0 rounded-xl border border-slate-200/70 bg-white/55 backdrop-blur-md ${kpi.color}`} />
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-950 tabular-nums">{kpi.val}</p>
              </div>
            </TiltCard3D>
          ))}
        </div>

        {/* Consultants Table */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Consultant</th>
                <th className="px-4 py-3">Field / Exp</th>
                <th className="px-4 py-3">Hourly Fee</th>
                <th className="px-4 py-3">Private Contact (Admin View)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan="6" className="px-4 py-12 text-center text-slate-500">Loading...</td></tr>
              ) : consultants.length === 0 ? (
                <tr><td colSpan="6" className="px-4 py-12 text-center text-slate-500">No consultant registrations yet.</td></tr>
              ) : (
                consultants.map((c) => (
                  <tr key={c._id}>
                    <td className="px-4 py-3">
                      <p className="flex items-center gap-1 font-bold text-slate-950">
                        {c.name}
                        {c.isVerified && <BadgeCheck size={14} className="text-emerald-600" />}
                      </p>
                      <p className="text-[11px] text-slate-500">{c.headline}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-indigo-700">{c.domain}</span>
                      <p className="text-[11px] text-slate-500">{c.experienceYears} yrs</p>
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-950 tabular-nums">
                      ₹{Number(c.hourlyFeeInr || 0).toLocaleString("en-IN")}/hr
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-600">
                      {c.email && <p>{c.email}</p>}
                      {c.phone && <p>{c.phone}</p>}
                      {c.whatsappNumber && <p>WA: {c.whatsappNumber}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          c.status === "published"
                            ? "bg-emerald-50 text-emerald-700"
                            : c.status === "rejected"
                              ? "bg-red-50 text-red-700"
                              : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {c.status !== "published" && (
                          <button
                            type="button"
                            onClick={() => updateConsultant(c._id, { status: "published", isVerified: true })}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 size={12} /> Approve
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => updateConsultant(c._id, { isVerified: !c.isVerified })}
                          className="h-8 rounded-lg border border-slate-200 px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {c.isVerified ? "Unverify" : "Verify"}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteConsultant(c._id, c.name)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:border-red-200 hover:text-red-600"
                          title="Delete consultant"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Paid Bookings Log */}
        {bookings.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-950">Recent Paid Consultancy Bookings</h2>
            <div className="mt-3 divide-y divide-slate-100 text-xs">
              {bookings.map((b) => (
                <div key={b._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-semibold text-slate-950">
                      {b.clientName} → {b.consultant?.name || "Consultant"}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {b.hours} hr · {b.paymentMethod} · {b.paidAt ? new Date(b.paidAt).toLocaleString("en-IN") : ""}
                    </p>
                  </div>
                  <span className="font-bold text-emerald-700 tabular-nums">
                    ₹{Number(b.totalAmountInr || 0).toLocaleString("en-IN")}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
