"use client";

const FIREBASE_SDK_VERSION = "11.0.2";
const FIREBASE_APP_CDN = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app-compat.js`;
const FIREBASE_AUTH_CDN = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-auth-compat.js`;

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "",
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || "",
};

export function isFirebaseConfigured() {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.appId,
  );
}

let sdkLoadPromise = null;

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
    script.defer = true;
    script.onload = () => {
      script.setAttribute("data-loaded", "true");
      resolve();
    };
    script.onerror = () => reject(new Error(`Failed to load Firebase SDK (${src})`));
    document.head.appendChild(script);
  });
}

async function ensureFirebaseAuth() {
  if (typeof window === "undefined") {
    throw new Error("Firebase Sign-In is only available in the browser.");
  }
  if (!isFirebaseConfigured()) {
    throw new Error(
      "Firebase is not configured yet. Add NEXT_PUBLIC_FIREBASE_* keys in frontend/.env.local and FIREBASE_PROJECT_ID in backend/.env.",
    );
  }

  if (!sdkLoadPromise) {
    sdkLoadPromise = loadScript(FIREBASE_APP_CDN)
      .then(() => loadScript(FIREBASE_AUTH_CDN))
      .catch((err) => {
        sdkLoadPromise = null;
        throw err;
      });
  }

  await sdkLoadPromise;

  const fb = window.firebase;
  if (!fb) throw new Error("Firebase SDK failed to initialize.");
  if (!fb.apps || fb.apps.length === 0) {
    fb.initializeApp(firebaseConfig);
  }
  return fb.auth();
}

export async function signInWithFirebaseGoogle() {
  const auth = await ensureFirebaseAuth();
  const provider = new window.firebase.auth.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const result = await auth.signInWithPopup(provider);
  const idToken = await result.user.getIdToken(true);
  return {
    idToken,
    user: {
      uid: result.user.uid,
      email: result.user.email,
      name: result.user.displayName,
      photoURL: result.user.photoURL,
    },
  };
}

export async function signOutFirebase() {
  if (typeof window === "undefined" || !window.firebase?.apps?.length) return;
  try {
    await window.firebase.auth().signOut();
  } catch {
    // ignore sign-out errors
  }
}
