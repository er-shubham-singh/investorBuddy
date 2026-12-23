"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Clock,
  Copy,
  Filter,
  Mail,
  MessageSquare,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";

const STATUS_META = {
  new: {
    label: "New",
    badge: "border-emerald-200 bg-emerald-50 text-emerald-700",
    dot: "bg-emerald-500",
  },
  in_review: {
    label: "In Review",
    badge: "border-amber-200 bg-amber-50 text-amber-800",
    dot: "bg-amber-500",
  },
  resolved: {
    label: "Resolved",
    badge: "border-slate-200 bg-slate-100 text-slate-600",
    dot: "bg-slate-400",
  },
};

function formatInquiryType(raw) {
  if (!raw) return "General";
  if (/ricoz|recoz/i.test(raw)) return "Project Listing";
  return raw;
}

function formatDateTime(value) {
  if (!value) return "";
  return new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminInquiriesPage() {
  const [inquiries, setInquiries] = useState([]);
  const [counts, setCounts] = useState({ all: 0, new: 0, in_review: 0, resolved: 0 });
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  async function loadInquiries(silent = false) {
    if (!silent) setLoading(true);
    try {
      const r = await fetch(`${API_URL}/admin/inquiries`, { credentials: "include" });
      if (!r.ok) throw new Error("Unable to load inquiries");
      const p = await r.json();
      setInquiries(p?.data?.inquiries || []);
      if (p?.data?.counts) setCounts(p.data.counts);
    } catch (err) {
      toast.error(err.message || "Unable to fetch contact inquiries.");
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    loadInquiries();
  }, []);

  async function handleStatusChange(id, nextStatus) {
    setBusyId(id);
    try {
      const r = await fetch(`${API_URL}/admin/inquiries/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: nextStatus }),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to update status");
      toast.success(`Inquiry marked as ${STATUS_META[nextStatus]?.label || nextStatus}.`);
      await loadInquiries(true);
    } catch (err) {
      toast.error(err.message || "Status update failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id, name) {
    if (!window.confirm(`Delete inquiry from "${name}"? This cannot be undone.`)) return;
    setBusyId(id);
    try {
      const r = await fetch(`${API_URL}/admin/inquiries/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to delete inquiry");
      toast.success("Inquiry deleted.");
      await loadInquiries(true);
    } catch (err) {
      toast.error(err.message || "Delete failed.");
    } finally {
      setBusyId(null);
    }
  }

  function handleCopyEmail(email) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(email).then(() => {
        toast.success(`Copied ${email}`);
      }).catch(() => {});
    }
  }

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inquiries.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        item.name,
        item.email,
        item.organization,
        item.inquiryType,
        item.message,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [inquiries, statusFilter, searchQuery]);

  if (loading) {
    return (
      <PageLoader
        title="Loading Contact Inquiries"
        subtitle="Fetching submitted messages from the Contact page..."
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
            <MessageSquare size={13} /> Support &amp; Outreach
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 md:text-3xl">
            Contact Inquiries
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Review, track, reply to, and resolve messages submitted from the Contact page.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadInquiries()}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
        >
          <RefreshCw size={14} /> Refresh
        </button>
      </header>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {[
          { label: "Total Queries", value: counts.all, icon: MessageSquare, iconClass: "bg-indigo-50 text-indigo-600" },
          { label: "New / Unread", value: counts.new, icon: Mail, iconClass: "bg-emerald-50 text-emerald-600" },
          { label: "In Review", value: counts.in_review, icon: Clock, iconClass: "bg-amber-50 text-amber-600" },
          { label: "Resolved", value: counts.resolved, icon: CheckCircle2, iconClass: "bg-slate-100 text-slate-600" },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
            >
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold text-slate-500 sm:text-xs">{kpi.label}</p>
                <p className="mt-1 text-xl font-bold text-slate-950 tabular-nums sm:mt-1.5 sm:text-2xl">{kpi.value}</p>
              </div>
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-11 sm:w-11 ${kpi.iconClass}`}>
                <Icon size={18} />
              </span>
            </div>
          );
        })}
      </div>

      {/* Filters & Search */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <Filter size={13} className="mr-1 shrink-0 text-slate-400" />
            {[
              ["all", "All", counts.all],
              ["new", "New", counts.new],
              ["in_review", "In Review", counts.in_review],
              ["resolved", "Resolved", counts.resolved],
            ].map(([key, label, count]) => {
              const active = statusFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? "bg-slate-950 text-white"
                      : "bg-slate-50 text-slate-600 ring-1 ring-slate-200 hover:text-slate-950"
                  }`}
                >
                  {label}
                  <span
                    className={`rounded-full px-1.5 text-[10px] ${
                      active ? "bg-white/20 text-white" : "bg-white text-slate-500"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, or message..."
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs outline-none focus:border-indigo-400 focus:bg-white"
            />
          </div>
        </div>

        {/* Inquiries List */}
        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <MessageSquare size={22} />
            </span>
            <p className="mt-3 text-sm font-semibold text-slate-900">
              {inquiries.length === 0 ? "No contact inquiries yet" : "No inquiries match your filters"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Queries submitted through the Contact page will appear here immediately.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((item) => {
              const meta = STATUS_META[item.status] || STATUS_META.new;
              const isBusy = busyId === item._id;
              return (
                <article
                  key={item._id}
                  className={`p-5 transition hover:bg-slate-50/70 md:p-6 ${
                    item.status === "new" ? "bg-emerald-50/20" : ""
                  }`}
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-bold text-slate-950">{item.name}</h2>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                          {meta.label}
                        </span>
                        <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                          {formatInquiryType(item.inquiryType)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1.5">
                          <Mail size={13} className="text-slate-400" />
                          <a href={`mailto:${item.email}`} className="font-medium text-indigo-600 hover:underline">
                            {item.email}
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopyEmail(item.email)}
                            aria-label="Copy email"
                            className="rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                          >
                            <Copy size={12} />
                          </button>
                        </span>
                        {item.organization && (
                          <span className="inline-flex items-center gap-1">
                            <Building2 size={13} className="text-slate-400" />
                            {item.organization}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Clock size={13} className="text-slate-400" />
                          {formatDateTime(item.createdAt)}
                        </span>
                      </div>

                      <p className="whitespace-pre-line rounded-xl border border-slate-200/80 bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-700">
                        {item.message}
                      </p>
                    </div>

                    {/* Actions */}
                    <div className="grid w-full shrink-0 grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap lg:flex-col lg:items-stretch">
                      <select
                        value={item.status}
                        disabled={isBusy}
                        onChange={(e) => handleStatusChange(item._id, e.target.value)}
                        aria-label="Update inquiry status"
                        className="col-span-2 h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 outline-none focus:border-indigo-500 disabled:opacity-60 sm:col-span-1"
                      >
                        <option value="new">New</option>
                        <option value="in_review">In Review</option>
                        <option value="resolved">Resolved</option>
                      </select>

                      <a
                        href={`mailto:${item.email}?subject=${encodeURIComponent(
                          `Re: ${formatInquiryType(item.inquiryType)} — Investors Buddy`,
                        )}`}
                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-slate-950 px-3.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                      >
                        <Mail size={13} /> Reply Email
                      </a>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(item._id, item.name)}
                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-60"
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
