"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  Download,
  ExternalLink,
  Image as ImageIcon,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Users,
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

const EMPTY_EVENT = {
  title: "",
  summary: "",
  description: "",
  bannerImage: "",
  category: "Pitch Day",
  mode: "Online",
  venue: "Online (Zoom / Google Meet)",
  meetingUrl: "",
  startAt: "",
  endAt: "",
  timezone: "IST (UTC+5:30)",
  organizerName: "Investor Ally",
  hostSpeaker: "",
  capacity: 0,
  registrationOpen: true,
  isFeatured: false,
  isPublished: true,
  notifyCategories: ["all"],
};

function toLocalDatetimeValue(dateValue) {
  if (!dateValue) return "";
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AdminEventsPage() {
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState([]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_EVENT);
  const [saving, setSaving] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);

  const [attendeesModal, setAttendeesModal] = useState(null); // { event, attendees }

  async function loadEvents() {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/events/admin/all`, { credentials: "include" });
      if (res.ok) {
        setEvents((await res.json())?.data?.events || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEvents();
  }, []);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_EVENT);
    setEditorOpen(true);
  }

  function openEdit(ev) {
    setEditingId(ev._id);
    setForm({
      title: ev.title || "",
      summary: ev.summary || "",
      description: ev.description || "",
      bannerImage: ev.bannerImage || "",
      category: ev.category || "Webinar",
      mode: ev.mode || "Online",
      venue: ev.venue || "",
      meetingUrl: ev.meetingUrl || "",
      startAt: toLocalDatetimeValue(ev.startAt),
      endAt: toLocalDatetimeValue(ev.endAt),
      timezone: ev.timezone || "IST (UTC+5:30)",
      organizerName: ev.organizerName || "Investor Ally",
      hostSpeaker: ev.hostSpeaker || "",
      capacity: Number(ev.capacity || 0),
      registrationOpen: ev.registrationOpen !== false,
      isFeatured: Boolean(ev.isFeatured),
      isPublished: ev.isPublished !== false,
      notifyCategories: ["all"],
    });
    setEditorOpen(true);
  }

  async function handleUploadBanner(file) {
    if (!file) return;
    setUploadingBanner(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      fd.append("folder", "events");
      const res = await fetch(`${API_URL}/upload/image`, {
        method: "POST",
        credentials: "include",
        body: fd,
      });
      const p = await res.json();
      if (!res.ok) throw new Error(p.message || "Banner upload failed.");
      setForm((prev) => ({ ...prev, bannerImage: p.data.url }));
      toast.success("Banner uploaded!");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploadingBanner(false);
    }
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
        capacity: Number(form.capacity || 0),
        startAt: form.startAt ? new Date(form.startAt).toISOString() : null,
        endAt: form.endAt ? new Date(form.endAt).toISOString() : null,
      };
      const url = editingId ? `${API_URL}/events/${editingId}` : `${API_URL}/events`;
      const method = editingId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not save event.");
      toast.success(data.message || "Event saved!");
      setEditorOpen(false);
      await loadEvents();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(ev) {
    if (!window.confirm(`Delete event "${ev.title}"?`)) return;
    const res = await fetch(`${API_URL}/events/${ev._id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (res.ok) {
      toast.success("Event deleted.");
      await loadEvents();
    } else {
      toast.error("Could not delete event.");
    }
  }

  async function openAttendees(ev) {
    const res = await fetch(`${API_URL}/events/${ev._id}/attendees`, { credentials: "include" });
    if (res.ok) {
      const data = (await res.json())?.data;
      setAttendeesModal(data);
    } else {
      toast.error("Could not load attendees.");
    }
  }

  function exportAttendeesCsv() {
    if (!attendeesModal?.attendees?.length) return;
    const rows = [
      ["Name", "Email", "Phone", "Company", "Role", "Registered At", "Note"],
      ...attendeesModal.attendees.map((a) => [
        a.name,
        a.email,
        a.phone,
        a.company,
        a.role,
        new Date(a.createdAt).toLocaleString("en-IN"),
        a.note,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v || "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(attendeesModal.event?.title || "event").replace(/[^a-z0-9]+/gi, "_")}_attendees.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-950">Events Management</h1>
          <p className="text-xs text-slate-500">
            Publish pitch days, demo days, webinars &amp; meetups — open for everyone to attend.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/events"
            target="_blank"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            View Events Page <ExternalLink size={12} />
          </Link>
          <button
            type="button"
            onClick={openCreate}
            className="vuronix-gradient-btn inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold text-white"
          >
            <Plus size={14} /> Add Event
          </button>
        </div>
      </div>

      {loading ? (
        <PageLoader title="Loading Events" subtitle="Fetching scheduled events..." fullScreen={false} />
      ) : events.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-14 text-center">
          <CalendarDays size={28} className="mx-auto text-slate-400" />
          <p className="mt-2 text-sm font-semibold text-slate-800">No events yet</p>
          <p className="mt-1 text-xs text-slate-500">Click &ldquo;Add Event&rdquo; to schedule your first community event.</p>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {events.map((ev) => (
            <div key={ev._id} className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="relative aspect-video w-full overflow-hidden rounded-none bg-[#0a2e24]">
                {ev.bannerImage ? (
                  <img src={ev.bannerImage} alt={ev.title} className="h-full w-full rounded-none object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-[#dce4c9]">
                    <CalendarDays size={36} />
                  </div>
                )}
                <span className={`absolute left-2.5 top-2.5 rounded px-2 py-0.5 text-[10px] font-bold ${ev.isPublished ? "bg-emerald-600 text-white" : "bg-amber-500 text-white"}`}>
                  {ev.isPublished ? "Published" : "Draft"}
                </span>
              </div>

              <div className="flex flex-1 flex-col p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#1d5744]">
                  {ev.category} · {ev.mode}
                </p>
                <h2 className="mt-1 line-clamp-2 text-sm font-bold text-slate-950">{ev.title}</h2>
                <p className="mt-1 text-xs text-slate-500">
                  {new Date(ev.startAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                </p>
                <p className="mt-1 flex items-center gap-1 truncate text-xs text-slate-500">
                  <MapPin size={12} className="shrink-0" /> {ev.venue}
                </p>

                <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => openAttendees(ev)}
                    className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    <Users size={12} /> {ev.attendeesCount || 0} Attending
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(ev)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                    aria-label="Edit event"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(ev)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                    aria-label="Delete event"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Event Editor Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs">
          <form
            onSubmit={handleSave}
            className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-base font-bold text-slate-950">{editingId ? "Edit Event" : "Create New Event"}</h2>
              <button type="button" onClick={() => setEditorOpen(false)} className="rounded-full p-1 text-slate-500 hover:bg-slate-100">
                <X size={18} />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-5 text-xs">
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Event title *"
                className="h-10 w-full rounded-lg border border-slate-200 px-3 outline-none focus:border-[#1d5744]"
              />
              <input
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
                placeholder="Short summary (shown on event card)"
                className="h-10 w-full rounded-lg border border-slate-200 px-3 outline-none focus:border-[#1d5744]"
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="h-10 rounded-lg border border-slate-200 px-3 outline-none"
                >
                  <option>Pitch Day</option>
                  <option>Demo Day</option>
                  <option>Webinar</option>
                  <option>Workshop</option>
                  <option>Networking</option>
                  <option>Summit</option>
                  <option>AMA</option>
                  <option>Other</option>
                </select>
                <select
                  value={form.mode}
                  onChange={(e) => setForm({ ...form, mode: e.target.value })}
                  className="h-10 rounded-lg border border-slate-200 px-3 outline-none"
                >
                  <option>Online</option>
                  <option>In-Person</option>
                  <option>Hybrid</option>
                </select>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Start Date &amp; Time *</label>
                  <input
                    required
                    type="datetime-local"
                    value={form.startAt}
                    onChange={(e) => setForm({ ...form, startAt: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">End Date &amp; Time</label>
                  <input
                    type="datetime-local"
                    value={form.endAt}
                    onChange={(e) => setForm({ ...form, endAt: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 outline-none"
                  />
                </div>
                <input
                  value={form.venue}
                  onChange={(e) => setForm({ ...form, venue: e.target.value })}
                  placeholder="Venue / City or Online platform"
                  className="h-10 rounded-lg border border-slate-200 px-3 outline-none"
                />
                <input
                  value={form.meetingUrl}
                  onChange={(e) => setForm({ ...form, meetingUrl: e.target.value })}
                  placeholder="Meeting / Join URL (optional)"
                  className="h-10 rounded-lg border border-slate-200 px-3 outline-none"
                />
                <input
                  value={form.hostSpeaker}
                  onChange={(e) => setForm({ ...form, hostSpeaker: e.target.value })}
                  placeholder="Host / Speaker name(s)"
                  className="h-10 rounded-lg border border-slate-200 px-3 outline-none"
                />
                <input
                  type="number"
                  min="0"
                  value={form.capacity}
                  onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                  placeholder="Capacity (0 = unlimited)"
                  className="h-10 rounded-lg border border-slate-200 px-3 outline-none"
                />
              </div>

              <div className="rounded-lg border border-slate-200 p-3">
                <label className="flex items-center gap-1.5 font-semibold text-slate-800">
                  <ImageIcon size={13} /> Event Banner (16:9)
                </label>
                <div className="mt-2 flex gap-2">
                  <input
                    value={form.bannerImage}
                    onChange={(e) => setForm({ ...form, bannerImage: e.target.value })}
                    placeholder="https://... or upload banner"
                    className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 px-2.5 outline-none"
                  />
                  <label className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 font-semibold hover:bg-slate-100">
                    <Upload size={12} /> {uploadingBanner ? "..." : "Upload"}
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUploadBanner(e.target.files?.[0])} />
                  </label>
                </div>
              </div>

              <textarea
                rows="4"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Full event agenda & details..."
                className="w-full rounded-lg border border-slate-200 p-3 outline-none focus:border-[#1d5744]"
              />

              {/* Notification Audience Category Selector */}
              <div className="rounded-xl border border-[#0a2e24]/15 bg-[#f4f7f1] p-4">
                <p className="font-bold text-[#0a2e24]">
                  Send Email &amp; Push Notification To (when publishing)
                </p>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  Choose one or more user categories to notify when this event goes live.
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

              <div className="flex flex-wrap gap-5">
                <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={form.isPublished}
                    onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                  />
                  Published
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={form.registrationOpen}
                    onChange={(e) => setForm({ ...form, registrationOpen: e.target.checked })}
                  />
                  Open for all to attend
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
                {saving ? <ButtonLoader label="Saving..." /> : editingId ? "Save Changes" : "Publish Event"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Attendees Modal */}
      {attendeesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs">
          <div className="flex max-h-[85dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
              <div>
                <h2 className="text-base font-bold text-slate-950">Attendees — {attendeesModal.event?.title}</h2>
                <p className="text-xs text-slate-500">{attendeesModal.attendees?.length || 0} registered</p>
              </div>
              <div className="flex items-center gap-2">
                {attendeesModal.attendees?.length > 0 && (
                  <button
                    type="button"
                    onClick={exportAttendeesCsv}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800"
                  >
                    <Download size={12} /> CSV
                  </button>
                )}
                <button type="button" onClick={() => setAttendeesModal(null)} className="rounded-full p-1 text-slate-500 hover:bg-slate-100">
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-auto p-4">
              {!attendeesModal.attendees?.length ? (
                <p className="py-12 text-center text-xs text-slate-500">No attendees registered yet.</p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[11px] text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">Name</th>
                      <th className="py-2 pr-3">Email</th>
                      <th className="py-2 pr-3">Phone</th>
                      <th className="py-2 pr-3">Company / Role</th>
                      <th className="py-2">Registered</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {attendeesModal.attendees.map((a) => (
                      <tr key={a._id}>
                        <td className="py-2.5 pr-3 font-semibold text-slate-900">{a.name}</td>
                        <td className="py-2.5 pr-3 text-slate-600">{a.email}</td>
                        <td className="py-2.5 pr-3 text-slate-600">{a.phone || "—"}</td>
                        <td className="py-2.5 pr-3 text-slate-600">
                          {[a.company, a.role].filter(Boolean).join(" · ") || "—"}
                        </td>
                        <td className="py-2.5 text-slate-400">
                          {new Date(a.createdAt).toLocaleDateString("en-IN")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
