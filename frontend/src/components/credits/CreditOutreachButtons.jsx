"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Mail, MessageCircle, X } from "lucide-react";
import CreditsModal from "@/components/credits/CreditsModal";
import { ButtonLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";
import { getSocket } from "@/lib/socket";
import { generateFirstEmailTemplate } from "@/lib/messageTemplates";

const CHAT_COST = 5;
const EMAIL_COST = 10;

/**
 * Reusable outreach buttons on Investor, AI Angel, Founder & Startup cards:
 * - Chat navigates directly to the dedicated /chat inbox pre-selected to this contact.
 * - Email opens a 1-click credit-powered verified email composer (10 credits).
 * - Automatically locks & shows the "Add Credits" popup when credits run low.
 */
export default function CreditOutreachButtons({
  recipientType = "investor",
  recipientId,
  recipientName = "Contact",
  hasEmail = false,
  canChat = false,
  compact = true,
}) {
  const [wallet, setWallet] = useState(null);
  const [userRole, setUserRole] = useState("startup");
  const [emailOpen, setEmailOpen] = useState(false);
  const [creditsModalOpen, setCreditsModalOpen] = useState(false);
  const [lockReason, setLockReason] = useState("");
  const [lockRequired, setLockRequired] = useState(0);

  const [subject, setSubject] = useState("Connecting via Investor Ally");
  const [emailBody, setEmailBody] = useState("");
  const [emailUnlocked, setEmailUnlocked] = useState(false);
  const [tierInfo, setTierInfo] = useState({ tierLabel: "Contact", creditCost: EMAIL_COST });
  const [sendingEmail, setSendingEmail] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!emailOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [emailOpen]);

  async function refreshWallet() {
    try {
      const r = await fetch(`${API_URL}/credits/me`, { credentials: "include" });
      if (r.status === 401) return null;
      if (r.ok) {
        const d = (await r.json())?.data || null;
        setWallet(d);
        if (d?.roleGroup) setUserRole(d.roleGroup);
        return d;
      }
    } catch {
      // ignore
    }
    return null;
  }

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onCredits = (data) => {
      setWallet((prev) => (prev ? { ...prev, ...data } : data));
    };
    socket.on("credits_updated", onCredits);
    return () => socket.off("credits_updated", onCredits);
  }, []);

  async function openEmail() {
    const w = await refreshWallet();
    if (!w) {
      toast.info("Please log in to send direct email.");
      window.location.href = `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
      return;
    }
    let alreadyUnlocked = w.roleGroup === "admin";
    let dynamicCost = EMAIL_COST;
    let tierLabel = "Contact";
    try {
      const unlockRes = await fetch(
        `${API_URL}/credits/unlock-status?recipientType=${encodeURIComponent(recipientType)}&recipientId=${encodeURIComponent(recipientId || "")}`,
        { credentials: "include" },
      );
      if (unlockRes.ok) {
        const ud = (await unlockRes.json())?.data;
        alreadyUnlocked = Boolean(ud?.emailUnlocked || ud?.isAdmin);
        if (ud?.creditCost) dynamicCost = Number(ud.creditCost);
        if (ud?.tierLabel) tierLabel = ud.tierLabel;
      }
    } catch {
      // fall through to balance check
    }
    setEmailUnlocked(alreadyUnlocked);
    setTierInfo({ tierLabel, creditCost: dynamicCost });

    if (!alreadyUnlocked && Number(w.creditBalance || 0) < dynamicCost) {
      setLockRequired(dynamicCost);
      setLockReason(
        `Unlocking ${recipientName} (${tierLabel}) requires ${dynamicCost} credits once. Future emails to them are free. Balance: ${w.creditBalance || 0}.`,
      );
      setCreditsModalOpen(true);
      return;
    }
    const meRes = await fetch(`${API_URL}/auth/me`, { credentials: "include" }).catch(() => null);
    const activeUser = meRes && meRes.ok ? (await meRes.json())?.data?.user : null;
    const tpl = generateFirstEmailTemplate({
      sender: activeUser,
      recipientName,
      recipientType,
    });
    setSubject(tpl.subject);
    setEmailBody((prev) => prev || tpl.body);
    setEmailOpen(true);
  }

  async function handleSendEmail(e) {
    e.preventDefault();
    if (!subject.trim() || !emailBody.trim()) return;
    setSendingEmail(true);
    try {
      const r = await fetch(`${API_URL}/credits/send-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          recipientType,
          recipientId,
          subject: subject.trim(),
          message: emailBody.trim(),
        }),
      });
      const p = await r.json();
      if (r.status === 402 || p.code === "LOW_CREDITS") {
        setWallet((prev) => ({ ...(prev || {}), creditBalance: p.balance ?? 0 }));
        setLockRequired(p.required || EMAIL_COST);
        setLockReason(p.message || "Add credits to send email.");
        setCreditsModalOpen(true);
        return;
      }
      if (!r.ok) throw new Error(p.message || "Email failed.");
      setWallet((prev) => ({ ...(prev || {}), creditBalance: p.data.creditBalance }));
      setEmailUnlocked(true);
      toast.success(p.message || `Email sent to ${recipientName}!`);
      setEmailBody("");
      setEmailOpen(false);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSendingEmail(false);
    }
  }

  const chatHref = `/chat?type=${encodeURIComponent(recipientType)}&id=${encodeURIComponent(
    recipientId || "",
  )}&name=${encodeURIComponent(recipientName)}&hasEmail=${hasEmail ? "1" : "0"}`;

  return (
    <>
      <div className="flex items-center gap-1.5">
        {canChat && (
          <Link
            href={chatHref}
            title={`Open chat (${CHAT_COST} credits once · unlimited after)`}
            className={`inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 transition hover:border-[#1d5744] hover:text-[#0a2e24] ${
              compact ? "h-7 px-2 text-[10px]" : "h-9 px-3 text-xs"
            }`}
          >
            <MessageCircle size={compact ? 11 : 13} />
            <span>Chat</span>
          </Link>
        )}

        {hasEmail && (
          <button
            type="button"
            onClick={openEmail}
            title={`Send direct email (${EMAIL_COST} credits once · unlimited after)`}
            className={`inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 font-semibold text-[#124034] transition hover:border-[#1d5744] hover:bg-emerald-100 ${
              compact ? "h-7 px-2 text-[10px]" : "h-9 px-3 text-xs"
            }`}
          >
            <Mail size={compact ? 11 : 13} />
            <span>Email</span>
          </button>
        )}
      </div>

      {/* Credit-Gated 1-Click Email Composer Modal (portaled to body above all cards/transforms) */}
      {mounted && emailOpen && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setEmailOpen(false)}
        >
          <form
            onSubmit={handleSendEmail}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90dvh] w-full max-w-md flex-col space-y-3.5 overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-950">Email {recipientName}</h3>
                <p className="text-xs text-slate-500">
                  {emailUnlocked ? (
                    <>Already unlocked · <strong className="text-emerald-700">Free unlimited emails</strong></>
                  ) : (
                    <><strong>{tierInfo.tierLabel}</strong> · One-time unlock: <strong>{tierInfo.creditCost} credits</strong> (free after · Balance: {Number(wallet?.creditBalance || 0)})</>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEmailOpen(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>

            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Email subject *"
              className="h-10 w-full shrink-0 rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
            />

            <textarea
              required
              rows="5"
              value={emailBody}
              onChange={(e) => setEmailBody(e.target.value)}
              placeholder="Introduce yourself, share your pitch summary or ask to connect..."
              className="w-full rounded-xl border border-slate-200 p-3 text-xs outline-none focus:border-[#1d5744]"
            />

            <div className="flex shrink-0 items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEmailOpen(false)}
                className="h-9 rounded-xl border border-slate-200 px-3.5 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                disabled={sendingEmail}
                className="vuronix-gradient-btn inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white"
              >
                {sendingEmail ? (
                  <ButtonLoader label="Sending..." />
                ) : (
                  <><Mail size={13} /> {emailUnlocked ? "Send Email (Free)" : `Send Email (-${tierInfo.creditCost} cr once)`}</>
                )}
              </button>
            </div>
          </form>
        </div>,
        document.body,
      )}

      <CreditsModal
        open={creditsModalOpen}
        onClose={() => setCreditsModalOpen(false)}
        reason={lockReason}
        requiredCredits={lockRequired}
        currentBalance={Number(wallet?.creditBalance || 0)}
        roleGroup={userRole}
        onSuccess={(data) => {
          setWallet((prev) => ({
            ...(prev || {}),
            creditBalance: data.creditBalance,
            projectCredits: data.projectCredits,
            activePlanName: data.activePlanName,
          }));
        }}
      />
    </>
  );
}
