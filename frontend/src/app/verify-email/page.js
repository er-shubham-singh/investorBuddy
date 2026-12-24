"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Mail,
  MailCheck,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL, getPanelRouteForRole, getSafeNextPath } from "@/lib/config";

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const tokenParam = searchParams.get("token") || "";
  const isWelcome = searchParams.get("welcome") === "1";
  const nextPath = getSafeNextPath(searchParams.get("next"));

  const [checking, setChecking] = useState(true);
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [status, setStatus] = useState("idle"); // idle | verified | error
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  useEffect(() => {
    let active = true;
    async function init() {
      // Load current session if available
      try {
        const meRes = await fetch(`${API_URL}/auth/me`, { credentials: "include" });
        if (meRes.ok && active) {
          const mePayload = await meRes.json();
          const u = mePayload?.data?.user || null;
          setUser(u);
          if (u?.email) setEmail(u.email);
          if (u?.isEmailVerified) {
            setStatus("verified");
          }
        }
      } catch {
        // Not logged in — still fine for link token verification
      }

      // If opened from verification link (?token=...), auto-verify immediately
      if (tokenParam && active) {
        setVerifying(true);
        try {
          const r = await fetch(`${API_URL}/auth/verify-email`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ token: tokenParam }),
          });
          const payload = await r.json();
          if (!active) return;
          if (!r.ok) {
            setStatus("error");
            setErrorMsg(payload.message || "This verification link is invalid or expired.");
          } else {
            if (payload.data?.user) setUser(payload.data.user);
            setStatus("verified");
            toast.success("Your email address is verified!", { title: "Email Verified" });
          }
        } catch {
          if (active) {
            setStatus("error");
            setErrorMsg("Network error while verifying your email. Please try again.");
          }
        } finally {
          if (active) setVerifying(false);
        }
      }

      if (active) setChecking(false);
    }
    init();
    return () => {
      active = false;
    };
  }, [tokenParam]);

  async function handleVerifyCode(event) {
    event.preventDefault();
    const digits = code.replace(/\D/g, "");
    if (digits.length !== 6) {
      toast.error("Please enter the 6-digit verification code sent to your email.");
      return;
    }
    if (!user && !email.trim()) {
      toast.error("Please enter your registered email address.");
      return;
    }

    setVerifying(true);
    setErrorMsg("");
    try {
      const r = await fetch(`${API_URL}/auth/verify-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          code: digits,
          email: user ? user.email : email.trim().toLowerCase(),
        }),
      });
      const payload = await r.json();
      if (!r.ok) throw new Error(payload.message || "Invalid or expired code.");
      if (payload.data?.user) setUser(payload.data.user);
      setStatus("verified");
      toast.success("Your email address has been verified!", { title: "Email Verified" });
    } catch (err) {
      setErrorMsg(err.message || "Verification failed.");
      toast.error(err.message || "Verification failed.");
    } finally {
      setVerifying(false);
    }
  }

  async function handleResend() {
    if (!user) {
      toast.info("Please log in first to resend a verification email.");
      return;
    }
    setResending(true);
    setErrorMsg("");
    try {
      const r = await fetch(`${API_URL}/auth/send-email-verification`, {
        method: "POST",
        credentials: "include",
      });
      const payload = await r.json();
      if (!r.ok) throw new Error(payload.message || "Unable to send verification email.");
      if (payload.data?.alreadyVerified) {
        setStatus("verified");
        toast.success("Your email address is already verified!");
      } else {
        setCooldown(45);
        toast.success(payload.message || "Verification email sent!", { title: "Email Sent" });
      }
    } catch (err) {
      setErrorMsg(err.message || "Unable to resend verification email.");
      toast.error(err.message || "Unable to resend verification email.");
    } finally {
      setResending(false);
    }
  }

  const continueHref = nextPath || getPanelRouteForRole(user?.role || "user");

  if (checking) {
    return <PageLoader title="Checking Verification" subtitle="One moment please..." />;
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-slate-50 px-4 py-8 sm:px-5 sm:py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-indigo-500/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 right-1/4 h-72 w-72 rounded-full bg-emerald-500/12 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-[460px]">
        <div className="mb-5 flex items-center justify-between px-1">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-500 to-emerald-400 p-[1.5px] shadow-md">
              <span className="flex h-full w-full items-center justify-center rounded-[10px] bg-white">
                <Building2 size={16} className="text-indigo-600" />
              </span>
            </span>
            <span className="vuronix-gradient-text text-sm font-extrabold tracking-tight sm:text-[15px]">
              INVESTOR ALLY
            </span>
          </Link>
          <Link
            href={continueHref}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm transition hover:border-indigo-200 hover:text-indigo-600"
          >
            <ArrowLeft size={12} />
            Back
          </Link>
        </div>

        <div className="overflow-hidden rounded-[28px] border border-slate-200/90 bg-white/95 shadow-[0_24px_60px_-20px_rgba(15,23,42,0.16)] backdrop-blur-xl">
          <div
            className={`h-1.5 w-full ${
              status === "verified"
                ? "bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-500"
                : "bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-400"
            }`}
          />

          <div className="p-6 sm:p-9">
            {status === "verified" ? (
              <div className="text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-600">
                  <CheckCircle2 size={28} />
                </span>
                <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-950">
                  Email Verified!
                </h1>
                <p className="mt-2 text-sm text-slate-600">
                  {user?.email ? (
                    <>
                      <strong>{user.email}</strong> is now confirmed and ready to receive Investor Ally updates.
                    </>
                  ) : (
                    "Your email address is confirmed and ready to receive Investor Ally updates."
                  )}
                </p>
                <Link
                  href={continueHref}
                  className="vuronix-gradient-btn mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white transition hover:-translate-y-0.5"
                >
                  <span>Continue to Panel</span>
                  <ArrowRight size={16} />
                </Link>
              </div>
            ) : (
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-950">
                      Verify your email
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                      {isWelcome
                        ? "We sent a 6-digit code and verification link to your inbox."
                        : "Enter the 6-digit verification code sent to your email address."}
                    </p>
                  </div>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-indigo-200 bg-indigo-50 text-indigo-600">
                    <MailCheck size={20} />
                  </span>
                </div>

                {errorMsg && (
                  <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                    {errorMsg}
                  </p>
                )}

                {user?.email && (
                  <div className="mt-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                    <Mail size={14} className="shrink-0 text-indigo-600" />
                    <span className="truncate font-semibold">{user.email}</span>
                  </div>
                )}

                <form onSubmit={handleVerifyCode} className="mt-5 space-y-4">
                  {!user && (
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        Registered Email Address
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="verify-code"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      6-Digit Verification Code
                    </label>
                    <input
                      id="verify-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="123456"
                      className="h-14 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 text-center font-mono text-2xl font-bold tracking-[0.45em] text-slate-950 outline-none transition placeholder:tracking-[0.25em] placeholder:text-slate-300 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                    />
                  </div>

                  <button
                    disabled={verifying || code.length !== 6}
                    className="vuronix-gradient-btn flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:opacity-60"
                  >
                    {verifying ? (
                      <ButtonLoader label="Verifying..." />
                    ) : (
                      <>
                        <span>Verify Email</span>
                        <ArrowRight size={16} />
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs">
                  {user ? (
                    <button
                      type="button"
                      disabled={resending || cooldown > 0}
                      onClick={handleResend}
                      className="inline-flex items-center gap-1.5 font-semibold text-indigo-600 transition hover:text-indigo-700 disabled:text-slate-400"
                    >
                      <RefreshCw size={12} className={resending ? "animate-spin" : ""} />
                      {cooldown > 0 ? `Resend code (${cooldown}s)` : "Resend verification email"}
                    </button>
                  ) : (
                    <Link href="/login?next=/verify-email" className="font-semibold text-indigo-600 hover:underline">
                      Log in to resend code
                    </Link>
                  )}

                  <Link
                    href={continueHref}
                    className="font-semibold text-slate-500 transition hover:text-slate-900 hover:underline"
                  >
                    {isWelcome ? "Skip for now →" : "Go to panel →"}
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-500">
          <ShieldCheck size={13} className="text-emerald-600" />
          Secured by Zoho CPaaS email verification
        </p>
      </div>
    </main>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<PageLoader title="Loading Verification" subtitle="One moment please..." />}>
      <VerifyEmailInner />
    </Suspense>
  );
}
