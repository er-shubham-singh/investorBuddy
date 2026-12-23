"use client";

import { useState } from "react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import TiltIcon from "@/components/ui/TiltIcon";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";

export default function ContactPage() {
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    const form = new FormData(event.currentTarget);

    try {
      const res = await fetch(`${API_URL}/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          inquiryType: form.get("inquiryType"),
          organization: form.get("organization"),
          message: form.get("message"),
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.message || "Unable to send message");
      setSent(true);
      toast.success("Your message has been sent to our admin team!", {
        title: "Inquiry received",
      });
      event.currentTarget.reset();
    } catch (err) {
      setError(err.message);
      toast.error(err.message || "Unable to send message.", {
        title: "Submission failed",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <PublicNav />
      <section className="mx-auto max-w-3xl px-5 py-16 md:px-8">
        <p className="text-sm font-semibold text-emerald-700">Investors Buddy</p>
        <h1 className="mt-2 text-4xl font-semibold text-slate-950">Contact our team</h1>
        <p className="mt-2 text-sm text-slate-600">
          Reach out regarding project listings, investor onboarding, bidding support, or partnerships.
        </p>

        {sent ? (
          <div className="mt-8 rounded-3xl border border-emerald-200 bg-white p-10 text-center shadow-sm">
            <TiltIcon iconName="CheckCircle2" variant="emerald" float size={30} className="mx-auto h-16 w-16" />
            <h2 className="mt-4 text-2xl font-semibold text-slate-950">Message Received</h2>
            <p className="mt-2 text-sm text-slate-600">Thank you for reaching out. Our team will follow up shortly.</p>
            <button onClick={() => setSent(false)} className="mt-6 rounded-full bg-slate-950 px-6 py-2.5 text-sm font-semibold text-white">
              Send Another Inquiry
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-8 grid gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
            <div className="grid gap-4 sm:grid-cols-2">
              <input name="name" required placeholder="Full Name *" className="h-12 rounded-xl border border-slate-200 px-4 text-sm" />
              <input name="email" required type="email" placeholder="Email Address *" className="h-12 rounded-xl border border-slate-200 px-4 text-sm" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <select name="inquiryType" className="h-12 rounded-xl border border-slate-200 px-3 text-sm">
                <option value="General">General Inquiry</option>
                <option value="Project Listing">Project Listing</option>
                <option value="Global Investor Partnership">Investor Partnership</option>
              </select>
              <input name="organization" placeholder="Startup / Fund Name" className="h-12 rounded-xl border border-slate-200 px-4 text-sm" />
            </div>
            <textarea name="message" required rows="5" placeholder="How can we help?" className="rounded-xl border border-slate-200 p-4 text-sm" />
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button disabled={submitting} className="h-12 rounded-xl bg-slate-950 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
              {submitting ? "Sending..." : "Send Message"}
            </button>
          </form>
        )}
      </section>
      <PublicFooter />
    </main>
  );
}
