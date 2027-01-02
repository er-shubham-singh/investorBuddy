"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import ProjectCard from "@/components/projects/ProjectCard";
import { CardSkeletonGrid } from "@/components/ui/Loader";
import TiltIcon from "@/components/ui/TiltIcon";
import { API_URL } from "@/lib/config";

const PAGE_SIZE = 15;

export default function StartupsInfiniteGrid({
  initialProjects = [],
  initialPagination = null,
  query = {},
}) {
  const queryKey = useMemo(
    () =>
      JSON.stringify({
        search: query.search || "",
        industry: query.industry || "",
        stage: query.stage || "",
        lifecycleStage: query.lifecycleStage || "",
        originType: query.originType || "",
        sort: query.sort || "",
      }),
    [query.search, query.industry, query.stage, query.lifecycleStage, query.originType, query.sort],
  );

  const [projects, setProjects] = useState(initialProjects);
  const [page, setPage] = useState(Number(initialPagination?.page) || 1);
  const [total, setTotal] = useState(
    Number(initialPagination?.total ?? initialProjects.length),
  );
  const [totalPages, setTotalPages] = useState(
    Number(initialPagination?.pages) || (initialProjects.length >= PAGE_SIZE ? 2 : 1),
  );
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState("");
  const sentinelRef = useRef(null);
  const fetchingRef = useRef(false);

  // Sync cleanly whenever SSR query / filters change
  useEffect(() => {
    setProjects(initialProjects);
    setPage(Number(initialPagination?.page) || 1);
    setTotal(Number(initialPagination?.total ?? initialProjects.length));
    setTotalPages(
      Number(initialPagination?.pages) || (initialProjects.length >= PAGE_SIZE ? 2 : 1),
    );
    setLoadingMore(false);
    setLoadError("");
    fetchingRef.current = false;
  }, [queryKey, initialProjects, initialPagination]);

  const hasMore = page < totalPages && projects.length < total;

  const loadNextPage = useCallback(async () => {
    if (fetchingRef.current || !hasMore) return;
    fetchingRef.current = true;
    setLoadingMore(true);
    setLoadError("");

    const nextPage = page + 1;
    const params = new URLSearchParams();
    if (query.search) params.set("search", query.search);
    if (query.industry) params.set("industry", query.industry);
    if (query.stage) params.set("stage", query.stage);
    if (query.lifecycleStage) params.set("lifecycleStage", query.lifecycleStage);
    if (query.originType) params.set("originType", query.originType);
    if (query.sort) params.set("sort", query.sort);
    params.set("page", String(nextPage));
    params.set("limit", String(PAGE_SIZE));

    try {
      const res = await fetch(`${API_URL}/projects?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Unable to load more startups.");
      const payload = await res.json();
      const incoming = payload?.data?.projects || [];
      const pag = payload?.data?.pagination;

      setProjects((prev) => {
        const seen = new Set(prev.map((p) => String(p._id)));
        const unique = incoming.filter((p) => !seen.has(String(p._id)));
        return [...prev, ...unique];
      });
      setPage(Number(pag?.page) || nextPage);
      if (pag?.total !== undefined) setTotal(Number(pag.total));
      if (pag?.pages !== undefined) setTotalPages(Number(pag.pages));
    } catch (err) {
      setLoadError(err?.message || "Failed to load more startups.");
    } finally {
      setLoadingMore(false);
      fetchingRef.current = false;
    }
  }, [hasMore, page, query]);

  // Trigger infinite scroll when approaching the bottom
  useEffect(() => {
    if (!hasMore || loadingMore) return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadNextPage();
        }
      },
      { rootMargin: "320px 0px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, loadNextPage]);

  if (!projects.length) {
    return (
      <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-slate-50 py-16 text-center">
        <TiltIcon iconName="Search" className="mx-auto text-slate-400" />
        <p className="mt-3 font-semibold text-slate-900">No matching startups found</p>
        <p className="mt-2 text-sm text-slate-500">
          Try clearing a filter or register a new startup on Investor Ally.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <Link
            href="/startups"
            className="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
          >
            Reset filters
          </Link>
          <Link
            href="/submit-startup"
            className="rounded-full bg-slate-950 px-4 py-2 text-xs font-semibold text-white"
          >
            Register Startup
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-5 sm:mt-7">
      <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
        <span>
          Showing <strong className="font-semibold text-slate-900">{projects.length}</strong> of{" "}
          <strong className="font-semibold text-slate-900">{total}</strong> verified startups
        </span>
      </div>

      <div className="grid w-full grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
        {projects.map((project) => (
          <ProjectCard key={project._id} project={project} />
        ))}
      </div>

      {/* Skeleton cards displayed when loading next batch at bottom */}
      {loadingMore && (
        <div className="mt-5 sm:mt-6" aria-live="polite" aria-label="Loading more startups">
          <CardSkeletonGrid count={3} />
        </div>
      )}

      {/* Error retry */}
      {loadError && !loadingMore && (
        <div className="mt-6 flex flex-col items-center gap-2 text-center">
          <p className="text-xs font-medium text-red-600">{loadError}</p>
          <button
            type="button"
            onClick={loadNextPage}
            className="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:border-emerald-400"
          >
            Try Again
          </button>
        </div>
      )}

      {/* IntersectionObserver sentinel + manual fallback */}
      {hasMore && !loadingMore && !loadError && (
        <div ref={sentinelRef} className="mt-8 flex flex-col items-center justify-center py-4">
          <button
            type="button"
            onClick={loadNextPage}
            className="inline-flex h-10 items-center justify-center rounded-full border border-slate-200 bg-white px-6 text-xs font-semibold text-[#0a2e24] shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50"
          >
            Load More Startups ({Math.max(0, total - projects.length)} remaining)
          </button>
        </div>
      )}

      {!hasMore && total > 0 && (
        <div className="mt-8 flex justify-center">
          <span className="rounded-full border border-slate-200 bg-slate-50 px-4 py-1.5 text-[11px] font-medium text-slate-500">
            You&apos;ve viewed all {total} verified startups
          </span>
        </div>
      )}
    </div>
  );
}
