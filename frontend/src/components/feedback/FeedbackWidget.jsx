"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { MessageSquareHeart, Star, X } from "lucide-react";
import { ButtonLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";

const CATEGORIES = ["General", "Feature Request", "Bug Report", "Design", "Support"];

export default function FeedbackWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [category, setCategory] = useState("General");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Hide on admin console and auth screens to keep them distraction-free
  if (
    !pathname ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/verify-email")
  ) {
    return null;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!message.trim() || message.trim().length < 3) {
      toast.error("Please enter a short feedback message.");
      return;
    }
    setSubmitting(true);
    try {
      const r = await fetch(`${API_URL}/monitoring/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          rating,
          category,
          email: email.trim(),
          message: message.trim(),
          path: pathname,
        }),
      });
      const payload = await r.json();
      if (!r.ok) throw new Error(payload.message || "Unable to submit feedback.");
      toast.success("Thanks for sharing your feedback!", { title: "Feedback Received" });
      setMessage("");
      setEmail("");
      setRating(5);
      setCategory("General");
      setOpen(false);
    } catch (err) {
      toast.error(err.message || "Unable to submit feedback.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Send Feedback"
        className="fixed bottom-4 right-4 z-40 inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-3.5 text-xs font-semibold text-slate-800 shadow-lg backdrop-blur transition hover:-translate-y-0.5 hover:border-indigo-300 hover:text-indigo-700"
      >
        <MessageSquareHeart size={15} className="text-indigo-600" />
        <span className="hidden sm:inline">Feedback</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-[110] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="relative w-full max-w-md overflow-hidden rounded-t-[28px] border border-slate-200 bg-white shadow-2xl sm:rounded-[28px]">
            <div className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-400" />
            <div className="p-5 sm:p-6">
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close feedback modal"
                className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-100"
              >
                <X size={15} />
              </button>

              <h2 className="text-lg font-bold text-slate-950">Share Feedback</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Tell us how we can improve Investor Ally for you.
              </p>

              <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-slate-700">Rate your experience</p>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((num) => {
                      const active = num <= (hoverRating || rating);
                      return (
                        <button
                          key={num}
                          type="button"
                          onMouseEnter={() => setHoverRating(num)}
                          onMouseLeave={() => setHoverRating(0)}
                          onClick={() => setRating(num)}
                          aria-label={`Rate ${num} stars`}
                          className="rounded-lg p-1 transition hover:scale-110"
                        >
                          <Star
                            size={24}
                            className={active ? "fill-amber-400 text-amber-400" : "text-slate-300"}
                          />
                        </button>
                      );
                    })}
                    <span className="ml-1 text-xs font-semibold text-slate-500">{rating}/5</span>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">Category</label>
                  <div className="flex flex-wrap gap-1.5">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                          category === cat
                            ? "border-slate-950 bg-slate-950 text-white"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-300"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Your Feedback <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    required
                    rows="3"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="What worked well or what should we improve?"
                    className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Email <span className="font-normal text-slate-400">(Optional, for follow-up)</span>
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-indigo-500"
                  />
                </div>

                <button
                  disabled={submitting || message.trim().length < 3}
                  className="vuronix-gradient-btn h-11 w-full rounded-xl text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:opacity-60"
                >
                  {submitting ? <ButtonLoader label="Sending feedback..." /> : "Submit Feedback"}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
