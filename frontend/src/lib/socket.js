"use client";

import { io } from "socket.io-client";
import { API_URL } from "@/lib/config";

const TOKEN_KEY = "ia_token";
let socketInstance = null;
let socketToken = "";

function readStoredToken() {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

function getSocketBaseUrl() {
  const raw = String(API_URL || "http://localhost:5000/api/v1").trim();
  return raw.replace(/\/api\/v1\/?$/i, "").replace(/\/+$/, "");
}

/**
 * Singleton Socket.IO client sharing BOTH the HttpOnly auth cookie AND the
 * cross-site Bearer JWT (`ia_token` in localStorage) so real-time chat &
 * notifications work reliably on production domains where third-party cookies
 * may be restricted.
 */
export function getSocket(authToken = "") {
  if (typeof window === "undefined") return null;
  const resolvedToken = String(authToken || readStoredToken() || "").trim();

  if (!socketInstance) {
    socketToken = resolvedToken;
    socketInstance = io(getSocketBaseUrl(), {
      withCredentials: true,
      transports: ["websocket", "polling"],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 15,
      reconnectionDelay: 1200,
      auth: resolvedToken ? { token: resolvedToken } : undefined,
    });
  } else if (resolvedToken && resolvedToken !== socketToken) {
    socketToken = resolvedToken;
    socketInstance.auth = { token: resolvedToken };
    socketInstance.disconnect();
    socketInstance.connect();
  } else if (!socketInstance.connected && resolvedToken && !socketInstance.auth?.token) {
    socketToken = resolvedToken;
    socketInstance.auth = { token: resolvedToken };
    socketInstance.connect();
  }
  return socketInstance;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
    socketToken = "";
  }
}
