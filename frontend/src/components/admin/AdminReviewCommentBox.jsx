"use client";

import { useState } from "react";
import { AlertTriangle, Check, MessageSquareWarning, Send } from "lucide-react";
import { ButtonLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";

const REVIEW_FIELD_OPTIONS = [
  "Project Name",
  "Thumbnail Image",
  "Website URL",
  "Short Description",
  "Target Raise (₹ INR)",
  "Funding Stage",
  "Leadership Team",
  "Pitch Deck",
  "Custom Tags",
  "Other",
];

export default function AdminReviewCommentBox({
  project,
  onSent,
  compact = false,
}) {
  const [comment, setComment] = useState(project?.adminReviewNote || "");
  const [flaggedFields, setFlaggedFields] = useState(
    Array.isArray(project?.flaggedFields) ? project.flaggedFields : [],
  );
  const [markNeedsChanges, setMarkNeedsChanges] = useState(true);
  const [sending, setSending] = useState(false);

  function toggleField(field) {
    setFlaggedFields((prev) =>
      prev.includes(field) ? prev.filter((f) => f !== field) : [...prev, field],
    );
  }

  async function handleSend() {
    const cleanComment = comment.trim();
    if (!cleanComment) {
      toast.error("Please write a comment explaining what needs to be fixed.");
      return;
    }
    setSending(true);
    try {
      const r = await fetch(`${API_URL}/projects/${project._id}/review-comment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          comment: cleanComment,
          flaggedFields,
          markNeedsChanges,
        }),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to send feedback comment");
      toast.success(
        p.message || "Feedback comment sent — startup notified!",
        { title: "Feedback Sent" },
      );
      onSent?.(p.data?.project);
    } catch (err) {
      toast.error(err.message || "Failed to send comment.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      className={`overflow-hidden rounded-2xl border border-amber-200 bg-amber-50/50 ${
        compact ? "p-4" : "p-5 sm:p-6"
      }`}
    >
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
          <MessageSquareWarning size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-950">
            Admin Feedback / Send Comment to Startup
          </p>
          <p className="mt-0.5 text-xs text-slate-600">
            Select any field(s) filled incorrectly and write a clear message. The startup owner will immediately receive an <strong>alert &amp; notification</strong> (including Firebase push when enabled) to fix and resubmit.
          </p>
        </div>
      </div>

      {/* Flagged Fields Chips */}
      <div className="mt-4">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Flag Problem Field(s) (Optional)
        </p>
        <div className="flex flex-wrap gap-1.5">
          {REVIEW_FIELD_OPTIONS.map((field) => {
            const active = flaggedFields.includes(field);
            return (
              <button
                key={field}
                type="button"
                onClick={() => toggleField(field)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                  active
                    ? "border-red-400 bg-red-600 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:border-amber-300 hover:bg-amber-50"
                }`}
              >
                {active && <Check size={11} strokeWidth={3} />}
                {field}
              </button>
            );
          })}
        </div>
      </div>

      {/* Comment Message */}
      <div className="mt-4">
        <label className="mb-1.5 block text-xs font-semibold text-slate-800">
          Comment Message for Startup <span className="text-red-500">*</span>
        </label>
        <textarea
          rows="3"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Example: Please upload a clearer thumbnail image, fix the website URL, and double-check the Target Raise amount in ₹ INR."
          className="w-full rounded-xl border border-amber-200 bg-white p-3 text-sm text-slate-900 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
        />
      </div>

      <div className="mt-3.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={markNeedsChanges}
            onChange={(e) => setMarkNeedsChanges(e.target.checked)}
            className="h-4 w-4 accent-amber-600"
          />
          <AlertTriangle size={13} className="text-amber-600" />
          Mark project as <strong>Needs Changes</strong> so startup edits &amp; resubmits
        </label>

        <button
          type="button"
          disabled={sending || !comment.trim()}
          onClick={handleSend}
          className="inline-flex h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-5 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-700 disabled:opacity-55 sm:w-auto"
        >
          {sending ? (
            <ButtonLoader label="Sending..." size="xs" />
          ) : (
            <>
              <Send size={13} /> Send Comment &amp; Notify Startup
            </>
          )}
        </button>
      </div>
    </div>
  );
}
