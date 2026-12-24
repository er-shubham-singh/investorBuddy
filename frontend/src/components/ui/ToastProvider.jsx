"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

const listeners = new Set();
let toastCounter = 0;

function emit(payload) {
  for (const listener of listeners) {
    listener(payload);
  }
}

function push(type, message, options = {}) {
  if (!message) return null;
  toastCounter += 1;
  const id = `ib-toast-${Date.now()}-${toastCounter}`;
  const defaultTitles = {
    error: "Error",
    success: "Success",
    warning: "Attention",
    info: "Notice",
  };
  const item = {
    id,
    type,
    title: options.title ?? defaultTitles[type],
    message: String(message),
    duration: typeof options.duration === "number" ? options.duration : type === "error" ? 5000 : 3800,
    action: options.action || null,
    leaving: false,
  };
  emit({ kind: "add", item });
  return id;
}

export const toast = {
  error: (message, options) => push("error", message, options),
  success: (message, options) => push("success", message, options),
  warning: (message, options) => push("warning", message, options),
  info: (message, options) => push("info", message, options),
  dismiss: (id) => emit({ kind: "dismiss", id }),
  clear: () => emit({ kind: "clear" }),
};

const VARIANT_STYLES = {
  error: {
    icon: AlertCircle,
    iconWrap: "bg-red-50 text-red-600",
    bar: "bg-red-600",
    actionBtn: "bg-slate-950 text-white hover:bg-slate-800",
  },
  success: {
    icon: CheckCircle2,
    iconWrap: "bg-emerald-50 text-emerald-600",
    bar: "bg-emerald-600",
    actionBtn: "bg-emerald-600 text-white hover:bg-emerald-700",
  },
  warning: {
    icon: AlertTriangle,
    iconWrap: "bg-amber-50 text-amber-600",
    bar: "bg-amber-500",
    actionBtn: "bg-slate-950 text-white hover:bg-slate-800",
  },
  info: {
    icon: Info,
    iconWrap: "bg-indigo-50 text-indigo-600",
    bar: "bg-indigo-600",
    actionBtn: "bg-indigo-600 text-white hover:bg-indigo-700",
  },
};

function ToastItem({ item, onDismiss }) {
  const [paused, setPaused] = useState(false);
  const timerRef = useRef(null);
  const startedAtRef = useRef(Date.now());
  const remainingRef = useRef(item.duration);

  useEffect(() => {
    if (item.leaving || item.duration <= 0) return undefined;
    if (paused) {
      if (timerRef.current) clearTimeout(timerRef.current);
      remainingRef.current = Math.max(0, remainingRef.current - (Date.now() - startedAtRef.current));
      return undefined;
    }
    startedAtRef.current = Date.now();
    timerRef.current = setTimeout(() => onDismiss(item.id), remainingRef.current);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [paused, item.id, item.leaving, item.duration, onDismiss]);

  const style = VARIANT_STYLES[item.type] || VARIANT_STYLES.info;
  const Icon = style.icon;

  return (
    <div
      role={item.type === "error" || item.type === "warning" ? "alert" : "status"}
      aria-live={item.type === "error" ? "assertive" : "polite"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`pointer-events-auto relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_14px_38px_-10px_rgba(15,23,42,0.18),0_4px_12px_-4px_rgba(15,23,42,0.06)] ${
        item.leaving ? "ib-toast-exit" : "ib-toast-enter"
      }`}
    >
      <div className="flex items-start gap-2.5 px-3.5 py-3 pr-2.5 sm:gap-3 sm:px-4 sm:py-3.5 sm:pr-3">
        <span
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${style.iconWrap}`}
        >
          <Icon size={17} strokeWidth={2.2} />
        </span>

        <div className="min-w-0 flex-1 pt-0.5">
          {item.title && (
            <p className="text-[13px] font-semibold leading-tight text-slate-900">
              {item.title}
            </p>
          )}
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
            {item.message}
          </p>
          {item.action?.label && (
            <button
              type="button"
              onClick={() => {
                item.action.onClick?.();
                onDismiss(item.id);
              }}
              className={`mt-2.5 inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${style.actionBtn}`}
            >
              {item.action.label}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onDismiss(item.id)}
          aria-label="Dismiss notification"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={15} />
        </button>
      </div>

      {item.duration > 0 && (
        <div className="h-[3px] w-full bg-slate-100">
          <div
            className={`h-full origin-left ${style.bar}`}
            style={{
              animationName: "ib-toast-progress",
              animationDuration: `${item.duration}ms`,
              animationTimingFunction: "linear",
              animationFillMode: "forwards",
              animationPlayState: paused ? "paused" : "running",
            }}
          />
        </div>
      )}
    </div>
  );
}

export default function ToastProvider() {
  const [items, setItems] = useState([]);

  const dismissToast = useCallback((id) => {
    setItems((prev) =>
      prev.map((t) => (t.id === id ? { ...t, leaving: true } : t)),
    );
    setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id));
    }, 220);
  }, []);

  useEffect(() => {
    function handleEvent(event) {
      if (event.kind === "add") {
        setItems((prev) => {
          const filtered = prev.filter(
            (t) => !(t.type === event.item.type && t.message === event.item.message && !t.leaving),
          );
          return [...filtered.slice(-2), event.item];
        });
      } else if (event.kind === "dismiss") {
        if (event.id) dismissToast(event.id);
      } else if (event.kind === "clear") {
        setItems([]);
      }
    }
    listeners.add(handleEvent);
    return () => listeners.delete(handleEvent);
  }, [dismissToast]);

  if (items.length === 0) return null;

  return (
    <div
      aria-label="Notifications"
      className="pointer-events-none fixed top-[max(0.75rem,env(safe-area-inset-top))] left-1/2 z-[200] flex w-[calc(100%-1.5rem)] max-w-[420px] -translate-x-1/2 flex-col gap-2 sm:top-6 sm:w-[calc(100%-2rem)] sm:gap-2.5"
    >
      {items.map((item) => (
        <ToastItem key={item.id} item={item} onDismiss={dismissToast} />
      ))}
    </div>
  );
}
