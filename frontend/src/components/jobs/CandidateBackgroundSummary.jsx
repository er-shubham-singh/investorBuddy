"use client";

import { Award, Briefcase, Building2, ExternalLink, GraduationCap } from "lucide-react";

function formatMonth(val) {
  if (!val) return "";
  const match = String(val).match(/^(\d{4})-(\d{2})/);
  if (match) {
    const d = new Date(Number(match[1]), Number(match[2]) - 1, 1);
    return d.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
  }
  return String(val);
}

export default function CandidateBackgroundSummary({ application }) {
  if (!application) return null;

  const isExperienced = application.experienceType === "experienced" ||
    (Array.isArray(application.workExperiences) && application.workExperiences.length > 0);
  const workExps = Array.isArray(application.workExperiences) ? application.workExperiences : [];
  const educations = Array.isArray(application.educations) ? application.educations : [];
  const certifications = Array.isArray(application.certifications) ? application.certifications : [];

  const totalLabel = (() => {
    const y = Number(application.totalExperienceYears || 0);
    const m = Number(application.totalExperienceMonths || 0);
    if (y > 0 || m > 0) {
      return `${y > 0 ? `${y} yr${y === 1 ? "" : "s"}` : ""}${y > 0 && m > 0 ? " " : ""}${m > 0 ? `${m} mo${m === 1 ? "" : "s"}` : ""}`;
    }
    return application.experience || (isExperienced ? "Experienced" : "Fresher");
  })();

  return (
    <div className="space-y-4">
      {/* Work Experience */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Briefcase size={13} className="text-[#1d5744]" /> Work Experience
          </p>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
              isExperienced
                ? "border-amber-200 bg-amber-50 text-amber-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            {isExperienced ? `Experienced · ${totalLabel}` : "Fresher"}
          </span>
        </div>

        {workExps.length > 0 ? (
          <div className="space-y-2">
            {workExps.map((w, idx) => (
              <div
                key={`wx-${idx}`}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-950">{w.designation || "Role"}</p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1d5744]">
                      <Building2 size={11} /> {w.companyName || "Company"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 font-semibold text-slate-600">
                      {formatMonth(w.startDate) || "Start"} →{" "}
                      {w.currentlyWorking ? "Present" : formatMonth(w.endDate) || "End"}
                    </span>
                    {w.currentlyWorking && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                        Still Working
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          (application.designation || application.currentCompany) && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
              <p className="font-bold text-slate-900">{application.designation || "—"}</p>
              {application.currentCompany && (
                <p className="text-[11px] text-slate-600">{application.currentCompany}</p>
              )}
            </div>
          )
        )}
      </div>

      {/* Education */}
      <div className="space-y-2.5 border-t border-slate-100 pt-3">
        <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
          <GraduationCap size={14} className="text-violet-700" /> Education
        </p>

        {educations.length > 0 ? (
          <div className="space-y-2">
            {educations.map((ed, idx) => (
              <div
                key={`ed-${idx}`}
                className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-violet-100 bg-violet-50/40 p-3 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-950">{ed.degree || "Degree"}</p>
                  <p className="mt-0.5 text-[11px] font-medium text-slate-600">
                    {ed.collegeName || "College / University"}
                  </p>
                  {ed.duration && (
                    <p className="mt-0.5 text-[10px] text-slate-500">Duration: {ed.duration}</p>
                  )}
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize ${
                    ed.status === "pursuing"
                      ? "border border-amber-200 bg-amber-100 text-amber-900"
                      : "border border-emerald-200 bg-emerald-100 text-emerald-900"
                  }`}
                >
                  {ed.status === "pursuing" ? "Pursuing" : "Completed"}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
            <p className="font-bold text-slate-900">{application.degree || "—"}</p>
            <p className="text-[11px] text-slate-600">{application.college || "—"}</p>
          </div>
        )}
      </div>

      {/* Certifications */}
      {certifications.length > 0 && (
        <div className="space-y-2.5 border-t border-slate-100 pt-3">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Award size={14} className="text-amber-600" /> Certifications ({certifications.length})
          </p>
          <div className="space-y-2">
            {certifications.map((ct, idx) => (
              <div
                key={`ct-${idx}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-100 bg-amber-50/50 p-3 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-950">{ct.name}</p>
                  <p className="text-[11px] text-slate-600">
                    {ct.issuer || "Issued"}{ct.date ? ` · ${ct.date}` : ""}
                  </p>
                </div>
                {ct.credentialUrl && (
                  <a
                    href={ct.credentialUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[10px] font-bold text-amber-800 hover:bg-amber-100"
                  >
                    Verify <ExternalLink size={10} />
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
