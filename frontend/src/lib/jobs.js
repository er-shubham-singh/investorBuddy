export const APPLICATION_STAGES = [
  { value: "new", label: "New Applied", chip: "bg-sky-50 text-sky-800 border-sky-200", dot: "bg-sky-500" },
  { value: "screening", label: "Screening", chip: "bg-slate-100 text-slate-700 border-slate-200", dot: "bg-slate-500" },
  { value: "shortlisted", label: "Shortlisted", chip: "bg-emerald-50 text-emerald-800 border-emerald-200", dot: "bg-emerald-500" },
  { value: "next_round", label: "Next Round", chip: "bg-violet-50 text-violet-800 border-violet-200", dot: "bg-violet-500" },
  { value: "interview", label: "Interview Scheduled", chip: "bg-indigo-50 text-indigo-800 border-indigo-200", dot: "bg-indigo-500" },
  { value: "technical_round", label: "Technical Round", chip: "bg-cyan-50 text-cyan-800 border-cyan-200", dot: "bg-cyan-500" },
  { value: "hr_round", label: "HR Round", chip: "bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200", dot: "bg-fuchsia-500" },
  { value: "offer", label: "Offer Extended", chip: "bg-amber-50 text-amber-800 border-amber-200", dot: "bg-amber-500" },
  { value: "hired", label: "Hired", chip: "bg-[#0a2e24] text-white border-[#0a2e24]", dot: "bg-emerald-400" },
  { value: "on_hold", label: "On Hold", chip: "bg-orange-50 text-orange-800 border-orange-200", dot: "bg-orange-500" },
  { value: "rejected", label: "Rejected", chip: "bg-rose-50 text-rose-800 border-rose-200", dot: "bg-rose-500" },
];

export const STAGE_MAP = APPLICATION_STAGES.reduce((acc, s) => {
  acc[s.value] = s;
  return acc;
}, {});

export const JOB_STATUS_OPTIONS = [
  { value: "open", label: "Open", chip: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  { value: "paused", label: "Paused", chip: "bg-amber-50 text-amber-800 border-amber-200" },
  { value: "closed", label: "Closed", chip: "bg-rose-50 text-rose-800 border-rose-200" },
];

export const JOB_STATUS_MAP = JOB_STATUS_OPTIONS.reduce((acc, s) => {
  acc[s.value] = s;
  return acc;
}, {});

export const JOB_TYPES = ["Full-Time", "Part-Time", "Internship", "Contract", "Freelance"];

export const WORK_MODES = ["Remote", "Hybrid", "On-Site"];

export const DEPARTMENTS = [
  "Engineering",
  "Product",
  "Design",
  "Sales & Growth",
  "Marketing",
  "Operations",
  "Finance & Legal",
  "Partnerships",
  "Customer Success",
  "Human Resources",
  "General",
];

export const NOTICE_PERIODS = [
  "Immediate",
  "15 Days",
  "30 Days",
  "45 Days",
  "60 Days",
  "90 Days",
];

export const ATTRIBUTE_CHIP_STYLES = {
  role: "bg-[#eef3e8] text-[#0a2e24] border-[#cfe0c9]",
  degree: "bg-violet-50 text-violet-800 border-violet-200",
  designation: "bg-blue-50 text-blue-800 border-blue-200",
  experience: "bg-amber-50 text-amber-800 border-amber-200",
  location: "bg-teal-50 text-teal-800 border-teal-200",
  notice: "bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200",
  skill: "bg-slate-100 text-slate-700 border-slate-200",
  jobType: "bg-emerald-50 text-emerald-800 border-emerald-200",
  workMode: "bg-sky-50 text-sky-800 border-sky-200",
  interview: "bg-indigo-50 text-indigo-800 border-indigo-200",
};

export function getStageMeta(status) {
  return STAGE_MAP[status] || STAGE_MAP.new;
}

export function getJobStatusMeta(status) {
  return JOB_STATUS_MAP[status] || JOB_STATUS_MAP.open;
}

export function formatShortDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function getResumeDownloadUrl(rawUrl) {
  const url = String(rawUrl || "").trim();
  if (!url) return "";
  // Google Drive file share URL -> direct download link
  const driveMatch = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([a-zA-Z0-9_-]+)/i);
  if (driveMatch?.[1]) {
    return `https://drive.google.com/uc?export=download&id=${driveMatch[1]}`;
  }
  // Cloudinary upload -> force download attachment
  if (url.includes("res.cloudinary.com") && url.includes("/upload/") && !url.includes("fl_attachment")) {
    return url.replace("/upload/", "/upload/fl_attachment/");
  }
  return url;
}

