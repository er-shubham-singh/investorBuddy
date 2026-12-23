"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CircleDollarSign,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  Rocket,
  ShieldCheck,
} from "lucide-react";
import FirebaseAuthButton from "@/components/auth/FirebaseAuthButton";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL, getPanelRouteForRole, getSafeNextPath } from "@/lib/config";

function LoginFormInner() {
  const searchParams = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get("next") || searchParams.get("redirect"));
  const initialMode =
    searchParams.get("mode") === "investor" || (nextPath && nextPath.includes("investor"))
      ? "investor"
      : "user";

  const [loginMode, setLoginMode] = useState(initialMode); // "user" = Startup Login, "investor" = Investor Login
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const isInvestorMode = loginMode === "investor";
  const trimmedIdentifier = identifier.trim();
  const isPhoneLike =
    trimmedIdentifier.length > 0 &&
    !trimmedIdentifier.includes("@") &&
    /^[\d+\s()-]+$/.test(trimmedIdentifier);
  const isEmailLike = trimmedIdentifier.includes("@");

  function handleSwitchMode(mode) {
    setLoginMode(mode);
  }

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    try {
      const r = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ identifier: trimmedIdentifier, password }),
      });
      const payload = await r.json();
      if (!r.ok) throw new Error(payload.message || "Invalid email/mobile number or password");

      const userRole = payload.data?.user?.role;

      // Admin always goes directly to Admin Console
      if (userRole === "admin") {
        toast.success("Welcome back, Admin!", { title: "Signed in" });
        window.location.href = "/admin";
        return;
      }

      // Keep Startup & Investor logins strictly separated
      if (isInvestorMode && userRole !== "investor") {
        await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
        toast.warning("This account is registered as a Startup account.", {
          title: "Wrong login tab",
          duration: 6500,
          action: {
            label: "Switch to Startup Login →",
            onClick: () => handleSwitchMode("user"),
          },
        });
        return;
      }

      if (!isInvestorMode && userRole === "investor") {
        await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
        toast.warning("This account is registered as an Investor account.", {
          title: "Wrong login tab",
          duration: 6500,
          action: {
            label: "Switch to Investor Login →",
            onClick: () => handleSwitchMode("investor"),
          },
        });
        return;
      }

      toast.success("Signed in successfully!", { title: "Welcome back" });
      window.location.href = nextPath || getPanelRouteForRole(userRole);
    } catch (error) {
      toast.error(error.message || "Unable to log in. Please try again.", {
        title: "Sign in failed",
      });
    } finally {
      setLoading(false);
    }
  }

  const registerHref = `/register?mode=${isInvestorMode ? "investor" : "user"}${
    nextPath ? `&next=${encodeURIComponent(nextPath)}` : ""
  }`;

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-slate-50 px-4 py-8 sm:px-5 sm:py-10">
      {/* Subtle Ambient Background */}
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
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-500 to-emerald-400 p-[1.5px] shadow-md">
              <span className="flex h-full w-full items-center justify-center rounded-[10px] bg-white">
                <Building2 size={16} className="text-indigo-600" />
              </span>
            </span>
            <span className="vuronix-gradient-text text-sm font-extrabold tracking-tight sm:text-[15px]">
              INVESTORS BUDDY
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

        {/* Centered Login Card */}
        <div className="overflow-hidden rounded-[28px] border border-slate-200/90 bg-white/95 shadow-[0_24px_60px_-20px_rgba(15,23,42,0.16)] backdrop-blur-xl">
          {/* Dynamic Top Accent Stripe */}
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
                  Welcome back
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  {isInvestorMode
                    ? "Sign in to bid and manage your portfolio."
                    : "Sign in to add your project and team details."}
                </p>
              </div>
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border transition-colors ${
                  isInvestorMode
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-indigo-200 bg-indigo-50 text-indigo-600"
                }`}
              >
                {isInvestorMode ? <CircleDollarSign size={20} /> : <Rocket size={20} />}
              </span>
            </div>

            {/* 2-Way Role Toggle: Startup Login vs Investor Login */}
            <div
              role="tablist"
              aria-label="Select login type"
              className="mt-6 grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-100 p-1.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={!isInvestorMode}
                onClick={() => handleSwitchMode("user")}
                className={`flex flex-col items-center gap-1.5 rounded-xl px-2.5 py-2.5 text-center transition-all sm:flex-row sm:gap-2.5 sm:px-3 sm:text-left ${
                  !isInvestorMode
                    ? "bg-white text-slate-950 shadow-sm ring-1 ring-slate-200/80"
                    : "text-slate-600 hover:text-slate-950"
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${
                    !isInvestorMode
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "bg-slate-200/80 text-slate-600"
                  }`}
                >
                  <Rocket size={15} />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-bold leading-tight">
                    Startup Login
                  </span>
                  <span className="mt-0.5 block text-[10px] text-slate-500">
                    Project &amp; team
                  </span>
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={isInvestorMode}
                onClick={() => handleSwitchMode("investor")}
                className={`flex flex-col items-center gap-1.5 rounded-xl px-2.5 py-2.5 text-center transition-all sm:flex-row sm:gap-2.5 sm:px-3 sm:text-left ${
                  isInvestorMode
                    ? "vuronix-gradient-btn text-white shadow-md"
                    : "text-slate-600 hover:text-slate-950"
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${
                    isInvestorMode
                      ? "bg-white/20 text-white"
                      : "bg-slate-200/80 text-slate-600"
                  }`}
                >
                  <CircleDollarSign size={15} />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-bold leading-tight">
                    Investor Login
                  </span>
                  <span
                    className={`mt-0.5 block text-[10px] ${
                      isInvestorMode ? "text-white/85" : "text-slate-500"
                    }`}
                  >
                    Bid in ₹ INR
                  </span>
                </span>
              </button>
            </div>

            {/* Google Sign-In */}
            <FirebaseAuthButton
              label={
                isInvestorMode
                  ? "Continue with Google (Investor)"
                  : "Continue with Google (Startup)"
              }
              accountType={isInvestorMode ? "investor" : "user"}
              nextPath={nextPath || (isInvestorMode ? "/investor-panel" : "/user-panel")}
              onSuccess={async (googleUser) => {
                const userRole = googleUser?.role;
                if (userRole === "admin") {
                  toast.success("Welcome back, Admin!", { title: "Signed in" });
                  window.location.href = "/admin";
                  return;
                }
                if (isInvestorMode && userRole !== "investor") {
                  await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
                  toast.warning("This Google account is registered as a Startup account.", {
                    title: "Wrong login tab",
                    duration: 6500,
                    action: {
                      label: "Switch to Startup Login →",
                      onClick: () => handleSwitchMode("user"),
                    },
                  });
                  return;
                }
                if (!isInvestorMode && userRole === "investor") {
                  await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
                  toast.warning("This Google account is registered as an Investor account.", {
                    title: "Wrong login tab",
                    duration: 6500,
                    action: {
                      label: "Switch to Investor Login →",
                      onClick: () => handleSwitchMode("investor"),
                    },
                  });
                  return;
                }
                window.location.href = nextPath || getPanelRouteForRole(userRole);
              }}
              className="mt-5"
            />

            <div className="my-5 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <span className="h-px flex-1 bg-slate-200" />
              <span>Or sign in with email / number</span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            {/* Email or Mobile Number & Password Form */}
            <form onSubmit={submit} autoComplete="off" className="space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="login-identifier"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Email or Mobile Number
                  </label>
                  {(isPhoneLike || isEmailLike) && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        isPhoneLike
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-indigo-50 text-indigo-700"
                      }`}
                    >
                      {isPhoneLike ? <Phone size={10} /> : <Mail size={10} />}
                      {isPhoneLike ? "Mobile" : "Email"}
                    </span>
                  )}
                </div>
                <div className="relative">
                  {isPhoneLike ? (
                    <Phone
                      size={16}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-600 transition-colors"
                    />
                  ) : (
                    <Mail
                      size={16}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition-colors"
                    />
                  )}
                  <input
                    id="login-identifier"
                    name="identifier"
                    type="text"
                    inputMode={isPhoneLike ? "tel" : "email"}
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@email.com or +91 98765 43210"
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-11 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button
                disabled={loading}
                className="vuronix-gradient-btn group flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:shadow-lg disabled:pointer-events-none disabled:opacity-65"
              >
                {loading ? (
                  <ButtonLoader label="Signing in..." />
                ) : (
                  <>
                    <span>
                      {isInvestorMode ? "Sign In as Investor" : "Sign In as Startup"}
                    </span>
                    <ArrowRight
                      size={16}
                      className="transition-transform group-hover:translate-x-0.5"
                    />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 border-t border-slate-100 pt-5 text-center">
              <p className="text-sm text-slate-500">
                New {isInvestorMode ? "investor" : "startup"}?{" "}
                <Link
                  href={registerHref}
                  className="font-semibold text-indigo-600 transition hover:text-indigo-700 hover:underline"
                >
                  Create {isInvestorMode ? "investor" : "startup"} account
                </Link>
              </p>
            </div>
          </div>
        </div>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-500">
          <ShieldCheck size={13} className="text-emerald-600" />
          Protected with encrypted sessions &amp; Firebase authentication
        </p>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<PageLoader title="Loading Sign In" subtitle="Setting up authentication..." />}>
      <LoginFormInner />
    </Suspense>
  );
}
