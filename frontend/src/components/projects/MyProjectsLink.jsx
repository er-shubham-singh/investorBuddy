"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import TiltIcon from "@/components/ui/TiltIcon";
import { API_URL } from "@/lib/config";

export default function MyProjectsLink({ className = "", variant = "pill" }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let active = true;
    fetch(`${API_URL}/projects/mine`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active) return;
        const projects = payload?.data?.projects || [];
        setCount(projects.length);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (count <= 0) return null;

  if (variant === "hero") {
    return (
      <Link
        href="/my-projects"
        className={`vuronix-surface inline-flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full border border-emerald-300 bg-emerald-50/90 px-5 text-xs font-semibold text-emerald-800 shadow-sm transition hover:-translate-y-0.5 hover:bg-emerald-100 sm:h-12 sm:w-auto sm:text-sm ${className}`}
      >
        <TiltIcon iconName="FolderKanban" size={15} className="text-emerald-700" />
        <span>My Projects</span>
        <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
          {count}
        </span>
      </Link>
    );
  }

  return (
    <Link
      href="/my-projects"
      className={`inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-emerald-300 bg-emerald-50 px-5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 sm:w-auto ${className}`}
    >
      <TiltIcon iconName="FolderKanban" size={16} />
      <span>My Projects ({count})</span>
    </Link>
  );
}
