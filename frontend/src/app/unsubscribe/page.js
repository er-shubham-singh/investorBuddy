"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, MailX, RotateCcw, ArrowLeft, AlertCircle } from "lucide-react";
import { API_BASE_URL } from "@/lib/config";

function UnsubscribeContent() {
  const params = useSearchParams();
  const email = (params.get("email") || "").trim();
  const token = (params.get("token") || "").trim();

  const [status, setStatus] = useState("loading"); // loading | ready | unsubscribed | resubscribed | invalid | error
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (!email || !token) {
      setStatus("invalid");
      setMessage("This unsubscribe link is missing required details.");
      return;
    }
    let active = true;
    fetch(
      `${API_BASE_URL}/email-preferences/status?email=${encodeURIComponent(email)}&token=${encodeURIComponent(token)}`,
    )
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        if (!ok || !data?.success) {
          setStatus("invalid");
          setMessage(data?.message || "This unsubscribe link is invalid or expired.");
          return;
        }
        setStatus(data.data?.unsubscribed ? "unsubscribed" : "ready");
      })
      .catch(() => {
        if (!active) return;
        setStatus("error");
        setMessage("Could not verify this link right now. Please try again shortly.");
      });
    return () => {
      active = false;
    };
  }, [email, token]);

  async function handleUnsubscribe() {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch(`${API_BASE_URL}/email-preferences/unsubscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, token, reason }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setStatus("error");
        setMessage(data?.message || "Unable to unsubscribe right now.");
      } else {
        setStatus("unsubscribed");
        setMessage(data?.message || "You have been unsubscribed from emails.");
      }
    } catch {
      setStatus("error");
      setMessage("Network error while unsubscribing. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResubscribe() {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch(`${API_BASE_URL}/email-preferences/resubscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, token }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setStatus("error");
        setMessage(data?.message || "Unable to re-subscribe right now.");
      } else {
        setStatus("resubscribed");
        setMessage(data?.message || "You have been re-subscribed to emails.");
      }
    } catch {
      setStatus("error");
      setMessage("Network error while re-subscribing. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-slate-50">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        {status === "loading" && (
          <div className="py-8 text-center text-sm text-slate-500">
            Checking email preferences…
          </div>
        )}

        {status === "invalid" && (
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
              <AlertCircle className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-lg font-bold text-slate-900">Invalid Unsubscribe Link</h1>
            <p className="mt-2 text-sm text-slate-600">{message}</p>
            <Link
              href="https://www.investorally.cv"
              className="mt-6 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Investor Ally
            </Link>
          </div>
        )}

        {status === "error" && (
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <AlertCircle className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-lg font-bold text-slate-900">Something went wrong</h1>
            <p className="mt-2 text-sm text-slate-600">{message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Try again
            </button>
          </div>
        )}

        {status === "ready" && (
          <div>
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-800">
              <MailX className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-xl font-bold text-slate-900">Unsubscribe from emails</h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Stop receiving outreach, chat copy, and notification emails at{" "}
              <span className="font-semibold text-slate-900 break-all">{email}</span>.
            </p>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
              maxLength={300}
              placeholder="Optional: let us know why you're unsubscribing"
              className="mt-4 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
            />
            <button
              type="button"
              disabled={busy}
              onClick={handleUnsubscribe}
              className="mt-4 w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {busy ? "Unsubscribing…" : "Confirm Unsubscribe"}
            </button>
            <div className="mt-4 text-center">
              <Link href="https://www.investorally.cv" className="text-xs text-slate-500 hover:text-slate-800">
                Cancel and return to www.investorally.cv
              </Link>
            </div>
          </div>
        )}

        {(status === "unsubscribed" || status === "resubscribed") && (
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-xl font-bold text-slate-900">
              {status === "unsubscribed" ? "You're unsubscribed" : "You're re-subscribed"}
            </h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {status === "unsubscribed"
                ? `We won't send further outreach or notification emails to ${email}.`
                : `You will receive emails again at ${email}.`}
            </p>
            <div className="mt-6 flex flex-col gap-2">
              {status === "unsubscribed" ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleResubscribe}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  <RotateCcw className="h-4 w-4" />
                  {busy ? "Updating…" : "Re-subscribe instead"}
                </button>
              ) : null}
              <Link
                href="https://www.investorally.cv"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Visit www.investorally.cv
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function UnsubscribePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
          Loading…
        </div>
      }
    >
      <UnsubscribeContent />
    </Suspense>
  );
}
