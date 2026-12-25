"use client";

import { useEffect, useMemo, useState } from "react";
import TiltIcon from "@/components/ui/TiltIcon";
import { API_URL, INVESTOR_TYPE_GROUPS } from "@/lib/config";
import { formatCurrency } from "@/lib/format";

export default function AdminInvestors() {
  const [investors, setInvestors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState("");
  const [search, setSearch] = useState("");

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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return investors.filter((inv) => {
      if (typeFilter && inv.type !== typeFilter) return false;
      if (!q) return true;
      return `${inv.name || ""} ${inv.type || ""} ${inv.location || ""}`.toLowerCase().includes(q);
    });
  }, [investors, typeFilter, search]);

  return (
    <div>
      <header className="border-b border-slate-200 bg-white px-5 py-5 md:px-8">
        <h1 className="text-xl font-semibold text-slate-950">Investors Network</h1>
        <p className="text-xs text-slate-500">
          Categorized by investor type — verify angels, VCs, PE funds, family offices, incubators, debt funds &amp; more
        </p>
      </header>
      <section className="space-y-4 p-4 sm:p-5 md:p-8">
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search investor name, type, or location..."
            className="h-10 flex-1 rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-indigo-400"
          />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium outline-none focus:border-indigo-400"
          >
            <option value="">All Investor Types ({investors.length})</option>
            {INVESTOR_TYPE_GROUPS.map((grp) => (
              <optgroup key={grp.group} label={grp.group}>
                {grp.types.map((t) => (
                  <option key={t} value={t}>
                    {t} ({investors.filter((i) => i.type === t).length})
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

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
              ) : filtered.length ? (
                filtered.map((inv) => (
                  <tr key={inv._id} className="border-t border-slate-100">
                    <td className="px-5 py-4 font-semibold text-slate-950">
                      <span className="inline-flex items-center gap-1.5">
                        {inv.name}
                        {inv.isVerified && <TiltIcon iconName="BadgeCheck" size={15} className="text-emerald-600" />}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <span className="inline-flex rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                        {inv.type}
                      </span>
                    </td>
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
                <tr><td colSpan="6" className="px-5 py-12 text-center text-slate-500">No investors match the selected filter</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
