"use client";

import { useState } from "react";
import { Plus, Tag, Trash2, Users, X } from "lucide-react";
import { LEADERSHIP_ROLES } from "@/lib/config";

const PRESET_ROLE_VALUES = LEADERSHIP_ROLES.map((r) => r.value);
const SUGGESTED_TAGS = ["AI", "SaaS", "FinTech", "B2B", "D2C", "ClimateTech"];

export default function TeamAndTagsFields({
  team = [],
  onTeamChange,
  tags = [],
  onTagsChange,
}) {
  const [tagInput, setTagInput] = useState("");

  function addRoleMember(roleValue) {
    onTeamChange([
      ...team,
      { role: roleValue, name: "", email: "", linkedin: "", bio: "", isCustom: roleValue === "__custom__" },
    ]);
  }

  function updateMember(index, patch) {
    onTeamChange(team.map((m, i) => (i === index ? { ...m, ...patch } : m)));
  }

  function removeMember(index) {
    onTeamChange(team.filter((_, i) => i !== index));
  }

  function commitTag(raw) {
    const cleaned = String(raw || "").trim().replace(/^#+/, "").slice(0, 32);
    if (!cleaned) return;
    if (tags.length >= 15) return;
    const exists = tags.some((t) => t.toLowerCase() === cleaned.toLowerCase());
    if (!exists) {
      onTagsChange([...tags, cleaned]);
    }
    setTagInput("");
  }

  function handleTagKeyDown(event) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      commitTag(tagInput);
    } else if (event.key === "Backspace" && !tagInput && tags.length > 0) {
      onTagsChange(tags.slice(0, -1));
    }
  }

  function removeTag(tagToRemove) {
    onTagsChange(tags.filter((t) => t !== tagToRemove));
  }

  const unusedSuggestions = SUGGESTED_TAGS.filter(
    (s) => !tags.some((t) => t.toLowerCase() === s.toLowerCase()),
  );

  return (
    <div className="min-w-0 space-y-5">
      {/* Leadership Team Roles: Head of Marketing, HOP, HOT, HOD + Custom */}
      <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Users size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-slate-950">
                Leadership &amp; Department Heads
              </p>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                Optional
              </span>
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
              Tap a role to add their <strong>name</strong>, <strong>email</strong>, <strong>LinkedIn</strong>, and <strong>experience</strong>.
            </p>
          </div>
        </div>

        {/* Compact 2-Column Mobile Role Picker */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {LEADERSHIP_ROLES.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => addRoleMember(item.value)}
              className="inline-flex h-9 min-w-0 items-center justify-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50/40 px-2.5 text-[11px] font-semibold text-indigo-700 transition hover:border-indigo-400 hover:bg-indigo-50 sm:h-9 sm:rounded-full sm:bg-white sm:px-3.5 sm:text-xs"
            >
              <Plus size={12} className="shrink-0" />
              <span className="truncate">{item.shortLabel || item.label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => addRoleMember("__custom__")}
            className="col-span-2 inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3.5 text-[11px] font-semibold text-slate-700 transition hover:border-slate-500 hover:bg-slate-100 sm:col-span-1 sm:rounded-full sm:bg-white sm:text-xs"
          >
            <Plus size={12} className="shrink-0" /> Custom Role
          </button>
        </div>

        {team.length > 0 && (
          <div className="mt-4 space-y-3">
            {team.map((member, idx) => {
              const isCustomRole =
                member.isCustom ||
                (member.role && !PRESET_ROLE_VALUES.includes(member.role));
              const selectValue = isCustomRole ? "__custom__" : member.role || "Head of Marketing";

              return (
                <div
                  key={idx}
                  className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 sm:p-4"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 pb-2.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                      Team Member #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeMember(idx)}
                      aria-label="Remove role member"
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-600 transition hover:bg-red-50"
                    >
                      <Trash2 size={12} /> Remove
                    </button>
                  </div>

                  <div className="mt-3 grid min-w-0 gap-3 sm:grid-cols-2">
                    <label className="min-w-0 text-[11px] font-semibold text-slate-700">
                      Role / Section <span className="text-red-500">*</span>
                      <select
                        value={selectValue}
                        onChange={(e) => {
                          if (e.target.value === "__custom__") {
                            updateMember(idx, { role: "", isCustom: true });
                          } else {
                            updateMember(idx, { role: e.target.value, isCustom: false });
                          }
                        }}
                        className="mt-1 h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-indigo-400"
                      >
                        {LEADERSHIP_ROLES.map((r) => (
                          <option key={r.value} value={r.value}>{r.label}</option>
                        ))}
                        <option value="__custom__">Custom Role...</option>
                      </select>
                      {isCustomRole && (
                        <input
                          placeholder="e.g., COO, Head of Sales"
                          value={member.role === "__custom__" ? "" : member.role || ""}
                          onChange={(e) => updateMember(idx, { role: e.target.value, isCustom: true })}
                          className="mt-1.5 h-9 w-full min-w-0 rounded-xl border border-indigo-200 bg-white px-3 text-xs font-normal outline-none focus:border-indigo-400"
                        />
                      )}
                    </label>

                    <label className="min-w-0 text-[11px] font-semibold text-slate-700">
                      Full Name <span className="text-red-500">*</span>
                      <input
                        placeholder="e.g., Priya Sharma"
                        value={member.name || ""}
                        onChange={(e) => updateMember(idx, { name: e.target.value })}
                        className="mt-1 h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-xs font-normal outline-none focus:border-indigo-400"
                      />
                    </label>

                    <label className="min-w-0 text-[11px] font-semibold text-slate-700">
                      Email Address
                      <input
                        type="email"
                        placeholder="e.g., priya@company.com"
                        value={member.email || ""}
                        onChange={(e) => updateMember(idx, { email: e.target.value })}
                        className="mt-1 h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-xs font-normal outline-none focus:border-indigo-400"
                      />
                    </label>

                    <label className="min-w-0 text-[11px] font-semibold text-slate-700">
                      LinkedIn Profile URL
                      <input
                        type="text"
                        placeholder="https://linkedin.com/in/..."
                        value={member.linkedin || ""}
                        onChange={(e) => updateMember(idx, { linkedin: e.target.value })}
                        className="mt-1 h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-xs font-normal outline-none focus:border-indigo-400"
                      />
                    </label>

                    <label className="min-w-0 text-[11px] font-semibold text-slate-700 sm:col-span-2">
                      Experience / Short Note
                      <input
                        placeholder="e.g., 8 years scaling B2B growth & SaaS marketing"
                        value={member.bio || ""}
                        onChange={(e) => updateMember(idx, { bio: e.target.value })}
                        className="mt-1 h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-xs font-normal outline-none focus:border-indigo-400"
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Custom Project Tags */}
      <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <Tag size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-slate-950">Custom Project Tags</p>
              <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600 tabular-nums">
                {tags.length}/15
              </span>
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
              Add keywords so investors can discover your project faster.
            </p>
          </div>
        </div>

        {/* Overflow-proof Tag Input Row */}
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={handleTagKeyDown}
            maxLength={32}
            placeholder="Type a tag (e.g., AI, SaaS)..."
            className="h-11 w-full min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
          />
          <button
            type="button"
            onClick={() => commitTag(tagInput)}
            disabled={!tagInput.trim() || tags.length >= 15}
            className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-slate-950 px-5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-45 sm:w-auto"
          >
            <Plus size={14} /> Add Tag
          </button>
        </div>

        {/* Quick One-Tap Suggested Tags */}
        {unusedSuggestions.length > 0 && tags.length < 15 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="mr-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Quick add:
            </span>
            {unusedSuggestions.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => commitTag(item)}
                className="inline-flex items-center gap-0.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
              >
                <Plus size={10} /> {item}
              </button>
            ))}
          </div>
        )}

        {/* Added Tags */}
        {tags.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-2 border-t border-slate-100 pt-3.5">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800"
              >
                <span>#{tag}</span>
                <button
                  type="button"
                  onClick={() => removeTag(tag)}
                  aria-label={`Remove tag ${tag}`}
                  className="rounded-full p-0.5 text-emerald-700 transition hover:bg-red-100 hover:text-red-600"
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
