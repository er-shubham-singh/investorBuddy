"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Award,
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
  Megaphone,
  MessageSquare,
  NotebookPen,
  PanelRightClose,
  PanelRightOpen,
  PlayCircle,
  Search,
  Send,
  Share2,
  Star,
  Trash2,
  Trophy,
  Users,
  X,
} from "lucide-react";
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

function ProgressRing({ percent = 0, size = 30 }) {
  const stroke = 3;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (Math.min(100, Math.max(0, percent)) / 100) * circ;
  return (
    <svg width={size} height={size} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgba(220,228,201,0.28)" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="#dce4c9"
        strokeWidth={stroke}
        strokeDasharray={circ}
        strokeDashoffset={offset}
        strokeLinecap="round"
      />
    </svg>
  );
}

const TABS = [
  { id: "search", label: "Search", icon: Search },
  { id: "overview", label: "Overview", icon: FileText },
  { id: "qa", label: "Q&A", icon: MessageSquare },
  { id: "notes", label: "Notes", icon: NotebookPen },
  { id: "announcements", label: "Announcements", icon: Megaphone },
  { id: "reviews", label: "Reviews", icon: Star },
  { id: "tools", label: "Learning tools", icon: Award },
];

export default function CourseLearnPlayerPage() {
  const { slug } = useParams();

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [course, setCourse] = useState(null);
  const [completedIds, setCompletedIds] = useState([]);
  const [activeLessonId, setActiveLessonId] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [openSections, setOpenSections] = useState({});
  const [courseSearch, setCourseSearch] = useState("");
  const [buying, setBuying] = useState(false);
  const [progressPopover, setProgressPopover] = useState(false);

  // Q&A state
  const [questions, setQuestions] = useState([]);
  const [qaScope, setQaScope] = useState("all"); // all | current
  const [qaTitle, setQaTitle] = useState("");
  const [qaBody, setQaBody] = useState("");
  const [replyDrafts, setReplyDrafts] = useState({});
  const [postingQa, setPostingQa] = useState(false);

  // Notes state
  const [notes, setNotes] = useState([]);
  const [notesScope, setNotesScope] = useState("current"); // current | all
  const [noteBody, setNoteBody] = useState("");
  const [noteTimestamp, setNoteTimestamp] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  // Reviews state
  const [reviewData, setReviewData] = useState({ reviews: [], breakdown: {}, average: 0, total: 0 });
  const [myRating, setMyRating] = useState(5);
  const [myComment, setMyComment] = useState("");
  const [savingReview, setSavingReview] = useState(false);

  // Admin announcement form
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [postingAnn, setPostingAnn] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const [meRes, cRes] = await Promise.all([
        fetch(`${API_URL}/auth/me`, { credentials: "include" }),
        fetch(`${API_URL}/courses/${encodeURIComponent(slug)}`, { credentials: "include" }),
      ]);
      const activeUser = meRes.ok ? (await meRes.json())?.data?.user || null : null;
      setUser(activeUser);

      if (!cRes.ok) {
        setCourse(null);
        return;
      }
      const data = (await cRes.json())?.data || {};
      const c = data.course;
      setCourse(c);
      setCompletedIds(data.enrollment?.completedLessonIds || []);

      const expanded = {};
      (c?.sections || []).forEach((s, i) => {
        expanded[s._id || i] = true;
      });
      setOpenSections(expanded);

      const flat = (c?.sections || []).flatMap((s) => s.lessons || []);
      const firstPlayable = flat.find((l) => !l.isLocked) || flat[0];
      if (firstPlayable) setActiveLessonId(String(firstPlayable._id));

      // Load Q&A, Reviews, Notes
      if (c?._id) {
        const [qRes, rRes, nRes] = await Promise.all([
          fetch(`${API_URL}/courses/${c._id}/questions`),
          fetch(`${API_URL}/courses/${c._id}/reviews`),
          activeUser ? fetch(`${API_URL}/courses/${c._id}/notes`, { credentials: "include" }) : Promise.resolve(null),
        ]);
        if (qRes.ok) setQuestions((await qRes.json())?.data?.questions || []);
        if (rRes.ok) setReviewData((await rRes.json())?.data || { reviews: [], breakdown: {}, average: 0, total: 0 });
        if (nRes && nRes.ok) setNotes((await nRes.json())?.data?.notes || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (slug) loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const flatLessons = useMemo(() => {
    if (!course) return [];
    let idx = 0;
    return (course.sections || []).flatMap((sec) =>
      (sec.lessons || []).map((les) => {
        idx += 1;
        return { ...les, number: idx, sectionTitle: sec.title };
      }),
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

  const filteredSearchLessons = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    if (!q) return flatLessons;
    return flatLessons.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        l.sectionTitle.toLowerCase().includes(q) ||
        (l.description || "").toLowerCase().includes(q),
    );
  }, [flatLessons, courseSearch]);

  const visibleQuestions = useMemo(() => {
    if (qaScope === "current" && activeLessonId) {
      return questions.filter((q) => String(q.lessonId) === String(activeLessonId));
    }
    return questions;
  }, [questions, qaScope, activeLessonId]);

  const visibleNotes = useMemo(() => {
    if (notesScope === "current" && activeLessonId) {
      return notes.filter((n) => String(n.lessonId) === String(activeLessonId));
    }
    return notes;
  }, [notes, notesScope, activeLessonId]);

  async function toggleLessonComplete(lessonId, e = null) {
    if (e) e.stopPropagation();
    if (!course?.isEnrolled) {
      toast.info("Enroll in this course to track lecture completion.");
      return;
    }
    const res = await fetch(`${API_URL}/courses/${course._id}/progress`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ lessonId }),
    });
    if (res.ok) {
      const ids = (await res.json())?.data?.completedLessonIds;
      if (Array.isArray(ids)) setCompletedIds(ids);
    }
  }

  async function handleBuyCourse() {
    if (!course) return;
    setBuying(true);
    try {
      const orderRes = await fetch(`${API_URL}/courses/${course._id}/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({}),
      });
      const orderPayload = await orderRes.json();
      if (orderRes.status === 401) {
        window.location.href = `/login?next=${encodeURIComponent(`/courses/${course.slug}/learn`)}`;
        return;
      }
      if (!orderRes.ok) throw new Error(orderPayload.message || "Unable to start checkout.");
      if (orderPayload.data?.freeUnlock) {
        toast.success(orderPayload.message || "Course unlocked!");
        await loadAll();
        return;
      }
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) throw new Error("Could not load Razorpay.");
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
        handler: async (resp) => {
          const vRes = await fetch(`${API_URL}/courses/${course._id}/verify-payment`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(resp),
          });
          const vp = await vRes.json();
          if (!vRes.ok) return toast.error(vp.message || "Verification failed.");
          toast.success(vp.message || "All lectures unlocked!");
          await loadAll();
        },
      });
      rzp.open();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBuying(false);
    }
  }

  async function handleAskQuestion(e) {
    e.preventDefault();
    if (!user) {
      toast.info("Please log in to ask a question.");
      return;
    }
    setPostingQa(true);
    try {
      const res = await fetch(`${API_URL}/courses/${course._id}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: qaTitle.trim(),
          body: qaBody.trim(),
          lessonId: activeLessonId,
          lessonTitle: activeLesson?.title || "",
        }),
      });
      const p = await res.json();
      if (!res.ok) throw new Error(p.message || "Could not post question.");
      setQuestions((prev) => [p.data.question, ...prev]);
      setQaTitle("");
      setQaBody("");
      toast.success("Question posted!");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPostingQa(false);
    }
  }

  async function handlePostReply(questionId) {
    const body = (replyDrafts[questionId] || "").trim();
    if (!body || !user) return;
    const res = await fetch(`${API_URL}/courses/${course._id}/questions/${questionId}/replies`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ body }),
    });
    const p = await res.json();
    if (res.ok) {
      setQuestions((prev) => prev.map((q) => (q._id === questionId ? p.data.question : q)));
      setReplyDrafts((prev) => ({ ...prev, [questionId]: "" }));
      toast.success("Reply added!");
    } else {
      toast.error(p.message || "Could not reply.");
    }
  }

  async function handleSaveNote(e) {
    e.preventDefault();
    if (!user) {
      toast.info("Please log in to save private notes.");
      return;
    }
    if (!noteBody.trim()) return;
    setSavingNote(true);
    try {
      const res = await fetch(`${API_URL}/courses/${course._id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          body: noteBody.trim(),
          timestampLabel: noteTimestamp.trim(),
          lessonId: activeLessonId,
          lessonTitle: activeLesson?.title || "",
        }),
      });
      const p = await res.json();
      if (!res.ok) throw new Error(p.message || "Could not save note.");
      setNotes((prev) => [p.data.note, ...prev]);
      setNoteBody("");
      setNoteTimestamp("");
      toast.success("Note saved!");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingNote(false);
    }
  }

  async function handleDeleteNote(noteId) {
    const res = await fetch(`${API_URL}/courses/${course._id}/notes/${noteId}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (res.ok) {
      setNotes((prev) => prev.filter((n) => n._id !== noteId));
      toast.success("Note removed.");
    }
  }

  async function handleSaveReview(e) {
    e.preventDefault();
    if (!user) {
      toast.info("Please log in to submit a review.");
      return;
    }
    setSavingReview(true);
    try {
      const res = await fetch(`${API_URL}/courses/${course._id}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ rating: myRating, comment: myComment.trim() }),
      });
      const p = await res.json();
      if (!res.ok) throw new Error(p.message || "Could not submit review.");
      const rRes = await fetch(`${API_URL}/courses/${course._id}/reviews`);
      if (rRes.ok) setReviewData((await rRes.json())?.data || reviewData);
      toast.success("Review saved! Thank you.");
      setMyComment("");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingReview(false);
    }
  }

  async function handlePostAnnouncement(e) {
    e.preventDefault();
    setPostingAnn(true);
    try {
      const res = await fetch(`${API_URL}/courses/${course._id}/announcements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ title: annTitle.trim(), body: annBody.trim() }),
      });
      const p = await res.json();
      if (!res.ok) throw new Error(p.message || "Could not post announcement.");
      setCourse((prev) => ({ ...prev, announcements: p.data.announcements }));
      setAnnTitle("");
      setAnnBody("");
      toast.success("Announcement published!");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPostingAnn(false);
    }
  }

  function handleShare() {
    const shareUrl = `${window.location.origin}/courses/${course.slug}`;
    navigator.clipboard?.writeText(shareUrl).then(
      () => toast.success("Course link copied!"),
      () => toast.info(shareUrl),
    );
  }

  function selectLesson(les) {
    setActiveLessonId(String(les._id));
    setMobileDrawerOpen(false);
  }

  if (loading) {
    return <PageLoader title="Opening Course Player" subtitle="Loading curriculum, video & notes..." fullScreen />;
  }

  if (!course) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#f6f8f4] p-6 text-center">
        <h1 className="text-xl font-bold text-slate-950">Course not found</h1>
        <Link href="/courses" className="vuronix-gradient-btn mt-4 inline-flex h-10 items-center rounded-lg px-5 text-xs font-bold text-white">
          Back to Courses
        </Link>
      </div>
    );
  }

  const curriculumBody = (isMobile = false) => (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <h2 className="text-sm font-bold text-slate-950">Course content</h2>
        <button
          type="button"
          onClick={() => (isMobile ? setMobileDrawerOpen(false) : setSidebarOpen(false))}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          aria-label="Close course content"
        >
          {isMobile ? <X size={16} /> : <PanelRightClose size={16} />}
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {(course.sections || []).map((section, sIdx) => {
          const secKey = section._id || sIdx;
          const isOpen = Boolean(openSections[secKey]);
          const secLessons = section.lessons || [];
          const secMins = secLessons.reduce((a, l) => a + Number(l.durationMinutes || 0), 0);
          const secDone = secLessons.filter((l) => completedIds.includes(String(l._id))).length;

          return (
            <div key={secKey} className="border-b border-slate-200">
              <button
                type="button"
                onClick={() => setOpenSections((p) => ({ ...p, [secKey]: !p[secKey] }))}
                className="flex w-full items-start justify-between gap-2 bg-[#f6f8f4] px-4 py-3 text-left transition hover:bg-[#edf1e7]"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-950">
                    Section {sIdx + 1}: {section.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                    {secDone} / {secLessons.length} | {formatDurationMinutes(secMins)}
                  </p>
                </div>
                {isOpen ? (
                  <ChevronUp size={15} className="mt-0.5 shrink-0 text-slate-600" />
                ) : (
                  <ChevronDown size={15} className="mt-0.5 shrink-0 text-slate-600" />
                )}
              </button>

              {isOpen && (
                <div>
                  {secLessons.map((les) => {
                    const flatMeta = flatLessons.find((f) => String(f._id) === String(les._id));
                    const isCurrent = String(les._id) === String(activeLessonId);
                    const isDone = completedIds.includes(String(les._id));

                    return (
                      <div
                        key={les._id}
                        onClick={() => selectLesson(les)}
                        className={`flex cursor-pointer items-start gap-2.5 border-l-[3px] px-3.5 py-2.5 text-xs transition ${
                          isCurrent
                            ? "border-[#0a2e24] bg-[#eef3e8] text-[#0a2e24]"
                            : "border-transparent bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {les.isLocked ? (
                          <Lock size={14} className="mt-0.5 shrink-0 text-slate-400" />
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => toggleLessonComplete(String(les._id), e)}
                            aria-label={isDone ? "Mark incomplete" : "Mark complete"}
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                              isDone
                                ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                                : "border-slate-400 bg-white hover:border-[#0a2e24]"
                            }`}
                          >
                            {isDone && <Check size={11} strokeWidth={3} />}
                          </button>
                        )}

                        <div className="min-w-0 flex-1">
                          <p className={`leading-snug ${isCurrent ? "font-bold text-[#0a2e24]" : "font-medium"}`}>
                            {flatMeta?.number}. {les.title}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <PlayCircle size={11} /> {formatDurationMinutes(les.durationMinutes || 0)}
                            </span>
                            {!course.isEnrolled && les.isPreview && (
                              <span className="rounded bg-[#dce4c9] px-1.5 py-0.5 font-bold text-[#0a2e24]">
                                Preview
                              </span>
                            )}
                          </div>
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
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#f6f8f4]">
      {/* Exact Udemy-style Slim Top Learning Header in Investor Ally Forest Theme */}
      <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#0a2e24] px-3 text-white sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href={`/courses/${course.slug}`}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/80 hover:bg-white/10 hover:text-white"
            title="Back to course landing page"
          >
            <ArrowLeft size={16} />
          </Link>
          <Link href="/" className="hidden shrink-0 items-center sm:flex" title="Investor Ally Home">
            <img
              src="/IALogo.png"
              alt="Investor Ally"
              className="h-7 w-auto rounded bg-white object-contain px-1 py-0.5"
            />
          </Link>
          <span className="hidden h-5 w-px bg-white/20 sm:block" />
          <p className="truncate text-xs font-semibold sm:text-sm">{course.title}</p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* Progress Ring Button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setProgressPopover((p) => !p)}
              className="flex items-center gap-2 rounded-lg px-2 py-1 text-xs font-medium text-white/90 hover:bg-white/10"
            >
              <ProgressRing percent={progressPct} size={28} />
              <span className="hidden md:inline">Your progress</span>
              <ChevronDown size={13} className="hidden md:inline" />
            </button>
            {progressPopover && (
              <div className="absolute right-0 top-11 z-50 w-64 rounded-xl border border-slate-200 bg-white p-4 text-slate-900 shadow-2xl">
                <p className="text-xs font-bold text-slate-950">
                  {completedIds.length} of {flatLessons.length} complete
                </p>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div className="h-full bg-[#1d6f42] transition-all" style={{ width: `${progressPct}%` }} />
                </div>
                <p className="mt-2 text-[11px] text-slate-500">
                  {progressPct === 100
                    ? "🎉 Course completed! Check Learning tools for your completion badge."
                    : course.isEnrolled
                      ? "Finish all lectures to complete this course."
                      : "Enroll in this course to save your progress."}
                </p>
              </div>
            )}
          </div>

          {course.syllabusPdfUrl && (
            <a
              href={`${API_URL}/courses/${course._id}/syllabus`}
              target="_blank"
              rel="noreferrer"
              className="hidden h-8 items-center gap-1.5 rounded-lg border border-[#dce4c9]/40 bg-white/10 px-3 text-[11px] font-semibold text-[#dce4c9] hover:bg-white/20 sm:inline-flex"
            >
              <Download size={12} /> Syllabus PDF
            </a>
          )}

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 text-white/90 hover:bg-white/10"
            aria-label="Share course"
            title="Copy course link"
          >
            <Share2 size={14} />
          </button>

          {/* Mobile Course Content Drawer Button */}
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/25 bg-white/10 px-2.5 text-[11px] font-semibold text-white lg:hidden"
          >
            <PanelRightOpen size={14} /> Content
          </button>
        </div>
      </header>

      {/* Main Udemy Split Workspace */}
      <div className="flex min-h-0 flex-1">
        {/* Left Main Area: Video Theater + Tabs */}
        <div className="relative flex min-w-0 flex-1 flex-col">
          {/* Theater Video Player */}
          <div className="relative bg-[#0d1513]">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="absolute right-0 top-6 z-20 hidden items-center gap-1.5 border border-r-0 border-[#dce4c9]/40 bg-[#0a2e24]/95 px-3 py-2 text-xs font-semibold text-[#dce4c9] shadow-lg transition hover:bg-[#124034] lg:inline-flex"
              >
                <PanelRightOpen size={14} /> Course content
              </button>
            )}

            <div className="mx-auto aspect-video max-h-[66vh] w-full bg-black">
              {activeLesson && !activeLesson.isLocked && video.type !== "none" ? (
                video.type === "video" ? (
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
                )
              ) : (
                <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[#0a2e24] p-6 text-center text-white">
                  {course.thumbnail && (
                    <img src={course.thumbnail} alt="" className="absolute inset-0 h-full w-full object-cover opacity-20" />
                  )}
                  <div className="relative z-10 max-w-md">
                    <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#dce4c9]/40 bg-white/10 text-[#dce4c9]">
                      <Lock size={24} />
                    </span>
                    <h2 className="mt-4 text-lg font-bold">
                      {activeLesson?.isLocked ? "This lecture is locked" : "No video available yet"}
                    </h2>
                    <p className="mt-1.5 text-xs text-white/80">
                      {activeLesson?.isLocked
                        ? `Enroll once for ₹${Number(course.priceInr || 0).toLocaleString("en-IN")} to unlock all ${flatLessons.length} video lectures, notes, Q&A, and lifetime access.`
                        : "Pick another lecture from the Course Content panel."}
                    </p>
                    {activeLesson?.isLocked && (
                      <button
                        type="button"
                        disabled={buying}
                        onClick={handleBuyCourse}
                        className="mt-4 inline-flex h-10 items-center justify-center rounded-lg bg-[#dce4c9] px-5 text-xs font-bold text-[#0a2e24] transition hover:bg-white"
                      >
                        {buying ? <ButtonLoader label="Processing..." /> : `Unlock Full Course — ₹${Number(course.priceInr || 0).toLocaleString("en-IN")}`}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Lecture Transport Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#12201c] px-4 py-2.5 text-xs text-white">
              <div className="min-w-0">
                <p className="truncate font-semibold">
                  {activeLesson ? `${activeLesson.number}. ${activeLesson.title}` : course.title}
                </p>
                {activeLesson && (
                  <p className="truncate text-[11px] text-[#dce4c9]/80">{activeLesson.sectionTitle}</p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {course.isEnrolled && activeLesson && !activeLesson.isLocked && (
                  <button
                    type="button"
                    onClick={() => toggleLessonComplete(String(activeLesson._id))}
                    className={`inline-flex h-8 items-center gap-1 rounded-lg px-3 text-[11px] font-semibold transition ${
                      completedIds.includes(String(activeLesson._id))
                        ? "bg-emerald-600 text-white"
                        : "border border-[#dce4c9]/40 bg-white/10 text-[#dce4c9] hover:bg-white/20"
                    }`}
                  >
                    <Check size={12} />
                    {completedIds.includes(String(activeLesson._id)) ? "Completed" : "Mark complete"}
                  </button>
                )}
                <button
                  type="button"
                  disabled={activeIndex <= 0}
                  onClick={() => activeIndex > 0 && selectLesson(flatLessons[activeIndex - 1])}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/20 px-2.5 text-[11px] font-semibold disabled:opacity-35"
                >
                  <ChevronLeft size={13} /> Prev
                </button>
                <button
                  type="button"
                  disabled={activeIndex < 0 || activeIndex >= flatLessons.length - 1}
                  onClick={() =>
                    activeIndex >= 0 &&
                    activeIndex < flatLessons.length - 1 &&
                    selectLesson(flatLessons[activeIndex + 1])
                  }
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/20 px-2.5 text-[11px] font-semibold disabled:opacity-35"
                >
                  Next <ChevronRight size={13} />
                </button>
              </div>
            </div>
          </div>

          {/* Exact Udemy-style Tabs Bar */}
          <div className="border-b border-slate-200 bg-white px-4 sm:px-6">
            <div className="flex gap-1 overflow-x-auto">
              {TABS.map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-3.5 text-xs font-bold transition sm:px-4 ${
                      active
                        ? "border-[#0a2e24] text-[#0a2e24]"
                        : "border-transparent text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    <Icon size={13} /> {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tab Panels */}
          <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
            {/* SEARCH TAB */}
            {activeTab === "search" && (
              <div className="space-y-4">
                <div className="relative">
                  <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    value={courseSearch}
                    onChange={(e) => setCourseSearch(e.target.value)}
                    placeholder="Search course lectures & sections..."
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm outline-none focus:border-[#0a2e24]"
                  />
                </div>
                <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
                  {filteredSearchLessons.length === 0 ? (
                    <p className="p-8 text-center text-xs text-slate-500">No lectures match &ldquo;{courseSearch}&rdquo;.</p>
                  ) : (
                    filteredSearchLessons.map((les) => (
                      <button
                        key={les._id}
                        type="button"
                        onClick={() => selectLesson(les)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs hover:bg-slate-50"
                      >
                        <div>
                          <p className="font-bold text-slate-900">{les.number}. {les.title}</p>
                          <p className="text-[11px] text-slate-500">{les.sectionTitle}</p>
                        </div>
                        <span className="shrink-0 text-slate-400">{formatDurationMinutes(les.durationMinutes || 0)}</span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* OVERVIEW TAB */}
            {activeTab === "overview" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-950">About this course</h2>
                  {course.subtitle && <p className="mt-1.5 text-sm text-slate-600">{course.subtitle}</p>}
                </div>

                <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs sm:grid-cols-4">
                  <div>
                    <p className="text-slate-400">Rating</p>
                    <p className="mt-0.5 flex items-center gap-1 text-base font-bold text-amber-700">
                      {Number(course.rating || 4.8).toFixed(1)} <Star size={13} fill="currentColor" />
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Learners</p>
                    <p className="mt-0.5 text-base font-bold text-slate-950">{Number(course.studentsCount || 0).toLocaleString("en-IN")}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">Duration</p>
                    <p className="mt-0.5 text-base font-bold text-slate-950">{formatDurationMinutes(course.stats?.totalMinutes || 0)}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">Level</p>
                    <p className="mt-0.5 text-base font-bold text-slate-950">{course.level}</p>
                  </div>
                </div>

                {course.whatYouWillLearn?.length > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <h3 className="text-sm font-bold text-slate-950">What you&apos;ll learn</h3>
                    <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                      {course.whatYouWillLearn.map((pt) => (
                        <p key={pt} className="flex items-start gap-2 text-xs leading-relaxed text-slate-700">
                          <Check size={14} className="mt-0.5 shrink-0 text-[#1d6f42]" /> {pt}
                        </p>
                      ))}
                    </div>
                  </div>
                )}

                {course.description && (
                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <h3 className="text-sm font-bold text-slate-950">Description</h3>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">{course.description}</p>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#0a2e24]/15 bg-[#eef3e8] p-5">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#1d5744]">Instructor</p>
                    <p className="mt-0.5 text-base font-bold text-[#0a2e24]">{course.instructorName}</p>
                    {course.instructorTitle && <p className="text-xs text-slate-600">{course.instructorTitle}</p>}
                  </div>
                  {course.syllabusPdfUrl && (
                    <a
                      href={`${API_URL}/courses/${course._id}/syllabus`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0a2e24] px-4 text-xs font-bold text-white hover:bg-[#124034]"
                    >
                      <Download size={14} /> Download Free Syllabus (PDF)
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* Q&A TAB */}
            {activeTab === "qa" && (
              <div className="space-y-6">
                <form onSubmit={handleAskQuestion} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
                  <h3 className="text-sm font-bold text-slate-950">Ask a question</h3>
                  <input
                    required
                    value={qaTitle}
                    onChange={(e) => setQaTitle(e.target.value)}
                    placeholder="Question summary (e.g., How do I calculate post-money dilution?)"
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#0a2e24]"
                  />
                  <textarea
                    rows="2"
                    value={qaBody}
                    onChange={(e) => setQaBody(e.target.value)}
                    placeholder="Add extra context or timestamp (optional)..."
                    className="w-full rounded-lg border border-slate-200 p-3 text-xs outline-none focus:border-[#0a2e24]"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500">
                      {activeLesson ? `Linked to: ${activeLesson.title}` : "Course-wide question"}
                    </span>
                    <button disabled={postingQa} className="vuronix-gradient-btn h-9 rounded-lg px-4 text-xs font-bold text-white">
                      {postingQa ? <ButtonLoader label="Posting..." /> : "Post Question"}
                    </button>
                  </div>
                </form>

                <div className="flex items-center gap-2">
                  {[
                    { id: "all", label: `All lectures (${questions.length})` },
                    { id: "current", label: "Current lecture" },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setQaScope(f.id)}
                      className={`h-8 rounded-full border px-3.5 text-xs font-semibold ${
                        qaScope === f.id
                          ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                          : "border-slate-300 bg-white text-slate-700"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-4">
                  {visibleQuestions.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
                      No questions yet. Be the first to ask!
                    </p>
                  ) : (
                    visibleQuestions.map((q) => (
                      <div key={q._id} className="rounded-xl border border-slate-200 bg-white p-5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-bold text-slate-950">{q.title}</h4>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {q.userName} {q.lessonTitle ? `· ${q.lessonTitle}` : ""} ·{" "}
                              {new Date(q.createdAt).toLocaleDateString("en-IN")}
                            </p>
                          </div>
                        </div>
                        {q.body && <p className="mt-2 whitespace-pre-line text-xs text-slate-700">{q.body}</p>}

                        {/* Replies */}
                        {(q.replies || []).length > 0 && (
                          <div className="mt-4 space-y-2 border-l-2 border-[#dce4c9] pl-4">
                            {q.replies.map((rep) => (
                              <div key={rep._id} className="rounded-lg bg-[#f6f8f4] p-3 text-xs">
                                <p className="font-bold text-[#0a2e24]">
                                  {rep.userName}
                                  {rep.isInstructor && (
                                    <span className="ml-1.5 rounded bg-[#0a2e24] px-1.5 py-0.5 text-[9px] text-[#dce4c9]">
                                      Instructor
                                    </span>
                                  )}
                                </p>
                                <p className="mt-1 text-slate-700">{rep.body}</p>
                              </div>
                            ))}
                          </div>
                        )}

                        {user && (
                          <div className="mt-3 flex gap-2">
                            <input
                              value={replyDrafts[q._id] || ""}
                              onChange={(e) => setReplyDrafts((p) => ({ ...p, [q._id]: e.target.value }))}
                              placeholder="Write a helpful reply..."
                              className="h-9 flex-1 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#0a2e24]"
                            />
                            <button
                              type="button"
                              onClick={() => handlePostReply(q._id)}
                              className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#0a2e24] px-3 text-xs font-semibold text-white"
                            >
                              <Send size={12} /> Reply
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* NOTES TAB */}
            {activeTab === "notes" && (
              <div className="space-y-6">
                {!user ? (
                  <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
                    <p className="text-sm font-bold text-slate-900">Sign in to keep private timestamped notes</p>
                    <Link href={`/login?next=${encodeURIComponent(`/courses/${course.slug}/learn`)}`} className="vuronix-gradient-btn mt-4 inline-flex h-9 items-center rounded-lg px-4 text-xs font-bold text-white">
                      Sign In
                    </Link>
                  </div>
                ) : (
                  <>
                    <form onSubmit={handleSaveNote} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-slate-950">Create a new note</h3>
                        <input
                          value={noteTimestamp}
                          onChange={(e) => setNoteTimestamp(e.target.value)}
                          placeholder="Time (e.g. 04:20)"
                          className="h-8 w-28 rounded-lg border border-slate-200 px-2.5 text-xs outline-none"
                        />
                      </div>
                      <textarea
                        required
                        rows="3"
                        value={noteBody}
                        onChange={(e) => setNoteBody(e.target.value)}
                        placeholder="Write your private takeaway for this lecture..."
                        className="w-full rounded-lg border border-slate-200 p-3 text-xs outline-none focus:border-[#0a2e24]"
                      />
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-slate-500">
                          Private only to you · {activeLesson?.title || "Course note"}
                        </span>
                        <button disabled={savingNote} className="vuronix-gradient-btn h-9 rounded-lg px-4 text-xs font-bold text-white">
                          {savingNote ? <ButtonLoader label="Saving..." /> : "Save Note"}
                        </button>
                      </div>
                    </form>

                    <div className="flex items-center gap-2">
                      {[
                        { id: "current", label: "Current lecture" },
                        { id: "all", label: `All notes (${notes.length})` },
                      ].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setNotesScope(f.id)}
                          className={`h-8 rounded-full border px-3.5 text-xs font-semibold ${
                            notesScope === f.id
                              ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                              : "border-slate-300 bg-white text-slate-700"
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-3">
                      {visibleNotes.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                          No notes saved here yet.
                        </p>
                      ) : (
                        visibleNotes.map((n) => (
                          <div key={n._id} className="rounded-xl border border-slate-200 bg-white p-4">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2">
                                {n.timestampLabel && (
                                  <span className="rounded bg-[#0a2e24] px-2 py-0.5 text-[10px] font-bold text-[#dce4c9] tabular-nums">
                                    {n.timestampLabel}
                                  </span>
                                )}
                                <p className="text-xs font-bold text-slate-900">{n.lessonTitle || "General Note"}</p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeleteNote(n._id)}
                                className="text-slate-400 hover:text-red-600"
                                aria-label="Delete note"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                            <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-700">{n.body}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* ANNOUNCEMENTS TAB */}
            {activeTab === "announcements" && (
              <div className="space-y-5">
                {user?.role === "admin" && (
                  <form onSubmit={handlePostAnnouncement} className="space-y-3 rounded-xl border border-[#0a2e24]/20 bg-[#eef3e8] p-5">
                    <h3 className="text-sm font-bold text-[#0a2e24]">Post Instructor Announcement (Admin)</h3>
                    <input
                      required
                      value={annTitle}
                      onChange={(e) => setAnnTitle(e.target.value)}
                      placeholder="Announcement title"
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none"
                    />
                    <textarea
                      required
                      rows="2"
                      value={annBody}
                      onChange={(e) => setAnnBody(e.target.value)}
                      placeholder="Share updates, bonus templates, or live session dates..."
                      className="w-full rounded-lg border border-slate-200 bg-white p-3 text-xs outline-none"
                    />
                    <button disabled={postingAnn} className="vuronix-gradient-btn h-9 rounded-lg px-4 text-xs font-bold text-white">
                      {postingAnn ? <ButtonLoader label="Posting..." /> : "Publish Announcement"}
                    </button>
                  </form>
                )}

                {!(course.announcements || []).length ? (
                  <p className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
                    No announcements posted yet.
                  </p>
                ) : (
                  course.announcements.map((a, idx) => (
                    <div key={a._id || idx} className="rounded-xl border border-slate-200 bg-white p-5">
                      <p className="text-sm font-bold text-slate-950">{a.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {a.createdAt ? new Date(a.createdAt).toLocaleDateString("en-IN") : "Update"}
                      </p>
                      <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-700">{a.body}</p>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* REVIEWS TAB */}
            {activeTab === "reviews" && (
              <div className="space-y-6">
                <div className="grid gap-5 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-[160px_1fr]">
                  <div className="text-center">
                    <p className="text-4xl font-extrabold text-[#0a2e24] tabular-nums">
                      {reviewData.total ? reviewData.average : Number(course.rating || 4.8).toFixed(1)}
                    </p>
                    <p className="mt-1 flex justify-center text-amber-500">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star key={s} size={14} fill="currentColor" />
                      ))}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">{reviewData.total} student reviews</p>
                  </div>
                  <div className="space-y-1.5">
                    {[5, 4, 3, 2, 1].map((star) => {
                      const count = reviewData.breakdown?.[star] || 0;
                      const pct = reviewData.total ? Math.round((count / reviewData.total) * 100) : 0;
                      return (
                        <div key={star} className="flex items-center gap-2 text-xs">
                          <span className="w-8 text-slate-600">{star} ★</span>
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full bg-[#0a2e24]" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="w-10 text-right text-[11px] text-slate-400 tabular-nums">{pct}%</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {user && (
                  <form onSubmit={handleSaveReview} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
                    <h3 className="text-sm font-bold text-slate-950">Rate this course</h3>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setMyRating(s)}
                          className="p-0.5 text-amber-500"
                          aria-label={`Rate ${s} stars`}
                        >
                          <Star size={22} fill={s <= myRating ? "currentColor" : "none"} />
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows="2"
                      value={myComment}
                      onChange={(e) => setMyComment(e.target.value)}
                      placeholder="Share your honest review of this course..."
                      className="w-full rounded-lg border border-slate-200 p-3 text-xs outline-none focus:border-[#0a2e24]"
                    />
                    <button disabled={savingReview} className="vuronix-gradient-btn h-9 rounded-lg px-4 text-xs font-bold text-white">
                      {savingReview ? <ButtonLoader label="Submitting..." /> : "Submit Review"}
                    </button>
                  </form>
                )}

                <div className="space-y-3">
                  {reviewData.reviews.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                      No written reviews yet.
                    </p>
                  ) : (
                    reviewData.reviews.map((rev) => (
                      <div key={rev._id} className="rounded-xl border border-slate-200 bg-white p-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-slate-950">{rev.userName}</p>
                          <span className="flex items-center gap-0.5 text-amber-500">
                            {Array.from({ length: rev.rating }).map((_, i) => (
                              <Star key={i} size={12} fill="currentColor" />
                            ))}
                          </span>
                        </div>
                        {rev.comment && <p className="mt-1.5 text-xs text-slate-700">{rev.comment}</p>}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* LEARNING TOOLS TAB */}
            {activeTab === "tools" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center gap-2 text-[#0a2e24]">
                    <Trophy size={18} />
                    <h3 className="text-sm font-bold">Completion Progress</h3>
                  </div>
                  <p className="mt-2 text-xs text-slate-600">
                    {progressPct === 100
                      ? "Congratulations! You completed 100% of all lectures in this course."
                      : `You have completed ${completedIds.length} of ${flatLessons.length} lectures (${progressPct}%).`}
                  </p>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div className="h-full bg-[#1d6f42]" style={{ width: `${progressPct}%` }} />
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center gap-2 text-[#0a2e24]">
                    <FileText size={18} />
                    <h3 className="text-sm font-bold">Course Resources</h3>
                  </div>
                  <p className="mt-2 text-xs text-slate-600">
                    Download the official syllabus PDF anytime for offline reference.
                  </p>
                  {course.syllabusPdfUrl && (
                    <a
                      href={`${API_URL}/courses/${course._id}/syllabus`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0a2e24] px-4 text-xs font-bold text-white"
                    >
                      <Download size={13} /> Download Syllabus PDF
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Desktop Collapsible Right Sidebar (360px, exact Udemy placement) */}
        {sidebarOpen && (
          <aside className="hidden w-[360px] shrink-0 border-l border-slate-200 bg-white lg:sticky lg:top-14 lg:block lg:h-[calc(100vh-3.5rem)]">
            {curriculumBody(false)}
          </aside>
        )}
      </div>

      {/* Mobile Right Slide-Over Course Content Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs lg:hidden" onClick={() => setMobileDrawerOpen(false)}>
          <aside
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-y-0 right-0 h-dvh w-[86vw] max-w-sm bg-white shadow-2xl"
          >
            {curriculumBody(true)}
          </aside>
        </div>
      )}
    </div>
  );
}
