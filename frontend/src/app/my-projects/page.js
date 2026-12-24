"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import TiltIcon from "@/components/ui/TiltIcon";
import FirebaseAuthButton from "@/components/auth/FirebaseAuthButton";
import ProjectPaymentModal from "@/components/payments/ProjectPaymentModal";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { CheckCircle2, CreditCard } from "lucide-react";
import { API_URL } from "@/lib/config";
import { MIN_LISTING_PRICE_INR, formatInrPrice } from "@/lib/plans";
import {
  formatBidderCount,
  formatCurrency,
  formatFullCurrency,
  getFundingPercent,
  getStageBadgeStyle,
} from "@/lib/format";

function normalizeUrl(url) {
  if (!url) return "";
  const trimmed = String(url).trim();
  if (!trimmed) return "";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function getStatusMeta(project) {
  if (project.reviewStatus === "updated_pending" && project.status === "pending") {
    return {
      label: "Pending Re-Approval",
      badgeClass: "border-indigo-200 bg-indigo-50 text-indigo-700",
      note: "Your recent updates are waiting for Admin approval before going live again.",
    };
  }
  if (project.status === "published") {
    return {
      label: "Published · Live",
      badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
      note: "Visible to investors on the main website.",
    };
  }
  if (project.status === "pending") {
    return {
      label: "Pending Verification",
      badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
      note: "Submitted for Admin review before going live.",
    };
  }
  if (project.status === "rejected") {
    return {
      label: "Needs Changes",
      badgeClass: "border-red-200 bg-red-50 text-red-700",
      note: project.adminReviewNote || "Please edit your project details and resubmit for approval.",
    };
  }
  return {
    label: "Draft (Private)",
    badgeClass: "border-slate-200 bg-slate-100 text-slate-600",
    note: "Saved privately. Submit when ready for Admin approval.",
  };
}

export default function MyProjectsPage() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [projects, setProjects] = useState([]);
  const [statusMsg, setStatusMsg] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [payProject, setPayProject] = useState(null);

  async function loadMyProjects() {
    setLoading(true);
    try {
      const meRes = await fetch(`${API_URL}/auth/me`, { credentials: "include" });
      if (!meRes.ok) {
        setUser(null);
        setProjects([]);
        return;
      }
      const mePayload = await meRes.json();
      setUser(mePayload?.data?.user || null);

      const projRes = await fetch(`${API_URL}/projects/mine`, { credentials: "include" });
      if (projRes.ok) {
        const projPayload = await projRes.json();
        setProjects(projPayload?.data?.projects || []);
      }
    } catch {
      // ignore network error gracefully
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMyProjects();
  }, []);

  async function handleOwnerStatus(projectId, nextStatus) {
    setBusyId(projectId);
    setStatusMsg("");
    try {
      const res = await fetch(`${API_URL}/projects/${projectId}/owner-status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: nextStatus }),
      });
      const payload = await res.json();
      if (res.ok && payload.data?.project) {
        setProjects((prev) =>
          prev.map((p) => (p._id === projectId ? { ...p, ...payload.data.project } : p)),
        );
        setStatusMsg(payload.message || "Project status updated.");
      } else {
        setStatusMsg(payload.message || "Unable to update project status.");
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50/70">
      <PublicNav />

      {/* Clean Focused Header */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-5 py-8 sm:flex-row sm:items-end md:px-8">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700">
              <TiltIcon iconName="FolderKanban" size={13} /> My Project Workspace
            </p>
            <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-slate-950">
              My Projects {user && projects.length > 0 ? `(${projects.length})` : ""}
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-slate-600">
              View and manage the projects you added or joined as a team member. Any update goes to Admin approval before appearing live on the main website.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              href="/startups"
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 sm:w-auto"
            >
              Browse Marketplace
            </Link>
            <Link
              href="/submit-startup"
              className="vuronix-gradient-btn inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full px-5 text-xs font-semibold text-white transition hover:-translate-y-0.5 sm:w-auto"
            >
              <TiltIcon iconName="Plus" size={14} /> Add New Project
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-8 md:px-8">
        {statusMsg && (
          <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-medium text-emerald-800">
            {statusMsg}
          </div>
        )}

        {loading ? (
          <PageLoader
            title="Loading Your Projects"
            subtitle="Fetching your submitted & team project details..."
            fullScreen={false}
          />
        ) : !user ? (
          <div className="mx-auto max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <TiltIcon iconName="Lock" variant="orb" float size={22} className="mx-auto h-12 w-12 text-emerald-400" />
            <h2 className="mt-4 text-xl font-semibold text-slate-950">Sign in to view your projects</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Log in with Google (Firebase) or email to see every project you added or joined as a team member.
            </p>
            <FirebaseAuthButton
              label="Continue with Google"
              onSuccess={() => loadMyProjects()}
              className="mt-5 text-left"
            />
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <Link
                href="/login?next=/my-projects"
                className="vuronix-gradient-btn inline-flex h-10 items-center justify-center rounded-xl text-xs font-semibold text-white"
              >
                Log in →
              </Link>
              <Link
                href="/register?next=/my-projects"
                className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Create Account
              </Link>
            </div>
          </div>
        ) : projects.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <TiltIcon iconName="Rocket" variant="glass" size={24} className="mx-auto h-14 w-14 text-indigo-600" />
            <h2 className="mt-4 text-xl font-semibold text-slate-950">No projects added yet</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
              Add your project with a thumbnail image, website URL, leadership team, and tags. Once approved by Admin, investors can discover and bid on it.
            </p>
            <Link
              href="/submit-startup"
              className="vuronix-gradient-btn mt-6 inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold text-white"
            >
              <TiltIcon iconName="Plus" size={16} /> Add Your First Project
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {projects.map((project) => {
              const canManage =
                user.role === "admin" ||
                project.accessRole === "owner" ||
                (project.createdBy && String(project.createdBy) === String(user._id || user.id));
              const statusMeta = getStatusMeta(project);
              const pct = getFundingPercent(project.fundingRaised, project.fundingRequired);
              const websiteHref = normalizeUrl(project.website);
              const pitchDeckHref = normalizeUrl(project.pitchDeckUrl);
              const stageLabel = project.stage || "Pre-Seed";
              const isBusy = busyId === project._id;

              return (
                <article
                  key={project._id}
                  className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:border-indigo-200 hover:shadow-md"
                >
                  <div className="grid md:grid-cols-[260px_1fr]">
                    {/* Thumbnail Cover */}
                    <div className="relative flex min-h-[190px] items-center justify-center overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-emerald-950 md:min-h-full">
                      {project.coverImage ? (
                        <img
                          src={project.coverImage}
                          alt={project.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="p-6 text-center">
                          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-2xl font-bold text-emerald-300">
                            {project.name?.charAt(0)?.toUpperCase()}
                          </span>
                          <p className="mt-2 text-xs font-medium text-slate-300">{project.industry || "Project"}</p>
                        </div>
                      )}
                      <span
                        className={`absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold shadow-sm ${getStageBadgeStyle(stageLabel)}`}
                      >
                        {stageLabel}
                      </span>
                    </div>

                    {/* Full Project Details */}
                    <div className="flex flex-col justify-between p-5 sm:p-6">
                      <div>
                        {/* Title + Status + Role Badges */}
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="text-xl font-bold text-slate-950 sm:text-2xl">{project.name}</h2>
                              {canManage ? (
                                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                                  Owner
                                </span>
                              ) : (
                                <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                                  Team Member{project.teamRole ? ` · ${project.teamRole}` : ""}
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs font-medium text-slate-500">
                              {project.industry || "Technology"}
                              {project.location ? ` · ${project.location}` : ""}
                              {project.bidType ? ` · ${project.bidType} Round` : ""}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {project.paymentStatus === "paid" ? (
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                                <CheckCircle2 size={12} />
                                Paid · {formatInrPrice(project.listingAmountPaid || MIN_LISTING_PRICE_INR)}
                              </span>
                            ) : (
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">
                                <CreditCard size={12} />
                                Payment Pending
                              </span>
                            )}
                            <span
                              className={`inline-flex shrink-0 items-center rounded-full border px-3 py-1 text-xs font-semibold ${statusMeta.badgeClass}`}
                            >
                              {statusMeta.label}
                            </span>
                          </div>
                        </div>

                        {/* Status Helper Note / Prominent Admin Feedback */}
                        {project.adminReviewNote && project.status === "rejected" ? (
                          <div className="mt-3 rounded-2xl border border-red-200 bg-red-50/80 px-4 py-3 text-xs text-red-900">
                            <p className="font-bold">Admin Feedback — Please Fix &amp; Resubmit:</p>
                            <p className="mt-0.5 leading-relaxed text-red-800">{project.adminReviewNote}</p>
                            {Array.isArray(project.flaggedFields) && project.flaggedFields.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {project.flaggedFields.map((f) => (
                                  <span key={f} className="rounded-full border border-red-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-red-700">
                                    {f}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : (
                          <p className="mt-2 text-xs text-slate-500">{statusMeta.note}</p>
                        )}

                        {/* Description */}
                        {(project.tagline || project.shortDescription) && (
                          <p className="mt-3 text-sm leading-6 text-slate-700">
                            {project.tagline || project.shortDescription}
                          </p>
                        )}

                        {/* Funding & Bidding Metrics */}
                        <div className="mt-4 grid gap-3 sm:grid-cols-3">
                          <div className="rounded-2xl border border-slate-100 bg-slate-50 px-3.5 py-2.5">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                              Raised / Goal ({pct}%)
                            </p>
                            <p className="mt-0.5 text-sm font-bold text-slate-950">
                              {formatCurrency(project.fundingRaised)} / {formatCurrency(project.fundingRequired)}
                            </p>
                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>

                          <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 px-3.5 py-2.5">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-700">
                              Investor Interest
                            </p>
                            <p className="mt-0.5 text-sm font-bold text-slate-950">
                              {formatBidderCount(project.bidCount || 0)}
                            </p>
                            <p className="text-[11px] font-semibold text-emerald-700">
                              {formatFullCurrency(project.totalBidAmount || 0)} total bid
                            </p>
                          </div>

                          <div className="rounded-2xl border border-slate-100 bg-slate-50 px-3.5 py-2.5">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                              Min. Bid Amount
                            </p>
                            <p className="mt-0.5 text-sm font-bold text-slate-950">
                              {formatFullCurrency(project.minBidAmount || project.minTicketSize || 10000)}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {project.equityOffered > 0 ? `${project.equityOffered}% equity offered` : project.bidType || "Equity"}
                            </p>
                          </div>
                        </div>

                        {/* Team & Tags */}
                        {(project.team?.length > 0 || project.tags?.length > 0) && (
                          <div className="mt-4 flex flex-wrap items-center gap-2">
                            {project.team?.map((m, idx) => (
                              <span
                                key={`${m.role}-${m.name}-${idx}`}
                                className="inline-flex items-center gap-1 rounded-full border border-indigo-200/80 bg-indigo-50/60 px-2.5 py-0.5 text-[11px] font-medium text-indigo-800"
                              >
                                <strong>{m.role}:</strong> {m.name}
                              </span>
                            ))}
                            {project.tags?.map((tag) => (
                              <span
                                key={tag}
                                className="rounded-full border border-emerald-200/80 bg-emerald-50/70 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                        {/* Footer Links & Actions */}
                      <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                        <div className="flex flex-wrap items-center gap-2">
                          {websiteHref && (
                            <a
                              href={websiteHref}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-indigo-700 transition hover:border-indigo-300 hover:bg-indigo-50"
                            >
                              Website <TiltIcon iconName="ExternalLink" size={12} />
                            </a>
                          )}
                          {pitchDeckHref && (
                            <a
                              href={pitchDeckHref}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
                            >
                              Pitch Deck <TiltIcon iconName="FileText" size={12} />
                            </a>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {canManage && (
                            <>
                              {project.paymentStatus !== "paid" && (
                                <button
                                  type="button"
                                  onClick={() => setPayProject(project)}
                                  className="vuronix-gradient-btn inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white transition hover:-translate-y-0.5 sm:w-auto"
                                >
                                  <CreditCard size={13} />
                                  Pay Now (Min {formatInrPrice(MIN_LISTING_PRICE_INR)})
                                </button>
                              )}
                              <Link
                                href={`/submit-startup?edit=${project._id}`}
                                className="inline-flex h-9 flex-1 items-center justify-center rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white transition hover:bg-indigo-700 sm:flex-none"
                              >
                                Edit Project Details
                              </Link>
                              {project.status === "draft" && (
                                <button
                                  disabled={isBusy}
                                  onClick={() => handleOwnerStatus(project._id, "pending")}
                                  className="inline-flex h-9 items-center rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-60"
                                >
                                  {isBusy ? <ButtonLoader label="Sending..." tone="emerald" size="xs" /> : "Submit for Approval"}
                                </button>
                              )}
                              {project.status === "published" && (
                                <button
                                  disabled={isBusy}
                                  onClick={() => handleOwnerStatus(project._id, "draft")}
                                  className="inline-flex h-9 items-center rounded-xl border border-slate-200 px-3.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
                                >
                                  {isBusy ? <ButtonLoader label="Updating..." tone="slate" size="xs" /> : "Move to Draft"}
                                </button>
                              )}
                            </>
                          )}
                          <Link
                            href={`/startups/${project.slug}`}
                            className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-900 bg-slate-950 px-4 text-xs font-semibold text-white transition hover:bg-emerald-700 hover:border-emerald-700"
                          >
                            {project.status === "published" ? "View Live Page →" : "Preview Project →"}
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <ProjectPaymentModal
        open={Boolean(payProject)}
        onClose={() => setPayProject(null)}
        initialProject={payProject}
        projects={projects}
        onPaid={(updatedProject) => {
          if (updatedProject?._id) {
            setProjects((prev) =>
              prev.map((p) => (p._id === updatedProject._id ? { ...p, ...updatedProject } : p)),
            );
          } else {
            loadMyProjects();
          }
        }}
      />

      <PublicFooter />
    </main>
  );
}
