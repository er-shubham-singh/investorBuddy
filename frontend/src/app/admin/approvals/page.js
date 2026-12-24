"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import TiltIcon from "@/components/ui/TiltIcon";
import ProjectChangesDiff from "@/components/admin/ProjectChangesDiff";
import AdminReviewCommentBox from "@/components/admin/AdminReviewCommentBox";
import { ButtonLoader, TableSkeleton } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";
import { formatCurrency, formatFullCurrency } from "@/lib/format";

export default function AdminApprovals() {
  const [pendingProjects, setPendingProjects] = useState([]);
  const [interests, setInterests] = useState([]);
  const [cofounders, setCofounders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [decidingId, setDecidingId] = useState(null);
  const [feedbackProject, setFeedbackProject] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const [projRes, intRes, cfRes] = await Promise.all([
        fetch(`${API_URL}/admin/projects?status=pending`, { credentials: "include" }),
        fetch(`${API_URL}/admin/interests`, { credentials: "include" }),
        fetch(`${API_URL}/admin/cofounders`, { credentials: "include" }),
      ]);
      if (projRes.ok) setPendingProjects((await projRes.json())?.data?.projects || []);
      if (intRes.ok) setInterests((await intRes.json())?.data?.interests || []);
      if (cfRes.ok) setCofounders((await cfRes.json())?.data?.cofounders || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function decideProject(id, status) {
    setDecidingId(id);
    try {
      await fetch(`${API_URL}/projects/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      if (status === "published") {
        await fetch(`${API_URL}/projects/${id}/verified`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ isVerified: true }),
        });
      }
      setPendingProjects((prev) => prev.filter((p) => p._id !== id));
      toast.success(
        status === "published"
          ? "Project approved & published! Startup owner notified."
          : "Project rejected. Startup owner notified.",
      );
    } finally {
      setDecidingId(null);
    }
  }

  async function decideInterest(id, status) {
    const r = await fetch(`${API_URL}/admin/interests/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status }),
    });
    if (r.ok) {
      setInterests((prev) => prev.map((item) => (item._id === id ? { ...item, status } : item)));
    }
  }

  async function decideCofounder(id, status) {
    const r = await fetch(`${API_URL}/admin/cofounders/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status }),
    });
    if (r.ok) {
      setCofounders((prev) => prev.map((c) => (c._id === id ? { ...c, status } : c)));
    }
  }

  return (
    <div>
      <header className="border-b border-slate-200 bg-white px-5 py-5 md:px-8">
        <h1 className="text-xl font-semibold text-slate-950">Approvals & Verification Queue</h1>
        <p className="text-xs text-slate-500">Approve submitted &amp; edited projects, confirm investor bids, and moderate profiles</p>
      </header>

      <section className="space-y-8 p-5 md:p-8">
        {/* Pending Startups */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              <TiltIcon iconName="Clock" size={16} className="text-amber-600" />
              <h2 className="font-semibold text-slate-950">Pending Startup Submissions ({pendingProjects.length})</h2>
            </div>
          </div>
          {loading ? (
            <TableSkeleton rows={4} cols={4} />
          ) : pendingProjects.length ? (
            <div className="divide-y divide-slate-100">
              {pendingProjects.map((p) => {
                const isEdited = p.reviewStatus === "updated_pending";
                const changeCount = Array.isArray(p.changedFields) ? p.changedFields.length : 0;
                const isBusy = decidingId === p._id;
                return (
                  <div
                    key={p._id}
                    className={`space-y-4 px-5 py-5 ${isEdited ? "border-l-4 border-l-indigo-500 bg-indigo-50/15" : ""}`}
                  >
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                      <div className="flex items-start gap-3.5">
                        <div className="flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-sm font-bold text-slate-400">
                          {p.coverImage ? (
                            <img src={p.coverImage} alt={p.name} className="h-full w-full object-cover" />
                          ) : (
                            p.name?.charAt(0)
                          )}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-base font-semibold text-slate-950">{p.name}</p>
                            {isEdited ? (
                              <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                                Updated{changeCount > 0 ? ` · ${changeCount} ${changeCount === 1 ? "change" : "changes"}` : " · Needs Re-Approval"}
                              </span>
                            ) : (
                              <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                                New Submission
                              </span>
                            )}
                            <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
                              {p.stage || p.lifecycleStage}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            {p.industry} · Target {formatCurrency(p.fundingRequired)} · {p.location || "Global"}
                          </p>
                          {(p.shortDescription || p.tagline) && (
                            <p className="mt-1 text-sm text-slate-600">{p.shortDescription || p.tagline}</p>
                          )}
                          {p.website && (
                            <a
                              href={/^https?:\/\//i.test(p.website) ? p.website : `https://${p.website}`}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                            >
                              {p.website} <TiltIcon iconName="ExternalLink" size={11} />
                            </a>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        <Link
                          href={`/submit-startup?edit=${p._id}`}
                          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => setFeedbackProject(p)}
                          className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                        >
                          Send Feedback
                        </button>
                        <button
                          disabled={isBusy}
                          onClick={() => decideProject(p._id, "published")}
                          className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          {isBusy ? <ButtonLoader label="Approving..." size="xs" /> : "Approve & Publish"}
                        </button>
                        <button
                          disabled={isBusy}
                          onClick={() => decideProject(p._id, "rejected")}
                          className="rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
                        >
                          Reject
                        </button>
                      </div>
                    </div>

                    {isEdited && (
                      <ProjectChangesDiff
                        changes={p.changedFields || []}
                        submittedAt={p.submittedForReviewAt || p.updatedAt}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="px-5 py-8 text-center text-sm text-slate-500">All project submissions are reviewed.</p>
          )}
        </div>

        {/* Investor Commitments */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="font-semibold text-slate-950">Investor Commitments & Data Room Requests</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Investor</th>
                  <th className="px-5 py-3">Startup</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Moderation</th>
                </tr>
              </thead>
              <tbody>
                {interests.slice(0, 15).map((item) => (
                  <tr key={item._id} className="border-t border-slate-100">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-950">{item.investorName}</p>
                      <p className="text-xs text-slate-500">{item.investorType}</p>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{item.project?.name || "Startup"}</td>
                    <td className="px-5 py-3.5 font-semibold text-slate-950">{formatFullCurrency(item.ticketAmount)}</td>
                    <td className="px-5 py-3.5">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-700">
                        {item.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      {item.status !== "invested" && (
                        <button
                          onClick={() => decideInterest(item._id, "invested")}
                          className="mr-3 text-xs font-semibold text-emerald-700"
                        >
                          Mark Invested
                        </button>
                      )}
                      {item.status === "pending" && (
                        <button
                          onClick={() => decideInterest(item._id, "connected")}
                          className="mr-3 text-xs font-semibold text-sky-700"
                        >
                          Connect
                        </button>
                      )}
                      {item.status !== "declined" && (
                        <button
                          onClick={() => decideInterest(item._id, "declined")}
                          className="text-xs font-semibold text-red-600"
                        >
                          Decline
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Co-Founders */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="font-semibold text-slate-950">Co-Founder Profiles ({cofounders.length})</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {cofounders.map((cf) => (
              <div key={cf._id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm">
                <div>
                  <p className="font-semibold text-slate-950">{cf.name}</p>
                  <p className="text-xs text-slate-500">
                    {cf.availability} · {cf.location} · {(cf.skills || []).slice(0, 3).join(", ")}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize">{cf.status}</span>
                  <button
                    onClick={() => decideCofounder(cf._id, cf.status === "published" ? "rejected" : "published")}
                    className="text-xs font-semibold text-emerald-700"
                  >
                    {cf.status === "published" ? "Unpublish" : "Approve"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Admin Feedback Modal */}
      {feedbackProject && (
        <div className="fixed inset-0 z-[130] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-[28px] border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-[28px] sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-950">
                  Review Feedback: {feedbackProject.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Alert &amp; notify the startup owner about exact fields to correct.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFeedbackProject(null)}
                aria-label="Close modal"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </div>
            <AdminReviewCommentBox
              project={feedbackProject}
              compact
              onSent={(updated) => {
                if (updated?.status === "rejected") {
                  setPendingProjects((prev) => prev.filter((item) => item._id !== updated._id));
                }
                setFeedbackProject(null);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
