"use client";

import { useState } from "react";
import { API_URL, getPanelRouteForRole } from "@/lib/config";
import { isFirebaseConfigured, signInWithFirebaseGoogle } from "@/lib/firebase";
import { ButtonLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
      <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
    </svg>
  );
}

export default function FirebaseAuthButton({
  label = "Continue with Google",
  nextPath = null,
  accountType = "user",
  onSuccess,
  className = "",
}) {
  const [loading, setLoading] = useState(false);
  const configured = isFirebaseConfigured();

  async function handleGoogleLogin() {
    setLoading(true);
    try {
      const { idToken } = await signInWithFirebaseGoogle();
      const response = await fetch(`${API_URL}/auth/firebase`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ idToken, accountType }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.message || "Unable to complete Firebase sign-in.");
      }

      const user = payload.data?.user;
      toast.success("Signed in with Google!", { title: "Welcome back" });
      if (typeof onSuccess === "function") {
        await onSuccess(user);
      } else {
        window.location.href = nextPath || getPanelRouteForRole(user?.role || "investor");
      }
    } catch (err) {
      if (err?.code === "auth/popup-closed-by-user") {
        toast.warning("Google sign-in popup was closed before finishing.", {
          title: "Sign-in cancelled",
        });
      } else if (err?.code !== "auth/cancelled-popup-request") {
        toast.error(err?.message || "Unable to sign in with Google.", {
          title: "Google sign-in failed",
        });
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={className}>
      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={loading}
        className="flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-3 text-[13px] font-semibold text-slate-800 shadow-sm transition hover:border-indigo-300 hover:bg-slate-50 disabled:opacity-65 sm:gap-2.5 sm:px-4 sm:text-sm"
      >
        {loading ? (
          <ButtonLoader label="Connecting with Google..." tone="indigo" />
        ) : (
          <>
            <span className="shrink-0">
              <GoogleIcon />
            </span>
            <span className="truncate">{label}</span>
          </>
        )}
      </button>

      {!configured && (
        <p className="mt-1.5 text-center text-[11px] text-slate-400">
          Firebase Auth ready — add <code className="rounded bg-slate-100 px-1">NEXT_PUBLIC_FIREBASE_*</code> keys in <code className="rounded bg-slate-100 px-1">.env.local</code> to enable Google Sign-In.
        </p>
      )}
    </div>
  );
}
