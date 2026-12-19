"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import TiltIcon from "@/components/ui/TiltIcon";
import { API_URL } from "@/lib/config";
import { formatCurrency } from "@/lib/format";

export default function AdminProjects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [originFilter, setOriginFilter] = useState("");

  async function fetchProjects(status = statusFilter, originType = originFilter) {
    setLoading(true);
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (originType) params.set("originType", originType);
    try {
      const r = await fetch(`${API_URL}/admin/projects?${params}`, { credentials: "include" });
      const p = r.ok ? await r.json() : null;
      setProjects(p?.data?.projects || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchProjects("", "");
  }, []);

  async function setStatus(id, status) {
    await fetch(`${API_URL}/projects/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status }),
    });
    setProjects((list) => list.map((p) => (p._id === id ? { ...p, status } : p)));
  }

  async function toggleFeatured(id, current) {
    await fetch(`${API_URL}/projects/${id}/featured`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ isFeatured: !current }),
    });
    setProjects((list) => list.map((p) => (p._id === id ? { ...p, isFeatured: !current } : p)));
  }

  async function toggleVerified(id, current) {
    await fetch(`${API_URL}/projects/${id}/verified`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ isVerified: !current }),
    });
    setProjects((list) => list.map((p) => (p._id === id ? { ...p, isVerified: !current } : p)));
  }

  async function remove(id) {
    if (!confirm("Delete this startup?")) return;
    await fetch(`${API_URL}/projects/${id}`, { method: "DELETE", credentials: "include" });
    setProjects((list) => list.filter((p) => p._id !== id));
  }

  return (
    <div>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-5 md:px-8">
        <div>
          <h1 className="text-xl font-semibold text-slate-950">Startups Moderation & Listings</h1>
          <p className="text-xs text-slate-500">Approve external registrations, manage Recoz portfolio startups, and verify rounds</p>
        </div>
        <Link
          href="/admin/projects/create"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          <TiltIcon iconName="Plus" size={16} /> Add Startup
        </Link>
      </header>

      <section className="space-y-4 p-5 md:p-8">
        <div className="flex flex-wrap gap-3">
          <select
            value={originFilter}
            onChange={(e) => {
              setOriginFilter(e.target.value);
              fetchProjects(statusFilter, e.target.value);
            }}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
          >
            <option value="">All Origins</option>
            <option value="recoz">Recoz Innovations</option>
            <option value="external">External Startups</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              fetchProjects(e.target.value, originFilter);
            }}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending Approval</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Startup</th>
                <th className="px-5 py-3">Origin</th>
                <th className="px-5 py-3">Lifecycle & Round</th>
                <th className="px-5 py-3">Raised / Target</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" className="px-5 py-12 text-center text-slate-500">Loading...</td>
                </tr>
              ) : projects.length ? (
                projects.map((p) => (
                  <tr key={p._id} className="border-t border-slate-100 hover:bg-slate-50/70">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-950">{p.name}</p>
                      <p className="text-xs text-slate-500">{p.industry || "Tech"}</p>
                    </td>
                    <td className="px-5 py-4">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        p.originType === "recoz" ? "bg-slate-950 text-emerald-300" : "bg-slate-100 text-slate-700"
                      }`}>
                        {p.originType === "recoz" ? "Recoz" : "External"}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-xs">
                      <p className="font-semibold text-slate-800">{p.lifecycleStage || "MVP"}</p>
                      <p className="text-slate-500">{p.stage} ({p.roundsRaisedCount || 0} rounds)</p>
                    </td>
                    <td className="px-5 py-4 text-xs">
                      <span className="font-semibold text-emerald-700">{formatCurrency(p.fundingRaised)}</span>
                      <span className="text-slate-400"> / {formatCurrency(p.fundingRequired)}</span>
                    </td>
                    <td className="px-5 py-4">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
                        p.status === "published"
                          ? "bg-emerald-50 text-emerald-700"
                          : p.status === "pending"
                            ? "bg-amber-50 text-amber-800"
                            : "bg-slate-100 text-slate-600"
                      }`}>
                        {p.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => toggleVerified(p._id, p.isVerified)}
                        className={`mr-2.5 text-xs font-semibold ${p.isVerified ? "text-emerald-700" : "text-slate-400"}`}
                      >
                        {p.isVerified ? "Verified ✓" : "Verify"}
                      </button>
                      <button
                        onClick={() => toggleFeatured(p._id, p.isFeatured)}
                        className={`mr-2.5 text-xs font-semibold ${p.isFeatured ? "text-amber-600" : "text-slate-400"}`}
                      >
                        {p.isFeatured ? "Featured ★" : "Feature"}
                      </button>
                      <button
                        onClick={() => setStatus(p._id, p.status === "published" ? "draft" : "published")}
                        className="mr-2.5 text-xs font-semibold text-emerald-700"
                      >
                        {p.status === "published" ? "Unpublish" : "Publish"}
                      </button>
                      <button onClick={() => remove(p._id)} className="text-xs font-semibold text-red-600">
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="px-5 py-12 text-center text-slate-500">No projects found</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
