"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Lock, Sparkles, Unlock, Zap } from "lucide-react";
import CreditsModal from "@/components/credits/CreditsModal";
import { ButtonLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";

/**
 * Wraps full detail pages (/startups/[slug], /consultancy/[id]) so viewing
 * a card deducts credits ONCE per user — every future visit opens free forever.
 * Owners and admins always bypass deduction automatically.
 */
export default function CardViewGate({
  recipientType,
  recipientId,
  title = "Profile Details",
  subtitle = "",
  children,
}) {
  const [status, setStatus] = useState("checking"); // checking | locked | unauthenticated | unlocked
  const [cost, setCost] = useState(2);
  const [tierLabel, setTierLabel] = useState("Entry Tier");
  const [balance, setBalance] = useState(0);
  const [unlocking, setUnlocking] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [lockReason, setLockReason] = useState("");
  const [lockRequired, setLockRequired] = useState(0);

  useEffect(() => {
    let active = true;
    async function check() {
      if (!recipientType || !recipientId) {
        if (active) setStatus("unlocked");
        return;
      }
      try {
        const res = await fetch(
          `${API_URL}/credits/view-status?recipientType=${encodeURIComponent(recipientType)}&recipientId=${encodeURIComponent(recipientId)}`,
          { credentials: "include" },
        );
        if (!active) return;
        if (res.status === 401) {
          setStatus("unauthenticated");
          return;
        }
        if (res.ok) {
          const d = (await res.json())?.data || {};
          setCost(Number(d.cost || 2));
          if (d.tierLabel) setTierLabel(d.tierLabel);
          setStatus(d.unlocked ? "unlocked" : "locked");
        } else {
          setStatus("locked");
        }
        const wRes = await fetch(`${API_URL}/credits/me`, { credentials: "include" }).catch(() => null);
        if (active && wRes?.ok) {
          const wd = (await wRes.json())?.data || {};
          setBalance(Number(wd.creditBalance || 0));
        }
      } catch {
        if (active) setStatus("locked");
      }
    }
    check();
    return () => {
      active = false;
    };
  }, [recipientType, recipientId]);

  async function handleUnlock() {
    setUnlocking(true);
    try {
      const res = await fetch(`${API_URL}/credits/unlock-view`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ recipientType, recipientId }),
      });
      if (res.status === 401) {
        setStatus("unauthenticated");
        return;
      }
      const payload = await res.json();
      if (res.status === 402 || payload.code === "LOW_CREDITS") {
        setBalance(Number(payload.balance ?? balance));
        setLockRequired(Number(payload.required || cost));
        setLockReason(
          payload.message || `Viewing ${title} requires ${cost} credits once (future views are free).`,
        );
        setCreditsOpen(true);
        return;
      }
      if (!res.ok) throw new Error(payload.message || "Unable to unlock details.");
      const data = payload.data || {};
      if (typeof data.creditBalance === "number") setBalance(data.creditBalance);
      if (Number(data.creditsUsed || 0) > 0) {
        toast.success(`Unlocked ${title} (-${data.creditsUsed} credits · free to reopen anytime)`, {
          title: "Profile Unlocked",
        });
      }
      setStatus("unlocked");
    } catch (err) {
      toast.error(err.message || "Unable to unlock details.");
    } finally {
      setUnlocking(false);
    }
  }

  if (status === "unlocked") {
    return children;
  }

  const nextUrl =
    typeof window !== "undefined" ? `${window.location.pathname}${window.location.search}` : "/";

  return (
    <>
      <div className="mx-auto max-w-2xl px-4 py-12 sm:py-16">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-10">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#eef3e8] text-[#0a2e24]">
            {status === "checking" ? <Sparkles size={24} className="animate-pulse" /> : <Lock size={24} />}
          </span>
          <h1 className="mt-4 text-xl font-bold text-slate-950 sm:text-2xl">{title}</h1>
          {subtitle && <p className="mt-1 text-xs font-semibold text-[#1d5744]">{subtitle}</p>}

          {status === "checking" ? (
            <p className="mt-4 text-xs text-slate-500">Checking your unlock status...</p>
          ) : status === "unauthenticated" ? (
            <>
              <p className="mx-auto mt-3 max-w-md text-sm text-slate-600">
                Sign in to unlock full details. Every new account receives{" "}
                <strong className="text-[#0a2e24]">60 free welcome credits</strong> automatically.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                <Link
                  href={`/register?next=${encodeURIComponent(nextUrl)}`}
                  className="vuronix-gradient-btn inline-flex h-11 items-center gap-1.5 rounded-xl px-6 text-xs font-semibold text-white"
                >
                  <Zap size={14} /> Create Free Account (+60 cr)
                </Link>
                <Link
                  href={`/login?next=${encodeURIComponent(nextUrl)}`}
                  className="inline-flex h-11 items-center rounded-xl border border-slate-300 bg-white px-5 text-xs font-semibold text-slate-800 hover:border-[#1d5744]"
                >
                  Sign In
                </Link>
              </div>
            </>
          ) : (
            <>
              <p className="mx-auto mt-3 max-w-md text-sm text-slate-600">
                Unlock full details for <strong>{title}</strong> ({tierLabel}) with a one-time deduction of{" "}
                <strong className="text-[#0a2e24]">{cost} credits</strong>. Once unlocked, reopening this card is{" "}
                <strong>free forever</strong>.
              </p>
              <p className="mt-2 text-xs font-semibold text-slate-500">
                Your balance: <span className="text-[#0a2e24]">{balance} credits</span>
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  disabled={unlocking}
                  onClick={handleUnlock}
                  className="vuronix-gradient-btn inline-flex h-11 items-center gap-2 rounded-xl px-6 text-xs font-semibold text-white disabled:opacity-60"
                >
                  {unlocking ? (
                    <ButtonLoader label="Unlocking..." />
                  ) : (
                    <>
                      <Unlock size={14} />
                      <span>Unlock Details ({cost} cr once)</span>
                    </>
                  )}
                </button>
                <Link
                  href="/credits"
                  className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-5 text-xs font-semibold text-slate-800 hover:border-[#1d5744]"
                >
                  <Zap size={13} /> Add Credits
                </Link>
              </div>
            </>
          )}
        </div>
      </div>

      <CreditsModal
        open={creditsOpen}
        onClose={() => setCreditsOpen(false)}
        reason={lockReason}
        requiredCredits={lockRequired}
        currentBalance={balance}
        onSuccess={() => {
          setCreditsOpen(false);
          handleUnlock();
        }}
      />
    </>
  );
}
