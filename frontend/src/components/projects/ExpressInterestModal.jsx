"use client";

import { useEffect, useState } from "react";
import TiltIcon from "@/components/ui/TiltIcon";
import { API_URL } from "@/lib/config";
import { formatFullCurrency } from "@/lib/format";

export default function ExpressInterestModal({ projectId, projectName, stage, minTicketSize }) {
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [user, setUser] = useState(null);
  const [ticketAmount, setTicketAmount] = useState(String(minTicketSize || 25000));
  const [commitDirect, setCommitDirect] = useState(false);

  useEffect(() => {
    if (!open) return;
    fetch(`${API_URL}/auth/me`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (payload?.data?.user) setUser(payload.data.user);
      })
      .catch(() => {});
  }, [open]);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    const form = new FormData(event.currentTarget);

    try {
      const response = await fetch(`${API_URL}/projects/${projectId}/interest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          investorName: form.get("investorName"),
          investorEmail: form.get("investorEmail"),
          investorType: form.get("investorType"),
          organization: form.get("organization"),
          location: form.get("location"),
          ticketAmount: Number(ticketAmount || 0),
          stageInterest: stage,
          commitDirect: Boolean(user && commitDirect),
          requestDataRoom: form.get("requestDataRoom") === "on",
          message: form.get("message"),
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Unable to submit interest");
      setSubmitted(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <button
        onClick={() => {
          setSubmitted(false);
          setOpen(true);
        }}
        className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-950 text-sm font-semibold text-white shadow-lg shadow-slate-950/10 transition hover:bg-emerald-700"
      >
        <TiltIcon iconName="Sparkles" size={16} /> Express Investment Interest
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl md:p-7">
            <button
              onClick={() => setOpen(false)}
              className="absolute right-5 top-5 rounded-full border border-slate-200 p-2 text-slate-500 hover:bg-slate-100"
              aria-label="Close modal"
            >
              <TiltIcon iconName="X" size={16} />
            </button>

            {submitted ? (
              <div className="py-8 text-center">
                <TiltIcon iconName="CheckCircle2" variant="emerald" float size={28} className="mx-auto h-14 w-14" />
                <h3 className="mt-4 text-2xl font-semibold text-slate-950">Interest Submitted</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Your indicative commitment of <strong>{formatFullCurrency(ticketAmount)}</strong> for <strong>{projectName}</strong> has been logged. The founder and Investors Buddy deal team will share data room access shortly.
                </p>
                <button
                  onClick={() => setOpen(false)}
                  className="mt-6 h-11 rounded-xl bg-slate-950 px-6 text-sm font-semibold text-white"
                >
                  Back to Deal Room
                </button>
              </div>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  <TiltIcon iconName="Lock" size={12} /> Direct Investor Deal Room
                </span>
                <h3 className="mt-3 text-2xl font-semibold text-slate-950">
                  Invest or Request Deck: {projectName}
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Current round: <strong className="text-slate-700">{stage}</strong>
                </p>

                <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="text-xs font-semibold text-slate-700">
                      Full Name
                      <input
                        name="investorName"
                        required
                        defaultValue={user?.name || ""}
                        placeholder="Nisha Rao"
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
                        placeholder="investor@fund.com"
                        className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-emerald-400"
                      />
                    </label>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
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
                      Firm / Organization
                      <input
                        name="organization"
                        placeholder="Meridian Ventures"
                        className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-emerald-400"
                      />
                    </label>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="text-xs font-semibold text-slate-700">
                      Country / City
                      <input
                        name="location"
                        placeholder="Singapore / London / Mumbai"
                        className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-emerald-400"
                      />
                    </label>
                    <label className="text-xs font-semibold text-slate-700">
                      Indicative Ticket Size (USD)
                      <input
                        type="number"
                        min="0"
                        value={ticketAmount}
                        onChange={(e) => setTicketAmount(e.target.value)}
                        className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-emerald-400"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {[25000, 50000, 100000, 250000, 1000000].map((preset) => (
                      <button
                        type="button"
                        key={preset}
                        onClick={() => setTicketAmount(String(preset))}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                          Number(ticketAmount) === preset
                            ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                            : "border-slate-200 text-slate-600 hover:border-slate-300"
                        }`}
                      >
                        {formatFullCurrency(preset)}
                      </button>
                    ))}
                  </div>

                  <label className="block text-xs font-semibold text-slate-700">
                    Note to Founder / Deal Team
                    <textarea
                      name="message"
                      rows="3"
                      placeholder="Share your investment thesis, timeline, or questions..."
                      className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal outline-none focus:border-emerald-400"
                    />
                  </label>

                  <label className="flex items-center gap-2.5 text-sm text-slate-700">
                    <input type="checkbox" name="requestDataRoom" defaultChecked className="h-4 w-4 accent-emerald-600" />
                    Request Pitch Deck & Financial Data Room Access
                  </label>

                  {user && (
                    <label className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-sm font-medium text-emerald-900">
                      <input
                        type="checkbox"
                        checked={commitDirect}
                        onChange={(e) => setCommitDirect(e.target.checked)}
                        className="h-4 w-4 accent-emerald-600"
                      />
                      Record as Confirmed Capital Investment in my Investor Panel
                    </label>
                  )}

                  {error && <p className="text-sm font-medium text-red-600">{error}</p>}

                  <button
                    disabled={submitting}
                    className="h-12 w-full rounded-xl bg-slate-950 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {submitting
                      ? "Submitting..."
                      : commitDirect && user
                        ? `Commit ${formatFullCurrency(ticketAmount)} Investment`
                        : "Confirm Investment Interest"}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
