"use client";

import { API_URL } from "@/lib/config";
import { toast } from "@/components/ui/ToastProvider";

const FIREBASE_SDK_VERSION = "11.0.2";
const FIREBASE_APP_CDN = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app-compat.js`;
const FIREBASE_MSG_CDN = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-messaging-compat.js`;

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "",
};

const VAPID_KEY = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY || "";

export function isPushSupportedClient() {
  if (typeof window === "undefined") return false;
  return Boolean(
    "Notification" in window &&
      "serviceWorker" in navigator &&
      firebaseConfig.apiKey &&
      firebaseConfig.projectId &&
      firebaseConfig.messagingSenderId &&
      VAPID_KEY,
  );
}

let loadPromise = null;
let foregroundBound = false;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      if (existing.getAttribute("data-loaded") === "true") return resolve();
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => {
      script.setAttribute("data-loaded", "true");
      resolve();
    };
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(script);
  });
}

async function ensureMessaging() {
  if (!loadPromise) {
    loadPromise = loadScript(FIREBASE_APP_CDN)
      .then(() => loadScript(FIREBASE_MSG_CDN))
      .catch((err) => {
        loadPromise = null;
        throw err;
      });
  }
  await loadPromise;
  const fb = window.firebase;
  if (!fb) throw new Error("Firebase SDK unavailable.");
  if (!fb.apps || fb.apps.length === 0) {
    fb.initializeApp(firebaseConfig);
  }
  return fb.messaging();
}

export async function enableFirebasePushNotifications() {
  if (!isPushSupportedClient()) {
    throw new Error(
      "Add NEXT_PUBLIC_FIREBASE_VAPID_KEY in frontend/.env.local to enable browser push notifications.",
    );
  }

  const permission = await window.Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Notification permission was blocked. Allow notifications in browser settings.");
  }

  const query = new URLSearchParams({
    apiKey: firebaseConfig.apiKey,
    authDomain: firebaseConfig.authDomain,
    projectId: firebaseConfig.projectId,
    storageBucket: firebaseConfig.storageBucket,
    messagingSenderId: firebaseConfig.messagingSenderId,
    appId: firebaseConfig.appId,
  }).toString();

  const swReg = await navigator.serviceWorker.register(`/firebase-messaging-sw.js?${query}`);
  const readyReg = await navigator.serviceWorker.ready;
  const messaging = await ensureMessaging();
  const token = await messaging.getToken({
    vapidKey: VAPID_KEY,
    serviceWorkerRegistration: readyReg || swReg,
  });

  if (!token) {
    throw new Error("Unable to generate Firebase push token.");
  }

  await fetch(`${API_URL}/notifications/fcm-token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ token }),
  });

  if (!foregroundBound) {
    foregroundBound = true;
    messaging.onMessage((payload) => {
      const title = payload?.notification?.title || payload?.data?.title || "Investor Ally";
      const body = payload?.notification?.body || payload?.data?.body || "";
      const link = payload?.data?.link;
      const tag = payload?.data?.notificationId || `ia-push-${Date.now()}`;

      // Also display inside the Android / OS notification shade (just like WhatsApp)
      // even when the website tab is currently open in the foreground!
      if (
        typeof window !== "undefined" &&
        window.Notification?.permission === "granted" &&
        readyReg?.showNotification
      ) {
        readyReg
          .showNotification(title, {
            body,
            icon: "/investor-ally-icon.svg",
            badge: "/investor-ally-icon.svg",
            tag,
            renotify: true,
            vibrate: [180, 90, 180],
            data: { link: link || "/" },
          })
          .catch(() => {});
      }

      toast.info(body || title, {
        title,
        duration: 6000,
        action: link
          ? {
              label: "Open →",
              onClick: () => {
                window.location.href = link;
              },
            }
          : undefined,
      });
    });
  }

  return token;
}

export async function syncExistingPushToken() {
  if (!isPushSupportedClient()) return null;
  if (typeof window === "undefined" || window.Notification?.permission !== "granted") {
    return null;
  }
  try {
    return await enableFirebasePushNotifications();
  } catch {
    return null;
  }
}
