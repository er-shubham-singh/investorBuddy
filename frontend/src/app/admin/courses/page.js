"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Video,
  X,
} from "lucide-react";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";

const NOTIFY_CATEGORY_OPTIONS = [
  { id: "all", label: "All Users" },
  { id: "startup", label: "Startups / Founders" },
  { id: "investor", label: "Investors" },
  { id: "consultant", label: "Consultants" },
  { id: "client", label: "Users / Clients" },
  { id: "none", label: "Don't Notify" },
];

const EMPTY_FORM = {
  title: "",
  subtitle: "",
  description: "",
  instructorName: "Investor Ally Faculty",
  instructorTitle: "Venture & Startup Mentor",
  category: "Fundraising",
  level: "All Levels",
  language: "English / Hinglish",
  thumbnail: "",
  syllabusPdfUrl: "",
  priceInr: 999,
  originalPriceInr: 2999,
  whatYouWillLearnText: "",
  requirementsText: "",
  isFeatured: false,
  isPublished: true,
  notifyCategories: ["all"],
  sections: [
    {
      title: "Section 1: Introduction",
      lessons: [{ title: "Course Overview", durationMinutes: 6, videoUrl: "", isPreview: true }],
    },
  ],
};

export default function AdminCoursesPage() {
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState([]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);

  async function loadCourses() {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/courses/admin/all`, { credentials: "include" });
      if (res.ok) {
        const data = (await res.json())?.data || {};
        setCourses(data.courses || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCourses();
  }, []);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setEditorOpen(true);
  }

  function openEdit(c) {
    setEditingId(c._id);
    setForm({
      title: c.title || "",
      subtitle: c.subtitle || "",
      description: c.description || "",
      instructorName: c.instructorName || "",
      instructorTitle: c.instructorTitle || "",
      category: c.category || "Fundraising",
      level: c.level || "All Levels",
      language: c.language || "English / Hinglish",
      thumbnail: c.thumbnail || "",
      syllabusPdfUrl: c.syllabusPdfUrl || "",
      priceInr: Number(c.priceInr ?? 0),
      originalPriceInr: Number(c.originalPriceInr ?? 0),
      whatYouWillLearnText: (c.whatYouWillLearn || []).join("\n"),
      requirementsText: (c.requirements || []).join("\n"),
      isFeatured: Boolean(c.isFeatured),
      isPublished: c.isPublished !== false,
      notifyCategories: ["all"],
      sections:
        Array.isArray(c.sections) && c.sections.length > 0
          ? c.sections.map((s) => ({
              title: s.title || "",
              lessons: (s.lessons || []).map((l) => ({
                title: l.title || "",
                durationMinutes: Number(l.durationMinutes || 0),
                videoUrl: l.videoUrl || "",
                isPreview: Boolean(l.isPreview),
              })),
            }))
          : EMPTY_FORM.sections,
    });
    setEditorOpen(true);
  }

  async function handleUploadThumb(file) {
    if (!file) return;
    setUploadingThumb(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      fd.append("folder", "courses");
      const res = await fetch(`${API_URL}/upload/image`, {
        method: "POST",
        credentials: "include",
        body: fd,
      });
      const p = await res.json();
      if (!res.ok) throw new Error(p.message || "Thumbnail upload failed.");
      setForm((prev) => ({ ...prev, thumbnail: p.data.url }));
      toast.success("Thumbnail uploaded!");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploadingThumb(false);
    }
  }

  async function handleUploadPdf(file) {
    if (!file) return;
    setUploadingPdf(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "courses/syllabus");
      const res = await fetch(`${API_URL}/upload/pdf`, {
        method: "POST",
        credentials: "include",
        body: fd,
      });
      const p = await res.json();
      if (!res.ok) throw new Error(p.message || "PDF upload failed.");
      setForm((prev) => ({ ...prev, syllabusPdfUrl: p.data.url }));
      toast.success("Syllabus PDF uploaded!");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploadingPdf(false);
    }
  }

  function addSection() {
    setForm((prev) => ({
      ...prev,
      sections: [
        ...prev.sections,
        {
          title: `Section ${prev.sections.length + 1}`,
          lessons: [{ title: "New Lecture", durationMinutes: 10, videoUrl: "", isPreview: false }],
        },
      ],
    }));
  }

  function removeSection(sIdx) {
    setForm((prev) => ({
      ...prev,
      sections: prev.sections.filter((_, i) => i !== sIdx),
    }));
  }

  function updateSectionTitle(sIdx, title) {
    setForm((prev) => ({
      ...prev,
      sections: prev.sections.map((s, i) => (i === sIdx ? { ...s, title } : s)),
    }));
  }

  function addLesson(sIdx) {
    setForm((prev) => ({
      ...prev,
      sections: prev.sections.map((s, i) =>
        i === sIdx
          ? {
              ...s,
              lessons: [
                ...s.lessons,
                { title: "", durationMinutes: 10, videoUrl: "", isPreview: false },
              ],
            }
          : s,
      ),
    }));
  }

  function updateLesson(sIdx, lIdx, patch) {
    setForm((prev) => ({
      ...prev,
      sections: prev.sections.map((s, i) =>
        i === sIdx
          ? {
              ...s,
              lessons: s.lessons.map((l, j) => (j === lIdx ? { ...l, ...patch } : l)),
            }
          : s,
      ),
    }));
  }

  function removeLesson(sIdx, lIdx) {
    setForm((prev) => ({
      ...prev,
      sections: prev.sections.map((s, i) =>
        i === sIdx ? { ...s, lessons: s.lessons.filter((_, j) => j !== lIdx) } : s,
      ),
    }));
  }

  function toggleNotifyCategory(catId) {
    setForm((prev) => {
      const current = Array.isArray(prev.notifyCategories) ? prev.notifyCategories : ["all"];
      if (catId === "all") return { ...prev, notifyCategories: ["all"] };
      if (catId === "none") return { ...prev, notifyCategories: ["none"] };
      const cleaned = current.filter((c) => c !== "all" && c !== "none");
      const next = cleaned.includes(catId)
        ? cleaned.filter((c) => c !== catId)
        : [...cleaned, catId];
      return { ...prev, notifyCategories: next.length ? next : ["none"] };
    });
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        priceInr: Number(form.priceInr || 0),
        originalPriceInr: Number(form.originalPriceInr || 0),
        whatYouWillLearn: form.whatYouWillLearnText
          .split("\n")
          .map((v) => v.trim())
          .filter(Boolean),
        requirements: form.requirementsText
          .split("\n")
          .map((v) => v.trim())
          .filter(Boolean),
      };
      const url = editingId ? `${API_URL}/courses/${editingId}` : `${API_URL}/courses`;
      const method = editingId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not save course.");
      toast.success(data.message || "Course saved!");
      setEditorOpen(false);
      await loadCourses();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(course) {
    if (!window.confirm(`Delete course "${course.title}"? This removes its enrollments too.`)) return;
    const res = await fetch(`${API_URL}/courses/${course._id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (res.ok) {
      toast.success("Course deleted.");
      await loadCourses();
    } else {
      toast.error("Could not delete course.");
    }
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-950">Courses Management</h1>
          <p className="text-xs text-slate-500">
            Create Udemy-style courses with free downloadable PDF syllabi and paid video lectures.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/courses"
            target="_blank"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            View Storefront <ExternalLink size={12} />
          </Link>
          <button
            type="button"
            onClick={openCreate}
            className="vuronix-gradient-btn inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold text-white"
          >
            <Plus size={14} /> Add Course
          </button>
        </div>
      </div>

      {loading ? (
        <PageLoader title="Loading Courses" subtitle="Fetching catalog & enrollments..." fullScreen={false} />
      ) : courses.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-14 text-center">
          <BookOpen size={28} className="mx-auto text-slate-400" />
          <p className="mt-2 text-sm font-semibold text-slate-800">No courses yet</p>
          <p className="mt-1 text-xs text-slate-500">Click &ldquo;Add Course&rdquo; to publish your first course.</p>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {courses.map((c) => (
            <div key={c._id} className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="relative aspect-video w-full overflow-hidden rounded-none bg-slate-900">
                {c.thumbnail ? (
                  <img src={c.thumbnail} alt={c.title} className="h-full w-full rounded-none object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-white/60">
                    <Video size={32} />
                  </div>
                )}
                <span className={`absolute left-2.5 top-2.5 rounded px-2 py-0.5 text-[10px] font-bold ${c.isPublished ? "bg-emerald-600 text-white" : "bg-amber-500 text-white"}`}>
                  {c.isPublished ? "Published" : "Draft"}
                </span>
              </div>

              <div className="flex flex-1 flex-col p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#1d5744]">{c.category} · {c.level}</p>
                <h2 className="mt-1 line-clamp-2 text-sm font-bold text-slate-950">{c.title}</h2>
                <p className="mt-1 text-xs text-slate-500">{c.instructorName}</p>

                <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-center text-[11px]">
                  <div>
                    <p className="font-bold text-slate-950">₹{Number(c.priceInr || 0).toLocaleString("en-IN")}</p>
                    <p className="text-[10px] text-slate-500">Price</p>
                  </div>
                  <div>
                    <p className="font-bold text-slate-950">{c.enrollmentsCount || 0}</p>
                    <p className="text-[10px] text-slate-500">Enrolled</p>
                  </div>
                  <div>
                    <p className="font-bold text-emerald-700">₹{Number(c.revenueInr || 0).toLocaleString("en-IN")}</p>
                    <p className="text-[10px] text-slate-500">Revenue</p>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => openEdit(c)}
                    className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil size={12} /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(c)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                    aria-label="Delete course"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Course Editor Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs">
          <form
            onSubmit={handleSave}
            className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-base font-bold text-slate-950">{editingId ? "Edit Course" : "Create New Course"}</h2>
              <button type="button" onClick={() => setEditorOpen(false)} className="rounded-full p-1 text-slate-500 hover:bg-slate-100">
                <X size={18} />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Course title *"
                  className="h-10 rounded-lg border border-slate-200 px-3 outline-none focus:border-[#1d5744] sm:col-span-2"
                />
                <input
                  value={form.subtitle}
                  onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                  placeholder="Short subtitle"
                  className="h-10 rounded-lg border border-slate-200 px-3 outline-none focus:border-[#1d5744] sm:col-span-2"
                />
                <input
                  value={form.instructorName}
                  onChange={(e) => setForm({ ...form, instructorName: e.target.value })}
                  placeholder="Instructor name"
                  className="h-10 rounded-lg border border-slate-200 px-3 outline-none focus:border-[#1d5744]"
                />
                <input
                  value={form.instructorTitle}
                  onChange={(e) => setForm({ ...form, instructorTitle: e.target.value })}
                  placeholder="Instructor title"
                  className="h-10 rounded-lg border border-slate-200 px-3 outline-none focus:border-[#1d5744]"
                />
                <input
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  placeholder="Category (e.g. Fundraising, Finance, SaaS)"
                  className="h-10 rounded-lg border border-slate-200 px-3 outline-none focus:border-[#1d5744]"
                />
                <select
                  value={form.level}
                  onChange={(e) => setForm({ ...form, level: e.target.value })}
                  className="h-10 rounded-lg border border-slate-200 px-3 outline-none"
                >
                  <option>All Levels</option>
                  <option>Beginner</option>
                  <option>Intermediate</option>
                  <option>Advanced</option>
                </select>
                <input
                  type="number"
                  min="0"
                  value={form.priceInr}
                  onChange={(e) => setForm({ ...form, priceInr: e.target.value })}
                  placeholder="Selling Price (₹ INR)"
                  className="h-10 rounded-lg border border-slate-200 px-3 outline-none focus:border-[#1d5744]"
                />
                <input
                  type="number"
                  min="0"
                  value={form.originalPriceInr}
                  onChange={(e) => setForm({ ...form, originalPriceInr: e.target.value })}
                  placeholder="Original MRP (₹ INR)"
                  className="h-10 rounded-lg border border-slate-200 px-3 outline-none focus:border-[#1d5744]"
                />
              </div>

              {/* Thumbnail + Syllabus PDF Uploads */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 p-3">
                  <label className="flex items-center gap-1.5 font-semibold text-slate-800">
                    <ImageIcon size={13} /> Cover Thumbnail (16:9)
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      value={form.thumbnail}
                      onChange={(e) => setForm({ ...form, thumbnail: e.target.value })}
                      placeholder="https://... or upload"
                      className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 px-2.5 outline-none"
                    />
                    <label className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 font-semibold hover:bg-slate-100">
                      <Upload size={12} /> {uploadingThumb ? "..." : "Upload"}
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUploadThumb(e.target.files?.[0])} />
                    </label>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 p-3">
                  <label className="flex items-center gap-1.5 font-semibold text-slate-800">
                    <FileText size={13} /> Free Syllabus PDF
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      value={form.syllabusPdfUrl}
                      onChange={(e) => setForm({ ...form, syllabusPdfUrl: e.target.value })}
                      placeholder="https://.../syllabus.pdf or upload"
                      className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 px-2.5 outline-none"
                    />
                    <label className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 font-semibold hover:bg-slate-100">
                      <Upload size={12} /> {uploadingPdf ? "..." : "PDF"}
                      <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => handleUploadPdf(e.target.files?.[0])} />
                    </label>
                  </div>
                </div>
              </div>

              <textarea
                rows="3"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Course description..."
                className="w-full rounded-lg border border-slate-200 p-3 outline-none focus:border-[#1d5744]"
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <textarea
                  rows="3"
                  value={form.whatYouWillLearnText}
                  onChange={(e) => setForm({ ...form, whatYouWillLearnText: e.target.value })}
                  placeholder="What students will learn (one point per line)"
                  className="w-full rounded-lg border border-slate-200 p-3 outline-none"
                />
                <textarea
                  rows="3"
                  value={form.requirementsText}
                  onChange={(e) => setForm({ ...form, requirementsText: e.target.value })}
                  placeholder="Requirements (one point per line)"
                  className="w-full rounded-lg border border-slate-200 p-3 outline-none"
                />
              </div>

              {/* Curriculum Sections & Video Lectures Builder */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-950">Sections &amp; Video Lectures</h3>
                  <button
                    type="button"
                    onClick={addSection}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#0a2e24] px-3 text-[11px] font-semibold text-white"
                  >
                    <Plus size={12} /> Add Section
                  </button>
                </div>

                <div className="mt-3 space-y-3">
                  {form.sections.map((sec, sIdx) => (
                    <div key={sIdx} className="rounded-lg border border-slate-200 bg-white p-3">
                      <div className="flex items-center gap-2">
                        <input
                          value={sec.title}
                          onChange={(e) => updateSectionTitle(sIdx, e.target.value)}
                          placeholder="Section title"
                          className="h-9 flex-1 rounded-lg border border-slate-200 px-3 font-semibold outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => addLesson(sIdx)}
                          className="h-9 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-800"
                        >
                          + Lecture
                        </button>
                        <button
                          type="button"
                          onClick={() => removeSection(sIdx)}
                          className="h-9 w-9 rounded-lg border border-red-200 text-red-600"
                          aria-label="Remove section"
                        >
                          <Trash2 size={13} className="mx-auto" />
                        </button>
                      </div>

                      <div className="mt-2.5 space-y-2">
                        {sec.lessons.map((les, lIdx) => (
                          <div key={lIdx} className="grid gap-2 rounded-lg bg-slate-50 p-2 sm:grid-cols-[1.2fr_1.6fr_70px_auto_auto]">
                            <input
                              value={les.title}
                              onChange={(e) => updateLesson(sIdx, lIdx, { title: e.target.value })}
                              placeholder="Lecture title"
                              className="h-8 rounded border border-slate-200 bg-white px-2 outline-none"
                            />
                            <input
                              value={les.videoUrl}
                              onChange={(e) => updateLesson(sIdx, lIdx, { videoUrl: e.target.value })}
                              placeholder="YouTube / Vimeo / Drive / MP4 URL"
                              className="h-8 rounded border border-slate-200 bg-white px-2 outline-none"
                            />
                            <input
                              type="number"
                              min="0"
                              value={les.durationMinutes}
                              onChange={(e) => updateLesson(sIdx, lIdx, { durationMinutes: Number(e.target.value || 0) })}
                              placeholder="Min"
                              title="Duration in minutes"
                              className="h-8 rounded border border-slate-200 bg-white px-2 outline-none"
                            />
                            <label className="inline-flex h-8 cursor-pointer items-center gap-1 rounded border border-slate-200 bg-white px-2 text-[10px] font-semibold">
                              <input
                                type="checkbox"
                                checked={Boolean(les.isPreview)}
                                onChange={(e) => updateLesson(sIdx, lIdx, { isPreview: e.target.checked })}
                              />
                              Preview
                            </label>
                            <button
                              type="button"
                              onClick={() => removeLesson(sIdx, lIdx)}
                              className="h-8 w-8 rounded border border-red-200 text-red-600"
                              aria-label="Remove lecture"
                            >
                              <X size={13} className="mx-auto" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Notification Audience Category Selector */}
              <div className="rounded-xl border border-[#0a2e24]/15 bg-[#f4f7f1] p-4">
                <p className="font-bold text-[#0a2e24]">
                  Send Email &amp; Push Notification To (when publishing)
                </p>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  Choose one or more user categories to notify when this course goes live.
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {NOTIFY_CATEGORY_OPTIONS.map((opt) => {
                    const selected = (form.notifyCategories || ["all"]).includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleNotifyCategory(opt.id)}
                        className={`h-8 rounded-full border px-3 text-[11px] font-semibold transition ${
                          selected
                            ? opt.id === "none"
                              ? "border-slate-700 bg-slate-700 text-white"
                              : "border-[#0a2e24] bg-[#0a2e24] text-white"
                            : "border-slate-300 bg-white text-slate-700 hover:border-[#0a2e24]"
                        }`}
                      >
                        {selected ? "✓ " : ""}
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap gap-5 pt-1">
                <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={form.isPublished}
                    onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                  />
                  Published (visible on /courses)
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                  />
                  Featured
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button type="button" onClick={() => setEditorOpen(false)} className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700">
                Cancel
              </button>
              <button disabled={saving} className="vuronix-gradient-btn h-9 rounded-lg px-5 text-xs font-bold text-white">
                {saving ? <ButtonLoader label="Saving..." /> : editingId ? "Save Changes" : "Publish Course"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
