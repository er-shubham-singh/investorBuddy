"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  History,
  Link2,
  Mail,
  MailX,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";

export default function AdminWelcomeMailPage() {
  const [activeTab, setActiveTab] = useState("compose"); // compose | history | unsubscribed
  const [loading, setLoading] = useState(true);
  const [zohoConfigured, setZohoConfigured] = useState(false);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("yc_alumni");
  const [summary, setSummary] = useState({
    totalCampaigns: 0,
    totalSent: 0,
    totalFailed: 0,
    totalSkipped: 0,
  });
  const [unsubscribedCount, setUnsubscribedCount] = useState(0);

  // Recipients list & checkbox state
  const [recipients, setRecipients] = useState([]);
  const [loadingRecipients, setLoadingRecipients] = useState(false);
  const [search, setSearch] = useState("");
  const [hideUnsubscribed, setHideUnsubscribed] = useState(false);
  const [skipAlreadySent, setSkipAlreadySent] = useState(true);
  const [hideAlreadySent, setHideAlreadySent] = useState(false);
  const [categorySentCount, setCategorySentCount] = useState(0);
  const [categoryRemainingCount, setCategoryRemainingCount] = useState(0);
  const [totalSentLoggedCount, setTotalSentLoggedCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 50, total: 0, pages: 1 });
  const [selectedMap, setSelectedMap] = useState({}); // { [email]: { email, name, role } }
  const [selectionMode, setSelectionMode] = useState("manual"); // "manual" | "all"
  const [batchSkip, setBatchSkip] = useState(0);

  // Composer state
  const [subject, setSubject] = useState("Welcome to Investor Ally — Claim Your Profile");
  const [body, setBody] = useState(
    "Hi {{name}},\n\nYour profile is already featured on Investor Ally.\n\nClick the button below to access your dashboard — your email ({{email}}) will be auto-filled. Verify via OTP, set your password, and connect with verified startups, investors, and founders.",
  );
  const [buttonLabel, setButtonLabel] = useState("Open Dashboard");
  const [useAutoClaimLink, setUseAutoClaimLink] = useState(true);
  const [buttonUrl, setButtonUrl] = useState("https://www.investorally.cv/register");
  const [maxBatch, setMaxBatch] = useState(100);
  const [sending, setSending] = useState(false);
  const [lastReport, setLastReport] = useState(null);
  const [showFailedReport, setShowFailedReport] = useState(true);

  // History, Sent Logs & Unsubscribed tabs
  const [campaigns, setCampaigns] = useState([]);
  const [expandedCampaignId, setExpandedCampaignId] = useState("");
  const [unsubscribedList, setUnsubscribedList] = useState([]);
  const [sentLogs, setSentLogs] = useState([]);
  const [sentLogStatus, setSentLogStatus] = useState("sent");
  const [sentLogCategory, setSentLogCategory] = useState("all");
  const [sentLogSearch, setSentLogSearch] = useState("");
  const [sentLogCounts, setSentLogCounts] = useState({ sent: 0, failed: 0 });
  const [sentLogPage, setSentLogPage] = useState(1);
  const [sentLogPages, setSentLogPages] = useState(1);
  const [loadingSecondary, setLoadingSecondary] = useState(false);
  const [removingEmail, setRemovingEmail] = useState("");

  async function loadOverview() {
    try {
      const r = await fetch(`${API_URL}/admin/welcome-mail/categories`, { credentials: "include" });
      if (r.ok) {
        const d = (await r.json())?.data || {};
        setZohoConfigured(Boolean(d.zohoConfigured));
        setCategories(d.categories || []);
        setUnsubscribedCount(Number(d.unsubscribedCount || 0));
        setTotalSentLoggedCount(Number(d.totalSentLoggedCount || 0));
        if (d.summary) setSummary(d.summary);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  async function loadSentLogs(cat = sentLogCategory, st = sentLogStatus, p = 1, q = sentLogSearch) {
    setLoadingSecondary(true);
    try {
      const params = new URLSearchParams({
        category: cat,
        status: st,
        page: String(p),
        limit: "50",
      });
      if (q.trim()) params.set("search", q.trim());
      const r = await fetch(`${API_URL}/admin/welcome-mail/sent-logs?${params}`, {
        credentials: "include",
      });
      if (r.ok) {
        const d = (await r.json())?.data || {};
        setSentLogs(d.logs || []);
        if (d.counts) setSentLogCounts(d.counts);
        setSentLogPage(d.pagination?.page || p);
        setSentLogPages(d.pagination?.pages || 1);
      }
    } finally {
      setLoadingSecondary(false);
    }
  }

  async function loadRecipients(
    cat = selectedCategory,
    p = 1,
    q = search,
    hideUnsub = hideUnsubscribed,
    hideSent = hideAlreadySent,
  ) {
    setLoadingRecipients(true);
    try {
      const params = new URLSearchParams({
        category: cat,
        page: String(p),
        limit: "50",
      });
      if (q.trim()) params.set("search", q.trim());
      if (hideUnsub) params.set("hideUnsubscribed", "1");
      if (hideSent) params.set("hideAlreadySent", "1");

      const r = await fetch(`${API_URL}/admin/welcome-mail/recipients?${params}`, {
        credentials: "include",
      });
      if (r.ok) {
        const d = (await r.json())?.data || {};
        setRecipients(d.recipients || []);
        setCategorySentCount(Number(d.categorySentCount || 0));
        setCategoryRemainingCount(Number(d.categoryRemainingCount || 0));
        setPagination(d.pagination || { page: p, limit: 50, total: 0, pages: 1 });
        setPage(p);
      }
    } finally {
      setLoadingRecipients(false);
    }
  }

  async function loadCampaigns() {
    setLoadingSecondary(true);
    try {
      const r = await fetch(`${API_URL}/admin/welcome-mail/campaigns`, { credentials: "include" });
      if (r.ok) {
        const list = (await r.json())?.data?.campaigns || [];
        setCampaigns(list);
        const running = list.find((c) => c.status === "running" || c.status === "queued");
        if (running) {
          setLastReport((prev) => (prev?._id === running._id ? prev : running));
        }
      }
    } finally {
      setLoadingSecondary(false);
    }
  }

  async function loadUnsubscribed() {
    setLoadingSecondary(true);
    try {
      const r = await fetch(`${API_URL}/admin/welcome-mail/unsubscribed`, { credentials: "include" });
      if (r.ok) {
        const list = (await r.json())?.data?.unsubscribed || [];
        setUnsubscribedList(list);
        setUnsubscribedCount(list.length);
      }
    } finally {
      setLoadingSecondary(false);
    }
  }

  useEffect(() => {
    loadOverview();
    loadRecipients("yc_alumni", 1, "", false);
    loadCampaigns();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poll live campaign progress every 2.5s while a background send is running
  useEffect(() => {
    const campaignId = lastReport?._id;
    const isRunning = lastReport?.status === "running" || lastReport?.status === "queued";
    if (!campaignId || !isRunning) return undefined;

    const timer = setInterval(async () => {
      try {
        const r = await fetch(`${API_URL}/admin/welcome-mail/campaigns/${campaignId}`, {
          credentials: "include",
        });
        if (!r.ok) return;
        const fresh = (await r.json())?.data?.campaign;
        if (fresh) {
          setLastReport(fresh);
          if (fresh.status !== "running" && fresh.status !== "queued") {
            loadOverview();
            loadCampaigns();
            toast.success(
              `Campaign ${fresh.status}: ${fresh.sentCount} sent, ${fresh.failedCount} failed.`,
              { title: "Campaign Finished" },
            );
          }
        }
      } catch {
        // ignore transient poll errors
      }
    }, 2500);

    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastReport?._id, lastReport?.status]);

  useEffect(() => {
    if (activeTab === "history") loadCampaigns();
    if (activeTab === "unsubscribed") loadUnsubscribed();
    if (activeTab === "sent") loadSentLogs(sentLogCategory, sentLogStatus, 1, sentLogSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const selectedCount = useMemo(() => Object.keys(selectedMap).length, [selectedMap]);
  const activeCatObj = useMemo(
    () => categories.find((c) => c.id === selectedCategory) || null,
    [categories, selectedCategory],
  );

  function toggleRecipient(rec) {
    if (rec.unsubscribed) return;
    setSelectedMap((prev) => {
      const next = { ...prev };
      if (next[rec.email]) delete next[rec.email];
      else next[rec.email] = { email: rec.email, name: rec.name, role: rec.role };
      return next;
    });
  }

  function selectAllOnPage() {
    setSelectedMap((prev) => {
      const next = { ...prev };
      for (const rec of recipients) {
        if (!rec.unsubscribed) {
          next[rec.email] = { email: rec.email, name: rec.name, role: rec.role };
        }
      }
      return next;
    });
  }

  function clearAllOnPage() {
    setSelectedMap((prev) => {
      const next = { ...prev };
      for (const rec of recipients) {
        delete next[rec.email];
      }
      return next;
    });
  }

  async function handleCancelCampaign(campaignId) {
    if (!campaignId) return;
    try {
      const r = await fetch(`${API_URL}/admin/welcome-mail/campaigns/${campaignId}/cancel`, {
        method: "POST",
        credentials: "include",
      });
      const payload = await r.json();
      if (!r.ok) throw new Error(payload.message || "Could not stop campaign.");
      toast.info(payload.message || "Stopping campaign...");
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleSend({ sendToCategory = false } = {}) {
    const effectiveSendAll = sendToCategory || selectionMode === "all";
    if (!subject.trim() || !body.trim()) {
      toast.error("Please enter both Subject and Email content.");
      return;
    }
    if (!useAutoClaimLink && buttonLabel.trim() && !buttonUrl.trim()) {
      toast.error("Please enter a custom Button URL or enable Auto Claim Link.");
      return;
    }
    const picked = Object.values(selectedMap);
    if (!effectiveSendAll && picked.length === 0) {
      toast.error("Select at least one recipient using checkboxes (or switch to Select All).");
      return;
    }
    if (effectiveSendAll) {
      const totalLabel = Number(pagination.total || 0).toLocaleString("en-IN");
      const ok = window.confirm(
        `Send this email to ALL ${totalLabel} contact(s) in "${activeCatObj?.label || selectedCategory}"?\n\nUnsubscribed contacts are skipped automatically. Large sends run safely in the background with a live progress bar.`,
      );
      if (!ok) return;
    }

    setSending(true);
    try {
      const r = await fetch(`${API_URL}/admin/welcome-mail/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          subject: subject.trim(),
          body: body.trim(),
          buttonLabel: buttonLabel.trim() || "Open Dashboard",
          buttonUrl: useAutoClaimLink ? "" : buttonUrl.trim(),
          useAutoClaimLink,
          category: selectedCategory,
          selectedRecipients: effectiveSendAll ? [] : picked,
          sendToCategory: effectiveSendAll,
          sendAllInCategory: effectiveSendAll,
          skipAlreadySent,
          search: search.trim(),
        }),
      });
      const payload = await r.json();
      if (!r.ok) throw new Error(payload.message || "Failed to send campaign.");

      const campaign = payload.data?.campaign;
      setLastReport(campaign);
      setShowFailedReport(true);
      toast.success(payload.message || "Emails started!", {
        title: payload.data?.runningInBackground ? "Sending in Background" : "Campaign Sent",
      });
      if (!effectiveSendAll) {
        setSelectedMap({});
      }
      loadOverview();
      loadCampaigns();
    } catch (err) {
      toast.error(err.message || "Unable to send emails.");
    } finally {
      setSending(false);
    }
  }

  async function handleRemoveFromDb(item) {
    const ok = window.confirm(
      `Remove ${item.email} from all matching database records (${item.matches.filter((m) => !m.protected).map((m) => m.collection).join(", ") || "none"})?\n\nTheir email will stay permanently blocked from future mail campaigns.`,
    );
    if (!ok) return;

    setRemovingEmail(item.email);
    try {
      const r = await fetch(`${API_URL}/admin/welcome-mail/unsubscribed/remove-from-db`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: item.email }),
      });
      const payload = await r.json();
      if (!r.ok) throw new Error(payload.message || "Could not remove contact.");
      toast.success(payload.message || "Removed from database!");
      loadUnsubscribed();
      loadOverview();
      loadRecipients(selectedCategory, page, search, hideUnsubscribed);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRemovingEmail("");
    }
  }

  const allOnPageSelected =
    recipients.some((r) => !r.unsubscribed) &&
    recipients.filter((r) => !r.unsubscribed).every((r) => Boolean(selectedMap[r.email]));

  if (loading) {
    return <PageLoader title="Loading Welcome Mail" subtitle="Fetching categories, stats & unsubscribe list..." />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1d5744]">
            <Mail size={13} /> Outreach &amp; Campaigns
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">Welcome Mail Studio</h1>
          <p className="mt-1 text-xs text-slate-500">
            Select a category or individual checkboxes, customize subject, content &amp; button text, track sent/failed counts, and remove unsubscribed emails from the database.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold ${
              zohoConfigured
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            {zohoConfigured ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
            {zohoConfigured ? "Zoho ZeptoMail Ready" : "Zoho Not Configured"}
          </span>
          <button
            type="button"
            onClick={() => {
              loadOverview();
              loadRecipients(selectedCategory, page, search, hideUnsubscribed);
              if (activeTab === "history") loadCampaigns();
              if (activeTab === "unsubscribed") loadUnsubscribed();
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-950"
            title="Refresh"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold text-slate-500">Total Emails Sent</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
            {Number(summary.totalSent || 0).toLocaleString("en-IN")}
          </p>
          <p className="text-[10px] text-slate-400">{summary.totalCampaigns || 0} campaign(s)</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold text-slate-500">Not Received / Failed</p>
          <p className="mt-1 text-2xl font-bold text-rose-600 tabular-nums">
            {Number(summary.totalFailed || 0).toLocaleString("en-IN")}
          </p>
          <p className="text-[10px] text-slate-400">View reasons in History</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold text-slate-500">Skipped (Unsubscribed)</p>
          <p className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">
            {Number(summary.totalSkipped || 0).toLocaleString("en-IN")}
          </p>
          <p className="text-[10px] text-slate-400">Protected automatically</p>
        </div>
        <button
          type="button"
          onClick={() => setActiveTab("unsubscribed")}
          className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-left transition hover:border-rose-300"
        >
          <p className="text-[11px] font-semibold text-rose-700">Unsubscribed List</p>
          <p className="mt-1 text-2xl font-bold text-rose-800 tabular-nums">
            {unsubscribedCount.toLocaleString("en-IN")}
          </p>
          <p className="text-[10px] font-semibold text-rose-600">Review &amp; remove from DB →</p>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: "compose", label: "Compose & Send", icon: Send },
          { id: "sent", label: `Already Sent (${totalSentLoggedCount.toLocaleString("en-IN")})`, icon: CheckCircle2 },
          { id: "history", label: "Campaign History", icon: History },
          { id: "unsubscribed", label: `Unsubscribed (${unsubscribedCount})`, icon: MailX },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition ${
              activeTab === id
                ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-[#1d5744]"
            }`}
          >
            <Icon size={13} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: COMPOSE & SEND */}
      {activeTab === "compose" && (
        <div className="space-y-6">
          {/* Delivery Report / Live Progress Banner */}
          {lastReport && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-bold text-[#0a2e24]">
                    {lastReport.status === "running" || lastReport.status === "queued"
                      ? "Sending Live — "
                      : "Send Report — "}
                    {lastReport.subject}
                  </h2>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      lastReport.status === "running" || lastReport.status === "queued"
                        ? "bg-blue-100 text-blue-800"
                        : lastReport.status === "cancelled"
                          ? "bg-amber-100 text-amber-800"
                          : lastReport.status === "failed"
                            ? "bg-rose-100 text-rose-700"
                            : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {lastReport.status || "completed"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {(lastReport.status === "running" || lastReport.status === "queued") && (
                    <button
                      type="button"
                      onClick={() => handleCancelCampaign(lastReport._id)}
                      className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700 hover:bg-rose-100"
                    >
                      Stop Campaign
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setLastReport(null)}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                  >
                    Dismiss
                  </button>
                </div>
              </div>

              {(lastReport.status === "running" || lastReport.status === "queued") && (
                <div className="mt-3">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                    <span>
                      Processed {Number(lastReport.processedCount || 0).toLocaleString("en-IN")} of{" "}
                      {Number(lastReport.totalTargeted || 0).toLocaleString("en-IN")}
                    </span>
                    <span>
                      {lastReport.totalTargeted > 0
                        ? Math.round(
                            ((Number(lastReport.processedCount || 0) +
                              Number(lastReport.skippedUnsubscribedCount || 0)) /
                              Number(lastReport.totalTargeted)) *
                              100,
                          )
                        : 0}
                      %
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-white">
                    <div
                      className="h-full rounded-full bg-[#0a2e24] transition-all duration-500"
                      style={{
                        width: `${
                          lastReport.totalTargeted > 0
                            ? Math.min(
                                100,
                                Math.round(
                                  ((Number(lastReport.processedCount || 0) +
                                    Number(lastReport.skippedUnsubscribedCount || 0)) /
                                    Number(lastReport.totalTargeted)) *
                                    100,
                                ),
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="rounded-lg bg-white p-3 text-xs">
                  <p className="text-slate-500">Total Targeted</p>
                  <p className="mt-0.5 text-lg font-bold text-slate-950 tabular-nums">
                    {Number(lastReport.totalTargeted || 0).toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="rounded-lg bg-white p-3 text-xs">
                  <p className="text-emerald-700">Successfully Sent</p>
                  <p className="mt-0.5 text-lg font-bold text-emerald-700 tabular-nums">
                    {Number(lastReport.sentCount || 0).toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="rounded-lg bg-white p-3 text-xs">
                  <p className="text-rose-700">Not Received / Failed</p>
                  <p className="mt-0.5 text-lg font-bold text-rose-600 tabular-nums">
                    {Number(lastReport.failedCount || 0).toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="rounded-lg bg-white p-3 text-xs">
                  <p className="text-[#1d5744]">Skipped (Already Sent)</p>
                  <p className="mt-0.5 text-lg font-bold text-[#0a2e24] tabular-nums">
                    {Number(lastReport.skippedAlreadySentCount || 0).toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="rounded-lg bg-white p-3 text-xs">
                  <p className="text-amber-700">Skipped (Unsubscribed)</p>
                  <p className="mt-0.5 text-lg font-bold text-amber-700 tabular-nums">
                    {Number(lastReport.skippedUnsubscribedCount || 0).toLocaleString("en-IN")}
                  </p>
                </div>
              </div>
              {lastReport.stopReason && (
                <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                  {lastReport.stopReason}
                </div>
              )}
              {lastReport.failedDetails?.length > 0 && (
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => setShowFailedReport((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-rose-700"
                  >
                    {showFailedReport ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    View {lastReport.failedDetails.length} failed email(s) &amp; reasons
                  </button>
                  {showFailedReport && (
                    <div className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-rose-200 bg-white divide-y divide-rose-100 text-xs">
                      {lastReport.failedDetails.map((f, idx) => (
                        <div key={`${f.email}-${idx}`} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                          <span className="font-semibold text-slate-900">{f.name ? `${f.name} (${f.email})` : f.email}</span>
                          <span className="text-[11px] text-rose-600">{f.reason}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Category Selector */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
              1. Choose Category
            </p>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const active = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat.id);
                      setBatchSkip(0);
                      loadRecipients(cat.id, 1, search, hideUnsubscribed);
                    }}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition ${
                      active
                        ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#1d5744]"
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                        active ? "bg-white/20 text-white" : "bg-white text-slate-600"
                      }`}
                    >
                      {Number(cat.count || 0).toLocaleString("en-IN")}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recipients Table with Checkboxes (moved right under Category) */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-sm font-bold text-slate-950">
                  2. Select Recipients — {activeCatObj?.label || selectedCategory} ({pagination.total.toLocaleString("en-IN")})
                </h2>
                <p className="text-[11px] text-slate-500">
                  Choose <strong>Select All</strong> to send across all {pagination.total.toLocaleString("en-IN")} contacts in safe batches, or <strong>Manual Select</strong> to tick individual checkboxes.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {/* 2-Way Mode Toggle: Manual Select | Select All */}
                <div className="flex h-9 rounded-lg border border-slate-200 bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setSelectionMode("manual")}
                    className={`rounded-md px-3 text-[11px] font-bold transition ${
                      selectionMode === "manual" ? "bg-[#0a2e24] text-white shadow-xs" : "text-slate-600 hover:text-slate-950"
                    }`}
                  >
                    Manual Select
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectionMode("all")}
                    className={`rounded-md px-3 text-[11px] font-bold transition ${
                      selectionMode === "all" ? "bg-[#0a2e24] text-white shadow-xs" : "text-slate-600 hover:text-slate-950"
                    }`}
                  >
                    Select All ({pagination.total.toLocaleString("en-IN")})
                  </button>
                </div>

                {selectionMode === "manual" && selectedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedMap({})}
                    className="text-[11px] font-semibold text-rose-600 hover:underline"
                  >
                    Clear ({selectedCount})
                  </button>
                )}
              </div>
            </div>

            {selectionMode === "all" && (
              <div className="flex flex-col justify-between gap-2 border-b border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs text-emerald-950 sm:flex-row sm:items-center">
                <div>
                  <p className="font-bold">
                    All {pagination.total.toLocaleString("en-IN")} contact(s) selected
                    {search.trim() ? ` (filtered by "${search.trim()}")` : ""}
                  </p>
                  <p className="mt-0.5 text-[11px] text-emerald-800">
                    Sends to every active email in one click — runs safely in the background with live progress &amp; Stop button. Unsubscribed emails are skipped automatically.
                  </p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/70 p-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setBatchSkip(0);
                  loadRecipients(selectedCategory, 1, search, hideUnsubscribed);
                }}
                className="flex min-w-[200px] flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5"
              >
                <Search size={13} className="text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, email, or company..."
                  className="h-9 min-w-0 flex-1 bg-transparent text-xs outline-none"
                />
                <button type="submit" className="text-xs font-bold text-[#1d5744]">
                  Search
                </button>
              </form>

              <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-[#0a2e24]">
                <input
                  type="checkbox"
                  checked={skipAlreadySent}
                  onChange={(e) => setSkipAlreadySent(e.target.checked)}
                />
                Skip already sent ({categorySentCount.toLocaleString("en-IN")})
              </label>

              <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={hideAlreadySent}
                  onChange={(e) => {
                    setHideAlreadySent(e.target.checked);
                    loadRecipients(selectedCategory, 1, search, hideUnsubscribed, e.target.checked);
                  }}
                />
                Hide sent rows
              </label>

              <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={hideUnsubscribed}
                  onChange={(e) => {
                    setHideUnsubscribed(e.target.checked);
                    loadRecipients(selectedCategory, 1, search, e.target.checked, hideAlreadySent);
                  }}
                />
                Hide unsubscribed
              </label>

              <span className="rounded-full bg-[#eef3e8] px-2.5 py-1 text-[11px] font-bold text-[#0a2e24]">
                {categoryRemainingCount.toLocaleString("en-IN")} unsent remaining
              </span>

              <button
                type="button"
                onClick={() => {
                  if (selectionMode === "all") {
                    setSelectionMode("manual");
                  } else if (allOnPageSelected) {
                    clearAllOnPage();
                  } else {
                    selectAllOnPage();
                  }
                }}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:border-[#1d5744]"
              >
                {selectionMode === "all"
                  ? "Switch to Manual"
                  : allOnPageSelected
                    ? "Unselect Page"
                    : "Select Page"}
              </button>
            </div>

            <div className="max-h-[460px] overflow-auto">
              {loadingRecipients ? (
                <p className="py-12 text-center text-xs text-slate-500">Loading contacts...</p>
              ) : recipients.length === 0 ? (
                <p className="py-12 text-center text-xs text-slate-500">No contacts found in this category.</p>
              ) : (
                <table className="w-full min-w-[620px] text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="w-10 px-4 py-2.5">
                        <input
                          type="checkbox"
                          checked={allOnPageSelected}
                          onChange={() => (allOnPageSelected ? clearAllOnPage() : selectAllOnPage())}
                        />
                      </th>
                      <th className="px-3 py-2.5">Name</th>
                      <th className="px-3 py-2.5">Email</th>
                      <th className="px-3 py-2.5">Role / Details</th>
                      <th className="px-3 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recipients.map((rec) => {
                      const checked =
                        !rec.unsubscribed &&
                        (selectionMode === "all" || Boolean(selectedMap[rec.email]));
                      return (
                        <tr
                          key={`${rec.source}-${rec._id}`}
                          onClick={() => {
                            if (selectionMode === "all") setSelectionMode("manual");
                            toggleRecipient(rec);
                          }}
                          className={`cursor-pointer transition ${
                            rec.unsubscribed
                              ? "cursor-not-allowed bg-rose-50/40 opacity-65"
                              : checked
                                ? "bg-emerald-50/60"
                                : "hover:bg-slate-50"
                          }`}
                        >
                          <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              disabled={rec.unsubscribed}
                              checked={checked}
                              onChange={() => {
                                if (selectionMode === "all") setSelectionMode("manual");
                                toggleRecipient(rec);
                              }}
                            />
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-slate-900">{rec.name}</td>
                          <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600">{rec.email}</td>
                          <td className="px-3 py-2.5 text-slate-500">{rec.subtitle || rec.role}</td>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-wrap gap-1">
                              {rec.unsubscribed ? (
                                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                  Unsubscribed
                                </span>
                              ) : rec.alreadySent ? (
                                <span
                                  title={rec.lastSentAt ? `Sent on ${new Date(rec.lastSentAt).toLocaleString("en-IN")}` : "Already sent"}
                                  className="rounded-full bg-[#0a2e24] px-2 py-0.5 text-[10px] font-bold text-white"
                                >
                                  Sent ✓
                                </span>
                              ) : rec.lastSendStatus === "failed" ? (
                                <span
                                  title={rec.lastSendReason || "Failed previously"}
                                  className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800"
                                >
                                  Failed (Retry)
                                </span>
                              ) : rec.isRegistered ? (
                                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                  Registered{rec.isEmailVerified ? " ✓" : ""}
                                </span>
                              ) : (
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                  Seeded
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {pagination.pages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs">
                <span className="text-slate-500">
                  Page {pagination.page} of {pagination.pages.toLocaleString("en-IN")}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => loadRecipients(selectedCategory, page - 1, search, hideUnsubscribed)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-3 font-semibold text-slate-700 disabled:opacity-40"
                  >
                    <ArrowLeft size={13} /> Prev
                  </button>
                  <button
                    type="button"
                    disabled={page >= pagination.pages}
                    onClick={() => loadRecipients(selectedCategory, page + 1, search, hideUnsubscribed)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-3 font-semibold text-slate-700 disabled:opacity-40"
                  >
                    Next <ArrowRight size={13} />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Composer + Live Preview (below Recipients table) */}
          <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                3. Compose Email &amp; Button
              </p>

              <label className="block text-xs font-semibold text-slate-700">
                Subject *
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Welcome to Investor Ally — Claim Your Profile"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
                />
              </label>

              <label className="block text-xs font-semibold text-slate-700">
                Email Content * <span className="font-normal text-slate-400">(supports {"{{name}}"} and {"{{email}}"})</span>
                <textarea
                  rows={6}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write your message here..."
                  className="mt-1.5 w-full rounded-lg border border-slate-200 p-3 text-sm font-normal leading-relaxed outline-none focus:border-[#1d5744]"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Button Text *
                  <input
                    value={buttonLabel}
                    onChange={(e) => setButtonLabel(e.target.value)}
                    placeholder="Open Dashboard"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
                  />
                </label>

                <div className="text-xs font-semibold text-slate-700">
                  Button Link Mode
                  <div className="mt-1.5 flex h-10 rounded-lg border border-slate-200 bg-slate-50 p-1">
                    <button
                      type="button"
                      onClick={() => setUseAutoClaimLink(true)}
                      className={`flex-1 rounded-md text-[11px] font-bold transition ${
                        useAutoClaimLink ? "bg-[#0a2e24] text-white" : "text-slate-600"
                      }`}
                    >
                      Auto (?email=)
                    </button>
                    <button
                      type="button"
                      onClick={() => setUseAutoClaimLink(false)}
                      className={`flex-1 rounded-md text-[11px] font-bold transition ${
                        !useAutoClaimLink ? "bg-[#0a2e24] text-white" : "text-slate-600"
                      }`}
                    >
                      Custom URL
                    </button>
                  </div>
                </div>
              </div>

              {!useAutoClaimLink ? (
                <label className="block text-xs font-semibold text-slate-700">
                  Custom Button URL
                  <input
                    value={buttonUrl}
                    onChange={(e) => setButtonUrl(e.target.value)}
                    placeholder="https://www.investorally.cv/..."
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
                  />
                </label>
              ) : (
                <p className="inline-flex items-start gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-[11px] text-emerald-900">
                  <Link2 size={13} className="mt-0.5 shrink-0" />
                  <span>
                    Automatically links unregistered contacts to <code>/register?mode=&lt;role&gt;&amp;email=&lt;their-email&gt;</code> and already-registered users to <code>/login?mode=&lt;role&gt;&amp;email=&lt;their-email&gt;</code>.
                  </span>
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                {selectionMode === "all" ? (
                  <button
                    type="button"
                    disabled={sending || pagination.total === 0}
                    onClick={() => handleSend({ sendToCategory: true })}
                    className="vuronix-gradient-btn inline-flex h-10 items-center gap-1.5 rounded-xl px-6 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    {sending ? (
                      <ButtonLoader label="Starting campaign..." />
                    ) : (
                      <>
                        <Send size={13} /> Send to All ({pagination.total.toLocaleString("en-IN")})
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={sending || selectedCount === 0}
                    onClick={() => handleSend({ sendToCategory: false })}
                    className="vuronix-gradient-btn inline-flex h-10 items-center gap-1.5 rounded-xl px-5 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    {sending ? (
                      <ButtonLoader label="Sending..." />
                    ) : (
                      <>
                        <Send size={13} /> Send to Selected ({selectedCount})
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  disabled={sending || pagination.total === 0}
                  onClick={() => handleSend({ sendToCategory: true })}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#1d5744]/40 bg-emerald-50 px-4 text-xs font-semibold text-[#0a2e24] hover:bg-emerald-100 disabled:opacity-50"
                >
                  <Users size={13} /> Send Entire Category ({pagination.total.toLocaleString("en-IN")})
                </button>
              </div>
            </div>

            {/* Live Email Preview */}
            <div className="rounded-xl border border-slate-200 bg-[#f0f3ee] p-4">
              <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Live Email Preview
                {Object.values(selectedMap)[0]
                  ? ` — Sample: ${Object.values(selectedMap)[0].name}`
                  : " — Sample"}
              </p>
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                  <span className="text-sm font-bold tracking-tight text-[#0a2e24]">Investor Ally</span>
                  <span className="rounded-full bg-[#eef3e8] px-2.5 py-0.5 text-[10px] font-bold text-[#1d5744]">
                    Welcome
                  </span>
                </div>
                <div className="space-y-3 p-5">
                  <h3 className="text-base font-bold leading-snug text-slate-950">
                    {subject.replace(
                      /\{\{\s*name\s*\}\}/gi,
                      Object.values(selectedMap)[0]?.name || "Name",
                    ) || "Subject preview"}
                  </h3>
                  <p className="whitespace-pre-line text-xs leading-6 text-slate-600">
                    {body
                      .replace(
                        /\{\{\s*name\s*\}\}/gi,
                        Object.values(selectedMap)[0]?.name || "Name",
                      )
                      .replace(
                        /\{\{\s*email\s*\}\}/gi,
                        Object.values(selectedMap)[0]?.email || "email@example.com",
                      ) || "Message preview..."}
                  </p>
                  {buttonLabel.trim() && (
                    <span className="inline-block rounded-lg bg-[#0a2e24] px-4 py-2 text-xs font-semibold text-white">
                      {buttonLabel}
                    </span>
                  )}
                </div>
                <div className="border-t border-slate-100 bg-[#fafbfa] px-5 py-3 text-[10px] text-slate-400">
                  Investor Ally · www.investorally.cv ·{" "}
                  <span className="underline">Unsubscribe</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1B: ALREADY SENT & FAILED DELIVERY LOG */}
      {activeTab === "sent" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
            <div>
              <h2 className="text-sm font-bold text-slate-950">
                Delivery Log — Already Sent ({sentLogCounts.sent.toLocaleString("en-IN")}) &amp; Failed ({sentLogCounts.failed.toLocaleString("en-IN")})
              </h2>
              <p className="text-[11px] text-slate-500">
                Every contact marked <strong>Sent ✓</strong> is automatically skipped when <strong>Skip already sent</strong> is checked, so you can safely resume after an account block or limit.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                ["sent", `Sent (${sentLogCounts.sent})`],
                ["failed", `Failed (${sentLogCounts.failed})`],
              ].map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setSentLogStatus(val);
                    loadSentLogs(sentLogCategory, val, 1, sentLogSearch);
                  }}
                  className={`h-8 rounded-full border px-3 text-xs font-semibold ${
                    sentLogStatus === val
                      ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                      : "border-slate-200 bg-white text-slate-700"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/70 p-3">
            <select
              value={sentLogCategory}
              onChange={(e) => {
                setSentLogCategory(e.target.value);
                loadSentLogs(e.target.value, sentLogStatus, 1, sentLogSearch);
              }}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold outline-none"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label} ({Number(c.alreadySentCount || 0).toLocaleString("en-IN")} sent)
                </option>
              ))}
            </select>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadSentLogs(sentLogCategory, sentLogStatus, 1, sentLogSearch);
              }}
              className="flex min-w-[200px] flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5"
            >
              <Search size={13} className="text-slate-400" />
              <input
                value={sentLogSearch}
                onChange={(e) => setSentLogSearch(e.target.value)}
                placeholder="Search sent/failed email, name, or reason..."
                className="h-9 flex-1 bg-transparent text-xs outline-none"
              />
              <button type="submit" className="text-xs font-bold text-[#1d5744]">
                Search
              </button>
            </form>
          </div>

          {loadingSecondary ? (
            <p className="py-12 text-center text-xs text-slate-500">Loading delivery logs...</p>
          ) : sentLogs.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-500">No logged records for this filter yet.</p>
          ) : (
            <div className="max-h-[460px] overflow-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Name</th>
                    <th className="px-3 py-2.5">Email</th>
                    <th className="px-3 py-2.5">Category</th>
                    <th className="px-3 py-2.5">Status / Reason</th>
                    <th className="px-3 py-2.5">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sentLogs.map((log) => (
                    <tr key={log._id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-semibold text-slate-900">{log.name || "—"}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600">{log.email}</td>
                      <td className="px-3 py-2.5 text-slate-500">{log.category}</td>
                      <td className="px-3 py-2.5">
                        {log.status === "sent" ? (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            Sent ✓
                          </span>
                        ) : (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                            {log.reason || "Failed"}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-[11px] text-slate-400">
                        {new Date(log.sentAt || log.updatedAt).toLocaleString("en-IN")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {sentLogPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs">
              <span className="text-slate-500">Page {sentLogPage} of {sentLogPages}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={sentLogPage <= 1}
                  onClick={() => loadSentLogs(sentLogCategory, sentLogStatus, sentLogPage - 1, sentLogSearch)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-3 font-semibold text-slate-700 disabled:opacity-40"
                >
                  <ArrowLeft size={13} /> Prev
                </button>
                <button
                  type="button"
                  disabled={sentLogPage >= sentLogPages}
                  onClick={() => loadSentLogs(sentLogCategory, sentLogStatus, sentLogPage + 1, sentLogSearch)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-3 font-semibold text-slate-700 disabled:opacity-40"
                >
                  Next <ArrowRight size={13} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CAMPAIGN HISTORY */}
      {activeTab === "history" && (
        <div className="space-y-3">
          {loadingSecondary ? (
            <p className="py-12 text-center text-xs text-slate-500">Loading campaign history...</p>
          ) : campaigns.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
              No Welcome Mail campaigns sent yet.
            </div>
          ) : (
            campaigns.map((c) => {
              const expanded = expandedCampaignId === String(c._id);
              return (
                <div key={c._id} className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-950">{c.subject}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Category: <strong className="text-slate-700">{c.category}</strong> · Button:{" "}
                        <strong className="text-slate-700">{c.buttonLabel}</strong> ·{" "}
                        {new Date(c.createdAt).toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
                        Total: {c.totalTargeted}
                      </span>
                      <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-emerald-800">
                        Sent: {c.sentCount}
                      </span>
                      <span className="rounded-full bg-rose-100 px-2.5 py-1 text-rose-700">
                        Failed: {c.failedCount}
                      </span>
                      {c.skippedUnsubscribedCount > 0 && (
                        <span className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-800">
                          Unsub Skipped: {c.skippedUnsubscribedCount}
                        </span>
                      )}
                    </div>
                  </div>
                  {(c.failedDetails?.length > 0 || c.skippedDetails?.length > 0) && (
                    <button
                      type="button"
                      onClick={() => setExpandedCampaignId(expanded ? "" : String(c._id))}
                      className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#1d5744] hover:underline"
                    >
                      {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      {expanded ? "Hide details" : "Show failed / skipped email details"}
                    </button>
                  )}
                  {expanded && (
                    <div className="mt-3 space-y-2 rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs">
                      {c.failedDetails?.map((f, idx) => (
                        <div key={`f-${idx}`} className="flex flex-wrap items-center justify-between gap-2 text-rose-700">
                          <span className="inline-flex items-center gap-1 font-mono">
                            <XCircle size={12} /> {f.email}
                          </span>
                          <span>{f.reason}</span>
                        </div>
                      ))}
                      {c.skippedDetails?.map((s, idx) => (
                        <div key={`s-${idx}`} className="flex flex-wrap items-center justify-between gap-2 text-amber-800">
                          <span className="font-mono">{s.email}</span>
                          <span>Skipped ({s.reason || "Unsubscribed"})</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: UNSUBSCRIBED CONTACTS (REMOVE FROM DB) */}
      {activeTab === "unsubscribed" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 p-4">
            <h2 className="text-sm font-bold text-slate-950">Unsubscribed Contacts ({unsubscribedList.length})</h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Every contact here is automatically blocked from future campaigns. Click <strong>Remove from DB</strong> to delete their seeded/directory records permanently while keeping them on the blocklist.
            </p>
          </div>
          {loadingSecondary ? (
            <p className="py-12 text-center text-xs text-slate-500">Loading unsubscribed list...</p>
          ) : unsubscribedList.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-500">No unsubscribed contacts yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Person / Email</th>
                    <th className="px-3 py-2.5">Unsubscribed On</th>
                    <th className="px-3 py-2.5">DB Records Found</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {unsubscribedList.map((item) => (
                    <tr key={item._id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{item.name}</p>
                        <p className="font-mono text-[11px] text-slate-500">{item.email}</p>
                        {item.reason && (
                          <p className="mt-0.5 text-[10px] italic text-slate-400">Reason: {item.reason}</p>
                        )}
                      </td>
                      <td className="px-3 py-3 text-slate-500">
                        {item.unsubscribedAt ? new Date(item.unsubscribedAt).toLocaleString("en-IN") : "—"}
                      </td>
                      <td className="px-3 py-3">
                        {item.matches.length === 0 ? (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                            Already removed (blocklisted)
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {item.matches.map((m) => (
                              <span
                                key={`${m.collection}-${m.id}`}
                                className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                  m.protected
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-rose-50 text-rose-700"
                                }`}
                              >
                                {m.collection}: {m.meta || m.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {item.canRemoveCount > 0 ? (
                          <button
                            type="button"
                            disabled={removingEmail === item.email}
                            onClick={() => handleRemoveFromDb(item)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                          >
                            <Trash2 size={12} />
                            {removingEmail === item.email ? "Removing..." : "Remove from DB"}
                          </button>
                        ) : (
                          <span className="text-[11px] font-semibold text-slate-400">Suppressed ✓</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
