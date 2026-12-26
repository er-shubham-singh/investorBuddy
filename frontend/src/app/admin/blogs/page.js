"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
  Upload,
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

function presetDatetime(daysAhead, hour = 9, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, minute, 0, 0);
  return toLocalDatetimeValue(d);
}

const EMPTY_BLOG = {
  title: "",
  slug: "",
  category: "Fundraising",
  description: "",
  content: "",
  image: "",
  publishMode: "schedule", // now | schedule | draft
  isPublished: true,
  publishAt: "",
  notifyCategories: ["all"],
  author: "Investor Ally Editorial",
  readTime: "5 min read",
  focusKeyword: "",
  metaTitle: "",
  metaDescription: "",
};

function toLocalDatetimeValue(dateValue) {
  if (!dateValue) return "";
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function getPostStatus(post) {
  if (!post.isPublished) return "draft";
  if (post.publishAt && new Date(post.publishAt).getTime() > Date.now()) return "scheduled";
  return "live";
}

export default function AdminBlogsPage() {
  const [loading, setLoading] = useState(true);
  const [posts, setPosts] = useState([]);
  const [filter, setFilter] = useState("all"); // all | live | scheduled | draft
  const [search, setSearch] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_BLOG);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  async function loadBlogs() {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/admin/cms/items/blog`, { credentials: "include" });
      if (res.ok) {
        const data = (await res.json())?.data || {};
        setPosts(data.items || []);
      } else {
        toast.error("Could not load blog posts.");
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBlogs();
  }, []);

  const duplicateImages = useMemo(() => {
    const counts = new Map();
    posts.forEach((p) => {
      const url = (p.image || "").trim();
      if (!url) return;
      counts.set(url, (counts.get(url) || 0) + 1);
    });
    return new Set(Array.from(counts.entries()).filter(([, c]) => c > 1).map(([url]) => url));
  }, [posts]);

  const stats = useMemo(() => {
    let live = 0;
    let scheduled = 0;
    let draft = 0;
    posts.forEach((p) => {
      const st = getPostStatus(p);
      if (st === "live") live += 1;
      else if (st === "scheduled") scheduled += 1;
      else draft += 1;
    });
    return { total: posts.length, live, scheduled, draft, dupCount: duplicateImages.size };
  }, [posts, duplicateImages]);

  const visiblePosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((p) => {
      const st = getPostStatus(p);
      if (filter !== "all" && st !== filter) return false;
      if (!q) return true;
      return `${p.title} ${p.category} ${p.slug} ${p.metadata?.focusKeyword || ""}`.toLowerCase().includes(q);
    });
  }, [posts, filter, search]);

  function openCreate() {
    setEditingId(null);
    setForm({ ...EMPTY_BLOG, publishMode: "schedule", publishAt: presetDatetime(1, 9, 0) });
    setEditorOpen(true);
  }

  function openEdit(post) {
    const st = getPostStatus(post);
    setEditingId(post._id);
    setForm({
      title: post.title || "",
      slug: post.slug || "",
      category: post.category || "Fundraising",
      description: post.description || "",
      content: post.content || "",
      image: post.image || "",
      publishMode: st === "draft" ? "draft" : st === "scheduled" ? "schedule" : "now",
      isPublished: post.isPublished !== false,
      publishAt: toLocalDatetimeValue(post.publishAt),
      notifyCategories:
        Array.isArray(post.notifyCategories) && post.notifyCategories.length
          ? post.notifyCategories
          : post.notifyOnPublish
            ? ["all"]
            : ["none"],
      author: post.metadata?.author || "Investor Ally Editorial",
      readTime: post.metadata?.readTime || "5 min read",
      focusKeyword: post.metadata?.focusKeyword || "",
      metaTitle: post.metadata?.metaTitle || "",
      metaDescription: post.metadata?.metaDescription || "",
    });
    setEditorOpen(true);
  }

  function toggleNotifyCategory(catId) {
    setForm((prev) => {
      const current = Array.isArray(prev.notifyCategories) ? prev.notifyCategories : ["none"];
      if (catId === "all") return { ...prev, notifyCategories: ["all"] };
      if (catId === "none") return { ...prev, notifyCategories: ["none"] };
      const cleaned = current.filter((c) => c !== "all" && c !== "none");
      const next = cleaned.includes(catId) ? cleaned.filter((c) => c !== catId) : [...cleaned, catId];
      return { ...prev, notifyCategories: next.length ? next : ["none"] };
    });
  }

  async function handleUploadImage(file) {
    if (!file) return;
    setUploadingImg(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      fd.append("folder", "blog");
      const res = await fetch(`${API_URL}/upload/image`, {
        method: "POST",
        credentials: "include",
        body: fd,
      });
      const p = await res.json();
      if (!res.ok) throw new Error(p.message || "Image upload failed.");
      setForm((prev) => ({ ...prev, image: p.data.url }));
      toast.success("Unique thumbnail uploaded!");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploadingImg(false);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      let isPublished = true;
      let publishDate = new Date();
      if (form.publishMode === "draft") {
        isPublished = false;
        publishDate = form.publishAt ? new Date(form.publishAt) : new Date();
      } else if (form.publishMode === "schedule") {
        if (!form.publishAt) {
          toast.error("Please pick a scheduled date & time.");
          setSaving(false);
          return;
        }
        publishDate = new Date(form.publishAt);
      } else {
        publishDate = new Date(Date.now() - 1000);
      }
      const cats = Array.isArray(form.notifyCategories) ? form.notifyCategories : ["none"];
      const notifyOnPublish = isPublished && !cats.includes("none") && cats.length > 0;

      const payload = {
        title: form.title.trim(),
        slug: form.slug.trim(),
        category: form.category.trim(),
        description: form.description.trim(),
        content: form.content,
        image: form.image.trim(),
        isPublished,
        publishAt: form.publishMode === "draft" && !form.publishAt ? null : publishDate.toISOString(),
        notifyOnPublish,
        notifyCategories: cats,
        metadata: {
          author: form.author.trim(),
          readTime: form.readTime.trim(),
          focusKeyword: form.focusKeyword.trim(),
          metaTitle: form.metaTitle.trim(),
          metaDescription: form.metaDescription.trim(),
          publishedDate: publishDate.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }),
        },
      };
      const url = editingId ? `${API_URL}/admin/cms/items/${editingId}` : `${API_URL}/admin/cms/items/blog`;
      const method = editingId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not save blog post.");
      toast.success(editingId ? "Blog updated!" : "Blog saved!");
      setEditorOpen(false);
      await loadBlogs();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handlePublishNow(post) {
    const res = await fetch(`${API_URL}/admin/cms/items/${post._id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        isPublished: true,
        publishAt: new Date(Date.now() - 1000).toISOString(),
        metadata: {
          ...(post.metadata || {}),
          publishedDate: new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
        },
      }),
    });
    if (res.ok) {
      toast.success(`Published live: "${post.title}"`);
      await loadBlogs();
    } else {
      const p = await res.json().catch(() => ({}));
      toast.error(p.message || "Could not publish post.");
    }
  }

  async function handleDelete(post) {
    if (!window.confirm(`Delete article "${post.title}"?`)) return;
    const res = await fetch(`${API_URL}/admin/cms/items/${post._id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (res.ok) {
      toast.success("Article deleted.");
      await loadBlogs();
    } else {
      toast.error("Could not delete article.");
    }
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-950">Blog &amp; SEO Scheduler</h1>
          <p className="text-xs text-slate-500">
            Manage live &amp; scheduled articles with unique topic-matched thumbnails (duplicates blocked automatically).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/blog"
            target="_blank"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            View Live Blog <ExternalLink size={12} />
          </Link>
          <button
            type="button"
            onClick={openCreate}
            className="vuronix-gradient-btn inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold text-white"
          >
            <Plus size={14} /> New Article
          </button>
        </div>
      </div>

      {/* Stats Strip */}
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Live Now</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums">{stats.live}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Scheduled</p>
          <p className="mt-1 text-2xl font-extrabold text-sky-700 tabular-nums">{stats.scheduled}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Drafts</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-700 tabular-nums">{stats.draft}</p>
        </div>
        <div className={`rounded-xl border p-4 ${stats.dupCount > 0 ? "border-red-200 bg-red-50" : "border-emerald-200 bg-emerald-50"}`}>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">Thumbnail Check</p>
          <p className={`mt-1 text-sm font-bold ${stats.dupCount > 0 ? "text-red-700" : "text-emerald-800"}`}>
            {stats.dupCount > 0 ? `${stats.dupCount} Duplicate Image(s)` : "All Unique Covers ✓"}
          </p>
        </div>
      </div>

      {/* Filter & Search */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "all", label: `All (${stats.total})` },
            { id: "live", label: `Live (${stats.live})` },
            { id: "scheduled", label: `Scheduled (${stats.scheduled})` },
            { id: "draft", label: `Drafts (${stats.draft})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`h-8 rounded-full border px-3.5 text-xs font-semibold transition ${
                filter === t.id
                  ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:border-[#1d5744]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title or keyword..."
            className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs outline-none focus:border-[#1d5744]"
          />
        </div>
      </div>

      {/* Blog Cards Grid */}
      {loading ? (
        <PageLoader title="Loading Blog Calendar" subtitle="Checking live & scheduled SEO articles..." fullScreen={false} />
      ) : visiblePosts.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-14 text-center">
          <FileText size={28} className="mx-auto text-slate-400" />
          <p className="mt-2 text-sm font-semibold text-slate-800">No articles match this filter</p>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {visiblePosts.map((post) => {
            const st = getPostStatus(post);
            const isDup = post.image && duplicateImages.has(post.image.trim());

            return (
              <article key={post._id} className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="relative aspect-video w-full overflow-hidden rounded-none bg-slate-900">
                  {post.image ? (
                    <img src={post.image} alt={post.title} className="h-full w-full rounded-none object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-white/50">
                      <ImageIcon size={28} />
                    </div>
                  )}
                  <span
                    className={`absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold shadow ${
                      st === "live"
                        ? "bg-emerald-600 text-white"
                        : st === "scheduled"
                          ? "bg-sky-600 text-white"
                          : "bg-amber-500 text-white"
                    }`}
                  >
                    {st === "live" ? <CheckCircle2 size={10} /> : <Clock size={10} />}
                    {st.toUpperCase()}
                  </span>
                  {isDup && (
                    <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                      <AlertTriangle size={10} /> Dup Image
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-semibold">
                    <span className="text-[#1d5744]">{post.category || "Insights"}</span>
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <Calendar size={10} />
                      {post.publishAt
                        ? new Date(post.publishAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
                        : "Immediate"}
                    </span>
                  </div>

                  <h2 className="mt-1.5 line-clamp-2 text-sm font-bold leading-snug text-slate-950">{post.title}</h2>
                  {post.metadata?.focusKeyword && (
                    <p className="mt-1 text-[11px] text-slate-500">
                      SEO: <span className="font-medium text-slate-700">{post.metadata.focusKeyword}</span>
                    </p>
                  )}

                  <div className="mt-auto flex items-center gap-1.5 border-t border-slate-100 pt-3">
                    {st !== "live" && (
                      <button
                        type="button"
                        onClick={() => handlePublishNow(post)}
                        className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-[#0a2e24] px-2.5 text-[11px] font-semibold text-white hover:bg-[#124034]"
                      >
                        <Send size={11} /> Publish Now
                      </button>
                    )}
                    {st === "live" && (
                      <Link
                        href={`/blog/${post.slug}`}
                        target="_blank"
                        className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                      >
                        Open <ExternalLink size={11} />
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(post)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                      aria-label="Edit blog"
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(post)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                      aria-label="Delete blog"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Editor Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs">
          <form
            onSubmit={handleSave}
            className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-base font-bold text-slate-950">{editingId ? "Edit SEO Article" : "Create SEO Article"}</h2>
              <button type="button" onClick={() => setEditorOpen(false)} className="rounded-full p-1 text-slate-500 hover:bg-slate-100">
                <X size={18} />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-5 text-xs">
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Article title *"
                className="h-10 w-full rounded-lg border border-slate-200 px-3 outline-none focus:border-[#1d5744]"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  placeholder="url-slug (auto if empty)"
                  className="h-9 rounded-lg border border-slate-200 px-3 outline-none"
                />
                <input
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  placeholder="Category"
                  className="h-9 rounded-lg border border-slate-200 px-3 outline-none"
                />
              </div>

              {/* Explicit Publish & Push Scheduler */}
              <div className="rounded-xl border border-[#0a2e24]/20 bg-[#f4f7f1] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-[#0a2e24]">Publish &amp; Push Schedule</p>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: "now", label: "Publish Now" },
                      { id: "schedule", label: "Schedule Date & Time" },
                      { id: "draft", label: "Save as Draft" },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            publishMode: m.id,
                            publishAt:
                              m.id === "schedule" && !prev.publishAt
                                ? presetDatetime(1, 9, 0)
                                : prev.publishAt,
                          }))
                        }
                        className={`h-7 rounded-full border px-3 text-[11px] font-semibold transition ${
                          form.publishMode === m.id
                            ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                            : "border-slate-300 bg-white text-slate-700"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {form.publishMode === "schedule" && (
                  <div className="space-y-2">
                    <input
                      required
                      type="datetime-local"
                      value={form.publishAt}
                      onChange={(e) => setForm({ ...form, publishAt: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium outline-none focus:border-[#0a2e24] sm:w-64"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: "Tomorrow 9 AM", val: presetDatetime(1, 9, 0) },
                        { label: "+3 Days 9 AM", val: presetDatetime(3, 9, 0) },
                        { label: "Next Week 9 AM", val: presetDatetime(7, 9, 0) },
                      ].map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => setForm({ ...form, publishAt: p.val })}
                          className="h-7 rounded-lg border border-slate-300 bg-white px-2.5 text-[10px] font-semibold text-slate-700 hover:border-[#0a2e24]"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {form.publishMode !== "draft" && (
                  <div>
                    <p className="text-[11px] font-semibold text-slate-700">
                      Auto-send email &amp; push notification when blog goes live:
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {NOTIFY_CATEGORY_OPTIONS.map((opt) => {
                        const selected = (form.notifyCategories || ["none"]).includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => toggleNotifyCategory(opt.id)}
                            className={`h-7 rounded-full border px-2.5 text-[10px] font-semibold transition ${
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
                )}
              </div>

              <div className="rounded-lg border border-slate-200 p-3">
                <label className="flex items-center gap-1.5 font-semibold text-slate-800">
                  <ImageIcon size={13} /> Unique Cover Thumbnail (duplicates blocked)
                </label>
                <div className="mt-2 flex gap-2">
                  <input
                    value={form.image}
                    onChange={(e) => setForm({ ...form, image: e.target.value })}
                    placeholder="https://... or upload image"
                    className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 px-2.5 outline-none"
                  />
                  <label className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 font-semibold hover:bg-slate-100">
                    <Upload size={12} /> {uploadingImg ? "..." : "Upload"}
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUploadImage(e.target.files?.[0])} />
                  </label>
                </div>
              </div>

              <textarea
                rows="2"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Excerpt / summary shown on blog cards"
                className="w-full rounded-lg border border-slate-200 p-3 outline-none"
              />
              <textarea
                rows="9"
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                placeholder="Full article content (supports ## H2, ### H3, - bullets, and [Links](/startups))"
                className="w-full rounded-lg border border-slate-200 p-3 font-mono text-[11px] outline-none"
              />

              <div className="grid gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-2">
                <input
                  value={form.focusKeyword}
                  onChange={(e) => setForm({ ...form, focusKeyword: e.target.value })}
                  placeholder="Focus SEO keyword"
                  className="h-9 rounded-lg border border-slate-200 bg-white px-3 outline-none"
                />
                <input
                  value={form.author}
                  onChange={(e) => setForm({ ...form, author: e.target.value })}
                  placeholder="Author name"
                  className="h-9 rounded-lg border border-slate-200 bg-white px-3 outline-none"
                />
                <input
                  value={form.metaTitle}
                  onChange={(e) => setForm({ ...form, metaTitle: e.target.value })}
                  placeholder="SEO Meta Title (≤60 chars)"
                  className="h-9 rounded-lg border border-slate-200 bg-white px-3 outline-none sm:col-span-2"
                />
                <textarea
                  rows="2"
                  value={form.metaDescription}
                  onChange={(e) => setForm({ ...form, metaDescription: e.target.value })}
                  placeholder="SEO Meta Description (140–160 chars)"
                  className="w-full rounded-lg border border-slate-200 bg-white p-2.5 outline-none sm:col-span-2"
                />
              </div>

            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button type="button" onClick={() => setEditorOpen(false)} className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700">
                Cancel
              </button>
              <button disabled={saving} className="vuronix-gradient-btn h-9 rounded-lg px-5 text-xs font-bold text-white">
                {saving ? (
                  <ButtonLoader label="Saving..." />
                ) : form.publishMode === "schedule" ? (
                  "Schedule Article"
                ) : form.publishMode === "draft" ? (
                  "Save Draft"
                ) : editingId ? (
                  "Update & Publish"
                ) : (
                  "Publish Now"
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
