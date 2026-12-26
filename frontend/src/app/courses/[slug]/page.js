"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Download,
  FileText,
  Globe2,
  Lock,
  PlayCircle,
  Star,
  Users,
} from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";
import { formatDurationMinutes, parseVideoSource } from "@/lib/videoEmbed";

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CourseDetailPage() {
  const { slug } = useParams();
  const [loading, setLoading] = useState(true);
  const [course, setCourse] = useState(null);
  const [completedIds, setCompletedIds] = useState([]);
  const [openSections, setOpenSections] = useState({});
  const [activeLessonId, setActiveLessonId] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [buying, setBuying] = useState(false);
  const [togglingId, setTogglingId] = useState("");

  async function loadCourse() {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/courses/${encodeURIComponent(slug)}`, {
        credentials: "include",
      });
      if (!res.ok) {
        setCourse(null);
        return;
      }
      const data = (await res.json())?.data || {};
      const c = data.course;
      setCourse(c);
      setCompletedIds(data.enrollment?.completedLessonIds || []);

      // Expand all sections by default
      const expanded = {};
      (c?.sections || []).forEach((s, i) => {
        expanded[s._id || i] = true;
      });
      setOpenSections(expanded);

      // Select first playable lesson automatically
      const flat = (c?.sections || []).flatMap((s) => s.lessons || []);
      const firstPlayable = flat.find((l) => !l.isLocked && l.videoUrl);
      if (firstPlayable) setActiveLessonId(String(firstPlayable._id));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (slug) loadCourse();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const flatLessons = useMemo(() => {
    if (!course) return [];
    return (course.sections || []).flatMap((sec) =>
      (sec.lessons || []).map((les) => ({ ...les, sectionTitle: sec.title })),
    );
  }, [course]);

  const activeLesson = useMemo(
    () => flatLessons.find((l) => String(l._id) === String(activeLessonId)) || null,
    [flatLessons, activeLessonId],
  );
  const activeIndex = flatLessons.findIndex((l) => String(l._id) === String(activeLessonId));
  const video = parseVideoSource(activeLesson?.videoUrl);

  const progressPct = useMemo(() => {
    if (!flatLessons.length) return 0;
    return Math.min(100, Math.round((completedIds.length / flatLessons.length) * 100));
  }, [flatLessons.length, completedIds.length]);

  async function handleEnroll() {
    if (!course) return;
    setBuying(true);
    try {
      const orderRes = await fetch(`${API_URL}/courses/${course._id}/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ couponCode: couponCode.trim() }),
      });
      const orderPayload = await orderRes.json();
      if (orderRes.status === 401) {
        toast.info("Please log in to enroll and unlock all video lectures.");
        window.location.href = `/login?next=${encodeURIComponent(`/courses/${course.slug}`)}`;
        return;
      }
      if (!orderRes.ok) throw new Error(orderPayload.message || "Unable to start enrollment.");

      if (orderPayload.data?.freeUnlock) {
        toast.success(orderPayload.message || "Course unlocked!");
        await loadCourse();
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) throw new Error("Could not load Razorpay checkout.");

      const d = orderPayload.data;
      const rzp = new window.Razorpay({
        key: d.keyId,
        amount: d.amountPaise,
        currency: d.currency || "INR",
        name: "Investor Ally Academy",
        description: course.title,
        order_id: d.orderId,
        prefill: d.prefill,
        theme: { color: "#0a2e24" },
        handler: async (response) => {
          try {
            const vRes = await fetch(`${API_URL}/courses/${course._id}/verify-payment`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify({ ...response, couponCode: d.couponCode || "" }),
            });
            const vPayload = await vRes.json();
            if (!vRes.ok) throw new Error(vPayload.message || "Payment verification failed.");
            toast.success(vPayload.message || "All course videos unlocked!");
            await loadCourse();
          } catch (err) {
            toast.error(err.message);
          }
        },
      });
      rzp.on("payment.failed", (resp) => {
        toast.error(resp?.error?.description || "Payment was cancelled.");
      });
      rzp.open();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBuying(false);
    }
  }

  async function toggleComplete(lessonId) {
    if (!course?.isEnrolled) return;
    setTogglingId(lessonId);
    try {
      const res = await fetch(`${API_URL}/courses/${course._id}/progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ lessonId }),
      });
      if (res.ok) {
        const data = (await res.json())?.data;
        if (Array.isArray(data?.completedLessonIds)) setCompletedIds(data.completedLessonIds);
      }
    } finally {
      setTogglingId("");
    }
  }

  function handleSelectLesson(lesson) {
    if (lesson.isLocked) {
      toast.info("Enroll in this course to unlock this video lecture.");
      return;
    }
    setActiveLessonId(String(lesson._id));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#fafafa]">
        <PublicNav />
        <PageLoader title="Loading Course" subtitle="Fetching curriculum & video player..." fullScreen={false} />
        <PublicFooter />
      </main>
    );
  }

  if (!course) {
    return (
      <main className="min-h-screen bg-[#fafafa]">
        <PublicNav />
        <div className="mx-auto max-w-xl px-4 py-24 text-center">
          <h1 className="text-2xl font-bold text-slate-950">Course not found</h1>
          <Link href="/courses" className="vuronix-gradient-btn mt-5 inline-flex h-10 items-center rounded-xl px-5 text-xs font-semibold text-white">
            Browse All Courses
          </Link>
        </div>
        <PublicFooter />
      </main>
    );
  }

  const price = Number(course.priceInr || 0);
  const mrp = Number(course.originalPriceInr || 0);
  const discount = mrp > price && price > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0;

  return (
    <main className="min-h-screen bg-[#fafafa]">
      <PublicNav />

      {/* Udemy-style Dark Theater Header + Embedded Video Player */}
      <section className="bg-[#0f1715] text-white">
        <div className="mx-auto max-w-[1380px] px-4 py-6 sm:px-6 sm:py-8">
          <Link href="/courses" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#dce4c9] hover:text-white">
            <ArrowLeft size={14} /> Back to Courses
          </Link>

          <div className="mt-4 grid gap-7 lg:grid-cols-[1fr_360px]">
            {/* Left: Video Player (if active lesson selected) + Course Info */}
            <div className="min-w-0">
              {activeLesson && !activeLesson.isLocked && video.type !== "none" ? (
                <div className="overflow-hidden border border-white/10 bg-black">
                  <div className="relative aspect-video w-full bg-black">
                    {video.type === "video" ? (
                      <video
                        key={video.src}
                        src={video.src}
                        controls
                        controlsList="nodownload"
                        playsInline
                        className="h-full w-full"
                      />
                    ) : (
                      <iframe
                        key={video.src}
                        src={video.src}
                        title={activeLesson.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                        allowFullScreen
                        className="h-full w-full border-0"
                      />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#14201c] px-4 py-3 text-xs">
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wider text-[#dce4c9]">{activeLesson.sectionTitle}</p>
                      <p className="truncate text-sm font-bold text-white">{activeLesson.title}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {course.isEnrolled && (
                        <button
                          type="button"
                          disabled={togglingId === String(activeLesson._id)}
                          onClick={() => toggleComplete(String(activeLesson._id))}
                          className={`inline-flex h-8 items-center gap-1 rounded-lg px-3 text-[11px] font-semibold transition ${
                            completedIds.includes(String(activeLesson._id))
                              ? "bg-emerald-600 text-white"
                              : "border border-white/25 bg-white/10 text-white hover:bg-white/20"
                          }`}
                        >
                          <Check size={12} />
                          {completedIds.includes(String(activeLesson._id)) ? "Completed" : "Mark Complete"}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={activeIndex <= 0}
                        onClick={() => activeIndex > 0 && handleSelectLesson(flatLessons[activeIndex - 1])}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 text-white disabled:opacity-35"
                        aria-label="Previous lesson"
                      >
                        <ChevronLeft size={14} />
                      </button>
                      <button
                        type="button"
                        disabled={activeIndex < 0 || activeIndex >= flatLessons.length - 1}
                        onClick={() =>
                          activeIndex >= 0 &&
                          activeIndex < flatLessons.length - 1 &&
                          handleSelectLesson(flatLessons[activeIndex + 1])
                        }
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 text-white disabled:opacity-35"
                        aria-label="Next lesson"
                      >
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="relative aspect-video w-full overflow-hidden border border-white/10 bg-[#0a2e24]">
                  {course.thumbnail ? (
                    <img src={course.thumbnail} alt={course.title} className="h-full w-full rounded-none object-cover opacity-85" />
                  ) : null}
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/50 p-4 text-center">
                    <PlayCircle size={56} className="text-[#dce4c9]" />
                    <p className="mt-2 text-sm font-semibold text-white">
                      {course.isEnrolled ? "Select a lecture below to start watching" : "Enroll to unlock all video lectures"}
                    </p>
                  </div>
                </div>
              )}

              <div className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#dce4c9]">
                  {course.category} · {course.level}
                </p>
                <h1 className="mt-1.5 text-2xl font-bold leading-tight sm:text-3xl">{course.title}</h1>
                {course.subtitle && <p className="mt-2 text-sm text-white/80">{course.subtitle}</p>}

                <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-white/80">
                  <span className="inline-flex items-center gap-1 font-bold text-amber-400">
                    {Number(course.rating || 4.8).toFixed(1)} <Star size={12} fill="currentColor" />
                    <span className="font-normal text-white/70">({Number(course.ratingCount || 0).toLocaleString("en-IN")})</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users size={13} /> {Number(course.studentsCount || 0).toLocaleString("en-IN")} learners
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock size={13} /> {formatDurationMinutes(course.stats?.totalMinutes || 0)} total
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Globe2 size={13} /> {course.language}
                  </span>
                </div>
                <p className="mt-2 text-xs text-white/75">
                  Created by <strong className="text-white">{course.instructorName}</strong>
                  {course.instructorTitle ? ` — ${course.instructorTitle}` : ""}
                </p>
              </div>
            </div>

            {/* Right: Udemy-style Sticky Enroll / Syllabus Card */}
            <aside className="h-fit overflow-hidden border border-slate-200 bg-white text-slate-900 shadow-2xl">
              {course.thumbnail && (
                <img src={course.thumbnail} alt={course.title} className="hidden aspect-video w-full rounded-none object-cover lg:block" />
              )}
              <div className="p-5">
                {course.isEnrolled ? (
                  <div className="space-y-3">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                      <CheckCircle2 size={14} /> Enrolled · Full Video Access
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                        <span>Your Progress</span>
                        <span className="tabular-nums">{progressPct}%</span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                        <div className="h-full bg-[#1d6f42] transition-all" style={{ width: `${progressPct}%` }} />
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {completedIds.length} of {flatLessons.length} lectures completed
                      </p>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-extrabold text-slate-950 tabular-nums">
                        {price === 0 ? "Free" : `₹${price.toLocaleString("en-IN")}`}
                      </span>
                      {mrp > price && price > 0 && (
                        <>
                          <span className="text-sm text-slate-400 line-through tabular-nums">
                            ₹{mrp.toLocaleString("en-IN")}
                          </span>
                          <span className="text-xs font-bold text-emerald-700">{discount}% off</span>
                        </>
                      )}
                    </div>

                    {price > 0 && (
                      <input
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                        placeholder="Coupon code (optional)"
                        className="mt-3 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs uppercase outline-none focus:border-[#1d5744]"
                      />
                    )}

                    <button
                      type="button"
                      disabled={buying}
                      onClick={handleEnroll}
                      className="vuronix-gradient-btn mt-3 flex h-11 w-full items-center justify-center rounded-lg text-sm font-bold text-white"
                    >
                      {buying ? <ButtonLoader label="Processing..." /> : price === 0 ? "Enroll for Free" : "Buy Now & Unlock Videos"}
                    </button>
                  </div>
                )}

                {/* Open full Udemy-style Learning Workspace */}
                <Link
                  href={`/courses/${course.slug}/learn`}
                  className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#0a2e24] bg-[#0a2e24] text-xs font-bold text-[#dce4c9] transition hover:bg-[#124034]"
                >
                  <PlayCircle size={14} /> {course.isEnrolled ? "Open Learning Player" : "Preview Course Player"}
                </Link>

                {/* FREE Syllabus PDF Download — ALWAYS available */}
                {course.syllabusPdfUrl && (
                  <a
                    href={`${API_URL}/courses/${course._id}/syllabus`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2.5 flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#0a2e24] bg-[#f4f7f1] text-xs font-bold text-[#0a2e24] transition hover:bg-[#dce4c9]"
                  >
                    <Download size={14} /> Download Free Syllabus (PDF)
                  </a>
                )}

                <ul className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                  <li className="flex items-center gap-2">
                    <PlayCircle size={14} className="text-[#1d5744]" /> {course.stats?.lessonsCount || 0} video lectures ({formatDurationMinutes(course.stats?.totalMinutes || 0)})
                  </li>
                  <li className="flex items-center gap-2">
                    <FileText size={14} className="text-[#1d5744]" /> Free downloadable PDF syllabus
                  </li>
                  <li className="flex items-center gap-2">
                    <Lock size={14} className="text-[#1d5744]" /> Full lifetime access after payment
                  </li>
                </ul>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* Course Details + Accordion Curriculum */}
      <section className="mx-auto max-w-[1380px] px-4 py-8 sm:px-6">
        <div className="max-w-4xl space-y-8">
          {course.whatYouWillLearn?.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="text-lg font-bold text-slate-950">What you&apos;ll learn</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {course.whatYouWillLearn.map((item) => (
                  <p key={item} className="flex items-start gap-2 text-sm text-slate-700">
                    <Check size={16} className="mt-0.5 shrink-0 text-[#1d6f42]" />
                    <span>{item}</span>
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Curriculum Accordion */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-950">Course Content</h2>
              <p className="text-xs text-slate-500">
                {course.sections?.length || 0} sections · {course.stats?.lessonsCount || 0} lectures ·{" "}
                {formatDurationMinutes(course.stats?.totalMinutes || 0)} total length
              </p>
            </div>

            <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {(course.sections || []).map((section, idx) => {
                const secKey = section._id || idx;
                const isOpen = Boolean(openSections[secKey]);
                const secMins = (section.lessons || []).reduce((acc, l) => acc + Number(l.durationMinutes || 0), 0);

                return (
                  <div key={secKey} className={idx > 0 ? "border-t border-slate-200" : ""}>
                    <button
                      type="button"
                      onClick={() => setOpenSections((p) => ({ ...p, [secKey]: !p[secKey] }))}
                      className="flex w-full items-center justify-between gap-3 bg-slate-50 px-5 py-3.5 text-left hover:bg-slate-100"
                    >
                      <span className="flex items-center gap-2 text-sm font-bold text-slate-950">
                        {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                        {section.title}
                      </span>
                      <span className="shrink-0 text-xs text-slate-500">
                        {section.lessons?.length || 0} lectures · {formatDurationMinutes(secMins)}
                      </span>
                    </button>

                    {isOpen && (
                      <div className="divide-y divide-slate-100">
                        {(section.lessons || []).map((les) => {
                          const isCurrent = String(les._id) === String(activeLessonId);
                          const isDone = completedIds.includes(String(les._id));

                          return (
                            <div
                              key={les._id}
                              onClick={() => handleSelectLesson(les)}
                              className={`flex cursor-pointer items-center justify-between gap-3 px-5 py-3 text-xs transition ${
                                isCurrent ? "bg-emerald-50 text-[#0a2e24]" : "hover:bg-slate-50"
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                {les.isLocked ? (
                                  <Lock size={14} className="shrink-0 text-slate-400" />
                                ) : isDone ? (
                                  <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
                                ) : (
                                  <PlayCircle size={14} className="shrink-0 text-[#1d5744]" />
                                )}
                                <span className={`truncate font-medium ${les.isLocked ? "text-slate-500" : "text-slate-900"}`}>
                                  {les.title}
                                </span>
                              </div>

                              <div className="flex shrink-0 items-center gap-3">
                                {!course.isEnrolled && les.isPreview && (
                                  <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                    Preview
                                  </span>
                                )}
                                <span className="text-slate-400 tabular-nums">
                                  {formatDurationMinutes(les.durationMinutes || 0)}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {course.description && (
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="text-lg font-bold text-slate-950">Description</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">{course.description}</p>
            </div>
          )}

          {course.requirements?.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="text-lg font-bold text-slate-950">Requirements</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
                {course.requirements.map((req) => (
                  <li key={req}>{req}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      <PublicFooter />
    </main>
  );
}
