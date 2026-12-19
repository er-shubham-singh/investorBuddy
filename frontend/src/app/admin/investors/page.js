"use client";

import { useEffect, useState } from "react";
import TiltIcon from "@/components/ui/TiltIcon";
import { API_URL } from "@/lib/config";
import { formatCurrency } from "@/lib/format";

export default function AdminInvestors() {
  const [investors, setInvestors] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/admin/investors`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => setInvestors(p?.data?.investors || []))
      .finally(() => setLoading(false));
  }, []);

  async function toggleVerified(id, current) {
    const r = await fetch(`${API_URL}/investors/${id}/verified`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ isVerified: !current }),
    });
    if (r.ok) {
      setInvestors((prev) => prev.map((inv) => (inv._id === id ? { ...inv, isVerified: !current } : inv)));
    }
  }

  return (
    <div>
      <header className="border-b border-slate-200 bg-white px-5 py-5 md:px-8">
        <h1 className="text-xl font-semibold text-slate-950">Global Investors Network</h1>
        <p className="text-xs text-slate-500">Verify worldwide investors, VCs, family offices, and angel syndicates</p>
      </header>
      <section className="p-5 md:p-8">
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Investor / Firm</th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3">Stage Focus</th>
                <th className="px-5 py-3">Ticket Range</th>
                <th className="px-5 py-3">Location</th>
                <th className="px-5 py-3 text-right">Verification</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="6" className="px-5 py-12 text-center text-slate-500">Loading...</td></tr>
              ) : investors.length ? (
                investors.map((inv) => (
                  <tr key={inv._id} className="border-t border-slate-100">
                    <td className="px-5 py-4 font-semibold text-slate-950">
                      <span className="inline-flex items-center gap-1.5">
                        {inv.name}
                        {inv.isVerified && <TiltIcon iconName="BadgeCheck" size={15} className="text-emerald-600" />}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-slate-600">{inv.type}</td>
                    <td className="px-5 py-4 text-xs text-slate-600">
                      {(inv.focusLifecycleStages || inv.stages || []).join(", ") || "All stages"}
                    </td>
                    <td className="px-5 py-4 text-xs font-medium text-slate-800">
                      {formatCurrency(inv.ticketSize?.min || 0)} – {formatCurrency(inv.ticketSize?.max || 0)}
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-500">{inv.location || "Global"}</td>
                    <td className="px-5 py-4 text-right">
                      <button
                        onClick={() => toggleVerified(inv._id, inv.isVerified)}
                        className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                          inv.isVerified
                            ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            : "bg-slate-950 text-white hover:bg-emerald-700"
                        }`}
                      >
                        {inv.isVerified ? "Verified ✓" : "Verify Investor"}
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan="6" className="px-5 py-12 text-center text-slate-500">No investors registered yet</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
