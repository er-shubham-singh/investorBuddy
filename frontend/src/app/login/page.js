"use client";

import Link from "next/link";
import { useState } from "react";
import TiltIcon from "@/components/ui/TiltIcon";
import TiltCard3D from "@/components/ui/TiltCard3D";
import { API_URL, getPanelRouteForRole } from "@/lib/config";

const ROLE_CREDENTIALS = [
  {
    role: "investor",
    label: "Investor",
    email: "nisha@investorsbuddy.com",
    password: "Investor123!",
    badge: "Investor Panel · Portfolio",
  },
  {
    role: "cofounder",
    label: "Co-Founder",
    email: "kabir@investorsbuddy.com",
    password: "Cofounder123!",
    badge: "Co-Founder Panel",
  },
  {
    role: "founder",
    label: "Founder",
    email: "rohan@recozinnovations.com",
    password: "Founder123!",
    badge: "Founder · Recoz Studio",
  },
  {
    role: "admin",
    label: "Admin",
    email: "admin@investorsbuddy.com",
    password: "Admin123!",
    badge: "Admin Console",
  },
];

export default function LoginPage() {
  const [selectedRole, setSelectedRole] = useState(ROLE_CREDENTIALS[0].role);
  const [email, setEmail] = useState(ROLE_CREDENTIALS[0].email);
  const [password, setPassword] = useState(ROLE_CREDENTIALS[0].password);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  function handleSelectRole(item) {
    setSelectedRole(item.role);
    setEmail(item.email);
    setPassword(item.password);
    setMessage("");
  }

  async function submit(event) {
    event.preventDefault();
    setMessage("");
    setLoading(true);
    try {
      const r = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });
      const payload = await r.json();
      if (!r.ok) throw new Error(payload.message || "Invalid email or password");
      window.location.href = getPanelRouteForRole(payload.data?.user?.role);
    } catch (error) {
      setMessage(error.message || "Unable to log in");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-5 py-10">
      <div className="w-full max-w-md space-y-5">
        <TiltCard3D intensity={5} lift={-3} className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xl">
          <Link href="/" className="inline-flex items-center gap-2.5 font-semibold text-slate-950">
            <TiltIcon iconName="Building2" variant="orb" size={16} className="h-9 w-9 text-emerald-400" />
            <span>Investors Buddy</span>
          </Link>
          <h1 className="mt-7 text-3xl font-semibold text-slate-950">Welcome back</h1>
          <p className="mt-1 text-sm text-slate-500">Select a role to auto-fill credentials, or enter your own.</p>

          {/* Role Selector Pills */}
          <div className="mt-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Select Role</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {ROLE_CREDENTIALS.map((item) => {
                const active = selectedRole === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => handleSelectRole(item)}
                    className={`rounded-2xl border p-2.5 text-left transition ${
                      active
                        ? "border-indigo-500 bg-indigo-50/80 ring-1 ring-indigo-500"
                        : "border-slate-200 bg-slate-50/60 hover:border-slate-300"
                    }`}
                  >
                    <p className={`text-xs font-semibold ${active ? "text-indigo-700" : "text-slate-900"}`}>
                      {item.label}
                    </p>
                    <p className="mt-0.5 truncate text-[10px] text-slate-500">{item.badge}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={submit} className="mt-5 space-y-4">
            <label className="block text-xs font-semibold text-slate-700">
              Email Address
              <input
                name="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="mt-1.5 h-12 w-full rounded-xl border border-slate-200 px-4 text-sm font-normal outline-none focus:border-indigo-400"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Password
              <input
                name="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="mt-1.5 h-12 w-full rounded-xl border border-slate-200 px-4 text-sm font-normal outline-none focus:border-indigo-400"
              />
            </label>
            {message && <p className="text-sm text-red-600">{message}</p>}
            <button
              disabled={loading}
              className="vuronix-gradient-btn h-12 w-full rounded-xl text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:opacity-60"
            >
              {loading ? "Signing in..." : `Log in as ${ROLE_CREDENTIALS.find((r) => r.role === selectedRole)?.label || "User"} →`}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-500">
            New here? <Link href="/register" className="font-semibold text-indigo-600">Create account</Link>
          </p>
        </TiltCard3D>
      </div>
    </main>
  );
}
