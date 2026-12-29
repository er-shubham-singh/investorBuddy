"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  CircleDollarSign,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Rocket,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import FirebaseAuthButton from "@/components/auth/FirebaseAuthButton";
import { trackEvent } from "@/components/analytics/AnalyticsTracker";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL, getPanelRouteForRole, getSafeNextPath } from "@/lib/config";
import { validateCompanyEmail } from "@/lib/companyEmail";

const ROLE_TABS = [
  { id: "user", label: "Startup", Icon: Rocket },
  { id: "investor", label: "AI Angel / VC", Icon: CircleDollarSign },
  { id: "founder", label: "Founder", Icon: Building2 },
  { id: "cofounder", label: "Co-Founder", Icon: User },
  { id: "consultant", label: "Consult", Icon: Sparkles },
  { id: "client", label: "User", Icon: User },
];

function getRoleLabel(role) {
  if (role === "investor") return "Investor / AI Angel";
  if (role === "founder") return "Founder";
  if (role === "cofounder") return "Co-Founder";
  if (role === "consultant") return "Consultancy";
  if (role === "client") return "User (Client)";
  return "Startup";
}

function RegisterFormInner() {
  const searchParams = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get("next") || searchParams.get("redirect"));
  const modeParam = searchParams.get("mode");
  const emailParam = String(searchParams.get("email") || "").trim().toLowerCase();

  const initialMode =
    modeParam === "client"
      ? "client"
      : modeParam === "consultant"
        ? "consultant"
        : modeParam === "founder"
          ? "founder"
          : modeParam === "cofounder"
            ? "cofounder"
            : modeParam === "investor" || modeParam === "ai_angel"
              ? "investor"
              : "user";

  const [accountType, setAccountType] = useState(initialMode);
  const [step, setStep] = useState(1); // 1: email, 2: otp, 3: password
  const [email, setEmail] = useState(emailParam);
  const [otp, setOtp] = useState("");
  const [emailVerificationToken, setEmailVerificationToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [existingAccountNotice, setExistingAccountNotice] = useState(null);

  useEffect(() => {
    if (emailParam && step === 1) {
      setEmail(emailParam);
    }
  }, [emailParam, step]);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = setTimeout(() => setResendCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const isInvestorMode = accountType === "investor";
  const isConsultancyMode = accountType === "consultant";
  const cleanEmail = email.trim().toLowerCase();

  function handleExistingEmail(payload, attemptedEmail) {
    const existingRole = payload.existingRole || "";
    const roleLabel = existingRole ? getRoleLabel(existingRole) : "";
    const params = new URLSearchParams();
    if (existingRole) params.set("mode", existingRole);
    if (attemptedEmail) params.set("email", attemptedEmail);
    if (nextPath && existingRole === accountType) params.set("next", nextPath);
    const qs = params.toString();
    const targetLoginHref = `/login${qs ? `?${qs}` : ""}`;
    const ctaLabel = roleLabel ? `Log in as ${roleLabel} →` : "Go to Sign in →";

    setExistingAccountNotice({
      message: payload.message || "Email address is already registered. Please sign in.",
      href: targetLoginHref,
      ctaLabel,
    });
    toast.warning(payload.message || "Email address is already registered.", {
      title: "Account already exists",
      duration: 7000,
      action: {
        label: ctaLabel,
        onClick: () => {
          window.location.href = targetLoginHref;
        },
      },
    });
  }

  async function handleSendOtp(event) {
    event?.preventDefault();
    setExistingAccountNotice(null);

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      toast.error("Please enter a valid email address.", { title: "Invalid email" });
      return;
    }

    if (accountType === "user") {
      const check = validateCompanyEmail(cleanEmail);
      if (!check.valid) {
        toast.error(check.message, { title: "Company email required" });
        return;
      }
    }

    setLoading(true);
    try {
      const r = await fetch(`${API_URL}/auth/register/send-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail, accountType }),
      });
      const payload = await r.json();
      if (!r.ok) {
        if (payload?.code === "EMAIL_EXISTS") {
          handleExistingEmail(payload, cleanEmail);
          return;
        }
        throw new Error(payload.message || "Unable to send OTP.");
      }

      setOtp("");
      setStep(2);
      setResendCooldown(45);
      toast.success(`A 6-digit OTP was sent to ${cleanEmail}.`, { title: "Check your inbox" });
    } catch (error) {
      toast.error(error.message || "Unable to send OTP.", { title: "OTP failed" });
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(event) {
    event.preventDefault();
    const cleanOtp = otp.replace(/\D/g, "").trim();
    if (cleanOtp.length !== 6) {
      toast.error("Please enter the 6-digit OTP sent to your email.", { title: "Invalid OTP" });
      return;
    }

    setLoading(true);
    try {
      const r = await fetch(`${API_URL}/auth/register/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail, code: cleanOtp }),
      });
      const payload = await r.json();
      if (!r.ok) throw new Error(payload.message || "Invalid or expired OTP.");

      setEmailVerificationToken(payload.data?.emailVerificationToken || "");
      setStep(3);
      toast.success("Email verified! Now create your password.", { title: "Verified" });
    } catch (error) {
      toast.error(error.message || "Unable to verify OTP.", { title: "Verification failed" });
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateAccount(event) {
    event.preventDefault();
    if (!emailVerificationToken) {
      setStep(1);
      toast.error("Please verify your email OTP first.", { title: "Verification required" });
      return;
    }
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters long.", { title: "Password too short" });
      return;
    }
    if (confirmPassword && password !== confirmPassword) {
      toast.error("Passwords do not match.", { title: "Check password" });
      return;
    }

    setLoading(true);
    try {
      const r = await fetch(`${API_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          email: cleanEmail,
          password,
          accountType,
          emailVerificationToken,
        }),
      });
      const payload = await r.json();
      if (!r.ok) {
        if (payload?.code === "EMAIL_EXISTS") {
          handleExistingEmail(payload, cleanEmail);
          return;
        }
        throw new Error(payload.message || "Unable to create account.");
      }

      const createdUser = payload.data?.user;
      trackEvent("sign_up", {
        method: "email_otp",
        account_type: accountType,
      });
      const targetRoute = nextPath || getPanelRouteForRole(createdUser?.role || accountType);
      toast.success("Account created & email verified! Please complete your profile name.", {
        title: "Welcome to Investor Ally",
      });
      window.location.href = targetRoute;
    } catch (error) {
      toast.error(error.message || "Unable to create account.", { title: "Registration failed" });
    } finally {
      setLoading(false);
    }
  }

  function resetToEmailStep() {
    setStep(1);
    setOtp("");
    setEmailVerificationToken("");
    setPassword("");
    setConfirmPassword("");
    setExistingAccountNotice(null);
  }

  const loginHref = `/login?mode=${accountType}${
    cleanEmail ? `&email=${encodeURIComponent(cleanEmail)}` : ""
  }${nextPath ? `&next=${encodeURIComponent(nextPath)}` : ""}`;

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-slate-50 px-4 py-8 sm:px-5 sm:py-10">
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full blur-3xl transition-colors duration-700 ${
          isInvestorMode ? "bg-emerald-500/15" : "bg-indigo-500/15"
        }`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 right-1/4 h-72 w-72 rounded-full bg-sky-500/12 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage: "radial-gradient(rgba(100,116,139,0.22) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />

      <div className="relative z-10 w-full max-w-[460px]">
        {/* Top Minimal Brand Bar */}
        <div className="mb-5 flex items-center justify-between px-1">
          <Link href="/" className="inline-flex items-center whitespace-nowrap">
            <span className="text-lg font-semibold tracking-tight text-slate-900">
              Investor Ally
            </span>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm backdrop-blur transition hover:border-indigo-200 hover:text-indigo-600"
          >
            <ArrowLeft size={12} />
            Home
          </Link>
        </div>

        {/* Centered Register Card */}
        <div className="overflow-hidden rounded-[28px] border border-slate-200/90 bg-white/95 shadow-[0_24px_60px_-20px_rgba(15,23,42,0.16)] backdrop-blur-xl">
          <div
            className={`h-1.5 w-full transition-all duration-500 ${
              isInvestorMode
                ? "bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-500"
                : "bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-400"
            }`}
          />

          <div className="p-5 sm:p-9">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-[28px]">
                  Create account
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  {step === 1
                    ? isConsultancyMode
                      ? "Verify your email to claim or create your consultancy profile."
                      : isInvestorMode
                        ? "Verify your email to access deal flow & live founder chat."
                        : "Verify your email with OTP, set your password, and finish your profile inside."
                    : step === 2
                      ? `Enter the 6-digit OTP sent to ${cleanEmail}.`
                      : "Your email is verified! Create a password to finish."}
                </p>
              </div>
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border transition-colors ${
                  isInvestorMode
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-indigo-200 bg-indigo-50 text-indigo-600"
                }`}
              >
                {step === 2 ? <KeyRound size={20} /> : isInvestorMode ? <CircleDollarSign size={20} /> : <Rocket size={20} />}
              </span>
            </div>

            {/* Step Progress Indicator */}
            <div className="mt-5 flex items-center gap-2 text-[11px] font-bold">
              {[
                { num: 1, label: "Email" },
                { num: 2, label: "Verify OTP" },
                { num: 3, label: "Password" },
              ].map((s, idx) => {
                const done = step > s.num;
                const active = step === s.num;
                return (
                  <div key={s.num} className="flex flex-1 items-center gap-1.5">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold transition ${
                        done
                          ? "bg-emerald-600 text-white"
                          : active
                            ? "bg-[#0a2e24] text-white"
                            : "bg-slate-200 text-slate-500"
                      }`}
                    >
                      {done ? <CheckCircle2 size={13} /> : s.num}
                    </span>
                    <span className={`truncate ${active || done ? "text-slate-900" : "text-slate-400"}`}>
                      {s.label}
                    </span>
                    {idx < 2 && <span className={`h-px flex-1 ${done ? "bg-emerald-400" : "bg-slate-200"}`} />}
                  </div>
                );
              })}
            </div>

            {/* 6-Way Account Selector (Step 1 only so user doesn't accidentally change role mid-OTP) */}
            {step === 1 && (
              <>
                <div
                  role="tablist"
                  aria-label="Select account type"
                  className="mt-5 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 sm:grid-cols-3"
                >
                  {ROLE_TABS.map(({ id, label, Icon }) => {
                    const active = accountType === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setAccountType(id);
                          setExistingAccountNotice(null);
                        }}
                        className={`flex h-9 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 text-[11px] font-bold transition-all ${
                          active
                            ? "bg-[#0a2e24] text-white shadow-sm"
                            : "text-slate-600 hover:text-slate-950"
                        }`}
                      >
                        <Icon size={12} />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>

                <FirebaseAuthButton
                  label="Continue with Google"
                  accountType={accountType}
                  nextPath={nextPath || getPanelRouteForRole(accountType)}
                  className="mt-5"
                />

                <div className="my-5 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <span className="h-px flex-1 bg-slate-200" />
                  <span>Or verify with email OTP</span>
                  <span className="h-px flex-1 bg-slate-200" />
                </div>
              </>
            )}

            {existingAccountNotice && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-950"
              >
                <p className="font-semibold text-amber-900">Account already exists</p>
                <p className="mt-0.5 text-xs leading-relaxed text-amber-800">
                  {existingAccountNotice.message}
                </p>
                <Link
                  href={existingAccountNotice.href}
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[#0a2e24] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#114234]"
                >
                  {existingAccountNotice.ctaLabel}
                </Link>
              </div>
            )}

            {/* STEP 1: Email Input -> Send OTP */}
            {step === 1 && (
              <form onSubmit={handleSendOtp} noValidate className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="register-email"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    {accountType === "user" ? "Company Email (Work Domain)" : "Email Address"}
                  </label>
                  <div className="relative">
                    <Mail
                      size={16}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="register-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (existingAccountNotice) setExistingAccountNotice(null);
                      }}
                      placeholder={accountType === "user" ? "you@yourstartup.com" : "you@example.com"}
                      className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#1d5744] focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    {accountType === "user"
                      ? "Startup accounts require a work/company email domain. We'll send a 6-digit OTP to verify."
                      : "We'll send a 6-digit OTP to verify your email and enable live Chat on your profile."}
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="vuronix-gradient-btn flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white transition disabled:opacity-65"
                >
                  {loading ? (
                    <ButtonLoader label="Sending OTP..." />
                  ) : (
                    <>
                      <span>Send OTP</span>
                      <ArrowRight size={15} />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* STEP 2: Enter 6-Digit OTP -> Verify */}
            {step === 2 && (
              <form onSubmit={handleVerifyOtp} noValidate className="mt-5 space-y-4">
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                  <span className="truncate font-semibold text-slate-800">{cleanEmail}</span>
                  <button
                    type="button"
                    onClick={resetToEmailStep}
                    className="ml-2 shrink-0 font-semibold text-[#1d5744] hover:underline"
                  >
                    Change
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="register-otp"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    6-Digit OTP
                  </label>
                  <input
                    id="register-otp"
                    name="otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="••••••"
                    className="h-14 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 text-center font-mono text-2xl font-bold tracking-[0.4em] text-[#0a2e24] outline-none transition placeholder:text-slate-300 focus:border-[#1d5744] focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || otp.length !== 6}
                  className="vuronix-gradient-btn flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white transition disabled:opacity-60"
                >
                  {loading ? (
                    <ButtonLoader label="Verifying..." />
                  ) : (
                    <>
                      <ShieldCheck size={16} />
                      <span>Verify Email</span>
                    </>
                  )}
                </button>

                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Didn&apos;t receive the code?</span>
                  <button
                    type="button"
                    disabled={loading || resendCooldown > 0}
                    onClick={handleSendOtp}
                    className="font-semibold text-[#1d5744] hover:underline disabled:text-slate-400 disabled:no-underline"
                  >
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend OTP"}
                  </button>
                </div>
              </form>
            )}

            {/* STEP 3: Create Password -> Create Account */}
            {step === 3 && (
              <form onSubmit={handleCreateAccount} noValidate className="mt-5 space-y-4">
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
                  <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
                  <span className="truncate">{cleanEmail} verified</span>
                </div>

                <div>
                  <label
                    htmlFor="register-password"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Create Password
                  </label>
                  <div className="relative">
                    <Lock
                      size={16}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="register-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-11 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#1d5744] focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="register-confirm-password"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock
                      size={16}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="register-confirm-password"
                      name="confirmPassword"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#1d5744] focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                    />
                  </div>
                </div>

                <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-600">
                  Full Name, Phone, Bio &amp; other details can be completed inside your{" "}
                  <strong>Profile</strong> right after account creation.
                </p>

                <button
                  type="submit"
                  disabled={loading}
                  className="vuronix-gradient-btn flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white transition disabled:opacity-65"
                >
                  {loading ? (
                    <ButtonLoader label="Creating account..." />
                  ) : (
                    <>
                      <span>Create {getRoleLabel(accountType)} Account</span>
                      <ArrowRight size={15} />
                    </>
                  )}
                </button>
              </form>
            )}

            <p className="mt-6 text-center text-xs text-slate-500">
              Already have an account?{" "}
              <Link href={loginHref} className="font-semibold text-[#1d5744] hover:underline">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<PageLoader title="Loading registration" subtitle="Preparing Investor Ally signup..." />}>
      <RegisterFormInner />
    </Suspense>
  );
}
