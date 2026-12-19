"use client";

import Link from "next/link";
import { useState } from "react";
import TiltIcon from "@/components/ui/TiltIcon";
import TiltCard3D from "@/components/ui/TiltCard3D";
import { API_URL, getPanelRouteForRole } from "@/lib/config";

export default function RegisterPage() {
  const [message, setMessage] = useState("");
  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const r = await fetch(`${API_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          password: form.get("password"),
          role: form.get("role"),
        }),
      });
      const payload = await r.json();
      if (!r.ok) throw new Error(payload.message);
      window.location.href = getPanelRouteForRole(payload.data?.user?.role);
    } catch (error) {
      setMessage(error.message);
    }
  }
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-5 py-10">
      <div className="w-full max-w-md">
        <TiltCard3D intensity={5} lift={-3} className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xl">
          <Link href="/" className="inline-flex items-center gap-2.5 font-semibold text-slate-950">
            <TiltIcon iconName="Building2" variant="orb" size={16} className="h-9 w-9 text-emerald-400" />
            <span>Investors Buddy</span>
          </Link>
          <h1 className="mt-8 text-3xl font-semibold text-slate-950">Join the ecosystem</h1>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <input name="name" required placeholder="Full name" className="h-12 w-full rounded-xl border border-slate-200 px-4 text-sm" />
            <input name="email" type="email" required placeholder="Email address" className="h-12 w-full rounded-xl border border-slate-200 px-4 text-sm" />
            <select name="role" className="h-12 w-full rounded-xl border border-slate-200 px-4 text-sm">
              <option value="founder">Startup Founder</option>
              <option value="investor">Investor</option>
              <option value="cofounder">Co-Founder</option>
            </select>
            <input name="password" type="password" required minLength="8" placeholder="Password (8+ characters)" className="h-12 w-full rounded-xl border border-slate-200 px-4 text-sm" />
            {message && <p className="text-sm text-red-600">{message}</p>}
            <button className="h-12 w-full rounded-xl bg-slate-950 text-sm font-semibold text-white transition hover:bg-emerald-700">
              Create account
            </button>
          </form>
          <p className="mt-5 text-center text-sm text-slate-500">
            Already registered? <Link href="/login" className="font-semibold text-emerald-700">Log in</Link>
          </p>
        </TiltCard3D>
      </div>
    </main>
  );
}
