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
  MessageCircle,
  Phone,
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

function RegisterFormInner() {
  const searchParams = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get("next") || searchParams.get("redirect"));
  const modeParam = searchParams.get("mode");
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
  const [name, setName] = useState("");
  const [identifier, setIdentifier] = useState(() => String(searchParams.get("email") || "").trim());
  const [extraEmail, setExtraEmail] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [sameAsMobile, setSameAsMobile] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [existingAccountNotice, setExistingAccountNotice] = useState(null);

  function getRoleLabel(role) {
    if (role === "investor") return "Investor / AI Angel";
    if (role === "founder") return "Founder";
    if (role === "cofounder") return "Co-Founder";
    if (role === "consultant") return "Consultancy";
    if (role === "client") return "User (Client)";
    return "Startup";
  }

  const isInvestorMode = accountType === "investor";
  const isFounderMode = accountType === "founder";
  const isCofounderMode = accountType === "cofounder";
  const isConsultancyMode = accountType === "consultant";
  const isClientMode = accountType === "client";
  const trimmedIdentifier = identifier.trim();
  const isPhoneLike =
    trimmedIdentifier.length > 0 &&
    !trimmedIdentifier.includes("@") &&
    /^[\d+\s()-]+$/.test(trimmedIdentifier);
  const isEmailLike = trimmedIdentifier.includes("@");

  async function submit(event) {
    event.preventDefault();
    if (!name.trim()) {
      toast.error("Please enter your full name.", { title: "Missing name" });
      return;
    }
    if (!trimmedIdentifier) {
      toast.error("Please enter either an email address or a mobile number.", {
        title: "Missing contact info",
      });
      return;
    }
    const cleanExtraEmail = extraEmail.trim().toLowerCase();
    if (accountType === "user") {
      const startupEmailCheck = validateCompanyEmail(isEmailLike ? trimmedIdentifier : cleanExtraEmail);
      if (!startupEmailCheck.valid) {
        toast.error(startupEmailCheck.message, { title: "Company email required" });
        return;
      }
    } else if (isPhoneLike && cleanExtraEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanExtraEmail)) {
      toast.error("Please enter a valid email address.", { title: "Invalid email" });
      return;
    }
    const finalWhatsapp =
      isPhoneLike && sameAsMobile ? trimmedIdentifier : whatsappNumber.trim();
    if (finalWhatsapp && finalWhatsapp.replace(/\D/g, "").length < 7) {
      toast.error("Please enter a valid WhatsApp number.", {
        title: "Invalid WhatsApp number",
      });
      return;
    }
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters long.", {
        title: "Password too short",
      });
      return;
    }

    setLoading(true);
    setExistingAccountNotice(null);
    try {
      const payloadBody = {
        name: name.trim(),
        identifier: trimmedIdentifier,
        password,
        accountType,
        whatsappNumber: finalWhatsapp,
      };
      if (isPhoneLike && cleanExtraEmail) {
        payloadBody.email = cleanExtraEmail;
      }

      const r = await fetch(`${API_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payloadBody),
      });
      const payload = await r.json();
      if (!r.ok) {
        if (payload?.code === "EMAIL_EXISTS") {
          const attemptedEmail = isEmailLike ? trimmedIdentifier.toLowerCase() : cleanExtraEmail;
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
          return;
        }
        throw new Error(payload.message || "Unable to create account");
      }
      const createdUser = payload.data?.user;
      trackEvent("sign_up", {
        method: isPhoneLike ? "phone" : "email",
        account_type: accountType,
      });
      const targetRoute = nextPath || getPanelRouteForRole(createdUser?.role || accountType);
      if (createdUser?.email && !createdUser?.isEmailVerified) {
        toast.success(
          payload.data?.verificationEmailSent
            ? "Account created! Check your email for the verification code."
            : "Account created! You can verify your email anytime.",
          { title: "Account created" },
        );
        window.location.href = `/verify-email?welcome=1&next=${encodeURIComponent(targetRoute)}`;
      } else {
        toast.success("Your account is ready!", { title: "Account created" });
        window.location.href = targetRoute;
      }
    } catch (error) {
      toast.error(error.message || "Unable to create account", {
        title: "Registration failed",
      });
    } finally {
      setLoading(false);
    }
  }

  const loginHref = `/login?mode=${accountType}${nextPath ? `&next=${encodeURIComponent(nextPath)}` : ""}`;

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
                  Create account
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  {isConsultancyMode
                    ? "Sign up to list your expertise & hourly fee."
                    : isInvestorMode
                      ? "Sign up to bid in ₹ INR and track deals."
                      : "Sign up to add your project and team details."}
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

            {/* 6-Way Account Selector: Startup | AI Angel / VC | Founder | Co-Founder | Consult | User */}
            <div
              role="tablist"
              aria-label="Select account type"
              className="mt-5 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 sm:grid-cols-3"
            >
              {[
                { id: "user", label: "Startup", Icon: Rocket },
                { id: "investor", label: "AI Angel / VC", Icon: CircleDollarSign },
                { id: "founder", label: "Founder", Icon: Building2 },
                { id: "cofounder", label: "Co-Founder", Icon: User },
                { id: "consultant", label: "Consult", Icon: Sparkles },
                { id: "client", label: "User", Icon: User },
              ].map(({ id, label, Icon }) => {
                const active = accountType === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setAccountType(id)}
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
              <span>Or use email / mobile number</span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            {existingAccountNotice && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-950"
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

            <form onSubmit={submit} noValidate autoComplete="off" className="space-y-4">
              <div>
                <label
                  htmlFor="register-name"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Full Name
                </label>
                <div className="relative">
                  <User
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="register-name"
                    name="name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="register-identifier"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    {accountType === "user" ? "Company Email (Work Domain)" : "Email or Mobile Number"}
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
                    id="register-identifier"
                    name="identifier"
                    type={accountType === "user" ? "email" : "text"}
                    inputMode={isPhoneLike ? "tel" : "email"}
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={
                      accountType === "user"
                        ? "founder@yourcompany.com"
                        : "Email or mobile number"
                    }
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 sm:h-12"
                  />
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  {accountType === "user"
                    ? "Startup accounts require a company/work domain email (personal emails like gmail.com or yahoo.com are not allowed)."
                    : isPhoneLike
                      ? "Add your email and WhatsApp number below for alerts & project updates."
                      : "Enter either an email address or a mobile number."}
                </p>
              </div>

              {isPhoneLike && (
                <div>
                  <label
                    htmlFor="register-extra-email"
                    className="mb-1.5 flex items-center justify-between gap-2 text-xs font-semibold text-slate-700"
                  >
                    <span>Email Address</span>
                    <span className="text-[10px] font-medium text-indigo-600">
                      For email alerts &amp; profile
                    </span>
                  </label>
                  <div className="relative">
                    <Mail
                      size={16}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-indigo-500"
                    />
                    <input
                      id="register-extra-email"
                      name="email"
                      type="email"
                      value={extraEmail}
                      onChange={(e) => setExtraEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="h-11 w-full rounded-xl border border-indigo-200 bg-indigo-50/40 pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 sm:h-12"
                    />
                  </div>
                </div>
              )}

              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="register-whatsapp"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    WhatsApp Number
                  </label>
                  {isPhoneLike && (
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-emerald-700">
                      <input
                        type="checkbox"
                        checked={sameAsMobile}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setSameAsMobile(checked);
                          if (checked) setWhatsappNumber(trimmedIdentifier);
                        }}
                        className="h-3.5 w-3.5 accent-emerald-600"
                      />
                      Same as mobile
                    </label>
                  )}
                </div>
                <div className="relative">
                  <MessageCircle
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-600"
                  />
                  <input
                    id="register-whatsapp"
                    name="whatsappNumber"
                    type="tel"
                    inputMode="tel"
                    disabled={isPhoneLike && sameAsMobile}
                    value={isPhoneLike && sameAsMobile ? trimmedIdentifier : whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 disabled:opacity-75 sm:h-12"
                  />
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Used for WhatsApp updates on approvals, bids, and notifications.
                </p>
              </div>

              <div>
                <label
                  htmlFor="register-password"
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
                    id="register-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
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
                  <ButtonLoader label="Creating account..." />
                ) : (
                  <>
                    <span>
                      Create {isClientMode ? "User" : isConsultancyMode ? "Consultancy" : isInvestorMode ? "Investor" : "Startup"} Account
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
                Already registered?{" "}
                <Link
                  href={loginHref}
                  className="font-semibold text-indigo-600 transition hover:text-indigo-700 hover:underline"
                >
                  Log in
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

export default function RegisterPage() {
  return (
    <Suspense fallback={<PageLoader title="Loading Registration" subtitle="Setting up your account..." />}>
      <RegisterFormInner />
    </Suspense>
  );
}
