"use client";

import { API_URL } from "@/lib/config";

const TOKEN_KEY = "ia_token";

export function getStoredToken() {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function setStoredToken(token) {
  if (typeof window === "undefined") return;
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage failures
  }
}

let patched = false;

// Patch window.fetch once (synchronously on module load in client) so every
// request to our API carries `Authorization: Bearer <token>` on live cross-site
// domains even when browsers block third-party cookies.
function installAuthFetchInterceptor() {
  if (typeof window === "undefined" || patched) return;
  patched = true;

  const originalFetch = window.fetch.bind(window);
  const apiBase = String(API_URL || "").replace(/\/+$/, "");

  window.fetch = async function iaFetch(input, init = {}) {
    const rawUrl = typeof input === "string" ? input : input?.url || "";
    const isApiCall = Boolean(apiBase && rawUrl.startsWith(apiBase));

    if (!isApiCall) {
      return originalFetch(input, init);
    }

    const token = getStoredToken();
    const headers = new Headers(init.headers || (typeof input !== "string" ? input?.headers : undefined));
    if (token && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    const isLogout = /\/auth\/logout(\?|$)/.test(rawUrl);
    const isAuthExchange = /\/auth\/(login|register|firebase)(\?|$)/.test(rawUrl);

    const response = await originalFetch(input, {
      ...init,
      headers,
      credentials: init.credentials || "include",
    });

    if (isLogout) {
      setStoredToken("");
      return response;
    }

    if (isAuthExchange && response.ok) {
      try {
        const cloned = response.clone();
        const payload = await cloned.json();
        const newToken = payload?.data?.token;
        if (newToken) {
          setStoredToken(newToken);
        }
      } catch {
        // ignore JSON parse issues
      }
      return response;
    }

    if (/\/auth\/me(\?|$)/.test(rawUrl) && response.status === 401 && token) {
      setStoredToken("");
    }

    return response;
  };
}

installAuthFetchInterceptor();

export default function AuthFetchBootstrap() {
  return null;
}
