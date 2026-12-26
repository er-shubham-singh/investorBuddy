"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Clock,
  Download,
  PlayCircle,
  Search,
  Star,
  Users,
  CheckCircle2,
} from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import FilterDrawer, { FilterTriggerButton } from "@/components/ui/FilterDrawer";
import { PageLoader } from "@/components/ui/Loader";
import { API_URL } from "@/lib/config";
import { formatDurationMinutes } from "@/lib/videoEmbed";

const LEVELS = ["All", "Beginner", "Intermediate", "Advanced", "All Levels"];

export default function CoursesPage() {
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState([]);
  const [categories, setCategories] = useState(["All"]);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("All");
  const [level, setLevel] = useState("All");
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftCategory, setDraftCategory] = useState("All");
  const [draftLevel, setDraftLevel] = useState("All");

  const activeFilters = [
    category !== "All" && { key: "category", label: category },
    level !== "All" && { key: "level", label: level },
  ].filter(Boolean);

  function openFilters() {
    setDraftCategory(category);
    setDraftLevel(level);
    setFilterOpen(true);
  }

  function applyFilters() {
    setCategory(draftCategory);
    setLevel(draftLevel);
    setFilterOpen(false);
    loadCourses(q, draftCategory, draftLevel);
  }

  function resetFilters() {
    setDraftCategory("All");
    setDraftLevel("All");
    setCategory("All");
    setLevel("All");
    setFilterOpen(false);
    loadCourses(q, "All", "All");
  }

  async function loadCourses(searchVal = q, catVal = category, lvlVal = level) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchVal.trim()) params.set("q", searchVal.trim());
      if (catVal && catVal !== "All") params.set("category", catVal);
      if (lvlVal && lvlVal !== "All") params.set("level", lvlVal);
      const res = await fetch(`${API_URL}/courses?${params.toString()}`, {
        credentials: "include",
      });
      if (res.ok) {
        const data = (await res.json())?.data || {};
        setCourses(data.courses || []);
        if (Array.isArray(data.categories) && data.categories.length) {
          setCategories(data.categories);
        }
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCourses("", "All", "All");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSearch(e) {
    e.preventDefault();
    loadCourses(q, category, level);
  }

  return (
    <main className="min-h-screen bg-[#fafafa]">
      <PublicNav />

      {/* Udemy-style Learning Hero */}
      <section className="ia-console-hero border-b border-slate-200 bg-[#0a2e24] text-white">
        <div className="mx-auto max-w-[1380px] px-4 py-10 sm:px-6 sm:py-12">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#dce4c9]">
                <BookOpen size={14} /> Investor Ally Academy
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
                Master fundraising, finance &amp; startup growth
              </h1>
              <p className="mt-2 text-sm text-white/80">
                Download any course syllabus PDF for free before enrolling. Unlock full HD video lectures, structured sections, and lifetime access upon enrollment.
              </p>
            </div>

            <form onSubmit={handleSearch} className="flex w-full max-w-md items-center gap-2">
              <div className="relative flex-1">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search courses, instructors, topics..."
                  className="h-11 w-full rounded-xl border border-white/20 bg-white pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-[#dce4c9]"
                />
              </div>
              <button
                type="submit"
                className="h-11 shrink-0 rounded-xl bg-[#dce4c9] px-5 text-xs font-bold text-[#0a2e24] transition hover:bg-white"
              >
                Search
              </button>
            </form>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1380px] px-4 py-8 sm:px-6">
        {/* Compact Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">
              {loading ? "Loading courses..." : `${courses.length} course${courses.length === 1 ? "" : "s"}`}
            </span>
            {activeFilters.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => {
                  const nextCat = f.key === "category" ? "All" : category;
                  const nextLvl = f.key === "level" ? "All" : level;
                  setCategory(nextCat);
                  setLevel(nextLvl);
                  loadCourses(q, nextCat, nextLvl);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#1d5744]/30 bg-[#eef3e8] px-3 py-1 text-xs font-semibold text-[#0a2e24]"
              >
                <span>{f.label}</span>
                <span className="opacity-70">×</span>
              </button>
            ))}
            {activeFilters.length > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-slate-500 hover:text-[#0a2e24]"
              >
                Clear all
              </button>
            )}
          </div>

          <FilterTriggerButton count={activeFilters.length} onClick={openFilters} />
        </div>

        <FilterDrawer
          open={filterOpen}
          onClose={() => setFilterOpen(false)}
          title="Filter Courses"
          subtitle="Narrow by topic & skill level"
          onReset={resetFilters}
          onApply={applyFilters}
          resetLabel="Reset All"
        >
          <div>
            <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Category
            </p>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setDraftCategory(cat)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    draftCategory === cat
                      ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#1d5744]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Skill Level
            </p>
            <div className="flex flex-wrap gap-2">
              {LEVELS.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setDraftLevel(l)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    draftLevel === l
                      ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#1d5744]"
                  }`}
                >
                  {l === "All" ? "All Levels" : l}
                </button>
              ))}
            </div>
          </div>
        </FilterDrawer>

        {/* Course Grid — Full-width Square-Corner Thumbnails */}
        <div className="mt-7">
          {loading ? (
            <PageLoader title="Loading Courses" subtitle="Fetching published courses & syllabi..." fullScreen={false} />
          ) : courses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <BookOpen size={30} className="mx-auto text-slate-400" />
              <p className="mt-3 text-sm font-semibold text-slate-800">No courses published yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Check back soon — new courses &amp; downloadable PDF syllabi are added by our team.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {courses.map((course) => {
                const mrp = Number(course.originalPriceInr || 0);
                const price = Number(course.priceInr || 0);
                const discount = mrp > price && price >= 0 ? Math.round(((mrp - price) / mrp) * 100) : 0;

                return (
                  <article
                    key={course._id}
                    className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-[#1d5744] hover:shadow-lg"
                  >
                    {/* Full-bleed square-corner 16:9 thumbnail */}
                    <Link href={`/courses/${course.slug}`} className="relative block aspect-video w-full overflow-hidden rounded-none bg-slate-900">
                      {course.thumbnail ? (
                        <img
                          src={course.thumbnail}
                          alt={course.title}
                          className="h-full w-full rounded-none object-cover transition duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0a2e24] via-[#124034] to-slate-900 text-[#dce4c9]">
                          <PlayCircle size={44} />
                        </div>
                      )}
                      {course.isEnrolled && (
                        <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                          <CheckCircle2 size={11} /> Enrolled
                        </span>
                      )}
                      {course.stats?.previewCount > 0 && !course.isEnrolled && (
                        <span className="absolute bottom-2.5 right-2.5 rounded bg-slate-950/85 px-2 py-0.5 text-[10px] font-semibold text-white">
                          {course.stats.previewCount} Free Preview
                        </span>
                      )}
                    </Link>

                    {/* Body */}
                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wide text-[#1d5744]">
                        <span>{course.category}</span>
                        <span className="text-slate-400">{course.level}</span>
                      </div>

                      <Link href={`/courses/${course.slug}`}>
                        <h2 className="mt-1.5 line-clamp-2 text-[15px] font-bold leading-snug text-slate-950 group-hover:text-[#0a2e24]">
                          {course.title}
                        </h2>
                      </Link>
                      <p className="mt-1 truncate text-xs text-slate-500">{course.instructorName}</p>

                      {/* Rating */}
                      <div className="mt-2 flex items-center gap-1.5 text-xs">
                        <span className="font-bold text-amber-700">{Number(course.rating || 4.8).toFixed(1)}</span>
                        <span className="flex items-center text-amber-500">
                          <Star size={12} fill="currentColor" />
                          <Star size={12} fill="currentColor" />
                          <Star size={12} fill="currentColor" />
                          <Star size={12} fill="currentColor" />
                          <Star size={12} fill="currentColor" />
                        </span>
                        <span className="text-[11px] text-slate-400">
                          ({Number(course.ratingCount || 0).toLocaleString("en-IN")})
                        </span>
                      </div>

                      {/* Meta */}
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock size={12} /> {formatDurationMinutes(course.stats?.totalMinutes || 0)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <PlayCircle size={12} /> {course.stats?.lessonsCount || 0} lessons
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users size={12} /> {Number(course.studentsCount || 0).toLocaleString("en-IN")}
                        </span>
                      </div>

                      {/* Price */}
                      <div className="mt-3 flex items-baseline gap-2 border-t border-slate-100 pt-3">
                        <span className="text-lg font-extrabold text-slate-950 tabular-nums">
                          {price === 0 ? "Free" : `₹${price.toLocaleString("en-IN")}`}
                        </span>
                        {mrp > price && price > 0 && (
                          <>
                            <span className="text-xs text-slate-400 line-through tabular-nums">
                              ₹{mrp.toLocaleString("en-IN")}
                            </span>
                            <span className="text-[11px] font-bold text-emerald-700">{discount}% off</span>
                          </>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="mt-3 flex items-center gap-2">
                        <Link
                          href={`/courses/${course.slug}`}
                          className="vuronix-gradient-btn inline-flex h-9 flex-1 items-center justify-center rounded-lg text-xs font-semibold text-white"
                        >
                          {course.isEnrolled ? "Start Learning" : "View Course"}
                        </Link>
                        {course.syllabusPdfUrl && (
                          <a
                            href={`${API_URL}/courses/${course._id}/syllabus`}
                            target="_blank"
                            rel="noreferrer"
                            title="Download free syllabus PDF"
                            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-semibold text-slate-700 transition hover:border-[#1d5744] hover:text-[#0a2e24]"
                          >
                            <Download size={13} /> PDF
                          </a>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <PublicFooter />
    </main>
  );
}
