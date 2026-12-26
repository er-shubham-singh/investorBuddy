"use client";

export function Spinner({ size = "md", tone = "indigo", className = "" }) {
  const sizeClass =
    size === "xs"
      ? "h-3.5 w-3.5 border-2"
      : size === "sm"
        ? "h-4 w-4 border-2"
        : size === "lg"
          ? "h-10 w-10 border-[3px]"
          : size === "xl"
            ? "h-12 w-12 border-[3px]"
            : "h-6 w-6 border-[2.5px]";

  const toneClass =
    tone === "white"
      ? "border-white/30 border-t-white"
      : tone === "emerald"
        ? "border-emerald-200 border-t-emerald-600"
        : tone === "slate"
          ? "border-slate-300 border-t-slate-900"
          : "border-indigo-200 border-t-indigo-600";

  return (
    <span
      role="status"
      aria-label="Loading"
      className={`inline-block shrink-0 animate-spin rounded-full ${sizeClass} ${toneClass} ${className}`}
    />
  );
}

export function ButtonLoader({ label = "Loading...", tone = "white", size = "sm" }) {
  return (
    <span className="inline-flex items-center justify-center gap-2">
      <Spinner size={size} tone={tone} />
      <span>{label}</span>
    </span>
  );
}

export function PageLoader({ title = "Loading Investor Ally", subtitle = "Please wait a moment...", fullScreen = true }) {
  return (
    <div
      className={`flex flex-col items-center justify-center px-5 py-12 ${
        fullScreen ? "min-h-[75vh] w-full bg-slate-50/70" : "min-h-[260px] w-full"
      }`}
    >
      <div className="vuronix-surface flex w-full max-w-sm flex-col items-center rounded-3xl border border-slate-200/80 bg-white/95 px-8 py-9 text-center shadow-xl shadow-emerald-950/5 backdrop-blur-md">
        <div className="relative flex h-20 w-20 items-center justify-center">
          <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500/15" />
          <span className="absolute inset-1 animate-spin rounded-full border-[3px] border-[#dce4c9] border-t-[#0a2e24] border-r-[#1d6f42]" />
          <span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-white p-1.5 shadow">
            <img
              src="/IAIcon.png"
              alt="Investor Ally"
              className="h-full w-full object-contain"
            />
          </span>
        </div>
        <p className="mt-5 text-base font-semibold text-slate-950">{title}</p>
        <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
        <div className="mt-4 flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#0a2e24] [animation-delay:0ms]" />
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#1d6f42] [animation-delay:150ms]" />
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#6d8a64] [animation-delay:300ms]" />
        </div>
      </div>
    </div>
  );
}

export function OverlayLoader({ title = "Saving changes...", subtitle = "Updating your project securely" }) {
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
      <div className="vuronix-surface flex w-full max-w-xs flex-col items-center rounded-3xl border border-slate-200 bg-white px-7 py-7 text-center shadow-2xl">
        <div className="relative flex h-16 w-16 items-center justify-center">
          <span className="absolute inset-0 animate-spin rounded-full border-[3px] border-[#dce4c9] border-t-[#0a2e24]" />
          <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-white p-1.5 shadow-sm">
            <img src="/IAIcon.png" alt="Investor Ally" className="h-full w-full object-contain" />
          </span>
        </div>
        <p className="mt-4 text-sm font-semibold text-slate-950">{title}</p>
        <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
      </div>
    </div>
  );
}

export function CardSkeletonGrid({ count = 6 }) {
  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="h-48 w-full rounded-none bg-slate-200/80" />
          <div className="mt-4 space-y-2.5 px-5">
            <div className="flex items-center justify-between gap-3">
              <div className="h-5 w-2/3 rounded-lg bg-slate-200/80" />
              <div className="h-5 w-16 rounded-full bg-emerald-100/80" />
            </div>
            <div className="h-3.5 w-1/2 rounded bg-slate-100" />
            <div className="h-3.5 w-full rounded bg-slate-100" />
            <div className="h-3.5 w-5/6 rounded bg-slate-100" />
            <div className="mt-3 h-10 w-full rounded-2xl bg-indigo-50/80" />
            <div className="h-12 w-full rounded-2xl bg-slate-100/90" />
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 px-2 pt-3.5">
            <div className="h-4 w-20 rounded bg-slate-100" />
            <div className="h-8 w-24 rounded-full bg-slate-200/80" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5, cols = 5 }) {
  return (
    <div className="animate-pulse divide-y divide-slate-100 p-4">
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div key={rIdx} className="grid gap-4 py-3.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: cols }).map((__, cIdx) => (
            <div key={cIdx} className="h-4 rounded-lg bg-slate-200/75" />
          ))}
        </div>
      ))}
    </div>
  );
}
