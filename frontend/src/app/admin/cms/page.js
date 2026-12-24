"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Briefcase,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  HelpCircle,
  Mail,
  MessageSquareQuote,
  Plus,
  RefreshCw,
  Rocket,
  Save,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { toast } from "@/components/ui/ToastProvider";
import { API_URL } from "@/lib/config";

const TABS = [
  { id: "pages", label: "Pages Text", icon: FileText },
  { id: "service", label: "Services", icon: Rocket },
  { id: "blog", label: "Blog", icon: FileText },
  { id: "career", label: "Careers", icon: Briefcase },
  { id: "applications", label: "Applications", icon: Users },
  { id: "partner", label: "Partners", icon: Sparkles },
  { id: "testimonial", label: "Testimonials", icon: MessageSquareQuote },
  { id: "faq", label: "FAQs", icon: HelpCircle },
];

const PUBLIC_LINKS = {
  service: "/services",
  blog: "/blog",
  career: "/careers",
  partner: "/partners",
  testimonial: "/testimonials",
  faq: "/faqs",
  about: "/about",
  contact: "/contact",
  privacy: "/privacy",
  terms: "/terms",
};

const BLANK_ITEM = {
  title: "",
  subtitle: "",
  category: "",
  description: "",
  content: "",
  image: "",
  videoUrl: "",
  linkUrl: "",
  order: 0,
  isPublished: true,
  featuresText: "",
  rating: 5,
  location: "",
  jobType: "Full-Time",
  experience: "",
  compensation: "",
  author: "Investor Ally Team",
  readTime: "4 min read",
};

export default function AdminCmsPage() {
  const [activeTab, setActiveTab] = useState("pages");
  const [pageKey, setPageKey] = useState("about");
  const [pageJson, setPageJson] = useState(null);
  const [savingPage, setSavingPage] = useState(false);

  const [items, setItems] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingItem, setSavingItem] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(BLANK_ITEM);

  async function loadPage(key) {
    setLoading(true);
    try {
      const r = await fetch(`${API_URL}/cms/pages/${key}`);
      const p = await r.json();
      setPageJson(p?.data?.content || {});
    } catch {
      toast.error("Unable to load page content.");
    } finally {
      setLoading(false);
    }
  }

  async function loadItems(type) {
    setLoading(true);
    try {
      const r = await fetch(`${API_URL}/admin/cms/items/${type}`, { credentials: "include" });
      if (!r.ok) throw new Error("Unable to fetch CMS items");
      const p = await r.json();
      setItems(p?.data?.items || []);
    } catch (err) {
      toast.error(err.message || "Unable to fetch CMS items.");
    } finally {
      setLoading(false);
    }
  }

  async function loadApplications() {
    setLoading(true);
    try {
      const r = await fetch(`${API_URL}/admin/cms/applications`, { credentials: "include" });
      if (!r.ok) throw new Error("Unable to load job applications");
      const p = await r.json();
      setApplications(p?.data?.applications || []);
    } catch (err) {
      toast.error(err.message || "Unable to fetch applications.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setEditingId(null);
    setForm(BLANK_ITEM);
    if (activeTab === "pages") loadPage(pageKey);
    else if (activeTab === "applications") loadApplications();
    else loadItems(activeTab);
  }, [activeTab, pageKey]);

  async function handleSavePage(event) {
    event.preventDefault();
    setSavingPage(true);
    try {
      const r = await fetch(`${API_URL}/admin/cms/pages/${pageKey}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ data: pageJson }),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Failed to update page");
      toast.success(p.message || "Page updated live!");
    } catch (err) {
      toast.error(err.message || "Save failed.");
    } finally {
      setSavingPage(false);
    }
  }

  function startEditItem(item) {
    setEditingId(item._id);
    const meta = item.metadata || {};
    setForm({
      title: item.title || "",
      subtitle: item.subtitle || "",
      category: item.category || "",
      description: item.description || "",
      content: item.content || "",
      image: item.image || "",
      videoUrl: item.videoUrl || "",
      linkUrl: item.linkUrl || "",
      order: item.order || 0,
      isPublished: item.isPublished !== false,
      featuresText: Array.isArray(meta.features) ? meta.features.join("\n") : "",
      rating: meta.rating || 5,
      location: meta.location || "",
      jobType: meta.jobType || "Full-Time",
      experience: meta.experience || "",
      compensation: meta.compensation || "",
      author: meta.author || "Investor Ally Team",
      readTime: meta.readTime || "4 min read",
    });
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSaveItem(event) {
    event.preventDefault();
    if (!form.title.trim()) {
      toast.error("Title is required.");
      return;
    }
    setSavingItem(true);
    try {
      const metadata = {};
      if (activeTab === "service") {
        metadata.features = form.featuresText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean);
      } else if (activeTab === "testimonial") {
        metadata.rating = Math.min(5, Math.max(1, Number(form.rating || 5)));
        metadata.company = form.subtitle;
      } else if (activeTab === "career") {
        metadata.location = form.location;
        metadata.jobType = form.jobType;
        metadata.experience = form.experience;
        metadata.compensation = form.compensation;
      } else if (activeTab === "blog") {
        metadata.author = form.author;
        metadata.readTime = form.readTime;
        metadata.publishedDate = new Date().toLocaleDateString("en-IN", { month: "short", year: "numeric" });
      }

      const body = {
        title: form.title.trim(),
        subtitle: form.subtitle.trim(),
        category: form.category.trim(),
        description: form.description.trim(),
        content: form.content,
        image: form.image.trim(),
        videoUrl: form.videoUrl.trim(),
        linkUrl: form.linkUrl.trim(),
        order: Number(form.order || 0),
        isPublished: form.isPublished,
        metadata,
      };

      const url = editingId
        ? `${API_URL}/admin/cms/items/${editingId}`
        : `${API_URL}/admin/cms/items/${activeTab}`;
      const method = editingId ? "PATCH" : "POST";

      const r = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      const p = await r.json();
      if (!r.ok) throw new Error(p.message || "Unable to save item");
      toast.success(editingId ? "Updated live!" : "Created & published!");
      setEditingId(null);
      setForm(BLANK_ITEM);
      await loadItems(activeTab);
    } catch (err) {
      toast.error(err.message || "Save failed.");
    } finally {
      setSavingItem(false);
    }
  }

  async function togglePublished(item) {
    const r = await fetch(`${API_URL}/admin/cms/items/${item._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ isPublished: !item.isPublished }),
    });
    if (r.ok) {
      toast.success(!item.isPublished ? "Published live" : "Moved to draft");
      loadItems(activeTab);
    }
  }

  async function deleteItem(item) {
    if (!window.confirm(`Delete "${item.title}"?`)) return;
    const r = await fetch(`${API_URL}/admin/cms/items/${item._id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (r.ok) {
      toast.success("Item deleted.");
      loadItems(activeTab);
    }
  }

  async function updateAppStatus(id, status) {
    const r = await fetch(`${API_URL}/admin/cms/applications/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status }),
    });
    if (r.ok) {
      toast.success(`Application marked ${status}.`);
      loadApplications();
    }
  }

  async function deleteApp(id, name) {
    if (!window.confirm(`Delete application from "${name}"?`)) return;
    const r = await fetch(`${API_URL}/admin/cms/applications/${id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (r.ok) {
      toast.success("Application deleted.");
      loadApplications();
    }
  }

  function updateSection(idx, field, value) {
    setPageJson((prev) => {
      const nextSections = [...(prev?.sections || [])];
      nextSections[idx] = { ...nextSections[idx], [field]: value };
      return { ...prev, sections: nextSections };
    });
  }

  return (
    <div className="space-y-6 p-4 sm:p-5 md:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            <FileText size={13} /> Content Management System
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 md:text-3xl">
            Website CMS
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Edit About, Contact, Legal pages, Services, Blog, Careers, Partners, Testimonials, FAQs, and Job Applications — updates go live immediately.
          </p>
        </div>
        {(PUBLIC_LINKS[activeTab] || (activeTab === "pages" && PUBLIC_LINKS[pageKey])) && (
          <Link
            href={activeTab === "pages" ? PUBLIC_LINKS[pageKey] : PUBLIC_LINKS[activeTab]}
            target="_blank"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
          >
            View Live Page <ArrowUpRight size={14} />
          </Link>
        )}
      </header>

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? "bg-slate-950 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
              }`}
            >
              <Icon size={14} className={active ? "text-emerald-300" : "text-slate-400"} />
              {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <PageLoader title="Loading CMS Content" subtitle="Fetching live website records..." fullScreen={false} />
      ) : activeTab === "pages" ? (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {[
              ["about", "About Us"],
              ["contact", "Contact Info"],
              ["privacy", "Privacy Policy"],
              ["terms", "Terms of Service"],
            ].map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPageKey(k)}
                className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                  pageKey === k
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {pageJson && (
            <form onSubmit={handleSavePage} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              {pageKey === "about" && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-xs font-semibold text-slate-700">
                      Eyebrow Label
                      <input
                        value={pageJson.eyebrow || ""}
                        onChange={(e) => setPageJson((p) => ({ ...p, eyebrow: e.target.value }))}
                        className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"
                      />
                    </label>
                    <label className="text-xs font-semibold text-slate-700">
                      Banner Image URL (Optional)
                      <input
                        value={pageJson.bannerImage || ""}
                        onChange={(e) => setPageJson((p) => ({ ...p, bannerImage: e.target.value }))}
                        placeholder="https://..."
                        className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"
                      />
                    </label>
                  </div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Main Heading
                    <input
                      value={pageJson.heading || ""}
                      onChange={(e) => setPageJson((p) => ({ ...p, heading: e.target.value }))}
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-slate-700">
                    Introduction Description
                    <textarea
                      rows="3"
                      value={pageJson.description || ""}
                      onChange={(e) => setPageJson((p) => ({ ...p, description: e.target.value }))}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal"
                    />
                  </label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-xs font-semibold text-slate-700">
                      Mission Statement
                      <textarea
                        rows="3"
                        value={pageJson.mission || ""}
                        onChange={(e) => setPageJson((p) => ({ ...p, mission: e.target.value }))}
                        className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal"
                      />
                    </label>
                    <label className="text-xs font-semibold text-slate-700">
                      Vision Statement
                      <textarea
                        rows="3"
                        value={pageJson.vision || ""}
                        onChange={(e) => setPageJson((p) => ({ ...p, vision: e.target.value }))}
                        className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal"
                      />
                    </label>
                  </div>
                </>
              )}

              {pageKey === "contact" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                    Page Heading
                    <input
                      value={pageJson.heading || ""}
                      onChange={(e) => setPageJson((p) => ({ ...p, heading: e.target.value }))}
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                    Subheading
                    <input
                      value={pageJson.subheading || ""}
                      onChange={(e) => setPageJson((p) => ({ ...p, subheading: e.target.value }))}
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Support Email
                    <input
                      value={pageJson.email || ""}
                      onChange={(e) => setPageJson((p) => ({ ...p, email: e.target.value }))}
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Phone Number
                    <input
                      value={pageJson.phone || ""}
                      onChange={(e) => setPageJson((p) => ({ ...p, phone: e.target.value }))}
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Business Address
                    <input
                      value={pageJson.address || ""}
                      onChange={(e) => setPageJson((p) => ({ ...p, address: e.target.value }))}
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Support Hours
                    <input
                      value={pageJson.hours || ""}
                      onChange={(e) => setPageJson((p) => ({ ...p, hours: e.target.value }))}
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"
                    />
                  </label>
                </div>
              )}

              {(pageKey === "privacy" || pageKey === "terms") && (
                <div className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-xs font-semibold text-slate-700">
                      Document Title
                      <input
                        value={pageJson.title || ""}
                        onChange={(e) => setPageJson((p) => ({ ...p, title: e.target.value }))}
                        className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"
                      />
                    </label>
                    <label className="text-xs font-semibold text-slate-700">
                      Last Updated Label
                      <input
                        value={pageJson.lastUpdated || ""}
                        onChange={(e) => setPageJson((p) => ({ ...p, lastUpdated: e.target.value }))}
                        className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"
                      />
                    </label>
                  </div>

                  {(pageJson.sections || []).map((sec, idx) => (
                    <div key={idx} className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase text-slate-500">
                          Section #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setPageJson((p) => ({
                              ...p,
                              sections: (p.sections || []).filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-xs font-semibold text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                      <input
                        value={sec.heading || ""}
                        onChange={(e) => updateSection(idx, "heading", e.target.value)}
                        placeholder="Section heading"
                        className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold"
                      />
                      <textarea
                        rows="3"
                        value={sec.body || ""}
                        onChange={(e) => updateSection(idx, "body", e.target.value)}
                        placeholder="Section content..."
                        className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm"
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setPageJson((p) => ({
                        ...p,
                        sections: [...(p.sections || []), { heading: "", body: "" }],
                      }))
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-dashed border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Plus size={14} /> Add Section
                  </button>
                </div>
              )}

              <button
                disabled={savingPage}
                className="vuronix-gradient-btn inline-flex h-11 items-center gap-2 rounded-xl px-6 text-sm font-semibold text-white disabled:opacity-65"
              >
                {savingPage ? <ButtonLoader label="Saving..." /> : <><Save size={15} /> Save &amp; Publish Live</>}
              </button>
            </form>
          )}
        </div>
      ) : activeTab === "applications" ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-bold text-slate-950">
              Job Applications ({applications.length})
            </h2>
            <button onClick={loadApplications} className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600">
              <RefreshCw size={13} /> Refresh
            </button>
          </div>
          {applications.length === 0 ? (
            <p className="px-5 py-14 text-center text-sm text-slate-500">No job applications received yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {applications.map((app) => (
                <div key={app._id} className="flex flex-col gap-3 p-5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-950">{app.name}</span>
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                        {app.jobTitle}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      {app.email} {app.phone ? `· ${app.phone}` : ""} {app.experience ? `· ${app.experience}` : ""}
                    </p>
                    {(app.linkedin || app.portfolio) && (
                      <div className="flex flex-wrap gap-3 text-xs">
                        {app.linkedin && (
                          <a href={/^https?:\/\//i.test(app.linkedin) ? app.linkedin : `https://${app.linkedin}`} target="_blank" rel="noreferrer" className="font-semibold text-indigo-600 hover:underline">
                            LinkedIn ↗
                          </a>
                        )}
                        {app.portfolio && (
                          <a href={/^https?:\/\//i.test(app.portfolio) ? app.portfolio : `https://${app.portfolio}`} target="_blank" rel="noreferrer" className="font-semibold text-emerald-700 hover:underline">
                            Portfolio / Resume ↗
                          </a>
                        )}
                      </div>
                    )}
                    {app.coverLetter && (
                      <p className="mt-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                        {app.coverLetter}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <select
                      value={app.status}
                      onChange={(e) => updateAppStatus(app._id, e.target.value)}
                      className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold"
                    >
                      <option value="new">New</option>
                      <option value="shortlisted">Shortlisted</option>
                      <option value="interview">Interview</option>
                      <option value="hired">Hired</option>
                      <option value="rejected">Rejected</option>
                    </select>
                    <a
                      href={`mailto:${app.email}?subject=${encodeURIComponent(`Your application for ${app.jobTitle}`)}`}
                      className="inline-flex h-9 items-center gap-1 rounded-xl bg-slate-950 px-3 text-xs font-semibold text-white"
                    >
                      <Mail size={12} /> Reply
                    </a>
                    <button
                      onClick={() => deleteApp(app._id, app.name)}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-700"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-12">
          {/* Create / Edit Item Form */}
          <form onSubmit={handleSaveItem} className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold capitalize text-slate-950">
                {editingId ? `Edit ${activeTab}` : `Add ${activeTab}`}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={() => { setEditingId(null); setForm(BLANK_ITEM); }}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <input
              required
              placeholder={activeTab === "faq" ? "Question *" : activeTab === "testimonial" ? "Person Name *" : "Title *"}
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-indigo-500"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                placeholder="Category (e.g., Startups)"
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-indigo-500"
              />
              <input
                placeholder={activeTab === "testimonial" ? "Role & Company" : "Subtitle (optional)"}
                value={form.subtitle}
                onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-indigo-500"
              />
            </div>

            <textarea
              rows="3"
              placeholder={activeTab === "faq" ? "Answer *" : activeTab === "testimonial" ? "Feedback quote *" : "Short description *"}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-indigo-500"
            />

            {activeTab === "blog" && (
              <>
                <textarea
                  rows="5"
                  placeholder="Full article body..."
                  value={form.content}
                  onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-indigo-500"
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <input placeholder="Author" value={form.author} onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))} className="h-10 rounded-xl border border-slate-200 px-3 text-xs" />
                  <input placeholder="Read time (e.g., 4 min)" value={form.readTime} onChange={(e) => setForm((f) => ({ ...f, readTime: e.target.value }))} className="h-10 rounded-xl border border-slate-200 px-3 text-xs" />
                </div>
              </>
            )}

            {activeTab === "service" && (
              <textarea
                rows="3"
                placeholder="Key features (one per line)"
                value={form.featuresText}
                onChange={(e) => setForm((f) => ({ ...f, featuresText: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 p-3 text-xs outline-none focus:border-indigo-500"
              />
            )}

            {activeTab === "career" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <input placeholder="Location (e.g., Remote)" value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} className="h-10 rounded-xl border border-slate-200 px-3 text-xs" />
                <select value={form.jobType} onChange={(e) => setForm((f) => ({ ...f, jobType: e.target.value }))} className="h-10 rounded-xl border border-slate-200 px-3 text-xs">
                  <option>Full-Time</option>
                  <option>Part-Time</option>
                  <option>Internship</option>
                  <option>Contract</option>
                </select>
                <input placeholder="Experience (e.g., 1–3 yrs)" value={form.experience} onChange={(e) => setForm((f) => ({ ...f, experience: e.target.value }))} className="h-10 rounded-xl border border-slate-200 px-3 text-xs" />
                <input placeholder="Compensation" value={form.compensation} onChange={(e) => setForm((f) => ({ ...f, compensation: e.target.value }))} className="h-10 rounded-xl border border-slate-200 px-3 text-xs" />
              </div>
            )}

            {activeTab === "testimonial" && (
              <select value={form.rating} onChange={(e) => setForm((f) => ({ ...f, rating: Number(e.target.value) }))} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs">
                <option value={5}>★★★★★ (5 / 5)</option>
                <option value={4}>★★★★☆ (4 / 5)</option>
                <option value={3}>★★★☆☆ (3 / 5)</option>
              </select>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <input placeholder="Image / Logo URL (optional)" value={form.image} onChange={(e) => setForm((f) => ({ ...f, image: e.target.value }))} className="h-10 rounded-xl border border-slate-200 px-3 text-xs" />
              <input placeholder="External Link / Video URL" value={form.linkUrl} onChange={(e) => setForm((f) => ({ ...f, linkUrl: e.target.value }))} className="h-10 rounded-xl border border-slate-200 px-3 text-xs" />
            </div>

            <div className="flex items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm((f) => ({ ...f, isPublished: e.target.checked }))} className="h-4 w-4 accent-emerald-600" />
                Published (Visible Live)
              </label>
              <input type="number" placeholder="Order" value={form.order} onChange={(e) => setForm((f) => ({ ...f, order: e.target.value }))} className="h-9 w-20 rounded-lg border border-slate-200 px-2.5 text-xs" />
            </div>

            <button disabled={savingItem} className="vuronix-gradient-btn h-11 w-full rounded-xl text-sm font-semibold text-white disabled:opacity-65">
              {savingItem ? <ButtonLoader label="Saving..." /> : editingId ? "Update Item" : `Add ${activeTab}`}
            </button>
          </form>

          {/* Items List */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm xl:col-span-7">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-bold capitalize text-slate-950">
                {activeTab}s ({items.length})
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <CheckCircle2 size={13} /> Synced Live
              </span>
            </div>

            {items.length === 0 ? (
              <p className="px-5 py-14 text-center text-sm text-slate-500">No entries yet — create one on the left.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {items.map((item) => (
                  <div key={item._id} className="flex flex-col gap-3 p-4 transition hover:bg-slate-50 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-slate-950">{item.title}</p>
                        {item.category && (
                          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                            {item.category}
                          </span>
                        )}
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${item.isPublished ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                          {item.isPublished ? "Live" : "Draft"}
                        </span>
                      </div>
                      {item.subtitle && <p className="mt-0.5 text-xs font-medium text-slate-500">{item.subtitle}</p>}
                      {item.description && <p className="mt-1 line-clamp-2 text-xs text-slate-600">{item.description}</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEditItem(item)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => togglePublished(item)}
                        title={item.isPublished ? "Unpublish" : "Publish"}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                      >
                        {item.isPublished ? <Eye size={13} /> : <EyeOff size={13} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteItem(item)}
                        aria-label={`Delete ${item.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
