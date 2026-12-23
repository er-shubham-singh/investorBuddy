"use client";

import { useState } from "react";
import TiltIcon from "@/components/ui/TiltIcon";
import { LEADERSHIP_ROLES } from "@/lib/config";

const PRESET_ROLE_VALUES = LEADERSHIP_ROLES.map((r) => r.value);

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

  return (
    <div className="space-y-6">
      {/* Leadership Team Roles: Head of Marketing, HOP, HOT, HOD + Custom */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 md:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-950">
              Leadership &amp; Key Department Heads (Optional)
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Select a role like <strong>Head of Marketing</strong>, <strong>HOP</strong>, <strong>HOT</strong>, or <strong>HOD</strong> and add their <strong>name</strong>, <strong>email</strong>, <strong>LinkedIn</strong>, and <strong>experience</strong>.
            </p>
          </div>
        </div>

        {/* Quick-add role buttons */}
        <div className="mt-3 flex flex-wrap gap-2">
          {LEADERSHIP_ROLES.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => addRoleMember(item.value)}
              className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-indigo-700 shadow-xs transition hover:border-indigo-400 hover:bg-indigo-50"
            >
              <TiltIcon iconName="Plus" size={12} /> {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => addRoleMember("__custom__")}
            className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-slate-500 hover:bg-slate-100"
          >
            <TiltIcon iconName="Plus" size={12} /> Custom Role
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
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                      Team Member #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeMember(idx)}
                      aria-label="Remove role member"
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-600 transition hover:bg-red-50"
                    >
                      <TiltIcon iconName="Trash2" size={12} /> Remove
                    </button>
                  </div>

                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label className="text-[11px] font-semibold text-slate-700">
                      Role / Section *
                      <select
                        value={selectValue}
                        onChange={(e) => {
                          if (e.target.value === "__custom__") {
                            updateMember(idx, { role: "", isCustom: true });
                          } else {
                            updateMember(idx, { role: e.target.value, isCustom: false });
                          }
                        }}
                        className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800"
                      >
                        {LEADERSHIP_ROLES.map((r) => (
                          <option key={r.value} value={r.value}>{r.label}</option>
                        ))}
                        <option value="__custom__">Custom Role...</option>
                      </select>
                      {isCustomRole && (
                        <input
                          placeholder="Enter custom role (e.g., COO, Head of Sales)"
                          value={member.role === "__custom__" ? "" : member.role || ""}
                          onChange={(e) => updateMember(idx, { role: e.target.value, isCustom: true })}
                          className="mt-1.5 h-9 w-full rounded-lg border border-indigo-200 bg-indigo-50/40 px-2.5 text-xs font-normal outline-none focus:border-indigo-400"
                        />
                      )}
                    </label>

                    <label className="text-[11px] font-semibold text-slate-700">
                      Full Name *
                      <input
                        placeholder="e.g., Priya Sharma"
                        value={member.name || ""}
                        onChange={(e) => updateMember(idx, { name: e.target.value })}
                        className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-xs font-normal outline-none focus:border-indigo-400"
                      />
                    </label>

                    <label className="text-[11px] font-semibold text-slate-700">
                      Email Address
                      <input
                        type="email"
                        placeholder="e.g., priya@company.com"
                        value={member.email || ""}
                        onChange={(e) => updateMember(idx, { email: e.target.value })}
                        className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-xs font-normal outline-none focus:border-indigo-400"
                      />
                    </label>

                    <label className="text-[11px] font-semibold text-slate-700">
                      LinkedIn Profile URL
                      <input
                        type="text"
                        placeholder="e.g., https://linkedin.com/in/priyasharma"
                        value={member.linkedin || ""}
                        onChange={(e) => updateMember(idx, { linkedin: e.target.value })}
                        className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-xs font-normal outline-none focus:border-indigo-400"
                      />
                    </label>

                    <label className="text-[11px] font-semibold text-slate-700 sm:col-span-2">
                      Experience / Short Note
                      <input
                        placeholder="e.g., 8 years scaling B2B growth & SaaS marketing"
                        value={member.bio || ""}
                        onChange={(e) => updateMember(idx, { bio: e.target.value })}
                        className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-xs font-normal outline-none focus:border-indigo-400"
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
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-slate-950">
              Custom Project Tags (Optional)
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Add your own keywords (e.g., <em>AI</em>, <em>B2B SaaS</em>, <em>ClimateTech</em>) to help investors discover your project. Press Enter or click Add.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-slate-400">{tags.length}/15</span>
        </div>

        <div className="mt-3 flex gap-2">
          <input
            type="text"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={handleTagKeyDown}
            maxLength={32}
            placeholder="Type a tag and press Enter..."
            className="h-10 flex-1 rounded-xl border border-slate-200 bg-white px-3.5 text-sm outline-none focus:border-indigo-400"
          />
          <button
            type="button"
            onClick={() => commitTag(tagInput)}
            disabled={!tagInput.trim() || tags.length >= 15}
            className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl bg-slate-950 px-4 text-xs font-semibold text-white transition hover:bg-indigo-600 disabled:opacity-45"
          >
            <TiltIcon iconName="Plus" size={13} /> Add Tag
          </button>
        </div>

        {tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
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
                  className="text-emerald-700 hover:text-red-600"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
