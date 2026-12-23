"use client";

import { useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import TiltIcon from "@/components/ui/TiltIcon";
import FirebaseAuthButton from "@/components/auth/FirebaseAuthButton";
import { ButtonLoader, Spinner } from "@/components/ui/Loader";
import { API_URL, BID_TYPES } from "@/lib/config";
import { signOutFirebase } from "@/lib/firebase";
import { formatBidderCount, formatCurrency, formatFullCurrency, getBidStatusMeta, getStageBadgeStyle } from "@/lib/format";

export default function ExpressInterestModal({
  projectId,
  projectName,
  projectSlug,
  stage = "Pre-Seed",
  bidType: defaultBidType = "Equity",
  bidStatus = "open",
  bidCount = 0,
  totalBidAmount = 0,
  minTicketSize = 10000,
  triggerLabel = "Place Bid",
  triggerVariant = "primary",
  onBidSuccess,
}) {
  const [open, setOpen] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [bidAmount, setBidAmount] = useState(String(minTicketSize || 10000));
  const [selectedBidType, setSelectedBidType] = useState(defaultBidType || "Equity");
  const [equityPercent, setEquityPercent] = useState("");
  const [commitDirect, setCommitDirect] = useState(false);
  const [liveBidCount, setLiveBidCount] = useState(Number(bidCount || 0));
  const [liveTotalAmount, setLiveTotalAmount] = useState(Number(totalBidAmount || 0));

  const nextUrl = projectSlug ? `/startups/${projectSlug}` : "/startups";
  const statusMeta = getBidStatusMeta(bidStatus);
  const isClosed = bidStatus === "closed";

  async function handleOpen() {
    setSubmitted(false);
    setError("");
    setSelectedBidType(defaultBidType || "Equity");
    setBidAmount(String(minTicketSize || 10000));
    setOpen(true);
    setCheckingAuth(true);
    try {
      const res = await fetch(`${API_URL}/auth/me`, { credentials: "include" });
      if (res.ok) {
        const payload = await res.json();
        setUser(payload?.data?.user || null);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setAuthChecked(true);
      setCheckingAuth(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!user) return;
    const numericAmount = Number(bidAmount || 0);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Please enter a valid bid amount greater than ₹0.");
      return;
    }

    setSubmitting(true);
    setError("");
    const form = new FormData(event.currentTarget);

    try {
      const response = await fetch(`${API_URL}/projects/${projectId}/bid`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          investorName: form.get("investorName") || user.name,
          investorEmail: form.get("investorEmail") || user.email,
          investorType: form.get("investorType") || "Angel Investor",
          organization: form.get("organization") || "",
          location: form.get("location") || "",
          ticketAmount: numericAmount,
          bidType: selectedBidType,
          equityPercent: Number(equityPercent || 0),
          stageInterest: stage,
          commitDirect: Boolean(commitDirect),
          requestDataRoom: form.get("requestDataRoom") === "on",
          message: form.get("message") || "",
        }),
      });
      const payload = await response.json();
      if (response.status === 401) {
        setUser(null);
        setError("Please log in with an investor account to place your bid.");
        return;
      }
      if (!response.ok) throw new Error(payload.message || "Unable to place bid");

      const updatedStats = payload.data?.bidStats;
      if (updatedStats) {
        setLiveBidCount(updatedStats.bidCount);
        setLiveTotalAmount(updatedStats.totalBidAmount);
      } else {
        setLiveBidCount((c) => c + 1);
        setLiveTotalAmount((t) => t + numericAmount);
      }

      if (typeof onBidSuccess === "function") {
        onBidSuccess(updatedStats || { bidCount: liveBidCount + 1, totalBidAmount: liveTotalAmount + numericAmount });
      }
      setSubmitted(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const presetAmounts = Array.from(
    new Set([Math.max(5000, Number(minTicketSize || 10000)), 10000, 25000, 50000, 100000, 250000]),
  ).sort((a, b) => a - b).slice(0, 5);

  const buttonClasses =
    triggerVariant === "card"
      ? isClosed
        ? "inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3.5 text-xs font-semibold text-slate-500 cursor-not-allowed"
        : "vuronix-gradient-btn inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-white transition hover:-translate-y-0.5"
      : isClosed
        ? "mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 text-sm font-semibold text-slate-500 cursor-not-allowed"
        : "mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-950 text-sm font-semibold text-white shadow-lg shadow-slate-950/10 transition hover:bg-emerald-700";

  const modalContent = open ? (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl md:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="absolute right-5 top-5 rounded-full border border-slate-200 p-2 text-slate-500 hover:bg-slate-100"
          aria-label="Close bid modal"
        >
          <TiltIcon iconName="X" size={16} />
        </button>

        {checkingAuth && !authChecked ? (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <Spinner size="lg" tone="indigo" />
            <p className="mt-3 text-sm font-medium text-slate-600">Checking your login status...</p>
          </div>
        ) : !user ? (
          <div className="py-4 text-center">
            <TiltIcon iconName="Lock" variant="orb" float size={24} className="mx-auto h-14 w-14 text-emerald-400" />
            <h3 className="mt-5 text-2xl font-semibold text-slate-950">Login Required to Place a Bid</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Sign in with your Investor account to place a bid on <strong>{projectName}</strong> ({stage}).
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStageBadgeStyle(stage)}`}>
                {stage}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                <TiltIcon iconName="Users" size={11} /> {formatBidderCount(liveBidCount)}
              </span>
              {liveTotalAmount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  {formatCurrency(liveTotalAmount)} total bids
                </span>
              )}
            </div>

            <FirebaseAuthButton
              label="Continue with Google (Investor)"
              accountType="investor"
              onSuccess={(signedInUser) => {
                setUser(signedInUser);
                setError("");
              }}
              className="mt-5 text-left"
            />

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Link
                href={`/login?mode=investor&next=${encodeURIComponent(nextUrl)}`}
                className="vuronix-gradient-btn inline-flex h-11 items-center justify-center rounded-xl px-5 text-sm font-semibold text-white"
              >
                Investor Login →
              </Link>
              <Link
                href={`/register?mode=investor&next=${encodeURIComponent(nextUrl)}`}
                className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                Create Investor Account
              </Link>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-4 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Cancel
            </button>
          </div>
        ) : user.role !== "investor" ? (
          <div className="py-6 text-center">
            <TiltIcon iconName="ShieldCheck" variant="orb" float size={24} className="mx-auto h-14 w-14 text-amber-300" />
            <h3 className="mt-5 text-2xl font-semibold text-slate-950">Investor Account Required</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Only <strong>Investor</strong> accounts can apply for a bid. You are currently signed in as{" "}
              <strong className="capitalize text-slate-900">{user.role}</strong> ({user.email}).
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={async () => {
                  await signOutFirebase();
                  await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
                  window.location.href = `/login?mode=investor&next=${encodeURIComponent(nextUrl)}`;
                }}
                className="vuronix-gradient-btn inline-flex h-11 items-center justify-center rounded-xl px-5 text-sm font-semibold text-white"
              >
                Switch to Investor Account →
              </button>
              {user.role === "admin" && (
                <Link
                  href="/admin/projects"
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                >
                  Manage Bids in Admin
                </Link>
              )}
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-4 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Close
            </button>
          </div>
        ) : submitted ? (
          <div className="py-8 text-center">
            <TiltIcon iconName="CheckCircle2" variant="emerald" float size={28} className="mx-auto h-14 w-14" />
            <h3 className="mt-4 text-2xl font-semibold text-slate-950">Bid Placed Successfully</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Your <strong>{selectedBidType}</strong> bid of <strong>{formatFullCurrency(bidAmount)}</strong> on{" "}
              <strong>{projectName}</strong> has been recorded.
            </p>
            <div className="mt-4 inline-flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800">
              <span>{formatBidderCount(liveBidCount)}</span>
              <span>·</span>
              <span>Total: {formatCurrency(liveTotalAmount)}</span>
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/dashboard?tab=investments"
                className="vuronix-gradient-btn inline-flex h-11 items-center rounded-xl px-5 text-sm font-semibold text-white"
              >
                View My Bids →
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-11 rounded-xl border border-slate-300 px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 pr-8">
              <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStageBadgeStyle(stage)}`}>
                {stage}
              </span>
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
                {statusMeta.label}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                {defaultBidType}
              </span>
            </div>

            <h3 className="mt-3 text-2xl font-semibold text-slate-950">Place Bid on {projectName}</h3>
            <p className="mt-1 text-xs text-slate-500">
              {formatBidderCount(liveBidCount)} · Total bid volume{" "}
              <strong className="text-slate-800">{formatCurrency(liveTotalAmount)}</strong> · Min suggested{" "}
              <strong className="text-slate-800">{formatFullCurrency(minTicketSize || 10000)}</strong>
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-semibold text-slate-700">
                  Your Name
                  <input
                    name="investorName"
                    required
                    defaultValue={user?.name || ""}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-emerald-400"
                  />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Email Address
                  <input
                    name="investorEmail"
                    type="email"
                    required
                    defaultValue={user?.email || ""}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-emerald-400"
                  />
                </label>
              </div>

              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-slate-800">
                    Your Bid Amount (₹ INR) *
                    <input
                      type="number"
                      min="1"
                      step="any"
                      required
                      value={bidAmount}
                      onChange={(e) => setBidAmount(e.target.value)}
                      placeholder="Enter any amount"
                      className="mt-1.5 h-11 w-full rounded-xl border border-emerald-300 bg-white px-3 text-sm font-semibold text-slate-950 outline-none focus:border-emerald-500"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-800">
                    Bid Type
                    <select
                      value={selectedBidType}
                      onChange={(e) => setSelectedBidType(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal"
                    >
                      {BID_TYPES.map((type) => (
                        <option key={type} value={type}>{type}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {presetAmounts.map((preset) => (
                    <button
                      type="button"
                      key={preset}
                      onClick={() => setBidAmount(String(preset))}
                      className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                        Number(bidAmount) === preset
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:border-emerald-400"
                      }`}
                    >
                      {formatFullCurrency(preset)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="text-xs font-semibold text-slate-700">
                  Investor Type
                  <select
                    name="investorType"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"
                  >
                    <option>Angel Investor</option>
                    <option>VC Firm</option>
                    <option>Family Office</option>
                    <option>Corporate Investor</option>
                    <option>Syndicate</option>
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Equity % (opt.)
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={equityPercent}
                    onChange={(e) => setEquityPercent(e.target.value)}
                    placeholder="e.g. 1.5"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-emerald-400"
                  />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Firm / Org (opt.)
                  <input
                    name="organization"
                    placeholder="Optional"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-emerald-400"
                  />
                </label>
              </div>

              <label className="block text-xs font-semibold text-slate-700">
                Note / Bid Conditions (optional)
                <textarea
                  name="message"
                  rows="2"
                  placeholder="Share your investment terms, timeline, or questions..."
                  className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal outline-none focus:border-emerald-400"
                />
              </label>

              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
                <input type="checkbox" name="requestDataRoom" defaultChecked className="h-4 w-4 accent-emerald-600" />
                Request Pitch Deck & Financial Data Room Access
              </label>

              <label className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs font-semibold text-emerald-900">
                <input
                  type="checkbox"
                  checked={commitDirect}
                  onChange={(e) => setCommitDirect(e.target.checked)}
                  className="h-4 w-4 accent-emerald-600"
                />
                Commit immediately as confirmed investment in my portfolio
              </label>

              {error && <p className="text-sm font-medium text-red-600">{error}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="vuronix-gradient-btn h-12 w-full rounded-xl text-sm font-semibold text-white transition hover:brightness-105 disabled:opacity-65"
              >
                {submitting ? (
                  <ButtonLoader label="Submitting Bid..." />
                ) : commitDirect ? (
                  `Commit ${formatFullCurrency(bidAmount || 0)} (${selectedBidType})`
                ) : (
                  `Submit ${selectedBidType} Bid · ${formatFullCurrency(bidAmount || 0)}`
                )}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        disabled={isClosed}
        onClick={handleOpen}
        className={buttonClasses}
      >
        <TiltIcon iconName={isClosed ? "Lock" : "CircleDollarSign"} size={triggerVariant === "card" ? 13 : 16} />
        {isClosed ? "Bidding Closed" : triggerLabel}
      </button>

      {open && typeof document !== "undefined" ? createPortal(modalContent, document.body) : null}
    </>
  );
}
