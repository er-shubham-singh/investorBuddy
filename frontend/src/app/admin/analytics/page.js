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
  Activity,
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  Globe2,
  MessageSquareHeart,
  RefreshCw,
  Server,
  Star,
  Trash2,
  TrendingUp,
  UserPlus,
} from "lucide-react";
import TiltCard3D from "@/components/ui/TiltCard3D";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";

const COLORS = ["#059669", "#0f172a", "#0284c7", "#d97706", "#7c3aed", "#e11d48"];

function formatUptime(seconds) {
  const s = Math.max(0, Number(seconds || 0));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${s % 60}s`;
}

export default function Analytics() {
  const [data, setData] = useState(null);
  const [monitoring, setMonitoring] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");

  async function loadAll() {
    setLoading(true);
    try {
      const [aRes, mRes] = await Promise.all([
        fetch(`${API_URL}/admin/analytics`, { credentials: "include" }),
        fetch(`${API_URL}/admin/monitoring/overview`, { credentials: "include" }),
      ]);
      if (aRes.ok) setData((await aRes.json())?.data || null);
      if (mRes.ok) setMonitoring((await mRes.json())?.data || null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleStatusUpdate(id, status) {
    const r = await fetch(`${API_URL}/admin/monitoring/feedback/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status }),
    });
    if (r.ok) {
      toast.success(`Marked as ${status}.`);
      loadAll();
    } else {
      toast.error("Unable to update status.");
    }
  }

  async function handleDeleteRecord(id) {
    const r = await fetch(`${API_URL}/admin/monitoring/events/${id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (r.ok) {
      toast.success("Record deleted.");
      loadAll();
    } else {
      toast.error("Unable to delete record.");
    }
  }

  function handleExportCsv(type) {
    window.open(`${API_URL}/admin/monitoring/export?type=${encodeURIComponent(type)}`, "_blank", "noopener,noreferrer");
  }

  const stageData = (data?.byLifecycleStage || []).map((item) => ({
    name: item._id || "Unspecified",
    startups: item.count,
    raisedM: Number(((item.raised || 0) / 1000000).toFixed(2)),
  }));

  const originData = (data?.byIndustry || []).slice(0, 5).map((item) => ({
    name: item._id || "Other",
    value: item.count,
  }));

  const industryData = (data?.byIndustry || []).map((item) => ({
    name: item._id || "Other",
    startups: item.count,
  }));

  const gaId =
    process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID ||
    "";

  return (
    <div>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-5 md:px-8">
        <div>
          <h1 className="text-xl font-semibold text-slate-950">Analytics, Reports &amp; Monitoring</h1>
          <p className="text-xs text-slate-500">
            Ecosystem metrics, GA4/SEO, website traffic, daily acquisition, conversions, uptime &amp; customer feedback
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {monitoring?.uptime && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold ${
                monitoring.uptime.status === "healthy"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  monitoring.uptime.status === "healthy" ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              {monitoring.uptime.status === "healthy" ? "API Healthy" : "Degraded"} ·{" "}
              {formatUptime(monitoring.uptime.uptimeSeconds)}
            </span>
          )}
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-indigo-300"
          >
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      </header>

      <section className="space-y-6 p-4 sm:p-5 md:p-8">
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-5 py-12 text-center text-sm text-slate-500">
            Loading live analytics &amp; monitoring...
          </div>
        ) : !data ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-5 py-12 text-center text-sm text-slate-500">
            Sign in as Admin to view live platform analytics.
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div className="flex flex-wrap gap-2">
              {[
                ["overview", "Overview & Traffic"],
                ["acquisition", "Daily Acquisition & Conversions"],
                ["health", "Errors, Uptime & SEO"],
                ["feedback", `Feedback (${monitoring?.feedback?.totalCount || 0})`],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`h-9 rounded-xl border px-3.5 text-xs font-semibold transition ${
                    activeTab === id
                      ? "border-slate-950 bg-slate-950 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* KPI Strip */}
            {monitoring && (
              <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>Traffic (30d)</span>
                    <Eye size={15} className="text-indigo-600" />
                  </div>
                  <p className="mt-2 text-2xl font-bold text-slate-950 tabular-nums">
                    {monitoring.traffic.views30d}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {monitoring.traffic.viewsToday} today · {monitoring.traffic.uniqueSessions30d} sessions
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>Registrations</span>
                    <UserPlus size={15} className="text-emerald-600" />
                  </div>
                  <p className="mt-2 text-2xl font-bold text-slate-950 tabular-nums">
                    {monitoring.conversions.totals.totalUsers}
                  </p>
                  <p className="text-[11px] text-emerald-700">
                    +{monitoring.conversions.last30Days.registrations} tracked (30d)
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>Conversions (30d)</span>
                    <TrendingUp size={15} className="text-sky-600" />
                  </div>
                  <p className="mt-2 text-2xl font-bold text-slate-950 tabular-nums">
                    {monitoring.conversions.last30Days.projectsSubmitted +
                      monitoring.conversions.last30Days.bidsPlaced +
                      monitoring.conversions.last30Days.paymentsCompleted +
                      monitoring.conversions.last30Days.inquiries}
                  </p>
                  <p className="text-[11px] text-slate-500">Projects, bids, payments &amp; leads</p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>Errors (24h)</span>
                    <AlertTriangle
                      size={15}
                      className={monitoring.errors.last24h > 0 ? "text-red-500" : "text-emerald-600"}
                    />
                  </div>
                  <p className="mt-2 text-2xl font-bold text-slate-950 tabular-nums">
                    {monitoring.errors.last24h}
                  </p>
                  <p className="text-[11px] text-slate-500">{monitoring.errors.last7d} in last 7 days</p>
                </div>

                <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:col-span-1">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>Avg Feedback</span>
                    <MessageSquareHeart size={15} className="text-amber-500" />
                  </div>
                  <p className="mt-2 flex items-center gap-1.5 text-2xl font-bold text-slate-950 tabular-nums">
                    {monitoring.feedback.avgRating || "—"}
                    <Star size={16} className="fill-amber-400 text-amber-400" />
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {monitoring.feedback.totalCount} total · {monitoring.feedback.openCount} open
                  </p>
                </div>
              </div>
            )}

            {/* Existing Ecosystem Charts (preserved unchanged!) */}
            {activeTab === "overview" && (
              <div className="grid gap-6 lg:grid-cols-2">
                <TiltCard3D intensity={4} lift={-3} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="text-base font-semibold text-slate-950">Startups by Lifecycle Stage</h2>
                  <p className="text-xs text-slate-500">MVP vs In-Market vs Multi-Round Funded</p>
                  <div className="mt-4 h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stageData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Bar dataKey="startups" fill="#059669" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </TiltCard3D>

                <TiltCard3D intensity={4} lift={-3} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="text-base font-semibold text-slate-950">Top Industries Share</h2>
                  <p className="text-xs text-slate-500">Project mix across sectors</p>
                  <div className="mt-4 h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={originData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={95} label>
                          {originData.map((_, index) => (
                            <Cell key={index} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </TiltCard3D>

                <TiltCard3D intensity={3} lift={-2} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="text-base font-semibold text-slate-950">Startups by Industry</h2>
                  <div className="mt-4 h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={industryData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Bar dataKey="startups" fill="#0f172a" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </TiltCard3D>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-slate-950">Top Visited Pages (30d)</h2>
                      <p className="text-xs text-slate-500">Internal website traffic monitoring</p>
                    </div>
                    <span className="text-xs font-bold text-indigo-600 tabular-nums">
                      {monitoring?.traffic?.views7d || 0} views (7d)
                    </span>
                  </div>
                  <div className="mt-4 divide-y divide-slate-100">
                    {(monitoring?.traffic?.topPages || []).length === 0 ? (
                      <p className="py-10 text-center text-xs text-slate-500">
                        Page views will appear here automatically as visitors browse the site.
                      </p>
                    ) : (
                      monitoring.traffic.topPages.map((p) => (
                        <div key={p.path} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                          <span className="truncate font-mono font-medium text-slate-800">{p.path}</span>
                          <span className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-0.5 font-bold text-indigo-700 tabular-nums">
                            {p.views}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Daily User Acquisition & Conversions Tab */}
            {activeTab === "acquisition" && monitoring && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-slate-950">Daily User Acquisition (Last 14 Days)</h2>
                      <p className="text-xs text-slate-500">New Startup &amp; Investor accounts created per day</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleExportCsv("acquisition")}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:border-indigo-300"
                    >
                      <Download size={13} /> Export Acquisition CSV
                    </button>
                  </div>
                  <div className="mt-4 h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={monitoring.dailyAcquisition}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="startups" name="Startups" stackId="a" fill="#4f46e5" radius={[0, 0, 0, 0]} />
                        <Bar dataKey="investors" name="Investors" stackId="a" fill="#059669" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-slate-950">Customer Conversion Tracking</h2>
                      <p className="text-xs text-slate-500">Live platform totals &amp; tracked events (last 30 days)</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleExportCsv("conversions")}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:border-indigo-300"
                    >
                      <Download size={13} /> Export Conversions CSV
                    </button>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    {[
                      ["User Signups", monitoring.conversions.totals.totalUsers, monitoring.conversions.last30Days.registrations],
                      ["Projects Added", monitoring.conversions.totals.totalProjects, monitoring.conversions.last30Days.projectsSubmitted],
                      ["Bids Placed", monitoring.conversions.totals.totalBids, monitoring.conversions.last30Days.bidsPlaced],
                      ["Paid / Waived", monitoring.conversions.totals.totalPaidPayments, monitoring.conversions.last30Days.paymentsCompleted],
                      ["Inquiries", monitoring.conversions.totals.totalInquiries, monitoring.conversions.last30Days.inquiries],
                    ].map(([label, total, last30]) => (
                      <div key={label} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                        <p className="text-[11px] font-semibold text-slate-500">{label}</p>
                        <p className="mt-1.5 text-xl font-bold text-slate-950 tabular-nums">{total}</p>
                        <p className="mt-0.5 text-[11px] font-medium text-emerald-700">+{last30} (30d)</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Errors, Uptime & GA4 / Search Console Tab */}
            {activeTab === "health" && monitoring && (
              <div className="space-y-6">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-950">
                      <Server size={16} className="text-emerald-600" /> Server Uptime &amp; Health
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-slate-500">Status</dt>
                        <dd className="mt-1 font-bold text-emerald-700 uppercase">{monitoring.uptime.status}</dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-slate-500">Uptime</dt>
                        <dd className="mt-1 font-bold text-slate-950">{formatUptime(monitoring.uptime.uptimeSeconds)}</dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-slate-500">MongoDB</dt>
                        <dd className="mt-1 font-bold text-emerald-700 capitalize">{monitoring.uptime.dbStatus}</dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-slate-500">Memory (RSS)</dt>
                        <dd className="mt-1 font-bold text-slate-950">{monitoring.uptime.memoryRssMB} MB</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-950">
                      <Globe2 size={16} className="text-indigo-600" /> GA4 &amp; Google Search Console
                    </div>
                    <ul className="mt-3 space-y-2 text-xs text-slate-700">
                      <li className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
                        <span>Google Analytics 4 (gtag.js)</span>
                        <span className={`font-bold ${gaId ? "text-emerald-700" : "text-amber-700"}`}>
                          {gaId ? `Active (${gaId})` : "Set Measurement ID"}
                        </span>
                      </li>
                      <li className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
                        <span>XML Sitemap</span>
                        <a href="/sitemap.xml" target="_blank" rel="noreferrer" className="font-semibold text-indigo-600 hover:underline">
                          /sitemap.xml ↗
                        </a>
                      </li>
                      <li className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
                        <span>Robots.txt</span>
                        <a href="/robots.txt" target="_blank" rel="noreferrer" className="font-semibold text-indigo-600 hover:underline">
                          /robots.txt ↗
                        </a>
                      </li>
                      <li className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
                        <span>Search Console Meta Verification</span>
                        <span className="font-medium text-slate-500">NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION</span>
                      </li>
                    </ul>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-slate-950">Error Monitoring Log</h2>
                      <p className="text-xs text-slate-500">Recent client-side &amp; server 5xx errors</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleExportCsv("errors")}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:border-indigo-300"
                    >
                      <Download size={13} /> Export Errors CSV
                    </button>
                  </div>
                  <div className="mt-4 overflow-x-auto">
                    {(monitoring.errors.recent || []).length === 0 ? (
                      <div className="flex flex-col items-center gap-1 py-10 text-center text-xs text-emerald-700">
                        <CheckCircle2 size={22} />
                        <span className="font-semibold">No errors logged — everything is running smoothly!</span>
                      </div>
                    ) : (
                      <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
                        <thead>
                          <tr className="text-[11px] uppercase text-slate-400">
                            <th className="py-2 pr-3">Source</th>
                            <th className="py-2 pr-3">Path</th>
                            <th className="py-2 pr-3">Message</th>
                            <th className="py-2 pr-3">When</th>
                            <th className="py-2 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {monitoring.errors.recent.map((err) => (
                            <tr key={err._id}>
                              <td className="py-2.5 pr-3">
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                    err.source === "server"
                                      ? "bg-red-50 text-red-700"
                                      : "bg-amber-50 text-amber-800"
                                  }`}
                                >
                                  {err.source || "client"}
                                </span>
                              </td>
                              <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-700">{err.path || "—"}</td>
                              <td className="max-w-xs truncate py-2.5 pr-3 text-slate-800">{err.message}</td>
                              <td className="whitespace-nowrap py-2.5 pr-3 text-slate-500">
                                {err.createdAt ? new Date(err.createdAt).toLocaleString("en-IN") : ""}
                              </td>
                              <td className="py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRecord(err._id)}
                                  className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                  title="Dismiss error"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Customer Feedback Tab */}
            {activeTab === "feedback" && monitoring && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-950">Customer Feedback Collection</h2>
                    <p className="text-xs text-slate-500">
                      Average rating: <strong>{monitoring.feedback.avgRating || "—"}</strong> / 5 ({monitoring.feedback.totalCount} submissions)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleExportCsv("feedback")}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:border-indigo-300"
                  >
                    <Download size={13} /> Export Feedback CSV
                  </button>
                </div>

                <div className="mt-4 space-y-3">
                  {(monitoring.feedback.items || []).length === 0 ? (
                    <p className="py-10 text-center text-xs text-slate-500">
                      No feedback received yet. Users can submit feedback anytime via the floating Feedback button.
                    </p>
                  ) : (
                    monitoring.feedback.items.map((item) => (
                      <div
                        key={item._id}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:flex-row sm:items-start"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-0.5 text-amber-500">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <Star
                                  key={i}
                                  size={13}
                                  className={i < (item.rating || 0) ? "fill-amber-400 text-amber-400" : "text-slate-300"}
                                />
                              ))}
                            </span>
                            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                              {item.category || "General"}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                item.status === "resolved"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : item.status === "reviewed"
                                    ? "bg-sky-100 text-sky-800"
                                    : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>
                          <p className="text-sm text-slate-800">{item.message}</p>
                          <p className="text-[11px] text-slate-500">
                            {item.email || item.user?.email || "Anonymous"} · Page: {item.path || "/"} ·{" "}
                            {item.createdAt ? new Date(item.createdAt).toLocaleString("en-IN") : ""}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {item.status !== "resolved" && (
                            <button
                              type="button"
                              onClick={() => handleStatusUpdate(item._id, item.status === "open" ? "reviewed" : "resolved")}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:border-emerald-300 hover:text-emerald-700"
                            >
                              <Activity size={12} />
                              {item.status === "open" ? "Mark Reviewed" : "Resolve"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteRecord(item._id)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 hover:border-red-200 hover:text-red-600"
                            title="Delete feedback"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
