"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import TiltIcon from "@/components/ui/TiltIcon";
import ProjectChangesDiff from "@/components/admin/ProjectChangesDiff";
import { ButtonLoader, TableSkeleton } from "@/components/ui/Loader";
import { API_URL, BID_STATUSES, BID_TYPES, LIFECYCLE_STAGES, STAGES } from "@/lib/config";
import {
  formatBidderCount,
  formatCurrency,
  formatFullCurrency,
  getBidStatusMeta,
  getFundingPercent,
  getStageBadgeStyle,
} from "@/lib/format";

function normalizeUrl(url) {
  if (!url) return "";
  const trimmed = String(url).trim();
  if (!trimmed) return "";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export default function AdminProjects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [stageFilter, setStageFilter] = useState("");
  const [originFilter, setOriginFilter] = useState("");
  const [bidStatusFilter, setBidStatusFilter] = useState("");
  const [busyRowId, setBusyRowId] = useState(null);
  const [reviewProject, setReviewProject] = useState(null);
  const [reviewSaving, setReviewSaving] = useState(false);

  // Manage Project Status & Bids Modal
  const [selectedProject, setSelectedProject] = useState(null);
  const [projectBids, setProjectBids] = useState([]);
  const [bidSummary, setBidSummary] = useState(null);
  const [loadingBids, setLoadingBids] = useState(false);
  const [savingMeta, setSavingMeta] = useState(false);
  const [metaMsg, setMetaMsg] = useState("");
  const [metaError, setMetaError] = useState(false);
  const [addingBid, setAddingBid] = useState(false);

  const [metaForm, setMetaForm] = useState({
    stage: "Pre-Seed",
    lifecycleStage: "MVP",
    status: "published",
    bidStatus: "open",
    bidType: "Equity",
    minBidAmount: 10000,
    fundingRequired: 0,
    fundingRaised: 0,
    adminBidAdjustCount: 0,
    adminBidAdjustAmount: 0,
  });

  const [newBid, setNewBid] = useState({
    investorName: "",
    investorEmail: "",
    investorType: "Angel Investor",
    organization: "",
    ticketAmount: "",
    bidType: "Equity",
    equityPercent: "",
    status: "pending",
    message: "",
  });

  async function fetchProjects(
    status = statusFilter,
    originType = originFilter,
    stage = stageFilter,
    bidStatus = bidStatusFilter,
    isSilentRefresh = false,
  ) {
    if (isSilentRefresh) setRefreshing(true);
    else setLoading(true);
    const params = new URLSearchParams();
    params.set("limit", "100");
    if (status) params.set("status", status);
    if (originType) params.set("originType", originType);
    if (stage) params.set("stage", stage);
    if (bidStatus) params.set("bidStatus", bidStatus);
    try {
      const r = await fetch(`${API_URL}/admin/projects?${params}`, { credentials: "include" });
      const p = r.ok ? await r.json() : null;
      setProjects(p?.data?.projects || []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    fetchProjects("", "", "", "");
  }, []);

  const filteredProjects = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => {
      const haystack = [
        p.name,
        p.industry,
        p.location,
        p.stage,
        p.bidType,
        ...(Array.isArray(p.tags) ? p.tags : []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [projects, searchText]);

  const kpis = useMemo(() => {
    const total = projects.length;
    let published = 0;
    let pending = 0;
    let editedPending = 0;
    let totalBidders = 0;
    let totalBidVolume = 0;

    for (const p of projects) {
      if (p.status === "published") published += 1;
      if (p.status === "pending") {
        pending += 1;
        if (p.reviewStatus === "updated_pending") editedPending += 1;
      }
      totalBidders += Number(p.bidCount || 0);
      totalBidVolume += Number(p.totalBidAmount || 0);
    }

    return { total, published, pending, editedPending, totalBidders, totalBidVolume };
  }, [projects]);

  const hasActiveFilters = Boolean(searchText || statusFilter || stageFilter || originFilter || bidStatusFilter);

  function resetFilters() {
    setSearchText("");
    setStatusFilter("");
    setStageFilter("");
    setOriginFilter("");
    setBidStatusFilter("");
    fetchProjects("", "", "", "");
  }

  async function updateQuickMeta(id, patch) {
    setBusyRowId(id);
    try {
      const r = await fetch(`${API_URL}/admin/projects/${id}/stage-bid`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(patch),
      });
      if (r.ok) {
        const payload = await r.json();
        const updated = payload?.data?.project;
        if (updated) {
          setProjects((list) => list.map((p) => (p._id === id ? updated : p)));
        }
      }
    } finally {
      setBusyRowId(null);
    }
  }

  async function setStatus(id, status) {
    await updateQuickMeta(id, { status });
  }

  async function toggleFeatured(id, current) {
    setBusyRowId(id);
    try {
      const r = await fetch(`${API_URL}/projects/${id}/featured`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ isFeatured: !current }),
      });
      if (r.ok) {
        setProjects((list) => list.map((p) => (p._id === id ? { ...p, isFeatured: !current } : p)));
      }
    } finally {
      setBusyRowId(null);
    }
  }

  async function toggleVerified(id, current) {
    setBusyRowId(id);
    try {
      const r = await fetch(`${API_URL}/projects/${id}/verified`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ isVerified: !current }),
      });
      if (r.ok) {
        setProjects((list) => list.map((p) => (p._id === id ? { ...p, isVerified: !current } : p)));
      }
    } finally {
      setBusyRowId(null);
    }
  }

  async function remove(id, name) {
    if (!confirm(`Delete "${name || "this project"}" permanently?`)) return;
    setBusyRowId(id);
    try {
      const r = await fetch(`${API_URL}/projects/${id}`, { method: "DELETE", credentials: "include" });
      if (r.ok) setProjects((list) => list.filter((p) => p._id !== id));
    } finally {
      setBusyRowId(null);
    }
  }

  async function approveReviewedProject(project, nextStatus) {
    setReviewSaving(true);
    try {
      await updateQuickMeta(project._id, { status: nextStatus });
      if (nextStatus === "published") {
        await fetch(`${API_URL}/projects/${project._id}/verified`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ isVerified: true }),
        });
        setProjects((list) => list.map((p) => (p._id === project._id ? { ...p, isVerified: true, status: "published", reviewStatus: "none", hasPendingChanges: false, changedFields: [] } : p)));
      }
      setReviewProject(null);
    } finally {
      setReviewSaving(false);
    }
  }

  async function openManageBids(project) {
    setSelectedProject(project);
    setMetaMsg("");
    setMetaError(false);
    setMetaForm({
      stage: project.stage || "Pre-Seed",
      lifecycleStage: project.lifecycleStage || "MVP",
      status: project.status || "published",
      bidStatus: project.bidStatus || "open",
      bidType: project.bidType || "Equity",
      minBidAmount: project.minBidAmount || project.minTicketSize || 10000,
      fundingRequired: project.fundingRequired || 0,
      fundingRaised: project.fundingRaised || 0,
      adminBidAdjustCount: project.adminBidAdjustCount || 0,
      adminBidAdjustAmount: project.adminBidAdjustAmount || 0,
    });
    setNewBid({
      investorName: "",
      investorEmail: "",
      investorType: "Angel Investor",
      organization: "",
      ticketAmount: "",
      bidType: project.bidType || "Equity",
      equityPercent: "",
      status: "pending",
      message: "",
    });
    await refreshProjectBids(project._id);
  }

  async function refreshProjectBids(projectId) {
    setLoadingBids(true);
    try {
      const r = await fetch(`${API_URL}/admin/projects/${projectId}/bids`, { credentials: "include" });
      if (r.ok) {
        const p = await r.json();
        setProjectBids(p?.data?.bids || []);
        setBidSummary(p?.data?.summary || null);
      }
    } finally {
      setLoadingBids(false);
    }
  }

  async function saveMetaChanges(event) {
    event.preventDefault();
    if (!selectedProject) return;
    setSavingMeta(true);
    setMetaMsg("");
    setMetaError(false);
    try {
      const r = await fetch(`${API_URL}/admin/projects/${selectedProject._id}/stage-bid`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ...metaForm,
          minBidAmount: Number(metaForm.minBidAmount || 0),
          fundingRequired: Number(metaForm.fundingRequired || 0),
          fundingRaised: Number(metaForm.fundingRaised || 0),
          adminBidAdjustCount: Number(metaForm.adminBidAdjustCount || 0),
          adminBidAdjustAmount: Number(metaForm.adminBidAdjustAmount || 0),
        }),
      });
      const payload = await r.json();
      if (!r.ok) throw new Error(payload.message || "Unable to update project");
      const updated = payload.data?.project;
      if (updated) {
        setSelectedProject(updated);
        setProjects((list) => list.map((p) => (p._id === updated._id ? updated : p)));
      }
      await refreshProjectBids(selectedProject._id);
      setMetaMsg("Stage, status & bid settings saved!");
    } catch (err) {
      setMetaError(true);
      setMetaMsg(err.message);
    } finally {
      setSavingMeta(false);
    }
  }

  async function handleAddBidRecord(event) {
    event.preventDefault();
    if (!selectedProject) return;
    setAddingBid(true);
    setMetaMsg("");
    setMetaError(false);
    try {
      const r = await fetch(`${API_URL}/admin/projects/${selectedProject._id}/bids`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ...newBid,
          ticketAmount: Number(newBid.ticketAmount || 0),
          equityPercent: Number(newBid.equityPercent || 0),
        }),
      });
      const payload = await r.json();
      if (!r.ok) throw new Error(payload.message || "Unable to add bid record");
      setNewBid((prev) => ({
        ...prev,
        investorName: "",
        investorEmail: "",
        organization: "",
        ticketAmount: "",
        equityPercent: "",
        message: "",
      }));
      await refreshProjectBids(selectedProject._id);
      await fetchProjects(statusFilter, originFilter, stageFilter, bidStatusFilter, true);
      setMetaMsg("Bid record added successfully!");
    } catch (err) {
      setMetaError(true);
      setMetaMsg(err.message);
    } finally {
      setAddingBid(false);
    }
  }

  async function updateBidRowStatus(bidId, status) {
    const r = await fetch(`${API_URL}/admin/interests/${bidId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status }),
    });
    if (r.ok && selectedProject) {
      await refreshProjectBids(selectedProject._id);
      await fetchProjects(statusFilter, originFilter, stageFilter, bidStatusFilter, true);
    }
  }

  async function deleteBidRow(bidId) {
    if (!confirm("Delete this bid record?")) return;
    const r = await fetch(`${API_URL}/admin/bids/${bidId}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (r.ok && selectedProject) {
      await refreshProjectBids(selectedProject._id);
      await fetchProjects(statusFilter, originFilter, stageFilter, bidStatusFilter, true);
    }
  }

  const combinedPreviewCount = Number(metaForm.adminBidAdjustCount || 0) + Number(bidSummary?.liveBidCount || 0);
  const combinedPreviewAmount = Number(metaForm.adminBidAdjustAmount || 0) + Number(bidSummary?.liveBidAmount || 0);

  return (
    <div className="min-w-0">
      {/* Executive Top Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-5 md:px-8">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
              <TiltIcon iconName="FolderKanban" size={16} />
            </span>
            <h1 className="text-xl font-bold tracking-tight text-slate-950 md:text-2xl">
              Projects &amp; Bidding Manager
            </h1>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Verify user submissions, manage Pre-Seed/Seed stages, adjust bidder stats, and moderate live ₹ INR bids
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => fetchProjects(statusFilter, originFilter, stageFilter, bidStatusFilter, true)}
            disabled={refreshing}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-slate-50 disabled:opacity-60"
          >
            {refreshing ? <ButtonLoader label="Refreshing..." tone="indigo" size="xs" /> : "↻ Refresh"}
          </button>
          <Link
            href="/admin/approvals"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
          >
            <TiltIcon iconName="Clock" size={14} /> Approvals
            {kpis.pending > 0 && (
              <span className="rounded-full bg-amber-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {kpis.pending}
              </span>
            )}
          </Link>
          <Link
            href="/admin/projects/create"
            className="vuronix-gradient-btn inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white transition hover:-translate-y-0.5"
          >
            <TiltIcon iconName="Plus" size={15} /> Add Project
          </Link>
        </div>
      </header>

      <section className="space-y-5 p-5 md:p-8">
        {/* Live KPI Strip */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Projects</p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <TiltIcon iconName="FolderKanban" size={16} />
              </span>
            </div>
            <p className="mt-2.5 text-2xl font-bold text-slate-950">{kpis.total}</p>
            <p className="mt-1 text-xs text-slate-500">
              <span className="font-semibold text-emerald-700">{kpis.published} published</span> · {kpis.total - kpis.published} unpublished
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200/80 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">Needs Review</p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <TiltIcon iconName="Clock" size={16} />
              </span>
            </div>
            <p className="mt-2.5 text-2xl font-bold text-slate-950">{kpis.pending}</p>
            <p className="mt-1 text-xs text-slate-500">
              {kpis.editedPending > 0 ? `${kpis.editedPending} edited re-approvals` : "All edits & submissions tracked"}
            </p>
          </div>

          <div className="rounded-2xl border border-indigo-200/80 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">Total Bidders</p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                <TiltIcon iconName="Users" size={16} />
              </span>
            </div>
            <p className="mt-2.5 text-2xl font-bold text-slate-950">{kpis.totalBidders}</p>
            <p className="mt-1 text-xs text-slate-500">Combined live &amp; base bidders</p>
          </div>

          <div className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Total Bid Volume</p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <TiltIcon iconName="TrendingUp" size={16} />
              </span>
            </div>
            <p className="mt-2.5 text-2xl font-bold text-emerald-700">{formatCurrency(kpis.totalBidVolume)}</p>
            <p className="mt-1 text-xs text-slate-500">{formatFullCurrency(kpis.totalBidVolume)} INR</p>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                <TiltIcon iconName="Search" size={15} />
              </span>
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search by name, industry, city, tag..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-9 pr-3 text-sm outline-none transition focus:border-indigo-400 focus:bg-white"
              />
            </div>

            <select
              value={stageFilter}
              onChange={(e) => {
                setStageFilter(e.target.value);
                fetchProjects(statusFilter, originFilter, e.target.value, bidStatusFilter);
              }}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
            >
              <option value="">All Stages</option>
              {STAGES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>

            <select
              value={bidStatusFilter}
              onChange={(e) => {
                setBidStatusFilter(e.target.value);
                fetchProjects(statusFilter, originFilter, stageFilter, e.target.value);
              }}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
            >
              <option value="">All Bid States</option>
              {BID_STATUSES.map((bs) => (
                <option key={bs.value} value={bs.value}>{bs.label}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                fetchProjects(e.target.value, originFilter, stageFilter, bidStatusFilter);
              }}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
            >
              <option value="">All Visibility</option>
              <option value="published">Published</option>
              <option value="pending">Pending Approval</option>
              <option value="draft">Draft</option>
              <option value="rejected">Rejected</option>
              <option value="archived">Archived</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                Reset
              </button>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
            <span>
              Showing <strong className="text-slate-800">{filteredProjects.length}</strong> of{" "}
              <strong className="text-slate-800">{projects.length}</strong> projects
            </span>
            <span className="inline-flex items-center gap-1 font-medium text-indigo-600">
              ↔ Scroll table horizontally to view all columns
            </span>
          </div>
        </div>

        {/* Horizontal-Scrolling Executive Data Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[1220px] border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="sticky left-0 z-20 min-w-[270px] border-r border-slate-200/80 bg-slate-50 px-5 py-3.5">
                    Project
                  </th>
                  <th className="min-w-[140px] px-4 py-3.5">Stage Status</th>
                  <th className="min-w-[175px] px-4 py-3.5">Funding Progress</th>
                  <th className="min-w-[185px] px-4 py-3.5">Bidding Summary</th>
                  <th className="min-w-[145px] px-4 py-3.5">Bid Status</th>
                  <th className="min-w-[130px] px-4 py-3.5">Visibility</th>
                  <th className="min-w-[100px] px-4 py-3.5">Badges</th>
                  <th className="sticky right-0 z-20 min-w-[225px] border-l border-slate-200/80 bg-slate-50 px-4 py-3.5 text-right">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan="8">
                      <TableSkeleton rows={6} cols={8} />
                    </td>
                  </tr>
                ) : filteredProjects.length ? (
                  filteredProjects.map((p) => {
                    const statusMeta = getBidStatusMeta(p.bidStatus || "open");
                    const pct = getFundingPercent(p.fundingRaised, p.fundingRequired);
                    const websiteHref = normalizeUrl(p.website);
                    const isBusy = busyRowId === p._id;

                    return (
                      <tr
                        key={p._id}
                        className={`group transition hover:bg-indigo-50/30 ${isBusy ? "opacity-70" : ""}`}
                      >
                        {/* Sticky Left: Project Identity */}
                        <td className="sticky left-0 z-10 border-r border-slate-100 bg-white px-5 py-4 transition group-hover:bg-slate-50">
                          <div className="flex items-center gap-3">
                            <div className="flex h-11 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-xs font-bold text-slate-500">
                              {p.coverImage ? (
                                <img src={p.coverImage} alt={p.name} className="h-full w-full object-cover" />
                              ) : (
                                p.name?.charAt(0)?.toUpperCase()
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="truncate font-semibold text-slate-950">{p.name}</p>
                                {p.reviewStatus === "updated_pending" && p.status === "pending" && (
                                  <button
                                    type="button"
                                    onClick={() => setReviewProject(p)}
                                    className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 transition hover:bg-indigo-100"
                                  >
                                    Updated{p.changedFields?.length ? ` (${p.changedFields.length})` : ""} · Review
                                  </button>
                                )}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                                <span className="truncate">{p.industry || "Tech"}</span>
                                {p.location && <span>· {p.location}</span>}
                                {websiteHref && (
                                  <a
                                    href={websiteHref}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="font-semibold text-indigo-600 hover:underline"
                                  >
                                    Site ↗
                                  </a>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Stage Status */}
                        <td className="px-4 py-4">
                          <select
                            value={p.stage || "Pre-Seed"}
                            onChange={(e) => updateQuickMeta(p._id, { stage: e.target.value })}
                            className={`rounded-full border px-2.5 py-1 text-xs font-semibold outline-none ${getStageBadgeStyle(p.stage || "Pre-Seed")}`}
                          >
                            {STAGES.map((st) => (
                              <option key={st} value={st} className="bg-white text-slate-900">
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* Funding Progress */}
                        <td className="px-4 py-4">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-950">{formatCurrency(p.fundingRaised)}</span>
                            <span className="text-[11px] text-slate-500">{pct}%</span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <p className="mt-1 text-[10px] text-slate-400">Goal {formatCurrency(p.fundingRequired)}</p>
                        </td>

                        {/* Bidding Summary */}
                        <td className="px-4 py-4 text-xs">
                          <p className="font-semibold text-slate-950">{formatBidderCount(p.bidCount || 0)}</p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-emerald-700">{formatCurrency(p.totalBidAmount || 0)}</span>
                            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              {p.bidType || "Equity"}
                            </span>
                          </div>
                        </td>

                        {/* Bid Status */}
                        <td className="px-4 py-4">
                          <select
                            value={p.bidStatus || "open"}
                            onChange={(e) => updateQuickMeta(p._id, { bidStatus: e.target.value })}
                            className={`rounded-full border px-2.5 py-1 text-xs font-semibold outline-none ${statusMeta.badgeClass}`}
                          >
                            {BID_STATUSES.map((bs) => (
                              <option key={bs.value} value={bs.value} className="bg-white text-slate-900">
                                {bs.label}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* Visibility / Publish Status */}
                        <td className="px-4 py-4">
                          <select
                            value={p.status || "draft"}
                            onChange={(e) => setStatus(p._id, e.target.value)}
                            className={`rounded-full border px-2.5 py-1 text-xs font-semibold capitalize outline-none ${
                              p.status === "published"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : p.status === "pending"
                                  ? "border-amber-200 bg-amber-50 text-amber-800"
                                  : p.status === "rejected"
                                    ? "border-red-200 bg-red-50 text-red-700"
                                    : "border-slate-200 bg-slate-100 text-slate-600"
                            }`}
                          >
                            <option value="published" className="bg-white text-slate-900">Published</option>
                            <option value="pending" className="bg-white text-slate-900">Pending</option>
                            <option value="draft" className="bg-white text-slate-900">Draft</option>
                            <option value="rejected" className="bg-white text-slate-900">Rejected</option>
                            <option value="archived" className="bg-white text-slate-900">Archived</option>
                          </select>
                        </td>

                        {/* Badges (Verify / Feature) */}
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleVerified(p._id, p.isVerified)}
                              title={p.isVerified ? "Verified — click to unverify" : "Click to verify"}
                              className={`flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-bold transition ${
                                p.isVerified
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                  : "border-slate-200 bg-white text-slate-400 hover:border-emerald-300"
                              }`}
                            >
                              ✓
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleFeatured(p._id, p.isFeatured)}
                              title={p.isFeatured ? "Featured — click to unfeature" : "Click to feature on home"}
                              className={`flex h-8 w-8 items-center justify-center rounded-lg border text-xs transition ${
                                p.isFeatured
                                  ? "border-amber-200 bg-amber-50 text-amber-600"
                                  : "border-slate-200 bg-white text-slate-400 hover:border-amber-300"
                              }`}
                            >
                              {p.isFeatured ? "★" : "☆"}
                            </button>
                          </div>
                        </td>

                        {/* Sticky Right: Actions */}
                        <td className="sticky right-0 z-10 border-l border-slate-100 bg-white px-4 py-4 text-right whitespace-nowrap transition group-hover:bg-slate-50">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openManageBids(p)}
                              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                            >
                              Bids
                            </button>
                            <Link
                              href={`/submit-startup?edit=${p._id}`}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-slate-50"
                            >
                              Edit
                            </Link>
                            {p.status === "published" && (
                              <Link
                                href={`/startups/${p.slug}`}
                                target="_blank"
                                className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
                                title="View public deal room"
                              >
                                ↗
                              </Link>
                            )}
                            <button
                              type="button"
                              onClick={() => remove(p._id, p.name)}
                              className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                              title="Delete project"
                            >
                              <TiltIcon iconName="Trash2" size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="8" className="px-5 py-14 text-center">
                      <p className="font-semibold text-slate-900">No matching projects found</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Try clearing a filter or add a new project to the platform.
                      </p>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="mt-4 rounded-full border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Clear Filters
                        </button>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Review User Changes & Approve Modal */}
      {reviewProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
          onClick={() => setReviewProject(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-1.5 w-full bg-gradient-to-r from-indigo-600 via-amber-500 to-emerald-500" />
            <div className="max-h-[calc(90vh-6px)] overflow-y-auto p-6 md:p-7">
              <button
                onClick={() => setReviewProject(null)}
                className="absolute right-5 top-5 rounded-full border border-slate-200 p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close review modal"
              >
                <TiltIcon iconName="X" size={16} />
              </button>

              <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                Verify User Updates
              </p>
              <h2 className="mt-1 text-2xl font-bold text-slate-950">{reviewProject.name}</h2>
              <p className="mt-1 text-xs text-slate-500">
                Compare what the project owner changed before approving it to appear live on the main website.
              </p>

              <div className="mt-5">
                <ProjectChangesDiff
                  changes={reviewProject.changedFields || []}
                  submittedAt={reviewProject.submittedForReviewAt || reviewProject.updatedAt}
                />
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <Link
                  href={`/submit-startup?edit=${reviewProject._id}`}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Open Full Editor
                </Link>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    disabled={reviewSaving}
                    onClick={() => approveReviewedProject(reviewProject, "rejected")}
                    className="rounded-xl border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
                  >
                    Reject
                  </button>
                  <button
                    disabled={reviewSaving}
                    onClick={() => approveReviewedProject(reviewProject, "published")}
                    className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {reviewSaving ? <ButtonLoader label="Approving..." size="xs" /> : "Approve & Publish Live"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manage Project Status & Bids Modal */}
      {selectedProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
          onClick={() => setSelectedProject(null)}
        >
          <div
            className="relative max-h-[92vh] w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-500" />

            <div className="max-h-[calc(92vh-6px)] overflow-y-auto p-6 md:p-7">
              <button
                onClick={() => setSelectedProject(null)}
                className="absolute right-5 top-5 rounded-full border border-slate-200 p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close manager"
              >
                <TiltIcon iconName="X" size={16} />
              </button>

              <div className="flex flex-wrap items-start justify-between gap-4 pr-10">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                    Admin Project &amp; Bid Manager
                  </p>
                  <h2 className="mt-1 text-2xl font-bold text-slate-950">{selectedProject.name}</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Public total:{" "}
                    <strong className="text-slate-900">{formatBidderCount(combinedPreviewCount)}</strong>{" "}
                    · Volume:{" "}
                    <strong className="text-emerald-700">{formatFullCurrency(combinedPreviewAmount)}</strong>{" "}
                    ({metaForm.bidType})
                  </p>
                </div>
                <Link
                  href={`/submit-startup?edit=${selectedProject._id}`}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  Edit Full Project Details →
                </Link>
              </div>

              {metaMsg && (
                <div
                  className={`mt-4 rounded-xl border px-4 py-2.5 text-sm font-medium ${
                    metaError
                      ? "border-red-200 bg-red-50 text-red-700"
                      : "border-emerald-200 bg-emerald-50 text-emerald-800"
                  }`}
                >
                  {metaMsg}
                </div>
              )}

              {/* 1. Stage, Status & Base Bid Summary Settings */}
              <form onSubmit={saveMetaChanges} className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 md:p-5">
                <h3 className="text-sm font-semibold text-slate-950">1. Stage, Visibility &amp; Bid Totals</h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="text-xs font-semibold text-slate-700">
                    Project Stage
                    <select
                      value={metaForm.stage}
                      onChange={(e) => setMetaForm((f) => ({ ...f, stage: e.target.value }))}
                      className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-normal"
                    >
                      {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Lifecycle Tier
                    <select
                      value={metaForm.lifecycleStage}
                      onChange={(e) => setMetaForm((f) => ({ ...f, lifecycleStage: e.target.value }))}
                      className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-normal"
                    >
                      {LIFECYCLE_STAGES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Publishing Status
                    <select
                      value={metaForm.status}
                      onChange={(e) => setMetaForm((f) => ({ ...f, status: e.target.value }))}
                      className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-normal"
                    >
                      <option value="published">Published</option>
                      <option value="pending">Pending</option>
                      <option value="draft">Draft</option>
                      <option value="rejected">Rejected</option>
                      <option value="archived">Archived</option>
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Bidding Status
                    <select
                      value={metaForm.bidStatus}
                      onChange={(e) => setMetaForm((f) => ({ ...f, bidStatus: e.target.value }))}
                      className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-normal"
                    >
                      {BID_STATUSES.map((bs) => <option key={bs.value} value={bs.value}>{bs.label}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Bid Type
                    <select
                      value={metaForm.bidType}
                      onChange={(e) => setMetaForm((f) => ({ ...f, bidType: e.target.value }))}
                      className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-normal"
                    >
                      {BID_TYPES.map((bt) => <option key={bt} value={bt}>{bt}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Min Bid Amount (₹ INR)
                    <input
                      type="number"
                      min="0"
                      value={metaForm.minBidAmount}
                      onChange={(e) => setMetaForm((f) => ({ ...f, minBidAmount: e.target.value }))}
                      className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-normal"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    External/Base Bidders
                    <input
                      type="number"
                      min="0"
                      value={metaForm.adminBidAdjustCount}
                      onChange={(e) => setMetaForm((f) => ({ ...f, adminBidAdjustCount: e.target.value }))}
                      className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-normal"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    External/Base Bid Amt (₹ INR)
                    <input
                      type="number"
                      min="0"
                      value={metaForm.adminBidAdjustAmount}
                      onChange={(e) => setMetaForm((f) => ({ ...f, adminBidAdjustAmount: e.target.value }))}
                      className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-normal"
                    />
                  </label>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-3">
                  <p className="text-[11px] text-slate-500">
                    Formula: Base ({metaForm.adminBidAdjustCount || 0} / {formatCurrency(metaForm.adminBidAdjustAmount || 0)}) + Live ({bidSummary?.liveBidCount || 0} / {formatCurrency(bidSummary?.liveBidAmount || 0)}) ={" "}
                    <strong className="text-slate-800">{combinedPreviewCount} / {formatCurrency(combinedPreviewAmount)}</strong>
                  </p>
                  <button
                    disabled={savingMeta}
                    className="h-9 rounded-xl bg-slate-950 px-4 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {savingMeta ? <ButtonLoader label="Saving..." size="xs" /> : "Save Stage & Bid Settings"}
                  </button>
                </div>
              </form>

              {/* 2. Add Individual Bid Record */}
              <form onSubmit={handleAddBidRecord} className="mt-5 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 md:p-5">
                <h3 className="text-sm font-semibold text-slate-950">2. Add Individual Bid Entry</h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <input
                    required
                    placeholder="Bidder / Investor Name *"
                    value={newBid.investorName}
                    onChange={(e) => setNewBid((b) => ({ ...b, investorName: e.target.value }))}
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  />
                  <input
                    type="email"
                    placeholder="Email (optional)"
                    value={newBid.investorEmail}
                    onChange={(e) => setNewBid((b) => ({ ...b, investorEmail: e.target.value }))}
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  />
                  <input
                    required
                    type="number"
                    min="1"
                    placeholder="Bid Amount ₹ *"
                    value={newBid.ticketAmount}
                    onChange={(e) => setNewBid((b) => ({ ...b, ticketAmount: e.target.value }))}
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  />
                  <select
                    value={newBid.bidType}
                    onChange={(e) => setNewBid((b) => ({ ...b, bidType: e.target.value }))}
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  >
                    {BID_TYPES.map((bt) => <option key={bt} value={bt}>{bt}</option>)}
                  </select>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    placeholder="Equity % (optional)"
                    value={newBid.equityPercent}
                    onChange={(e) => setNewBid((b) => ({ ...b, equityPercent: e.target.value }))}
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  />
                  <select
                    value={newBid.status}
                    onChange={(e) => setNewBid((b) => ({ ...b, status: e.target.value }))}
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="pending">Active Bid (Pending)</option>
                    <option value="connected">Connected</option>
                    <option value="invested">Confirmed / Invested</option>
                    <option value="declined">Declined</option>
                  </select>
                </div>
                <div className="mt-3 flex justify-end">
                  <button
                    disabled={addingBid}
                    className="h-9 rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {addingBid ? <ButtonLoader label="Adding..." size="xs" /> : "+ Add Bid to Project"}
                  </button>
                </div>
              </form>

              {/* 3. Live Bid Records Table (Horizontal scroll enabled) */}
              <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200">
                <div className="border-b border-slate-100 bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  All Bid Records ({projectBids.length})
                </div>
                {loadingBids ? (
                  <TableSkeleton rows={3} cols={6} />
                ) : projectBids.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[740px] text-left text-xs">
                      <thead className="border-b border-slate-100 bg-white text-slate-500">
                        <tr>
                          <th className="px-4 py-2.5">Investor</th>
                          <th className="px-4 py-2.5">Amount (₹)</th>
                          <th className="px-4 py-2.5">Type</th>
                          <th className="px-4 py-2.5">Source</th>
                          <th className="px-4 py-2.5">Status</th>
                          <th className="px-4 py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {projectBids.map((bid) => (
                          <tr key={bid._id} className="border-t border-slate-100">
                            <td className="px-4 py-3">
                              <p className="font-semibold text-slate-900">{bid.investorName}</p>
                              <p className="text-[11px] text-slate-500">{bid.investorEmail}</p>
                            </td>
                            <td className="px-4 py-3 font-semibold text-emerald-700">
                              {formatFullCurrency(bid.ticketAmount)}
                              {bid.equityPercent > 0 ? (
                                <span className="ml-1 font-normal text-slate-500">({bid.equityPercent}%)</span>
                              ) : null}
                            </td>
                            <td className="px-4 py-3 text-slate-700">{bid.bidType || "Equity"}</td>
                            <td className="px-4 py-3 capitalize text-slate-500">{bid.source || "investor"}</td>
                            <td className="px-4 py-3">
                              <select
                                value={bid.status}
                                onChange={(e) => updateBidRowStatus(bid._id, e.target.value)}
                                className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold capitalize"
                              >
                                <option value="pending">Pending</option>
                                <option value="reviewed">Reviewed</option>
                                <option value="connected">Connected</option>
                                <option value="invested">Invested</option>
                                <option value="declined">Declined</option>
                              </select>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                onClick={() => deleteBidRow(bid._id)}
                                className="font-semibold text-red-600 hover:underline"
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="p-6 text-center text-sm text-slate-500">
                    No individual bid records yet. Add one above or wait for investor bids.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
