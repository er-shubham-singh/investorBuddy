"use client";

import Script from "next/script";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { API_URL } from "@/lib/config";

const GA_ID =
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ||
  process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID ||
  "";

export function trackEvent(eventName, params = {}) {
  if (typeof window === "undefined") return;
  try {
    if (typeof window.gtag === "function" && GA_ID) {
      window.gtag("event", eventName, params);
    }
  } catch {
    // Analytics must never break UI
  }
}

function getSessionId() {
  try {
    const key = "ia_session_id";
    let existing = window.sessionStorage.getItem(key);
    if (!existing) {
      existing = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      window.sessionStorage.setItem(key, existing);
    }
    return existing;
  } catch {
    return "";
  }
}

function sendMonitoringEvent(payload) {
  try {
    fetch(`${API_URL}/monitoring/event`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      credentials: "include",
      body: JSON.stringify(payload),
    }).catch(() => {});
  } catch {
    // Never interrupt app flow
  }
}

export default function AnalyticsTracker() {
  const pathname = usePathname();
  const errorCountRef = useRef(0);

  // Track route changes in both GA4 and internal traffic monitoring
  useEffect(() => {
    if (!pathname) return;
    if (typeof window !== "undefined" && typeof window.gtag === "function" && GA_ID) {
      window.gtag("config", GA_ID, { page_path: pathname });
    }
    // Skip logging internal admin hits as public traffic
    if (!pathname.startsWith("/admin")) {
      sendMonitoringEvent({
        type: "pageview",
        eventName: "page_view",
        path: pathname,
        referrer: typeof document !== "undefined" ? document.referrer || "" : "",
        sessionId: getSessionId(),
      });
    }
  }, [pathname]);

  // Lightweight client-side error monitoring (rate-limited to 5 per page load)
  useEffect(() => {
    function handleError(event) {
      if (errorCountRef.current >= 5) return;
      errorCountRef.current += 1;
      sendMonitoringEvent({
        type: "error",
        eventName: "client_error",
        path: window.location.pathname,
        message: event?.message || "Unhandled client error",
        sessionId: getSessionId(),
      });
    }

    function handleRejection(event) {
      if (errorCountRef.current >= 5) return;
      errorCountRef.current += 1;
      const reason = event?.reason;
      sendMonitoringEvent({
        type: "error",
        eventName: "unhandled_rejection",
        path: window.location.pathname,
        message: typeof reason === "string" ? reason : reason?.message || "Unhandled promise rejection",
        sessionId: getSessionId(),
      });
    }

    window.addEventListener("error", handleError);
    window.addEventListener("unhandledrejection", handleRejection);
    return () => {
      window.removeEventListener("error", handleError);
      window.removeEventListener("unhandledrejection", handleRejection);
    };
  }, []);

  if (!GA_ID) return null;

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
        strategy="afterInteractive"
      />
      <Script id="ga4-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          window.gtag = gtag;
          gtag('js', new Date());
          gtag('config', '${GA_ID}', { send_page_view: false });
        `}
      </Script>
    </>
  );
}
