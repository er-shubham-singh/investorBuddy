"use client";

import { io } from "socket.io-client";
import { API_URL } from "@/lib/config";

let socketInstance = null;

function getSocketBaseUrl() {
  const raw = String(API_URL || "http://localhost:5000/api/v1").trim();
  return raw.replace(/\/api\/v1\/?$/i, "").replace(/\/+$/, "");
}

/**
 * Singleton Socket.IO client sharing HttpOnly auth cookie with the backend.
 * Also supports passing a Bearer token (useful for React Native / WebView bridges).
 */
export function getSocket(authToken = "") {
  if (typeof window === "undefined") return null;
  if (!socketInstance) {
    socketInstance = io(getSocketBaseUrl(), {
      withCredentials: true,
      transports: ["websocket", "polling"],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1500,
      auth: authToken ? { token: authToken } : undefined,
    });
  } else if (authToken) {
    socketInstance.auth = { token: authToken };
    if (!socketInstance.connected) socketInstance.connect();
  }
  return socketInstance;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
