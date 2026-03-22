import { C } from "./colors.js";

export const DB_VERSION = "ats_v2";
export const EXCEL_STORAGE_KEY = "ats_excel_snapshot";
export const EXCEL_META_KEY = "ats_excel_meta";
export const AI_MODEL = "claude-sonnet-4-20250514";
export const PAGE_SIZE = 15;

export const IMG_EXTS = ["png", "jpg", "jpeg", "gif", "webp"];
export const FILE_ICONS = {
  pdf: "📕",
  doc: "📘",
  docx: "📘",
  png: "🖼",
  jpg: "🖼",
  jpeg: "🖼",
  zip: "🗜",
  txt: "📝",
  default: "📄",
};

export const DOC_TYPES = [
  {
    id: "resume",
    label: "Resume / CV",
    icon: "📄",
    accept: ".pdf,.doc,.docx",
    color: C.blue,
    desc: "Latest resume or CV",
  },
  {
    id: "cover",
    label: "Cover Letter",
    icon: "✉",
    accept: ".pdf,.doc,.docx",
    color: C.purple,
    desc: "Application cover letter",
  },
  {
    id: "portfolio",
    label: "Portfolio / Work Sample",
    icon: "🎨",
    accept: ".pdf,.png,.jpg,.zip",
    color: "#ec4899",
    desc: "Work samples or portfolio",
  },
  {
    id: "certificate",
    label: "Certificates & Degrees",
    icon: "🏅",
    accept: ".pdf,.jpg,.png",
    color: C.primary,
    desc: "Degrees, certifications",
  },
  {
    id: "id",
    label: "Identity Document",
    icon: "🪪",
    accept: ".pdf,.jpg,.png",
    color: C.green,
    desc: "Passport / driver's license",
  },
  {
    id: "other",
    label: "Other Document",
    icon: "📎",
    accept: "*",
    color: C.textMid,
    desc: "Any other document",
  },
];

export const STATUS_META = {
  verified: { label: "Verified", color: "green" },
  uploaded: { label: "Uploaded", color: "blue" },
  reviewing: { label: "Reviewing", color: "amber" },
  rejected: { label: "Rejected", color: "red" },
};

export const PIPELINE_STAGES = [
  "Applied",
  "Screening",
  "Interview",
  "Offer",
  "Hired",
];

export const STAGE_COLOR = {
  Applied: C.textMid,
  Screening: C.blue,
  Interview: C.purple,
  Offer: C.primary,
  Hired: C.green,
  Rejected: C.red,
};

export const ROLE_COLOR = {
  admin: C.primary,
  recruiter: C.blue,
  hiring_manager: C.purple,
  interviewer: C.green,
  candidate: "#ec4899",
};

export const ROLE_LABEL = {
  admin: "System Admin",
  recruiter: "Recruiter",
  hiring_manager: "Hiring Manager",
  interviewer: "Interviewer",
  candidate: "Candidate",
};

export const JB_META = [
  {
    key: "linkedin",
    label: "LinkedIn Jobs",
    icon: "in",
    color: "#0077b5",
    sublabel: "LinkedIn talent marketplace",
    docsUrl:
      "https://docs.microsoft.com/en-us/linkedin/talent/job-postings/api/reference/job-postings",
  },
  {
    key: "indeed",
    label: "Indeed",
    icon: "iD",
    color: "#003a9b",
    sublabel: "World's #1 job site",
    docsUrl: "https://opensource.indeedeng.io/api-documentation/",
  },
  {
    key: "glassdoor",
    label: "Glassdoor",
    icon: "G",
    color: "#0caa41",
    sublabel: "Company reviews + job listings",
    docsUrl: "https://www.glassdoor.com/developer/index.htm",
  },
  {
    key: "angellist",
    label: "AngelList / Wellfound",
    icon: "A",
    color: "#e85d04",
    sublabel: "Startup & tech talent",
    docsUrl: "https://wellfound.com/api",
  },
  {
    key: "github",
    label: "GitHub Jobs",
    icon: "⌥",
    color: "#6e40c9",
    sublabel: "Reach the developer community",
    docsUrl: "https://jobs.github.com",
  },
  {
    key: "dribbble",
    label: "Dribbble",
    icon: "◉",
    color: "#ea4c89",
    sublabel: "Creative & design talent",
    docsUrl: "https://dribbble.com/api",
  },
];
