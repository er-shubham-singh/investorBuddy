"use client";

import { Award, Briefcase, GraduationCap, Plus, Trash2 } from "lucide-react";

export function makeBlankExperience() {
  return {
    companyName: "",
    designation: "",
    startDate: "",
    endDate: "",
    currentlyWorking: false,
  };
}

export function makeBlankEducation() {
  return {
    collegeName: "",
    degree: "",
    duration: "",
    status: "completed",
  };
}

export function makeBlankCertification() {
  return {
    name: "",
    issuer: "",
    date: "",
    credentialUrl: "",
  };
}

export default function StructuredCandidateFields({ formState, setFormState }) {
  const experienceType = formState.experienceType || "fresher";
  const workExperiences = Array.isArray(formState.workExperiences) && formState.workExperiences.length
    ? formState.workExperiences
    : [makeBlankExperience()];
  const educations = Array.isArray(formState.educations) && formState.educations.length
    ? formState.educations
    : [makeBlankEducation()];
  const certifications = Array.isArray(formState.certifications) ? formState.certifications : [];

  function setWorkExp(index, patch) {
    setFormState((prev) => {
      const list = Array.isArray(prev.workExperiences) && prev.workExperiences.length
        ? [...prev.workExperiences]
        : [makeBlankExperience()];
      list[index] = { ...list[index], ...patch };
      return { ...prev, workExperiences: list };
    });
  }

  function addWorkExp() {
    setFormState((prev) => ({
      ...prev,
      workExperiences: [
        ...(Array.isArray(prev.workExperiences) ? prev.workExperiences : []),
        makeBlankExperience(),
      ],
    }));
  }

  function removeWorkExp(index) {
    setFormState((prev) => {
      const next = (prev.workExperiences || []).filter((_, i) => i !== index);
      return { ...prev, workExperiences: next.length ? next : [makeBlankExperience()] };
    });
  }

  function setEducation(index, patch) {
    setFormState((prev) => {
      const list = Array.isArray(prev.educations) && prev.educations.length
        ? [...prev.educations]
        : [makeBlankEducation()];
      list[index] = { ...list[index], ...patch };
      return { ...prev, educations: list };
    });
  }

  function addEducation() {
    setFormState((prev) => ({
      ...prev,
      educations: [
        ...(Array.isArray(prev.educations) ? prev.educations : []),
        makeBlankEducation(),
      ],
    }));
  }

  function removeEducation(index) {
    setFormState((prev) => {
      const next = (prev.educations || []).filter((_, i) => i !== index);
      return { ...prev, educations: next.length ? next : [makeBlankEducation()] };
    });
  }

  function setCertification(index, patch) {
    setFormState((prev) => {
      const list = [...(prev.certifications || [])];
      list[index] = { ...list[index], ...patch };
      return { ...prev, certifications: list };
    });
  }

  function addCertification() {
    setFormState((prev) => ({
      ...prev,
      certifications: [...(prev.certifications || []), makeBlankCertification()],
    }));
  }

  function removeCertification(index) {
    setFormState((prev) => ({
      ...prev,
      certifications: (prev.certifications || []).filter((_, i) => i !== index),
    }));
  }

  return (
    <div className="space-y-4">
      {/* ── EXPERIENCE: FRESHER / EXPERIENCED ── */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
            <Briefcase size={13} className="text-[#1d5744]" /> Experience Status *
          </span>
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            {[
              ["fresher", "Fresher"],
              ["experienced", "Experienced"],
            ].map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() =>
                  setFormState((prev) => ({
                    ...prev,
                    experienceType: val,
                    workExperiences:
                      val === "experienced" && !(prev.workExperiences || []).length
                        ? [makeBlankExperience()]
                        : prev.workExperiences,
                  }))
                }
                className={`rounded-md px-3 py-1 text-[11px] font-bold transition ${
                  experienceType === val
                    ? "bg-[#0a2e24] text-white"
                    : "text-slate-600 hover:text-slate-950"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {experienceType === "fresher" ? (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-[11px] text-emerald-900">
            Applying as a <strong>Fresher</strong>. You can still add internships, degrees, and certifications below!
          </p>
        ) : (
          <div className="space-y-3">
            {/* Total Experience: Years & Months */}
            <div className="grid grid-cols-2 gap-2.5">
              <label className="text-[11px] font-semibold text-slate-700">
                Total Experience (Years) *
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={formState.totalExperienceYears ?? ""}
                  onChange={(e) =>
                    setFormState({ ...formState, totalExperienceYears: e.target.value })
                  }
                  placeholder="e.g., 2"
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#1d5744]"
                />
              </label>
              <label className="text-[11px] font-semibold text-slate-700">
                Months
                <input
                  type="number"
                  min={0}
                  max={11}
                  value={formState.totalExperienceMonths ?? ""}
                  onChange={(e) =>
                    setFormState({ ...formState, totalExperienceMonths: e.target.value })
                  }
                  placeholder="e.g., 6"
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#1d5744]"
                />
              </label>
            </div>

            {/* Multiple Companies List */}
            <div className="space-y-2.5">
              {workExperiences.map((exp, idx) => (
                <div
                  key={`exp-${idx}`}
                  className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#0a2e24]">
                      Company #{idx + 1}
                    </span>
                    {workExperiences.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeWorkExp(idx)}
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-600 hover:underline"
                      >
                        <Trash2 size={11} /> Remove
                      </button>
                    )}
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      required
                      value={exp.companyName}
                      onChange={(e) => setWorkExp(idx, { companyName: e.target.value })}
                      placeholder="Company Name *"
                      className="h-9 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                    />
                    <input
                      required
                      value={exp.designation}
                      onChange={(e) => setWorkExp(idx, { designation: e.target.value })}
                      placeholder="Designation / Role *"
                      className="h-9 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
                    />
                    <label className="text-[10px] font-semibold text-slate-500">
                      Start Date *
                      <input
                        type="month"
                        required
                        value={exp.startDate}
                        onChange={(e) => setWorkExp(idx, { startDate: e.target.value })}
                        className="mt-0.5 h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-normal text-slate-900 outline-none focus:border-[#1d5744]"
                      />
                    </label>
                    <label className="text-[10px] font-semibold text-slate-500">
                      End Date {exp.currentlyWorking ? "(Present)" : "*"}
                      <input
                        type="month"
                        required={!exp.currentlyWorking}
                        disabled={exp.currentlyWorking}
                        value={exp.currentlyWorking ? "" : exp.endDate}
                        onChange={(e) => setWorkExp(idx, { endDate: e.target.value })}
                        className="mt-0.5 h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-normal text-slate-900 outline-none focus:border-[#1d5744] disabled:bg-slate-100 disabled:text-slate-400"
                      />
                    </label>
                  </div>

                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-[#1d5744]">
                    <input
                      type="checkbox"
                      checked={Boolean(exp.currentlyWorking)}
                      onChange={(e) =>
                        setWorkExp(idx, {
                          currentlyWorking: e.target.checked,
                          endDate: e.target.checked ? "" : exp.endDate,
                        })
                      }
                    />
                    Still working here
                  </label>
                </div>
              ))}

              <button
                type="button"
                onClick={addWorkExp}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-dashed border-[#1d5744]/50 bg-white px-3 text-[11px] font-bold text-[#0a2e24] transition hover:bg-[#f4f8f1]"
              >
                <Plus size={12} /> Add Another Company
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── EDUCATION (MULTIPLE DEGREES + PURSUING/COMPLETED) ── */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
          <GraduationCap size={14} className="text-violet-700" /> Education *
        </span>

        <div className="space-y-2.5">
          {educations.map((ed, idx) => (
            <div
              key={`edu-${idx}`}
              className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-violet-800">
                  Degree #{idx + 1}
                </span>
                {educations.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeEducation(idx)}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-600 hover:underline"
                  >
                    <Trash2 size={11} /> Remove
                  </button>
                )}
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  required={idx === 0}
                  value={ed.collegeName}
                  onChange={(e) => setEducation(idx, { collegeName: e.target.value })}
                  placeholder="College / University Name *"
                  className="h-9 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-violet-500"
                />
                <input
                  required={idx === 0}
                  value={ed.degree}
                  onChange={(e) => setEducation(idx, { degree: e.target.value })}
                  placeholder="Degree (e.g., B.Tech CSE, MBA) *"
                  className="h-9 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-violet-500"
                />
                <input
                  required={idx === 0}
                  value={ed.duration}
                  onChange={(e) => setEducation(idx, { duration: e.target.value })}
                  placeholder="Duration (e.g., 2021 – 2025)"
                  className="h-9 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-violet-500"
                />
                <div className="inline-flex h-9 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                  {[
                    ["completed", "Completed"],
                    ["pursuing", "Pursuing"],
                  ].map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setEducation(idx, { status: val })}
                      className={`flex-1 rounded-md text-[11px] font-bold transition ${
                        (ed.status || "completed") === val
                          ? val === "pursuing"
                            ? "bg-amber-500 text-white"
                            : "bg-emerald-700 text-white"
                          : "text-slate-600"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={addEducation}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-dashed border-violet-400 bg-white px-3 text-[11px] font-bold text-violet-800 transition hover:bg-violet-50"
          >
            <Plus size={12} /> Add Another Degree
          </button>
        </div>
      </div>

      {/* ── CERTIFICATIONS (OPTIONAL MULTIPLE) ── */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
            <Award size={14} className="text-amber-600" /> Certifications{" "}
            <span className="font-normal text-slate-400">(Optional)</span>
          </span>
          <button
            type="button"
            onClick={addCertification}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 text-[11px] font-bold text-amber-800 hover:bg-amber-50"
          >
            <Plus size={11} /> Add Certification
          </button>
        </div>

        {certifications.length > 0 && (
          <div className="space-y-2">
            {certifications.map((ct, idx) => (
              <div
                key={`cert-${idx}`}
                className="space-y-2 rounded-xl border border-slate-200 bg-white p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-amber-800">
                    Certification #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeCertification(idx)}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-600 hover:underline"
                  >
                    <Trash2 size={11} /> Remove
                  </button>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    value={ct.name}
                    onChange={(e) => setCertification(idx, { name: e.target.value })}
                    placeholder="Certificate Name *"
                    className="h-9 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-amber-500"
                  />
                  <input
                    value={ct.issuer}
                    onChange={(e) => setCertification(idx, { issuer: e.target.value })}
                    placeholder="Issuer (e.g., AWS, Coursera)"
                    className="h-9 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-amber-500"
                  />
                  <input
                    value={ct.date}
                    onChange={(e) => setCertification(idx, { date: e.target.value })}
                    placeholder="Date / Year (e.g., Mar 2025)"
                    className="h-9 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-amber-500"
                  />
                  <input
                    value={ct.credentialUrl}
                    onChange={(e) => setCertification(idx, { credentialUrl: e.target.value })}
                    placeholder="Credential URL (optional)"
                    className="h-9 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
