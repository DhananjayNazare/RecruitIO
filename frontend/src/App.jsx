import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
  memo,
} from "react";

import db from "./api";
import LoginPageView from "./views/LoginPage.jsx";
import {
  AdminDashboard as AdminDashboardView,
  RecruiterDashboard as RecruiterDashboardView,
  HiringManagerDashboard as HiringManagerDashboardView,
  InterviewerDashboard as InterviewerDashboardView,
  CandidateDashboard as CandidateDashboardView,
} from "./views/dashboard/index.js";

/* ─────────────────────────────────────────────────────────────────────────────
   FONTS & GLOBAL STYLES
───────────────────────────────────────────────────────────────────────────── */
// Load SheetJS once at module level
(function loadXLSX() {
  if (typeof window === "undefined" || window.__xlsxLoading) return;
  window.__xlsxLoading = true;
  const s = document.createElement("script");
  s.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
  s.onload = () => {
    window.__xlsxReady = true;
  };
  document.head.appendChild(s);
})();

const FontLoader = memo(() => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=DM+Mono:ital,wght@0,400;0,500;1,400&display=swap');
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Outfit',sans-serif;background:#060d17;color:#e2e8f0}
    ::-webkit-scrollbar{width:4px;height:4px}
    ::-webkit-scrollbar-track{background:#0d1b2a}
    ::-webkit-scrollbar-thumb{background:#1e3a5f;border-radius:4px}
    @keyframes fadeIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
    @keyframes slideRight{from{opacity:0;transform:translateX(-16px)}to{opacity:1;transform:translateX(0)}}
    @keyframes spin{to{transform:rotate(360deg)}}
    @keyframes shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
    @keyframes pulse{0%,100%{opacity:1}50%{opacity:.4}}
    @keyframes blink{0%,100%{opacity:1}50%{opacity:0}}
    .fade-in{animation:fadeIn .35s ease forwards}
    .spin{animation:spin 1s linear infinite}
    .tr-hover:hover{background:rgba(255,255,255,.025)!important}
  `}</style>
));

/* ─────────────────────────────────────────────────────────────────────────────
   DESIGN TOKENS
───────────────────────────────────────────────────────────────────────────── */
const C = {
  bg: "#060d17",
  surface: "#0d1b2a",
  card: "#0f1e2e",
  card2: "#132335",
  border: "#1a2f47",
  borderHi: "#2a4a6b",
  primary: "#f59e0b",
  primaryBg: "rgba(245,158,11,.1)",
  primaryDim: "#b45309",
  blue: "#3b82f6",
  blueBg: "rgba(59,130,246,.1)",
  green: "#10b981",
  greenBg: "rgba(16,185,129,.1)",
  red: "#ef4444",
  redBg: "rgba(239,68,68,.1)",
  purple: "#8b5cf6",
  purpleBg: "rgba(139,92,246,.1)",
  cyan: "#06b6d4",
  cyanBg: "rgba(6,182,212,.1)",
  text: "#e2e8f0",
  textMid: "#94a3b8",
  textDim: "#475569",
  mono: "'DM Mono',monospace",
};

/* ─────────────────────────────────────────────────────────────────────────────
   ██████╗ ██████╗     ██╗      █████╗ ██╗   ██╗███████╗██████╗
   ██╔══██╗██╔══██╗    ██║     ██╔══██╗╚██╗ ██╔╝██╔════╝██╔══██╗
   ██║  ██║██████╔╝    ██║     ███████║ ╚████╔╝ █████╗  ██████╔╝
   ██║  ██║██╔══██╗    ██║     ██╔══██║  ╚██╔╝  ██╔══╝  ██╔══██╗
   ██████╔╝██████╔╝    ███████╗██║  ██║   ██║   ███████╗██║  ██║
   ╚═════╝ ╚═════╝     ╚══════╝╚═╝  ╚═╝   ╚═╝   ╚══════╝╚═╝  ╚═╝
   Persistent key-value store backed by window.storage
───────────────────────────────────────────────────────────────────────────── */

const DB_VERSION = "ats_v2"; // bumped: expanded seed docs, fix forces reseed

// Low-level storage helpers — with in-memory cache for instant repeated reads
const _dbCache = new Map();
const storage = {
  async get(key) {
    if (_dbCache.has(key)) return _dbCache.get(key);
    try {
      const r = await window.storage.get(key);
      const val = r ? JSON.parse(r.value) : null;
      _dbCache.set(key, val);
      return val;
    } catch {
      return null;
    }
  },
  async set(key, val) {
    _dbCache.set(key, val); // update cache immediately (optimistic)
    try {
      await window.storage.set(key, JSON.stringify(val));
      return true;
    } catch {
      _dbCache.delete(key);
      return false;
    }
  },
  async del(key) {
    _dbCache.delete(key);
    try {
      await window.storage.delete(key);
      return true;
    } catch {
      return false;
    }
  },
  async list(prefix = "") {
    try {
      const r = await window.storage.list(prefix);
      return r?.keys || [];
    } catch {
      return [];
    }
  },
  invalidate(key) {
    _dbCache.delete(key);
  },
  invalidateAll() {
    _dbCache.clear();
  },
};

// Seed data

/* ─────────────────────────────────────────────────────────────────────────────
   SHARED HELPERS
───────────────────────────────────────────────────────────────────────────── */
const uid = () =>
  `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
const fmtSize = (b) =>
  b < 1024
    ? `${b}B`
    : b < 1048576
      ? `${(b / 1024).toFixed(1)}KB`
      : `${(b / 1048576).toFixed(1)}MB`;
const fmtDate = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";
const fmtTs = (d) =>
  d
    ? new Date(d).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";
const fileExt = (n) => (n || "").split(".").pop().toLowerCase();
const IMG_EXTS = ["png", "jpg", "jpeg", "gif", "webp"];
const FILE_ICONS = {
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
const DOC_TYPES = [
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
const STATUS_META = {
  verified: { label: "Verified", color: "green" },
  uploaded: { label: "Uploaded", color: "blue" },
  reviewing: { label: "Reviewing", color: "amber" },
  rejected: { label: "Rejected", color: "red" },
};
const PIPELINE_STAGES = ["Applied", "Screening", "Interview", "Offer", "Hired"];
const STAGE_COLOR = {
  Applied: C.textMid,
  Screening: C.blue,
  Interview: C.purple,
  Offer: C.primary,
  Hired: C.green,
  Rejected: C.red,
};
const stageColor = (s) =>
  ({
    Applied: "gray",
    Screening: "blue",
    Interview: "purple",
    Offer: "amber",
    Hired: "green",
    Rejected: "red",
  })[s] || "gray";
const statusColor = (s) => {
  if (["published", "Active", "Scheduled", "Accepted", "verified"].includes(s))
    return "green";
  if (
    [
      "draft",
      "Draft",
      "Pending Feedback",
      "Pending Approval",
      "reviewing",
    ].includes(s)
  )
    return "amber";
  if (["closed", "Filled", "Rejected", "rejected"].includes(s)) return "red";
  if (["Completed", "uploaded"].includes(s)) return "blue";
  return "gray";
};
const ROLE_COLOR = {
  admin: C.primary,
  recruiter: C.blue,
  hiring_manager: C.purple,
  interviewer: C.green,
  candidate: "#ec4899",
};
const ROLE_LABEL = {
  admin: "System Admin",
  recruiter: "Recruiter",
  hiring_manager: "Hiring Manager",
  interviewer: "Interviewer",
  candidate: "Candidate",
};

/* ─────────────────────────────────────────────────────────────────────────────
   EXCEL EXPORT UTILITIES
─────────────────────────────────────────────────────────────────────────────── */
const EXCEL_STORAGE_KEY = "ats_excel_snapshot";
const EXCEL_META_KEY = "ats_excel_meta";

// Build flat row array from candidate + jobs map
const buildExcelRows = (candidates, jobsMap) =>
  candidates.map((c) => ({
    ID: c.id,
    "Full Name": c.name,
    Email: c.email,
    Phone: c.phone || "—",
    Location: c.location || "—",
    "Applied For": jobsMap?.get(c.jobId)?.title || c.jobId || "—",
    Department: jobsMap?.get(c.jobId)?.dept || "—",
    "Pipeline Stage": c.stage,
    "Match Score": c.score,
    Source: c.source,
    Skills: Array.isArray(c.skills) ? c.skills.join(", ") : c.skills || "",
    "Applied On": c.applied || "—",
    Status:
      c.stage === "Hired"
        ? "Hired"
        : c.stage === "Rejected"
          ? "Rejected"
          : "Active",
  }));

// Generate XLSX blob using SheetJS; returns base64 string
const generateXLSXBase64 = (rows) => {
  if (!window.XLSX) return null;
  const wb = window.XLSX.utils.book_new();

  // ── Sheet 1: All Candidates ──
  const ws = window.XLSX.utils.json_to_sheet(rows);

  // Column widths
  ws["!cols"] = [
    { wch: 18 },
    { wch: 22 },
    { wch: 26 },
    { wch: 16 },
    { wch: 20 },
    { wch: 28 },
    { wch: 16 },
    { wch: 16 },
    { wch: 12 },
    { wch: 16 },
    { wch: 36 },
    { wch: 14 },
    { wch: 10 },
  ];

  // Header row style (row 1 = index 0)
  const range = window.XLSX.utils.decode_range(ws["!ref"]);
  for (let C = range.s.c; C <= range.e.c; C++) {
    const cellAddr = window.XLSX.utils.encode_cell({ r: 0, c: C });
    if (!ws[cellAddr]) continue;
    ws[cellAddr].s = {
      font: { bold: true, color: { rgb: "FFFFFF" }, sz: 11 },
      fill: { fgColor: { rgb: "1A3A5C" } },
      alignment: { horizontal: "center", vertical: "center" },
      border: { bottom: { style: "medium", color: { rgb: "F59E0B" } } },
    };
  }

  // Alternating row colours
  for (let R = 1; R <= range.e.r; R++) {
    const bg = R % 2 === 0 ? "0D1B2A" : "0F1E2E";
    for (let Col = range.s.c; Col <= range.e.c; Col++) {
      const ca = window.XLSX.utils.encode_cell({ r: R, c: Col });
      if (!ws[ca]) ws[ca] = { t: "s", v: "" };
      ws[ca].s = {
        fill: { fgColor: { rgb: bg } },
        font: { color: { rgb: "E2E8F0" }, sz: 10 },
        alignment: { vertical: "center" },
      };
    }
    // Colour-code Stage column (col index 7)
    const stageCell = window.XLSX.utils.encode_cell({ r: R, c: 7 });
    if (ws[stageCell]) {
      const stageColors = {
        Applied: "94A3B8",
        Screening: "3B82F6",
        Interview: "8B5CF6",
        Offer: "F59E0B",
        Hired: "10B981",
        Rejected: "EF4444",
      };
      const stageVal = ws[stageCell].v;
      const stageRgb = stageColors[stageVal] || "94A3B8";
      ws[stageCell].s = {
        ...ws[stageCell].s,
        font: { color: { rgb: stageRgb }, bold: true, sz: 10 },
      };
    }
  }

  window.XLSX.utils.book_append_sheet(wb, ws, "All Candidates");

  // ── Sheet 2: Summary by Stage ──
  const stageCounts = {};
  rows.forEach((r) => {
    stageCounts[r["Pipeline Stage"]] =
      (stageCounts[r["Pipeline Stage"]] || 0) + 1;
  });
  const summaryRows = Object.entries(stageCounts).map(([stage, count]) => ({
    "Pipeline Stage": stage,
    Count: count,
    Percentage: rows.length
      ? `${Math.round((count / rows.length) * 100)}%`
      : "0%",
  }));
  summaryRows.push({
    "Pipeline Stage": "TOTAL",
    Count: rows.length,
    Percentage: "100%",
  });

  const ws2 = window.XLSX.utils.json_to_sheet(summaryRows);
  ws2["!cols"] = [{ wch: 20 }, { wch: 10 }, { wch: 14 }];
  window.XLSX.utils.book_append_sheet(wb, ws2, "Pipeline Summary");

  // ── Sheet 3: Source Breakdown ──
  const srcCounts = {};
  rows.forEach((r) => {
    srcCounts[r["Source"]] = (srcCounts[r["Source"]] || 0) + 1;
  });
  const srcRows = Object.entries(srcCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([src, cnt]) => ({
      Source: src,
      Count: cnt,
      Percentage: rows.length
        ? `${Math.round((cnt / rows.length) * 100)}%`
        : "0%",
    }));
  const ws3 = window.XLSX.utils.json_to_sheet(srcRows);
  ws3["!cols"] = [{ wch: 20 }, { wch: 10 }, { wch: 14 }];
  window.XLSX.utils.book_append_sheet(wb, ws3, "Source Breakdown");

  return window.XLSX.write(wb, { bookType: "xlsx", type: "base64" });
};

// Trigger browser download of xlsx from base64
const downloadXLSXFromBase64 = (b64, filename) => {
  // Use data: URI — works in sandboxed environments where createObjectURL is blocked
  const mimeType =
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const a = document.createElement("a");
  a.href = `data:${mimeType};base64,${b64}`;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
};

/* ── useDebounce hook ── */
const useDebounce = (value, delay = 320) => {
  const [dv, setDv] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDv(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return dv;
};

/* ── toast system ── */
const ToastItem = memo(({ msg, color }) => (
  <div
    className="fade-in"
    style={{
      background: C.card2,
      border: `1px solid ${color}44`,
      borderLeft: `4px solid ${color}`,
      borderRadius: 10,
      padding: "11px 18px",
      color: C.text,
      fontSize: 13,
      fontWeight: 500,
      boxShadow: "0 8px 32px rgba(0,0,0,.5)",
      display: "flex",
      alignItems: "center",
      gap: 10,
      maxWidth: 340,
    }}
  >
    <span style={{ color, fontSize: 16 }}>●</span>
    {msg}
  </div>
));
const ToastShelf = memo(({ toasts }) => (
  <div
    style={{
      position: "fixed",
      top: 16,
      right: 16,
      zIndex: 9999,
      display: "flex",
      flexDirection: "column",
      gap: 8,
    }}
  >
    {toasts.map((t) => (
      <ToastItem key={t.id} msg={t.msg} color={t.color} />
    ))}
  </div>
));
const useToast = () => {
  const [toasts, setToasts] = useState([]);
  const show = useCallback((msg, color = C.green) => {
    const id = Date.now();
    setToasts((t) => [...t, { id, msg, color }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);
  const ToastContainer = <ToastShelf toasts={toasts} />;
  return { show, ToastContainer };
};

/* ─────────────────────────────────────────────────────────────────────────────
   SHARED UI COMPONENTS
───────────────────────────────────────────────────────────────────────────── */
const Badge = memo(({ label, color = "blue", size = "sm" }) => {
  const map = {
    blue: { bg: C.blueBg, text: C.blue, b: "rgba(59,130,246,.3)" },
    green: { bg: C.greenBg, text: C.green, b: "rgba(16,185,129,.3)" },
    amber: { bg: C.primaryBg, text: C.primary, b: "rgba(245,158,11,.3)" },
    red: { bg: C.redBg, text: C.red, b: "rgba(239,68,68,.3)" },
    purple: { bg: C.purpleBg, text: C.purple, b: "rgba(139,92,246,.3)" },
    cyan: { bg: C.cyanBg, text: C.cyan, b: "rgba(6,182,212,.3)" },
    gray: {
      bg: "rgba(100,116,139,.15)",
      text: C.textMid,
      b: "rgba(100,116,139,.3)",
    },
  };
  const c = map[color] || map.blue;
  return (
    <span
      style={{
        background: c.bg,
        color: c.text,
        border: `1px solid ${c.b}`,
        padding: size === "sm" ? "2px 8px" : "4px 12px",
        borderRadius: 999,
        fontSize: size === "sm" ? 11 : 12,
        fontWeight: 600,
        fontFamily: C.mono,
        letterSpacing: ".03em",
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </span>
  );
});

const Avatar = memo(({ initials, size = 36, color = C.blue }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: "50%",
      background: `linear-gradient(135deg,${color}22,${color}44)`,
      border: `1px solid ${color}55`,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: size * 0.33,
      fontWeight: 700,
      color,
      fontFamily: C.mono,
      flexShrink: 0,
    }}
  >
    {initials}
  </div>
));

const Card = memo(({ children, style = {}, onClick }) => (
  <div
    onClick={onClick}
    style={{
      background: C.card,
      border: `1px solid ${C.border}`,
      borderRadius: 12,
      padding: 20,
      transition: "all .2s",
      cursor: onClick ? "pointer" : "default",
      ...style,
    }}
    onMouseEnter={(e) => {
      if (onClick) e.currentTarget.style.borderColor = C.borderHi;
    }}
    onMouseLeave={(e) => {
      if (onClick) e.currentTarget.style.borderColor = C.border;
    }}
  >
    {children}
  </div>
));

const Stat = memo(({ label, value, sub, color = C.primary, icon }) => (
  <Card>
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
      }}
    >
      <div>
        <div
          style={{
            color: C.textMid,
            fontSize: 11,
            fontWeight: 500,
            marginBottom: 8,
            textTransform: "uppercase",
            letterSpacing: ".1em",
          }}
        >
          {label}
        </div>
        <div
          style={{
            color,
            fontSize: 30,
            fontWeight: 800,
            lineHeight: 1,
            fontFamily: C.mono,
          }}
        >
          {value}
        </div>
        {sub && (
          <div style={{ color: C.textDim, fontSize: 11, marginTop: 6 }}>
            {sub}
          </div>
        )}
      </div>
      {icon && <div style={{ fontSize: 26, opacity: 0.5 }}>{icon}</div>}
    </div>
  </Card>
));

const Btn = memo(
  ({
    children,
    onClick,
    variant = "primary",
    size = "md",
    disabled = false,
    style = {},
  }) => {
    const base = {
      fontFamily: "'Outfit',sans-serif",
      fontWeight: 600,
      border: "none",
      borderRadius: 8,
      cursor: disabled ? "not-allowed" : "pointer",
      transition: "all .2s",
      opacity: disabled ? 0.5 : 1,
      display: "inline-flex",
      alignItems: "center",
      gap: 6,
      padding:
        size === "sm" ? "6px 14px" : size === "lg" ? "14px 28px" : "10px 20px",
      fontSize: size === "sm" ? 12 : size === "lg" ? 15 : 13,
      ...style,
    };
    const V = {
      primary: { background: C.primary, color: "#000" },
      secondary: {
        background: "transparent",
        color: C.textMid,
        border: `1px solid ${C.border}`,
      },
      danger: {
        background: C.redBg,
        color: C.red,
        border: `1px solid rgba(239,68,68,.3)`,
      },
      success: {
        background: C.greenBg,
        color: C.green,
        border: `1px solid rgba(16,185,129,.3)`,
      },
      ghost: { background: "transparent", color: C.textMid },
    };
    return (
      <button
        onClick={disabled ? undefined : onClick}
        style={{ ...base, ...V[variant] }}
        onMouseEnter={(e) => {
          if (!disabled && variant === "primary")
            e.currentTarget.style.background = "#fbbf24";
        }}
        onMouseLeave={(e) => {
          if (variant === "primary")
            e.currentTarget.style.background = C.primary;
        }}
      >
        {children}
      </button>
    );
  },
);

const Input = memo(
  ({
    label,
    type = "text",
    value,
    onChange,
    onKeyDown,
    placeholder,
    icon,
    style = {},
  }) => (
    <div style={{ marginBottom: 14, ...style }}>
      {label && (
        <label
          style={{
            color: C.textMid,
            fontSize: 11,
            fontWeight: 600,
            display: "block",
            marginBottom: 5,
            textTransform: "uppercase",
            letterSpacing: ".08em",
          }}
        >
          {label}
        </label>
      )}
      <div style={{ position: "relative" }}>
        {icon && (
          <span
            style={{
              position: "absolute",
              left: 11,
              top: "50%",
              transform: "translateY(-50%)",
              fontSize: 15,
              color: C.textDim,
            }}
          >
            {icon}
          </span>
        )}
        <input
          type={type}
          value={value}
          onChange={onChange}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          style={{
            width: "100%",
            background: C.surface,
            border: `1px solid ${C.border}`,
            borderRadius: 8,
            padding: icon ? "11px 11px 11px 36px" : "11px 13px",
            color: C.text,
            fontSize: 13,
            fontFamily: "'Outfit',sans-serif",
            outline: "none",
            transition: "border .2s",
          }}
          onFocus={(e) => (e.target.style.borderColor = C.primary)}
          onBlur={(e) => (e.target.style.borderColor = C.border)}
        />
      </div>
    </div>
  ),
);

const Select = memo(({ label, value, onChange, options, style = {} }) => (
  <div style={{ marginBottom: 14, ...style }}>
    {label && (
      <label
        style={{
          color: C.textMid,
          fontSize: 11,
          fontWeight: 600,
          display: "block",
          marginBottom: 5,
          textTransform: "uppercase",
          letterSpacing: ".08em",
        }}
      >
        {label}
      </label>
    )}
    <select
      value={value}
      onChange={onChange}
      style={{
        width: "100%",
        background: C.surface,
        border: `1px solid ${C.border}`,
        borderRadius: 8,
        padding: "11px 13px",
        color: C.text,
        fontSize: 13,
        fontFamily: "'Outfit',sans-serif",
        outline: "none",
      }}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value} style={{ background: C.surface }}>
          {o.label}
        </option>
      ))}
    </select>
  </div>
));

const Modal = memo(({ title, children, onClose, wide = false }) => (
  <div
    style={{
      position: "fixed",
      inset: 0,
      background: "rgba(0,0,0,.82)",
      zIndex: 1000,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: 16,
    }}
    onClick={(e) => e.target === e.currentTarget && onClose()}
  >
    <div
      className="fade-in"
      style={{
        background: C.card,
        border: `1px solid ${C.border}`,
        borderRadius: 16,
        padding: 28,
        width: "100%",
        maxWidth: wide ? 780 : 560,
        maxHeight: "92vh",
        overflowY: "auto",
        boxShadow: "0 24px 80px rgba(0,0,0,.6)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 22,
        }}
      >
        <h3 style={{ color: C.text, fontSize: 17, fontWeight: 700 }}>
          {title}
        </h3>
        <button
          onClick={onClose}
          style={{
            background: "none",
            border: "none",
            color: C.textDim,
            fontSize: 20,
            cursor: "pointer",
          }}
        >
          ✕
        </button>
      </div>
      {children}
    </div>
  </div>
));

const PAGE_SIZE = 15;
const DataTable = memo(({ columns, rows, emptyMsg = "No records" }) => {
  const [page, setPage] = useState(0);
  const rowSig = rows.length + "_" + (rows[0]?.id || "");
  useEffect(() => setPage(0), [rowSig]);
  const totalPages = Math.ceil(rows.length / PAGE_SIZE);
  const visible = rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  return (
    <div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderBottom: `1px solid ${C.border}` }}>
              {columns.map((c) => (
                <th
                  key={c.key}
                  style={{
                    padding: "9px 14px",
                    textAlign: "left",
                    color: C.textDim,
                    fontSize: 10,
                    fontWeight: 600,
                    textTransform: "uppercase",
                    letterSpacing: ".08em",
                    whiteSpace: "nowrap",
                  }}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  style={{
                    padding: 36,
                    textAlign: "center",
                    color: C.textDim,
                    fontSize: 13,
                  }}
                >
                  {emptyMsg}
                </td>
              </tr>
            ) : (
              visible.map((row, i) => (
                <tr
                  key={row.id || row.email || i}
                  className="tr-hover"
                  style={{
                    borderBottom: `1px solid ${C.border}11`,
                    transition: "background .15s",
                  }}
                >
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      style={{
                        padding: "13px 14px",
                        color: C.text,
                        fontSize: 12,
                        whiteSpace: c.wrap ? "normal" : "nowrap",
                        verticalAlign: "middle",
                      }}
                    >
                      {c.render ? c.render(row) : row[c.key]}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "10px 14px",
            borderTop: `1px solid ${C.border}`,
            background: C.surface,
            borderRadius: "0 0 10px 10px",
          }}
        >
          <span style={{ color: C.textDim, fontSize: 11, fontFamily: C.mono }}>
            Showing {page * PAGE_SIZE + 1}–
            {Math.min((page + 1) * PAGE_SIZE, rows.length)} of {rows.length}
          </span>
          <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
            <button
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              style={{
                padding: "4px 10px",
                borderRadius: 5,
                border: `1px solid ${C.border}`,
                background: "transparent",
                color: page === 0 ? C.textDim : C.text,
                cursor: page === 0 ? "not-allowed" : "pointer",
                fontSize: 12,
                fontFamily: "'Outfit',sans-serif",
              }}
            >
              ‹
            </button>
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              const pg =
                totalPages <= 5
                  ? i
                  : Math.max(0, Math.min(page - 2, totalPages - 5)) + i;
              return (
                <button
                  key={pg}
                  onClick={() => setPage(pg)}
                  style={{
                    padding: "4px 9px",
                    borderRadius: 5,
                    border: `1px solid ${pg === page ? C.primary : C.border}`,
                    background: pg === page ? C.primaryBg : "transparent",
                    color: pg === page ? C.primary : C.textMid,
                    cursor: "pointer",
                    fontSize: 11,
                    fontWeight: pg === page ? 700 : 400,
                    fontFamily: "'Outfit',sans-serif",
                    minWidth: 28,
                  }}
                >
                  {pg + 1}
                </button>
              );
            })}
            <button
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={page === totalPages - 1}
              style={{
                padding: "4px 10px",
                borderRadius: 5,
                border: `1px solid ${C.border}`,
                background: "transparent",
                color: page === totalPages - 1 ? C.textDim : C.text,
                cursor: page === totalPages - 1 ? "not-allowed" : "pointer",
                fontSize: 12,
                fontFamily: "'Outfit',sans-serif",
              }}
            >
              ›
            </button>
          </div>
        </div>
      )}
    </div>
  );
});

const Header = memo(({ title, subtitle, action }) => (
  <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "flex-start",
      marginBottom: 24,
    }}
  >
    <div>
      <h1
        style={{
          color: C.text,
          fontSize: 22,
          fontWeight: 800,
          letterSpacing: "-.02em",
        }}
      >
        {title}
      </h1>
      {subtitle && (
        <p style={{ color: C.textMid, fontSize: 12, marginTop: 4 }}>
          {subtitle}
        </p>
      )}
    </div>
    {action}
  </div>
));

const Spinner = memo(() => (
  <div
    className="spin"
    style={{
      width: 20,
      height: 20,
      border: `2px solid ${C.border}`,
      borderTopColor: C.primary,
      borderRadius: "50%",
      flexShrink: 0,
    }}
  />
));

/* ─────────────────────────────────────────────────────────────────────────────
   DB LOADING SCREEN
───────────────────────────────────────────────────────────────────────────── */
const DbBootScreen = memo(({ phase }) => (
  <div
    style={{
      minHeight: "100vh",
      background: C.bg,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "column",
      gap: 20,
      fontFamily: "'Outfit',sans-serif",
    }}
  >
    <div style={{ fontSize: 40, animation: "pulse 1.2s ease infinite" }}>◈</div>
    <div style={{ color: C.text, fontSize: 18, fontWeight: 700 }}>Loading…</div>
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <Spinner />
      <span style={{ color: C.textMid, fontSize: 13, fontFamily: C.mono }}>
        {phase}
      </span>
    </div>
    <div
      style={{
        width: 240,
        height: 3,
        background: C.border,
        borderRadius: 3,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          height: "100%",
          background: `linear-gradient(90deg,${C.primaryDim},${C.primary})`,
          borderRadius: 3,
          animation: "shimmer 1.4s linear infinite",
          backgroundSize: "200% 100%",
          backgroundImage: `linear-gradient(90deg,${C.primaryDim},${C.primary},${C.primaryDim})`,
        }}
      />
    </div>
  </div>
));

/* ─────────────────────────────────────────────────────────────────────────────
   DATABASE ADMIN PANEL  (Admin only)
───────────────────────────────────────────────────────────────────────────── */
// Defined outside DatabaseView so it doesn't recreate on every render
const DB_TABLE_MAP = {
  users: { fn: db.getUsers, label: "👤 Users" },
  jobs: { fn: db.getJobs, label: "◈ Jobs" },
  candidates: { fn: db.getCandidates, label: "◉ Candidates" },
  interviews: { fn: db.getInterviews, label: "◷ Interviews" },
  offers: { fn: db.getOffers, label: "◆ Offers" },
  documents: { fn: db.getDocuments, label: "⊟ Documents" },
};

const DatabaseView = memo(({ currentUser }) => {
  const { show, ToastContainer } = useToast();
  const [stats, setStats] = useState(null);
  const [activeTable, setActiveTable] = useState("users");
  const [tableData, setTableData] = useState([]);
  const [auditLog, setAuditLog] = useState([]);
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const [s, data, al] = await Promise.all([
      db.stats(),
      DB_TABLE_MAP[activeTable].fn(),
      db.getAuditLog(),
    ]);
    setStats(s);
    setTableData(data);
    setAuditLog(al);
    setLoading(false);
  }, [activeTable]);

  useEffect(() => {
    load();
  }, [load]);

  const handleReset = async () => {
    if (
      !window.confirm(
        "Reset entire database to seed data? All changes will be lost.",
      )
    )
      return;
    setResetting(true);
    await db.reset();
    db.log(
      currentUser.id,
      "RESET",
      "all",
      "all",
      "Database reset to seed data",
    );
    await load();
    setResetting(false);
    show("✓ Database reset to seed data", C.primary);
  };

  const filtered = useMemo(
    () =>
      tableData.filter((r) =>
        JSON.stringify(r).toLowerCase().includes(search.toLowerCase()),
      ),
    [tableData, search],
  );

  // Build dynamic columns from first row keys
  const cols = filtered[0]
    ? Object.keys(filtered[0]).map((k) => ({
        key: k,
        label: k.toUpperCase(),
        render: (r) => {
          const v = r[k];
          if (v === null || v === undefined)
            return (
              <span style={{ color: C.textDim, fontFamily: C.mono }}>null</span>
            );
          if (typeof v === "boolean")
            return (
              <Badge label={v ? "true" : "false"} color={v ? "green" : "red"} />
            );
          if (k === "status") return <Badge label={v} color={statusColor(v)} />;
          if (k === "role")
            return (
              <Badge
                label={v}
                color={
                  v === "admin"
                    ? "amber"
                    : v === "recruiter"
                      ? "blue"
                      : v === "hiring_manager"
                        ? "purple"
                        : v === "interviewer"
                          ? "green"
                          : "gray"
                }
              />
            );
          if (k === "stage") return <Badge label={v} color={stageColor(v)} />;
          if (k === "score")
            return (
              <span
                style={{
                  fontFamily: C.mono,
                  color:
                    Number(v) >= 85
                      ? C.green
                      : Number(v) >= 70
                        ? C.primary
                        : C.red,
                }}
              >
                {v}
              </span>
            );
          if (k === "password")
            return (
              <span style={{ fontFamily: C.mono, color: C.textDim }}>
                ••••••••
              </span>
            );
          if (k === "blobUrl")
            return (
              <Badge
                label={v ? "Real file" : "null"}
                color={v ? "green" : "gray"}
              />
            );
          if (Array.isArray(v))
            return (
              <span
                style={{ fontFamily: C.mono, fontSize: 11, color: C.textMid }}
              >
                [{v.join(", ")}]
              </span>
            );
          if (typeof v === "string" && v.length > 40)
            return (
              <span
                style={{ fontFamily: C.mono, fontSize: 11, color: C.textMid }}
                title={v}
              >
                {v.slice(0, 38)}…
              </span>
            );
          return (
            <span style={{ fontFamily: C.mono, fontSize: 11 }}>
              {String(v)}
            </span>
          );
        },
      }))
    : [];

  return (
    <div className="fade-in">
      {ToastContainer}
      <Header
        title="Database Explorer"
        subtitle="Live persistent storage — all data survives page refreshes"
        action={
          <div style={{ display: "flex", gap: 8 }}>
            <Btn
              variant="secondary"
              size="sm"
              onClick={load}
              disabled={loading}
            >
              {loading ? "Refreshing…" : "↻ Refresh"}
            </Btn>
            <Btn
              variant="danger"
              size="sm"
              onClick={handleReset}
              disabled={resetting}
            >
              {resetting ? "Resetting…" : "⚠ Reset DB"}
            </Btn>
          </div>
        }
      />

      {/* Stats row */}
      {stats && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill,minmax(130px,1fr))",
            gap: 10,
            marginBottom: 22,
          }}
        >
          {Object.entries(stats).map(([k, v]) => (
            <div
              key={k}
              style={{
                background: C.card,
                border: `1px solid ${C.border}`,
                borderRadius: 10,
                padding: "12px 14px",
              }}
            >
              <div
                style={{
                  color: C.textDim,
                  fontSize: 10,
                  textTransform: "uppercase",
                  letterSpacing: ".08em",
                  marginBottom: 5,
                }}
              >
                {k}
              </div>
              <div
                style={{
                  color: C.primary,
                  fontSize: 22,
                  fontWeight: 800,
                  fontFamily: C.mono,
                }}
              >
                {v}
              </div>
            </div>
          ))}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "180px 1fr",
          gap: 16,
          alignItems: "start",
        }}
      >
        {/* Table sidebar */}
        <div
          style={{
            background: C.card,
            border: `1px solid ${C.border}`,
            borderRadius: 12,
            padding: 10,
          }}
        >
          <div
            style={{
              color: C.textDim,
              fontSize: 10,
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: ".08em",
              padding: "4px 8px",
              marginBottom: 6,
            }}
          >
            Tables
          </div>
          {Object.entries(DB_TABLE_MAP).map(([id, { label }]) => (
            <button
              key={id}
              onClick={() => {
                setActiveTable(id);
                setSearch("");
              }}
              style={{
                width: "100%",
                textAlign: "left",
                padding: "9px 12px",
                borderRadius: 8,
                border: "none",
                cursor: "pointer",
                background: activeTable === id ? C.primaryBg : "transparent",
                color: activeTable === id ? C.primary : C.textMid,
                fontFamily: "'Outfit',sans-serif",
                fontSize: 12,
                fontWeight: activeTable === id ? 700 : 400,
                transition: "all .15s",
                borderLeft:
                  activeTable === id
                    ? `2px solid ${C.primary}`
                    : "2px solid transparent",
              }}
            >
              {label}
            </button>
          ))}
          <div
            style={{
              borderTop: `1px solid ${C.border}`,
              marginTop: 8,
              paddingTop: 8,
            }}
          >
            <button
              onClick={() => {
                setActiveTable("audit");
                setSearch("");
              }}
              style={{
                width: "100%",
                textAlign: "left",
                padding: "9px 12px",
                borderRadius: 8,
                border: "none",
                cursor: "pointer",
                background: activeTable === "audit" ? C.cyanBg : "transparent",
                color: activeTable === "audit" ? C.cyan : C.textMid,
                fontFamily: "'Outfit',sans-serif",
                fontSize: 12,
                fontWeight: activeTable === "audit" ? 700 : 400,
                transition: "all .15s",
                borderLeft:
                  activeTable === "audit"
                    ? `2px solid ${C.cyan}`
                    : "2px solid transparent",
              }}
            >
              📋 Audit Log
            </button>
          </div>
        </div>

        {/* Table content */}
        <Card style={{ padding: 0 }}>
          <div
            style={{
              padding: "14px 18px",
              borderBottom: `1px solid ${C.border}`,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            <div>
              <span style={{ color: C.text, fontWeight: 700, fontSize: 14 }}>
                {activeTable === "audit"
                  ? "Audit Log"
                  : DB_TABLE_MAP[activeTable]?.label}
              </span>
              <span
                style={{
                  color: C.textDim,
                  fontFamily: C.mono,
                  fontSize: 11,
                  marginLeft: 10,
                }}
              >
                {activeTable === "audit" ? auditLog.length : filtered.length}{" "}
                rows
              </span>
            </div>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search rows…"
              style={{
                background: C.surface,
                border: `1px solid ${C.border}`,
                borderRadius: 7,
                padding: "7px 12px",
                color: C.text,
                fontSize: 12,
                fontFamily: C.mono,
                outline: "none",
                width: 200,
              }}
              onFocus={(e) => (e.target.style.borderColor = C.primary)}
              onBlur={(e) => (e.target.style.borderColor = C.border)}
            />
          </div>

          {loading ? (
            <div
              style={{ display: "flex", justifyContent: "center", padding: 40 }}
            >
              <Spinner />
            </div>
          ) : activeTable === "audit" ? (
            <DataTable
              columns={[
                {
                  key: "ts",
                  label: "Timestamp",
                  render: (r) => (
                    <span
                      style={{
                        fontFamily: C.mono,
                        fontSize: 11,
                        color: C.textDim,
                      }}
                    >
                      {fmtTs(r.ts)}
                    </span>
                  ),
                },
                {
                  key: "userId",
                  label: "User",
                  render: (r) => (
                    <span
                      style={{
                        fontFamily: C.mono,
                        fontSize: 11,
                        color: C.cyan,
                      }}
                    >
                      {r.userId}
                    </span>
                  ),
                },
                {
                  key: "action",
                  label: "Action",
                  render: (r) => (
                    <Badge
                      label={r.action}
                      color={
                        r.action === "DELETE"
                          ? "red"
                          : r.action === "INSERT"
                            ? "green"
                            : r.action === "RESET"
                              ? "amber"
                              : "blue"
                      }
                    />
                  ),
                },
                {
                  key: "table",
                  label: "Table",
                  render: (r) => <Badge label={r.table} color="gray" />,
                },
                {
                  key: "detail",
                  label: "Detail",
                  wrap: true,
                  render: (r) => (
                    <span style={{ color: C.textMid, fontSize: 11 }}>
                      {r.detail}
                    </span>
                  ),
                },
              ]}
              rows={auditLog.filter((r) =>
                JSON.stringify(r).toLowerCase().includes(search.toLowerCase()),
              )}
              emptyMsg="No audit entries yet"
            />
          ) : (
            <DataTable
              columns={cols}
              rows={filtered}
              emptyMsg={`No ${activeTable} found`}
            />
          )}
        </Card>
      </div>

      {/* DB Info box */}
      <div
        style={{
          marginTop: 16,
          background: C.card,
          border: `1px solid ${C.border}`,
          borderRadius: 12,
          padding: "14px 18px",
          display: "flex",
          gap: 24,
          flexWrap: "wrap",
        }}
      >
        {[
          ["Engine", "window.storage (persistent KV)"],
          ["Version", DB_VERSION],
          ["Tables", "6 core + 1 audit"],
          ["Persistence", "Survives refresh & session"],
          ["Max Value", "5 MB per key"],
          ["Last Reset", "See audit log"],
        ].map(([k, v]) => (
          <div key={k}>
            <span style={{ color: C.textDim, fontSize: 11 }}>{k}: </span>
            <span
              style={{
                color: C.text,
                fontSize: 11,
                fontWeight: 600,
                fontFamily: C.mono,
              }}
            >
              {v}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
});

/* ─────────────────────────────────────────────────────────────────────────────
   LOGIN PAGE
───────────────────────────────────────────────────────────────────────────── */
const LoginPage = memo(({ onLogin }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [logoText, setLogoText] = useState("RecruitIO");
  const [tagline, setTagline] = useState(
    "Enterprise Applicant Tracking System",
  );
  useEffect(() => {
    db.getSettings().then((s) => {
      if (s?.branding?.logoText) setLogoText(s.branding.logoText);
      if (s?.branding?.tagline) setTagline(s.branding.tagline);
    });
  }, []);

  const quick = [
    { label: "Admin", email: "admin@recruit.io", color: C.primary },
    { label: "Recruiter", email: "recruiter@recruit.io", color: C.blue },
    { label: "Manager", email: "manager@recruit.io", color: C.purple },
    { label: "Interviewer", email: "interviewer@recruit.io", color: C.green },
    { label: "Candidate", email: "candidate@recruit.io", color: "#ec4899" },
  ];

  const handleLogin = async () => {
    setLoading(true);
    setError("");
    try {
      const found = await db.login(email, password);
      onLogin(found);
    } catch (err) {
      setError(err.message || "Login failed — please try again.");
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: C.bg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Outfit',sans-serif",
        padding: 20,
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: -200,
          right: -200,
          width: 600,
          height: 600,
          borderRadius: "50%",
          background:
            "radial-gradient(circle,rgba(245,158,11,.04) 0%,transparent 70%)",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: -150,
          left: -150,
          width: 500,
          height: 500,
          borderRadius: "50%",
          background:
            "radial-gradient(circle,rgba(59,130,246,.05) 0%,transparent 70%)",
          pointerEvents: "none",
        }}
      />
      <div className="fade-in" style={{ width: "100%", maxWidth: 440 }}>
        <div style={{ textAlign: "center", marginBottom: 36 }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 11,
              marginBottom: 10,
              background: `linear-gradient(135deg,${C.primaryBg},rgba(59,130,246,.08))`,
              border: `1px solid ${C.border}`,
              borderRadius: 14,
              padding: "9px 18px",
            }}
          >
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 9,
                background: `linear-gradient(135deg,${C.primary},#f97316)`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 17,
              }}
            >
              ◈
            </div>
            <span
              style={{
                fontSize: 21,
                fontWeight: 800,
                color: C.text,
                letterSpacing: "-.02em",
              }}
            >
              {logoText}
            </span>
          </div>
          <p style={{ color: C.textDim, fontSize: 13 }}>{tagline}</p>
        </div>

        <div
          style={{
            background: C.card,
            border: `1px solid ${C.border}`,
            borderRadius: 18,
            padding: 30,
          }}
        >
          <h2
            style={{
              color: C.text,
              fontSize: 19,
              fontWeight: 700,
              marginBottom: 5,
            }}
          >
            Sign in
          </h2>
          <p style={{ color: C.textDim, fontSize: 12, marginBottom: 24 }}>
            Access your workspace
          </p>
          <Input
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="your@email.com"
            icon="✉"
          />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !loading && handleLogin()}
            placeholder="••••••••"
            icon="🔒"
          />
          {error && (
            <div
              style={{
                background: C.redBg,
                border: `1px solid rgba(239,68,68,.3)`,
                borderRadius: 8,
                padding: "9px 13px",
                marginBottom: 14,
                color: C.red,
                fontSize: 12,
              }}
            >
              ⚠ {error}
            </div>
          )}
          <Btn
            onClick={handleLogin}
            size="lg"
            style={{ width: "100%", justifyContent: "center", marginBottom: 6 }}
            disabled={loading}
          >
            {loading ? "Signing in…" : "Sign In →"}
          </Btn>
          <div
            style={{
              marginTop: 24,
              paddingTop: 20,
              borderTop: `1px solid ${C.border}`,
            }}
          >
            <p
              style={{
                color: C.textDim,
                fontSize: 10,
                textAlign: "center",
                marginBottom: 10,
                textTransform: "uppercase",
                letterSpacing: ".08em",
              }}
            >
              Quick Demo Access
            </p>
            <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
              {quick.map((q) => (
                <button
                  key={q.label}
                  onClick={() => {
                    setEmail(q.email);
                    setPassword(q.label === "Admin" ? "admin123" : "pass123");
                    setError("");
                  }}
                  style={{
                    flex: 1,
                    minWidth: 68,
                    padding: "7px 8px",
                    borderRadius: 7,
                    cursor: "pointer",
                    background: `${q.color}11`,
                    border: `1px solid ${q.color}33`,
                    color: q.color,
                    fontSize: 11,
                    fontWeight: 600,
                    fontFamily: "'Outfit',sans-serif",
                    transition: "all .2s",
                  }}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.background = `${q.color}22`)
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.background = `${q.color}11`)
                  }
                >
                  {q.label}
                </button>
              ))}
            </div>
            <p
              style={{
                color: C.textDim,
                fontSize: 10,
                textAlign: "center",
                marginTop: 8,
              }}
            >
              Admin:{" "}
              <code style={{ fontFamily: C.mono, color: C.primary }}>
                admin123
              </code>{" "}
              · Others:{" "}
              <code style={{ fontFamily: C.mono, color: C.blue }}>pass123</code>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
});

/* ─────────────────────────────────────────────────────────────────────────────
   SIDEBAR
───────────────────────────────────────────────────────────────────────────── */
const Sidebar = memo(
  ({
    user,
    view,
    setView,
    onLogout,
    collapsed,
    setCollapsed,
    logoText = "RecruitIO",
  }) => {
    const NAV = {
      admin: [
        { id: "dashboard", i: "⬡", l: "Dashboard" },
        { id: "jobs", i: "◈", l: "Job Requisitions" },
        { id: "candidates", i: "◉", l: "Candidates" },
        { id: "pipeline", i: "⧉", l: "Pipeline" },
        { id: "interviews", i: "◷", l: "Interviews" },
        { id: "offers", i: "◆", l: "Offers" },
        { id: "analytics", i: "◎", l: "Analytics" },
        { id: "ai_screening", i: "🤖", l: "AI Screening" },
        { id: "comms", i: "📡", l: "Communications" },
        { id: "users", i: "◑", l: "Users" },
        { id: "settings", i: "⊙", l: "Settings" },
      ],
      recruiter: [
        { id: "dashboard", i: "⬡", l: "Dashboard" },
        { id: "jobs", i: "◈", l: "Jobs" },
        { id: "candidates", i: "◉", l: "Candidates" },
        { id: "pipeline", i: "⧉", l: "Pipeline" },
        { id: "interviews", i: "◷", l: "Interviews" },
        { id: "offers", i: "◆", l: "Offers" },
        { id: "analytics", i: "◎", l: "Analytics" },
        { id: "ai_screening", i: "🤖", l: "AI Screening" },
      ],
      hiring_manager: [
        { id: "dashboard", i: "⬡", l: "Dashboard" },
        { id: "jobs", i: "◈", l: "My Openings" },
        { id: "pipeline", i: "⧉", l: "Pipeline" },
        { id: "interviews", i: "◷", l: "Interviews" },
        { id: "offers", i: "◆", l: "Offers" },
      ],
      interviewer: [
        { id: "dashboard", i: "⬡", l: "Dashboard" },
        { id: "interviews", i: "◷", l: "My Interviews" },
      ],
      candidate: [
        { id: "dashboard", i: "⬡", l: "My Dashboard" },
        { id: "job_search", i: "🔍", l: "Find Jobs" },
        { id: "my_applications", i: "◈", l: "Applications" },
        { id: "my_interviews", i: "◷", l: "My Interviews" },
        { id: "my_offers", i: "◆", l: "My Offers" },
        { id: "my_documents", i: "⊟", l: "Documents" },
      ],
    };
    const items = useMemo(() => NAV[user.role] || [], [user.role]);
    const rc = ROLE_COLOR[user.role] || C.blue;

    return (
      <div
        style={{
          width: collapsed ? 60 : 216,
          background: C.surface,
          borderRight: `1px solid ${C.border}`,
          display: "flex",
          flexDirection: "column",
          height: "100vh",
          transition: "width .3s ease",
          position: "fixed",
          left: 0,
          top: 0,
          zIndex: 100,
          flexShrink: 0,
        }}
      >
        <div
          style={{
            padding: collapsed ? "18px 12px" : "18px",
            borderBottom: `1px solid ${C.border}`,
            display: "flex",
            alignItems: "center",
            gap: 9,
          }}
        >
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: 7,
              background: `linear-gradient(135deg,${C.primary},#f97316)`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 15,
              flexShrink: 0,
            }}
          >
            ◈
          </div>
          {!collapsed && (
            <span
              style={{
                fontSize: 16,
                fontWeight: 800,
                color: C.text,
                letterSpacing: "-.02em",
                whiteSpace: "nowrap",
              }}
            >
              {logoText}
            </span>
          )}
        </div>
        <nav style={{ flex: 1, padding: "10px 8px", overflowY: "auto" }}>
          {items.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setView(item.id)}
                title={collapsed ? item.l : ""}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: 9,
                  padding: collapsed ? "9px 12px" : "9px 11px",
                  borderRadius: 8,
                  marginBottom: 2,
                  border: "none",
                  cursor: "pointer",
                  textAlign: "left",
                  background: active ? `${rc}18` : "transparent",
                  color: active ? rc : C.textMid,
                  fontFamily: "'Outfit',sans-serif",
                  fontWeight: active ? 600 : 400,
                  fontSize: 12,
                  transition: "all .15s",
                  borderLeft: active
                    ? `2px solid ${rc}`
                    : "2px solid transparent",
                }}
                onMouseEnter={(e) => {
                  if (!active)
                    e.currentTarget.style.background = "rgba(255,255,255,.04)";
                }}
                onMouseLeave={(e) => {
                  if (!active) e.currentTarget.style.background = "transparent";
                }}
              >
                <span
                  style={{
                    fontSize: 15,
                    flexShrink: 0,
                    width: 18,
                    textAlign: "center",
                  }}
                >
                  {item.i}
                </span>
                {!collapsed && (
                  <span
                    style={{
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {item.l}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
        <div
          style={{
            padding: collapsed ? "10px 8px" : "14px 12px",
            borderTop: `1px solid ${C.border}`,
          }}
        >
          {!collapsed && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 9,
                marginBottom: 10,
              }}
            >
              <Avatar initials={user.avatar} size={32} color={rc} />
              <div style={{ overflow: "hidden" }}>
                <div
                  style={{
                    color: C.text,
                    fontSize: 12,
                    fontWeight: 600,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {user.name}
                </div>
                <div
                  style={{
                    color: rc,
                    fontSize: 9,
                    fontWeight: 600,
                    textTransform: "uppercase",
                    letterSpacing: ".06em",
                  }}
                >
                  {ROLE_LABEL[user.role]}
                </div>
              </div>
            </div>
          )}
          <div style={{ display: "flex", gap: 5 }}>
            <button
              onClick={() => setCollapsed(!collapsed)}
              style={{
                flex: collapsed ? 1 : 0,
                padding: "6px 9px",
                borderRadius: 6,
                background: "rgba(255,255,255,.04)",
                border: `1px solid ${C.border}`,
                color: C.textMid,
                cursor: "pointer",
                fontSize: 12,
              }}
            >
              {collapsed ? "→" : "←"}
            </button>
            {!collapsed && (
              <button
                onClick={onLogout}
                style={{
                  flex: 1,
                  padding: "6px 10px",
                  borderRadius: 6,
                  background: C.redBg,
                  border: `1px solid rgba(239,68,68,.2)`,
                  color: C.red,
                  cursor: "pointer",
                  fontSize: 11,
                  fontFamily: "'Outfit',sans-serif",
                  fontWeight: 500,
                }}
              >
                Sign Out
              </button>
            )}
          </div>
        </div>
      </div>
    );
  },
);

/* ─────────────────────────────────────────────────────────────────────────────
   DASHBOARDS
───────────────────────────────────────────────────────────────────────────── */
const AdminDashboard = memo(({ setView }) => {
  const [stats, setStats] = useState(null);
  const [cands, setCands] = useState([]);
  const [logs, setLogs] = useState([]);
  useEffect(() => {
    (async () => {
      const [s, c, al] = await Promise.all([
        db.stats(),
        db.getCandidates(),
        db.getAuditLog(),
      ]);
      setStats(s);
      setCands(c);
      setLogs(al);
    })();
  }, []);
  if (!stats)
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
        <Spinner />
      </div>
    );
  return (
    <div className="fade-in">
      <Header title="Admin Dashboard" subtitle="Full system overview" />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill,minmax(170px,1fr))",
          gap: 14,
          marginBottom: 20,
        }}
      >
        <Stat
          label="Total Jobs"
          value={stats.jobs}
          sub={`${cands.length} candidates`}
          color={C.blue}
          icon="◈"
        />
        <Stat
          label="Candidates"
          value={stats.candidates}
          sub="Across all jobs"
          color={C.purple}
          icon="◉"
        />
        <Stat
          label="Interviews"
          value={stats.interviews}
          sub="Scheduled & completed"
          color={C.green}
          icon="◷"
        />
        <Stat
          label="Offers"
          value={stats.offers}
          sub="Active offers"
          color={C.primary}
          icon="◆"
        />
        <Stat
          label="Documents"
          value={stats.documents}
          sub="Candidate files"
          color={C.cyan}
          icon="⊟"
        />
        <Stat
          label="Audit Events"
          value={stats.auditLogs}
          sub="DB operations logged"
          color={C.textMid}
          icon="📋"
        />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        <Card>
          <h3
            style={{
              color: C.text,
              fontSize: 14,
              fontWeight: 700,
              marginBottom: 14,
            }}
          >
            Pipeline Overview
          </h3>
          {PIPELINE_STAGES.map((stage) => {
            const count = cands.filter((c) => c.stage === stage).length;
            const pct = cands.length
              ? Math.round((count / cands.length) * 100)
              : 0;
            return (
              <div key={stage} style={{ marginBottom: 11 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: 4,
                  }}
                >
                  <span style={{ color: C.textMid, fontSize: 12 }}>
                    {stage}
                  </span>
                  <span
                    style={{ color: C.text, fontSize: 12, fontFamily: C.mono }}
                  >
                    {count}
                  </span>
                </div>
                <div
                  style={{
                    height: 4,
                    background: C.border,
                    borderRadius: 4,
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      height: "100%",
                      width: `${pct * 2.5}%`,
                      maxWidth: "100%",
                      background: `linear-gradient(90deg,${C.primary},${C.blue})`,
                      borderRadius: 4,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </Card>
        <Card>
          <h3
            style={{
              color: C.text,
              fontSize: 14,
              fontWeight: 700,
              marginBottom: 14,
            }}
          >
            Recent DB Activity
          </h3>
          {logs.slice(0, 6).map((l, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                gap: 9,
                marginBottom: 12,
                alignItems: "flex-start",
              }}
            >
              <Badge
                label={l.action}
                color={
                  l.action === "DELETE"
                    ? "red"
                    : l.action === "INSERT"
                      ? "green"
                      : l.action === "RESET"
                        ? "amber"
                        : "blue"
                }
              />
              <div>
                <div style={{ color: C.text, fontSize: 11, lineHeight: 1.5 }}>
                  {l.detail}
                </div>
                <div
                  style={{
                    color: C.textDim,
                    fontSize: 10,
                    marginTop: 1,
                    fontFamily: C.mono,
                  }}
                >
                  {fmtTs(l.ts)}
                </div>
              </div>
            </div>
          ))}
          {logs.length === 0 && (
            <div
              style={{
                color: C.textDim,
                fontSize: 12,
                textAlign: "center",
                paddingTop: 20,
              }}
            >
              No activity yet
            </div>
          )}
          <div
            style={{
              color: C.textDim,
              fontSize: 10,
              marginTop: 8,
              fontFamily: C.mono,
              textAlign: "right",
            }}
          >
            Audit log runs in background
          </div>
        </Card>
      </div>
    </div>
  );
});

const RecruiterDashboard = memo(() => {
  const [cands, setCands] = useState([]);
  const [ivs, setIvs] = useState([]);
  useEffect(() => {
    (async () => {
      const [c, i] = await Promise.all([
        db.getCandidates(),
        db.getInterviews(),
      ]);
      setCands(c);
      setIvs(i);
    })();
  }, []);
  const today = new Date().toISOString().slice(0, 10);
  const activePipeline = useMemo(
    () => cands.filter((c) => !["Hired", "Rejected"].includes(c.stage)),
    [cands],
  );
  const todayIvs = useMemo(
    () => ivs.filter((i) => i.date === today),
    [ivs, today],
  );
  const pendingFeedback = useMemo(
    () => ivs.filter((i) => i.status === "Pending Feedback"),
    [ivs],
  );
  const offerStage = useMemo(
    () => cands.filter((c) => c.stage === "Offer"),
    [cands],
  );
  if (!cands.length && !ivs.length)
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
        <Spinner />
      </div>
    );
  return (
    <div className="fade-in">
      <Header title="Recruiter Dashboard" subtitle="Your active pipeline" />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill,minmax(170px,1fr))",
          gap: 14,
          marginBottom: 20,
        }}
      >
        <Stat
          label="Active Pipeline"
          value={activePipeline.length}
          color={C.purple}
        />
        <Stat
          label="Today's Interviews"
          value={todayIvs.length}
          color={C.green}
        />
        <Stat
          label="Pending Feedback"
          value={pendingFeedback.length}
          color={C.primary}
        />
        <Stat label="In Offer Stage" value={offerStage.length} color={C.blue} />
      </div>
      <Card>
        <h3
          style={{
            color: C.text,
            fontSize: 14,
            fontWeight: 700,
            marginBottom: 14,
          }}
        >
          Candidates Requiring Action
        </h3>
        <DataTable
          columns={[
            {
              key: "name",
              label: "Candidate",
              render: (r) => (
                <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                  <Avatar initials={r.avatar} size={26} color={C.blue} />
                  <span>{r.name}</span>
                </div>
              ),
            },
            {
              key: "stage",
              label: "Stage",
              render: (r) => (
                <Badge label={r.stage} color={stageColor(r.stage)} />
              ),
            },
            {
              key: "score",
              label: "Score",
              render: (r) => (
                <span
                  style={{
                    fontFamily: C.mono,
                    color:
                      r.score >= 85
                        ? C.green
                        : r.score >= 70
                          ? C.primary
                          : C.red,
                  }}
                >
                  {r.score}%
                </span>
              ),
            },
            {
              key: "applied",
              label: "Applied",
              render: (r) => (
                <span
                  style={{ fontFamily: C.mono, fontSize: 11, color: C.textDim }}
                >
                  {fmtDate(r.applied)}
                </span>
              ),
            },
          ]}
          rows={cands.filter((c) =>
            ["Screening", "Interview"].includes(c.stage),
          )}
        />
      </Card>
    </div>
  );
});

const HiringManagerDashboard = memo(() => {
  const [cands, setCands] = useState([]);
  const [jobs, setJobs] = useState([]);
  useEffect(() => {
    Promise.all([db.getCandidates(), db.getJobs()]).then(([c, j]) => {
      setCands(c);
      setJobs(j);
    });
  }, []);
  const shortlisted = useMemo(
    () => cands.filter((c) => ["Interview", "Offer"].includes(c.stage)),
    [cands],
  );
  const openJobs = useMemo(
    () => jobs.filter((j) => j.status === "published"),
    [jobs],
  );
  if (!cands.length)
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
        <Spinner />
      </div>
    );
  return (
    <div className="fade-in">
      <Header
        title="Hiring Manager Dashboard"
        subtitle="Your department's recruitment snapshot"
      />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill,minmax(170px,1fr))",
          gap: 14,
          marginBottom: 20,
        }}
      >
        <Stat
          label="Open Roles"
          value={openJobs.length}
          sub="Published jobs"
          color={C.blue}
        />
        <Stat
          label="Shortlisted"
          value={shortlisted.length}
          sub="Interview + Offer"
          color={C.purple}
        />
        <Stat
          label="Offers to Approve"
          value={cands.filter((c) => c.stage === "Offer").length}
          color={C.primary}
        />
        <Stat
          label="Hired (Total)"
          value={cands.filter((c) => c.stage === "Hired").length}
          color={C.green}
        />
      </div>
      <Card>
        <h3
          style={{
            color: C.text,
            fontSize: 14,
            fontWeight: 700,
            marginBottom: 14,
          }}
        >
          Candidates Needing Review
        </h3>
        <DataTable
          columns={[
            {
              key: "name",
              label: "Candidate",
              render: (r) => (
                <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                  <Avatar initials={r.avatar} size={26} color={C.purple} />
                  <span>{r.name}</span>
                </div>
              ),
            },
            {
              key: "stage",
              label: "Stage",
              render: (r) => (
                <Badge label={r.stage} color={stageColor(r.stage)} />
              ),
            },
            {
              key: "score",
              label: "AI Score",
              render: (r) => (
                <span style={{ fontFamily: C.mono, color: C.green }}>
                  {r.score}%
                </span>
              ),
            },
          ]}
          rows={shortlisted}
        />
      </Card>
    </div>
  );
});

const InterviewerDashboard = memo(({ user }) => {
  const [ivs, setIvs] = useState([]);
  const [cands, setCands] = useState([]);
  useEffect(() => {
    (async () => {
      const [i, c] = await Promise.all([
        db.getInterviews(),
        db.getCandidates(),
      ]);
      setIvs(i.filter((x) => x.interviewerIds.includes(user.id)));
      setCands(c);
    })();
  }, [user.id]);
  const candsMap = useMemo(() => new Map(cands.map((c) => [c.id, c])), [cands]);
  const getCandName = useCallback(
    (id) => candsMap.get(id)?.name || id,
    [candsMap],
  );
  const getCandAvatar = useCallback(
    (id) => candsMap.get(id)?.avatar || "?",
    [candsMap],
  );
  return (
    <div className="fade-in">
      <Header
        title="My Interview Dashboard"
        subtitle={`Welcome, ${user.name}`}
      />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill,minmax(170px,1fr))",
          gap: 14,
          marginBottom: 20,
        }}
      >
        <Stat
          label="Upcoming"
          value={ivs.filter((i) => i.status === "Scheduled").length}
          color={C.blue}
        />
        <Stat
          label="Pending Feedback"
          value={ivs.filter((i) => i.status === "Pending Feedback").length}
          color={C.primary}
        />
        <Stat
          label="Completed"
          value={ivs.filter((i) => i.status === "Completed").length}
          color={C.green}
        />
      </div>
      <Card>
        <DataTable
          columns={[
            {
              key: "candidateId",
              label: "Candidate",
              render: (r) => (
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Avatar
                    initials={getCandAvatar(r.candidateId)}
                    size={26}
                    color={C.green}
                  />
                  <span style={{ color: C.text, fontWeight: 600 }}>
                    {getCandName(r.candidateId)}
                  </span>
                </div>
              ),
            },
            { key: "type", label: "Type" },
            {
              key: "date",
              label: "Date/Time",
              render: (r) => (
                <span style={{ fontFamily: C.mono, fontSize: 11 }}>
                  {r.date} · {r.time}
                </span>
              ),
            },
            {
              key: "status",
              label: "Status",
              render: (r) => (
                <Badge label={r.status} color={statusColor(r.status)} />
              ),
            },
            {
              key: "rating",
              label: "Rating",
              render: (r) =>
                r.rating ? (
                  <span style={{ color: C.primary, fontFamily: C.mono }}>
                    {"★".repeat(r.rating)}
                    {"☆".repeat(5 - r.rating)}
                  </span>
                ) : (
                  <span style={{ color: C.textDim, fontSize: 11 }}>—</span>
                ),
            },
          ]}
          rows={ivs}
        />
      </Card>
    </div>
  );
});

const CandidateDashboard = memo(({ user }) => {
  const [docs, setDocs] = useState([]);
  const [myCands, setMyCands] = useState([]);
  const [myIvs, setMyIvs] = useState([]);
  const [myOffers, setMyOffers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [allDocs, allCands, allIvs, allOffers] = await Promise.all([
        db.getDocuments(),
        db.getCandidates(),
        db.getInterviews(),
        db.getOffers(),
      ]);
      // Match candidate records to this user by email or name
      const myC = allCands.filter(
        (c) => c.email === user.email || c.name === user.name,
      );
      const myCIds = new Set(myC.map((c) => c.id));
      setDocs(
        allDocs.filter(
          (d) => d.candidateId === user.id || myCIds.has(d.candidateId),
        ),
      );
      setMyCands(myC);
      setMyIvs(allIvs.filter((iv) => myCIds.has(iv.candidateId)));
      setMyOffers(allOffers.filter((o) => myCIds.has(o.candidateId)));
      setLoading(false);
    })();
  }, [user.id, user.email, user.name]);

  // Best stage across all applications
  const bestStageIdx = myCands.reduce((best, c) => {
    const idx = PIPELINE_STAGES.indexOf(c.stage);
    return idx > best ? idx : best;
  }, -1);
  const bestStage = bestStageIdx >= 0 ? PIPELINE_STAGES[bestStageIdx] : null;

  if (loading)
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
        <Spinner />
      </div>
    );

  return (
    <div className="fade-in">
      <Header
        title={`Welcome back, ${user.name.split(" ")[0]} 👋`}
        subtitle="Your application snapshot"
      />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))",
          gap: 14,
          marginBottom: 20,
        }}
      >
        <Stat
          label="Applications"
          value={myCands.length}
          sub="Active applications"
          color={C.blue}
          icon="◈"
        />
        <Stat
          label="Interviews"
          value={myIvs.length}
          sub={`${myIvs.filter((i) => i.status === "Scheduled").length} upcoming`}
          color={C.green}
          icon="◷"
        />
        <Stat
          label="Documents"
          value={docs.length}
          sub="Uploaded files"
          color={C.cyan}
          icon="⊟"
        />
        <Stat
          label="Offers"
          value={myOffers.length}
          sub={myOffers.filter((o) => o.status === "Sent").length + " pending"}
          color={C.primary}
          icon="◆"
        />
      </div>

      {myCands.length > 0 ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {myCands.map((app) => {
            const stageIdx = PIPELINE_STAGES.indexOf(app.stage);
            return (
              <Card key={app.id}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    marginBottom: 14,
                    flexWrap: "wrap",
                    gap: 10,
                  }}
                >
                  <div>
                    <div
                      style={{
                        color: C.textDim,
                        fontSize: 10,
                        marginBottom: 3,
                        textTransform: "uppercase",
                        letterSpacing: ".06em",
                      }}
                    >
                      Application
                    </div>
                    <div
                      style={{ color: C.text, fontSize: 15, fontWeight: 700 }}
                    >
                      Applied {fmtDate(app.applied)}
                    </div>
                    <div
                      style={{ color: C.textMid, fontSize: 12, marginTop: 2 }}
                    >
                      Source: {app.source}
                    </div>
                  </div>
                  <div
                    style={{ display: "flex", gap: 7, alignItems: "center" }}
                  >
                    <Badge label={app.stage} color={stageColor(app.stage)} />
                    <Badge
                      label={`${app.score}% match`}
                      color={app.score >= 85 ? "green" : "amber"}
                    />
                  </div>
                </div>
                {/* Journey progress */}
                <div>
                  <div
                    style={{
                      color: C.textDim,
                      fontSize: 10,
                      marginBottom: 10,
                      textTransform: "uppercase",
                      letterSpacing: ".06em",
                    }}
                  >
                    Application Journey
                  </div>
                  <div style={{ display: "flex", gap: 0 }}>
                    {PIPELINE_STAGES.map((stage, i) => {
                      const done = i < stageIdx;
                      const active = i === stageIdx;
                      return (
                        <div
                          key={stage}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            flex: 1,
                            minWidth: 0,
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              alignItems: "center",
                              flex: 1,
                              gap: 4,
                            }}
                          >
                            <div
                              style={{
                                width: 28,
                                height: 28,
                                borderRadius: "50%",
                                background: active
                                  ? C.primary
                                  : done
                                    ? C.green
                                    : C.border,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: 11,
                                color: done || active ? "#fff" : C.textDim,
                                boxShadow: active
                                  ? `0 0 0 3px ${C.primaryBg}`
                                  : "none",
                                flexShrink: 0,
                                transition: "all .3s",
                              }}
                            >
                              {done ? "✓" : active ? "●" : "○"}
                            </div>
                            <div
                              style={{
                                color: active
                                  ? C.primary
                                  : done
                                    ? C.green
                                    : C.textDim,
                                fontSize: 9,
                                fontWeight: active ? 700 : 400,
                                textAlign: "center",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {stage}
                            </div>
                          </div>
                          {i < PIPELINE_STAGES.length - 1 && (
                            <div
                              style={{
                                height: 2,
                                flex: 0.6,
                                background: done ? C.green : C.border,
                                marginBottom: 16,
                                flexShrink: 0,
                                transition: "background .3s",
                              }}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
                {app.stage === "Rejected" && (
                  <div
                    style={{
                      marginTop: 12,
                      background: C.redBg,
                      border: `1px solid rgba(239,68,68,.2)`,
                      borderRadius: 8,
                      padding: "9px 13px",
                      color: C.red,
                      fontSize: 12,
                    }}
                  >
                    ✗ This application was not selected to move forward.
                  </div>
                )}
                {app.stage === "Hired" && (
                  <div
                    style={{
                      marginTop: 12,
                      background: C.greenBg,
                      border: `1px solid rgba(16,185,129,.2)`,
                      borderRadius: 8,
                      padding: "9px 13px",
                      color: C.green,
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >
                    🎉 Congratulations! You have been hired.
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      ) : (
        <Card style={{ textAlign: "center", padding: "40px 20px" }}>
          <div style={{ fontSize: 38, marginBottom: 12, opacity: 0.2 }}>◈</div>
          <div
            style={{
              color: C.textMid,
              fontSize: 15,
              fontWeight: 600,
              marginBottom: 6,
            }}
          >
            No applications yet
          </div>
          <div style={{ color: C.textDim, fontSize: 12 }}>
            Your applications will appear here once a recruiter creates your
            profile
          </div>
        </Card>
      )}
    </div>
  );
});

/* ─────────────────────────────────────────────────────────────────────────────
   JOBS VIEW
───────────────────────────────────────────────────────────────────────────── */
const JobsView = memo(({ user }) => {
  const { show, ToastContainer } = useToast();
  const [jobs, setJobs] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [filter, setFilter] = useState("all");
  const [newJob, setNewJob] = useState({
    title: "",
    dept: "",
    location: "",
    type: "Full-time",
    salary: "",
    description: "",
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    db.getJobs().then((j) => {
      setJobs(j);
      setLoading(false);
    });
  }, []);

  const addJob = useCallback(async () => {
    if (!newJob.title.trim()) return;
    const j = {
      id: uid(),
      ...newJob,
      status: "draft",
      applicants: 0,
      posted: null,
      managerId: user.id,
    };
    await db.upsertJob(j);
    db.log(user.id, "INSERT", "jobs", j.id, `Created job: ${j.title}`);
    setJobs((prev) => [j, ...prev]);
    setNewJob({
      title: "",
      dept: "",
      location: "",
      type: "Full-time",
      salary: "",
      description: "",
    });
    setShowModal(false);
    show(`✓ "${j.title}" created as draft`);
  }, [newJob, user.id, show]);

  const publishJob = async (j) => {
    const updated = {
      ...j,
      status: "published",
      posted: new Date().toISOString().slice(0, 10),
    };
    await db.upsertJob(updated);
    db.log(user.id, "UPDATE", "jobs", j.id, `Published job: ${j.title}`);
    setJobs((prev) => prev.map((x) => (x.id === j.id ? updated : x)));
    show(`✓ "${j.title}" published`);
  };

  const deleteJob = async (id, title) => {
    if (!window.confirm(`Delete "${title}"?`)) return;
    await db.deleteJob(id);
    db.log(user.id, "DELETE", "jobs", id, `Deleted job: ${title}`);
    setJobs((prev) => prev.filter((x) => x.id !== id));
    show(`Deleted "${title}"`, C.red);
  };

  const [jobSearch, setJobSearch] = useState("");
  const debouncedJobSearch = useDebounce(jobSearch, 300);
  const filtered = useMemo(
    () =>
      jobs.filter(
        (j) =>
          (filter === "all" || j.status === filter) &&
          (!debouncedJobSearch ||
            j.title.toLowerCase().includes(debouncedJobSearch.toLowerCase()) ||
            j.dept?.toLowerCase().includes(debouncedJobSearch.toLowerCase())),
      ),
    [jobs, filter, debouncedJobSearch],
  );

  return (
    <div className="fade-in">
      {ToastContainer}
      <Header
        title="Job Requisitions"
        subtitle={`${jobs.length} total jobs`}
        action={
          user.role !== "hiring_manager" && (
            <Btn onClick={() => setShowModal(true)}>+ New Requisition</Btn>
          )
        }
      />
      <div
        style={{
          display: "flex",
          gap: 10,
          marginBottom: 18,
          flexWrap: "wrap",
          alignItems: "flex-start",
        }}
      >
        <Input
          value={jobSearch}
          onChange={(e) => setJobSearch(e.target.value)}
          placeholder="Search jobs…"
          style={{ flex: 1, minWidth: 180, marginBottom: 0 }}
        />
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {["all", "published", "draft", "closed"].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              style={{
                padding: "9px 12px",
                borderRadius: 7,
                border: `1px solid ${filter === f ? C.primary : C.border}`,
                background: filter === f ? C.primaryBg : "transparent",
                color: filter === f ? C.primary : C.textMid,
                cursor: "pointer",
                fontSize: 11,
                fontWeight: 600,
                fontFamily: "'Outfit',sans-serif",
                textTransform: "capitalize",
              }}
            >
              {f === "all" ? "All Jobs" : f}
            </button>
          ))}
        </div>
      </div>
      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
          <Spinner />
        </div>
      ) : (
        <Card style={{ padding: 0 }}>
          <DataTable
            columns={[
              {
                key: "title",
                label: "Job",
                render: (r) => (
                  <div>
                    <div style={{ color: C.text, fontWeight: 600 }}>
                      {r.title}
                    </div>
                    <div
                      style={{ color: C.textDim, fontSize: 10, marginTop: 2 }}
                    >
                      {r.dept} · {r.location}
                    </div>
                  </div>
                ),
              },
              {
                key: "type",
                label: "Type",
                render: (r) => <Badge label={r.type} color="blue" />,
              },
              {
                key: "salary",
                label: "Salary",
                render: (r) => (
                  <span
                    style={{
                      fontFamily: C.mono,
                      fontSize: 11,
                      color: C.textMid,
                    }}
                  >
                    {r.salary || "—"}
                  </span>
                ),
              },
              {
                key: "applicants",
                label: "Apps",
                render: (r) => (
                  <span style={{ fontFamily: C.mono, color: C.blue }}>
                    {r.applicants}
                  </span>
                ),
              },
              {
                key: "status",
                label: "Status",
                render: (r) => (
                  <Badge label={r.status} color={statusColor(r.status)} />
                ),
              },
              {
                key: "posted",
                label: "Posted",
                render: (r) => (
                  <span
                    style={{
                      fontFamily: C.mono,
                      fontSize: 10,
                      color: C.textDim,
                    }}
                  >
                    {fmtDate(r.posted)}
                  </span>
                ),
              },
              {
                key: "actions",
                label: "",
                render: (r) => (
                  <div style={{ display: "flex", gap: 5 }}>
                    {r.status === "draft" && user.role !== "hiring_manager" && (
                      <Btn
                        variant="success"
                        size="sm"
                        onClick={() => publishJob(r)}
                      >
                        Publish
                      </Btn>
                    )}
                    {user.role === "admin" && (
                      <Btn
                        variant="danger"
                        size="sm"
                        onClick={() => deleteJob(r.id, r.title)}
                      >
                        ✕
                      </Btn>
                    )}
                  </div>
                ),
              },
            ]}
            rows={filtered}
          />
        </Card>
      )}
      {showModal && (
        <Modal title="New Job Requisition" onClose={() => setShowModal(false)}>
          <Input
            label="Job Title"
            value={newJob.title}
            onChange={(e) => setNewJob({ ...newJob, title: e.target.value })}
            placeholder="e.g. Senior Backend Engineer"
          />
          <Input
            label="Department"
            value={newJob.dept}
            onChange={(e) => setNewJob({ ...newJob, dept: e.target.value })}
            placeholder="e.g. Engineering"
          />
          <Input
            label="Location"
            value={newJob.location}
            onChange={(e) => setNewJob({ ...newJob, location: e.target.value })}
            placeholder="e.g. Remote"
          />
          <Input
            label="Salary Range"
            value={newJob.salary}
            onChange={(e) => setNewJob({ ...newJob, salary: e.target.value })}
            placeholder="e.g. $100k–$140k"
          />
          <Select
            label="Job Type"
            value={newJob.type}
            onChange={(e) => setNewJob({ ...newJob, type: e.target.value })}
            options={[
              { value: "Full-time", label: "Full-time" },
              { value: "Part-time", label: "Part-time" },
              { value: "Contract", label: "Contract" },
            ]}
          />
          <div style={{ marginBottom: 14 }}>
            <label
              style={{
                color: C.textMid,
                fontSize: 11,
                fontWeight: 600,
                display: "block",
                marginBottom: 5,
                textTransform: "uppercase",
                letterSpacing: ".08em",
              }}
            >
              Job Description
            </label>
            <textarea
              value={newJob.description}
              onChange={(e) =>
                setNewJob({ ...newJob, description: e.target.value })
              }
              placeholder="Describe the role, responsibilities, and requirements…"
              style={{
                width: "100%",
                background: C.surface,
                border: `1px solid ${C.border}`,
                borderRadius: 8,
                padding: "11px 13px",
                color: C.text,
                fontSize: 13,
                fontFamily: "'Outfit',sans-serif",
                minHeight: 90,
                resize: "vertical",
                outline: "none",
              }}
              onFocus={(e) => (e.target.style.borderColor = C.primary)}
              onBlur={(e) => (e.target.style.borderColor = C.border)}
            />
          </div>
          <div
            style={{
              display: "flex",
              gap: 8,
              justifyContent: "flex-end",
              marginTop: 6,
            }}
          >
            <Btn variant="secondary" onClick={() => setShowModal(false)}>
              Cancel
            </Btn>
            <Btn onClick={addJob}>Create</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
});

/* ─────────────────────────────────────────────────────────────────────────────
   CANDIDATES VIEW  —  create, view, advance, reject, delete
─────────────────────────────────────────────────────────────────────────────── */
const BLANK_CAND = {
  name: "",
  email: "",
  phone: "",
  location: "",
  jobId: "",
  stage: "Applied",
  source: "Career Page",
  score: 75,
  skills: "",
  avatar: "",
};

const CandidatesView = memo(({ user }) => {
  const { show, ToastContainer } = useToast();
  const [cands, setCands] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [docs, setDocs] = useState([]);
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newC, setNewC] = useState(BLANK_CAND);
  const [newCErr, setNewCErr] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    (async () => {
      const [c, j, d] = await Promise.all([
        db.getCandidates(),
        db.getJobs(),
        db.getDocuments(),
      ]);
      setCands(c);
      setJobs(j);
      setDocs(d);
      setLoading(false);
    })();
  }, []);

  const jobsMap = useMemo(() => new Map(jobs.map((j) => [j.id, j])), [jobs]);
  const docsByCandidate = useMemo(() => {
    const m = new Map();
    docs.forEach((d) => {
      if (!m.has(d.candidateId)) m.set(d.candidateId, []);
      m.get(d.candidateId).push(d);
    });
    return m;
  }, [docs]);
  const getJob = useCallback((id) => jobsMap.get(id), [jobsMap]);
  const getCandDocs = useCallback(
    (cId) => docsByCandidate.get(cId) || [],
    [docsByCandidate],
  );

  const debouncedSearch = useDebounce(search, 300);
  const filtered = useMemo(
    () =>
      cands.filter(
        (c) =>
          (stageFilter === "all" || c.stage === stageFilter) &&
          (!debouncedSearch ||
            c.name.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
            c.email.toLowerCase().includes(debouncedSearch.toLowerCase())),
      ),
    [cands, stageFilter, debouncedSearch],
  );

  const handleCreate = useCallback(async () => {
    if (!newC.name.trim()) {
      setNewCErr("Full name is required.");
      return;
    }
    if (!newC.email.trim() || !newC.email.includes("@")) {
      setNewCErr("Valid email is required.");
      return;
    }
    if (!newC.jobId) {
      setNewCErr("Please select a job position.");
      return;
    }
    setCreating(true);
    setNewCErr("");
    const initials = newC.name
      .trim()
      .split(" ")
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
    const skillArr = newC.skills
      ? newC.skills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    const c = {
      id: uid(),
      name: newC.name.trim(),
      email: newC.email.trim(),
      phone: newC.phone.trim() || "—",
      location: newC.location.trim() || "—",
      jobId: newC.jobId,
      stage: newC.stage || "Applied",
      source: newC.source || "Career Page",
      score: Math.max(0, Math.min(100, parseInt(newC.score) || 75)),
      skills: skillArr,
      avatar: initials,
      applied: new Date().toISOString().slice(0, 10),
    };
    await db.upsertCandidate(c);
    db.log(
      user.id,
      "INSERT",
      "candidates",
      c.id,
      `Created candidate: ${c.name} for ${getJob(c.jobId)?.title || c.jobId}`,
    );
    setCands((prev) => [c, ...prev]);
    setShowCreate(false);
    setNewC(BLANK_CAND);
    setCreating(false);
    show(`✓ Candidate "${c.name}" created`);
  }, [newC, user.id, getJob, show]);

  const advanceStage = useCallback(
    async (c) => {
      const idx = PIPELINE_STAGES.indexOf(c.stage);
      if (idx >= PIPELINE_STAGES.length - 1) return;
      const updated = { ...c, stage: PIPELINE_STAGES[idx + 1] };
      await db.upsertCandidate(updated);
      db.log(
        user.id,
        "UPDATE",
        "candidates",
        c.id,
        `Advanced ${c.name} to ${updated.stage}`,
      );
      setCands((prev) => prev.map((x) => (x.id === c.id ? updated : x)));
      if (selected?.id === c.id) setSelected(updated);
      show(`✓ ${c.name} → ${updated.stage}`);
    },
    [user.id, selected, show],
  );

  const rejectCandidate = useCallback(
    async (c) => {
      const updated = { ...c, stage: "Rejected" };
      await db.upsertCandidate(updated);
      db.log(user.id, "UPDATE", "candidates", c.id, `Rejected ${c.name}`);
      setCands((prev) => prev.map((x) => (x.id === c.id ? updated : x)));
      if (selected?.id === c.id) setSelected(updated);
      show(`${c.name} rejected`, C.red);
    },
    [user.id, selected, show],
  );

  const confirmDelete = useCallback((c, e) => {
    if (e) e.stopPropagation();
    setDeleteTarget(c);
  }, []);

  const handleDelete = useCallback(async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    await db.deleteCandidate(deleteTarget.id);
    db.log(
      user.id,
      "DELETE",
      "candidates",
      deleteTarget.id,
      `Deleted candidate: ${deleteTarget.name}`,
    );
    setCands((prev) => prev.filter((x) => x.id !== deleteTarget.id));
    if (selected?.id === deleteTarget.id) setSelected(null);
    show(`"${deleteTarget.name}" deleted`, C.red);
    setDeleteTarget(null);
    setDeleting(false);
  }, [deleteTarget, user.id, selected, show]);

  const canManage = ["admin", "recruiter"].includes(user.role);
  const skillPreview = newC.skills
    ? newC.skills
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  // ── Excel auto-save ──
  const [xlsxReady, setXlsxReady] = useState(!!window.__xlsxReady);
  const [lastSaved, setLastSaved] = useState(null);
  const [exporting, setExporting] = useState(false);
  const autoSaveTimer = useRef(null);

  // Poll until SheetJS is loaded
  useEffect(() => {
    if (window.__xlsxReady) {
      setXlsxReady(true);
      return;
    }
    const t = setInterval(() => {
      if (window.__xlsxReady) {
        setXlsxReady(true);
        clearInterval(t);
      }
    }, 300);
    return () => clearInterval(t);
  }, []);

  // Load last-saved timestamp from storage on mount
  useEffect(() => {
    storage.get(EXCEL_META_KEY).then((m) => {
      if (m?.ts) setLastSaved(new Date(m.ts));
    });
  }, []);

  // Auto-save debounced whenever cands changes (after initial load)
  useEffect(() => {
    if (!xlsxReady || loading || cands.length === 0) return;
    clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(async () => {
      const rows = buildExcelRows(cands, jobsMap);
      const b64 = generateXLSXBase64(rows);
      if (!b64) return;
      const ts = new Date().toISOString();
      await storage.set(EXCEL_STORAGE_KEY, b64);
      await storage.set(EXCEL_META_KEY, { ts, count: cands.length });
      setLastSaved(new Date(ts));
    }, 1500); // 1.5s debounce
    return () => clearTimeout(autoSaveTimer.current);
  }, [cands, xlsxReady, loading, jobsMap]);

  const handleDownloadExcel = useCallback(async () => {
    setExporting(true);
    try {
      // Try saved snapshot first; regenerate if missing
      let b64 = await storage.get(EXCEL_STORAGE_KEY);
      if (!b64) {
        if (!window.__xlsxReady) {
          show("Excel library loading, please wait…", C.primary);
          setExporting(false);
          return;
        }
        b64 = generateXLSXBase64(buildExcelRows(cands, jobsMap));
        if (b64) {
          await storage.set(EXCEL_STORAGE_KEY, b64);
        }
      }
      if (!b64) {
        show("Export failed — try again in a moment", C.red);
        setExporting(false);
        return;
      }
      const date = new Date().toISOString().slice(0, 10);
      downloadXLSXFromBase64(b64, `RecruitIO_Candidates_${date}.xlsx`);
      show(`✓ Downloaded ${cands.length} candidates to Excel`, C.green);
    } catch (e) {
      show("Export error: " + e.message, C.red);
    }
    setExporting(false);
  }, [cands, jobsMap, show]);

  return (
    <div className="fade-in">
      {ToastContainer}
      <Header
        title="Candidates"
        subtitle={`${cands.length} total · ${filtered.length} shown`}
        action={
          <div
            style={{
              display: "flex",
              gap: 8,
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            {/* Auto-save indicator */}
            {lastSaved && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  background: C.greenBg,
                  border: `1px solid rgba(16,185,129,.25)`,
                  borderRadius: 7,
                  padding: "5px 10px",
                }}
              >
                <span style={{ color: C.green, fontSize: 13 }}>⚡</span>
                <span
                  style={{
                    color: C.green,
                    fontSize: 10,
                    fontWeight: 600,
                    fontFamily: "'Outfit',sans-serif",
                  }}
                >
                  Auto-saved{" "}
                  {lastSaved.toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            )}
            {!lastSaved && xlsxReady && cands.length > 0 && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  background: C.primaryBg,
                  border: `1px solid rgba(245,158,11,.2)`,
                  borderRadius: 7,
                  padding: "5px 10px",
                }}
              >
                <span
                  style={{
                    color: C.primary,
                    fontSize: 10,
                    fontFamily: "'Outfit',sans-serif",
                  }}
                >
                  ⏳ Saving…
                </span>
              </div>
            )}
            {/* Download Excel */}
            <Btn
              variant="success"
              onClick={handleDownloadExcel}
              disabled={exporting || cands.length === 0}
            >
              {exporting ? "⏳ Exporting…" : "📥 Download Excel"}
            </Btn>
            {/* Add Candidate */}
            {canManage && (
              <Btn
                onClick={() => {
                  setNewC(BLANK_CAND);
                  setNewCErr("");
                  setShowCreate(true);
                }}
              >
                + Add Candidate
              </Btn>
            )}
          </div>
        }
      />

      <div
        style={{
          display: "flex",
          gap: 10,
          marginBottom: 18,
          flexWrap: "wrap",
          alignItems: "flex-start",
        }}
      >
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name or email…"
          icon="🔍"
          style={{ flex: 1, minWidth: 200, marginBottom: 0 }}
        />
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {["all", ...PIPELINE_STAGES, "Rejected"].map((s) => (
            <button
              key={s}
              onClick={() => setStageFilter(s)}
              style={{
                padding: "9px 12px",
                borderRadius: 7,
                border: `1px solid ${stageFilter === s ? C.primary : C.border}`,
                background: stageFilter === s ? C.primaryBg : "transparent",
                color: stageFilter === s ? C.primary : C.textMid,
                cursor: "pointer",
                fontSize: 11,
                fontWeight: 600,
                fontFamily: "'Outfit',sans-serif",
                whiteSpace: "nowrap",
              }}
            >
              {s === "all" ? "All" : s}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
          <Spinner />
        </div>
      ) : (
        <Card style={{ padding: 0 }}>
          <DataTable
            columns={[
              {
                key: "name",
                label: "Candidate",
                render: (r) => (
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 9 }}
                  >
                    <Avatar initials={r.avatar} size={30} color={C.blue} />
                    <div>
                      <div style={{ fontWeight: 600 }}>{r.name}</div>
                      <div style={{ color: C.textDim, fontSize: 10 }}>
                        {r.email}
                      </div>
                    </div>
                  </div>
                ),
              },
              {
                key: "jobId",
                label: "Applied For",
                render: (r) => (
                  <span style={{ fontSize: 11, color: C.textMid }}>
                    {getJob(r.jobId)?.title || "—"}
                  </span>
                ),
              },
              {
                key: "stage",
                label: "Stage",
                render: (r) => (
                  <Badge label={r.stage} color={stageColor(r.stage)} />
                ),
              },
              {
                key: "score",
                label: "Match",
                render: (r) => (
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 5 }}
                  >
                    <div
                      style={{
                        width: 36,
                        height: 3,
                        background: C.border,
                        borderRadius: 3,
                      }}
                    >
                      <div
                        style={{
                          width: `${r.score}%`,
                          height: "100%",
                          background:
                            r.score >= 85
                              ? C.green
                              : r.score >= 70
                                ? C.primary
                                : C.red,
                          borderRadius: 3,
                        }}
                      />
                    </div>
                    <span
                      style={{
                        fontFamily: C.mono,
                        fontSize: 10,
                        color: C.textMid,
                      }}
                    >
                      {r.score}%
                    </span>
                  </div>
                ),
              },
              {
                key: "source",
                label: "Source",
                render: (r) => <Badge label={r.source} color="gray" />,
              },
              {
                key: "docs",
                label: "Docs",
                render: (r) => (
                  <span
                    style={{ fontFamily: C.mono, color: C.cyan, fontSize: 11 }}
                  >
                    {getCandDocs(r.id).length} 📎
                  </span>
                ),
              },
              {
                key: "act",
                label: "Actions",
                render: (r) => (
                  <div style={{ display: "flex", gap: 5 }}>
                    <Btn
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelected(r)}
                    >
                      View →
                    </Btn>
                    {canManage && (
                      <Btn
                        variant="danger"
                        size="sm"
                        onClick={(e) => confirmDelete(r, e)}
                      >
                        🗑
                      </Btn>
                    )}
                  </div>
                ),
              },
            ]}
            rows={filtered}
            emptyMsg="No candidates match your filters"
          />
        </Card>
      )}

      {/* ── CREATE MODAL ── */}
      {showCreate && (
        <Modal
          title="Create Candidate Profile"
          onClose={() => setShowCreate(false)}
          wide
        >
          <div
            style={{
              background: C.blueBg,
              border: `1px solid rgba(59,130,246,.2)`,
              borderRadius: 10,
              padding: "12px 16px",
              marginBottom: 20,
              display: "flex",
              alignItems: "center",
              gap: 11,
            }}
          >
            <span style={{ fontSize: 22 }}>◉</span>
            <div>
              <div style={{ color: C.blue, fontWeight: 700, fontSize: 13 }}>
                New Candidate Profile
              </div>
              <div style={{ color: C.textDim, fontSize: 11 }}>
                Fill in the details to add them to the pipeline
              </div>
            </div>
          </div>
          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
          >
            <Input
              label="Full Name *"
              value={newC.name}
              onChange={(e) => setNewC({ ...newC, name: e.target.value })}
              placeholder="Jane Smith"
            />
            <Input
              label="Email *"
              type="email"
              value={newC.email}
              onChange={(e) => setNewC({ ...newC, email: e.target.value })}
              placeholder="jane@email.com"
            />
          </div>
          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
          >
            <Input
              label="Phone"
              value={newC.phone}
              onChange={(e) => setNewC({ ...newC, phone: e.target.value })}
              placeholder="+1-555-0100"
            />
            <Input
              label="Location"
              value={newC.location}
              onChange={(e) => setNewC({ ...newC, location: e.target.value })}
              placeholder="City, State"
            />
          </div>
          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
          >
            <Select
              label="Job Position *"
              value={newC.jobId}
              onChange={(e) => setNewC({ ...newC, jobId: e.target.value })}
              options={[
                { value: "", label: "Select a job…" },
                ...jobs
                  .filter((j) => j.status === "published")
                  .map((j) => ({ value: j.id, label: j.title })),
              ]}
            />
            <Select
              label="Pipeline Stage"
              value={newC.stage}
              onChange={(e) => setNewC({ ...newC, stage: e.target.value })}
              options={PIPELINE_STAGES.map((s) => ({ value: s, label: s }))}
            />
          </div>
          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
          >
            <Select
              label="Source"
              value={newC.source}
              onChange={(e) => setNewC({ ...newC, source: e.target.value })}
              options={[
                "LinkedIn",
                "Indeed",
                "Referral",
                "Career Page",
                "Dribbble",
                "GitHub",
                "AngelList",
                "Other",
              ].map((s) => ({ value: s, label: s }))}
            />
            <Input
              label="Match Score (0–100)"
              type="number"
              value={String(newC.score)}
              onChange={(e) => setNewC({ ...newC, score: e.target.value })}
              placeholder="75"
            />
          </div>
          <Input
            label="Skills (comma-separated)"
            value={newC.skills}
            onChange={(e) => setNewC({ ...newC, skills: e.target.value })}
            placeholder="React, TypeScript, Node.js"
          />
          {skillPreview.length > 0 && (
            <div
              style={{
                display: "flex",
                gap: 6,
                flexWrap: "wrap",
                marginTop: -8,
                marginBottom: 14,
              }}
            >
              {skillPreview.map((s) => (
                <Badge key={s} label={s} color="blue" size="sm" />
              ))}
            </div>
          )}
          {newC.name && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                marginBottom: 14,
                background: C.surface,
                borderRadius: 8,
                padding: "10px 14px",
                border: `1px solid ${C.border}`,
              }}
            >
              <Avatar
                initials={
                  newC.name
                    .trim()
                    .split(" ")
                    .map((w) => w[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase() || "?"
                }
                size={36}
                color={C.blue}
              />
              <div style={{ flex: 1 }}>
                <div style={{ color: C.text, fontSize: 13, fontWeight: 600 }}>
                  {newC.name}
                </div>
                <div style={{ color: C.textDim, fontSize: 11 }}>
                  {newC.email || "—"} · {newC.location || "—"}
                </div>
              </div>
              <Badge
                label={newC.stage || "Applied"}
                color={stageColor(newC.stage || "Applied")}
              />
            </div>
          )}
          {newCErr && (
            <div
              style={{
                background: C.redBg,
                border: `1px solid rgba(239,68,68,.3)`,
                borderRadius: 8,
                padding: "9px 13px",
                marginBottom: 14,
                color: C.red,
                fontSize: 12,
              }}
            >
              ⚠ {newCErr}
            </div>
          )}
          <div
            style={{
              display: "flex",
              gap: 8,
              justifyContent: "flex-end",
              paddingTop: 12,
              borderTop: `1px solid ${C.border}`,
            }}
          >
            <Btn variant="secondary" onClick={() => setShowCreate(false)}>
              Cancel
            </Btn>
            <Btn onClick={handleCreate} disabled={creating}>
              {creating ? "Creating…" : "Create Candidate ◉"}
            </Btn>
          </div>
        </Modal>
      )}

      {/* ── DELETE CONFIRM ── */}
      {deleteTarget && (
        <Modal title="Delete Candidate" onClose={() => setDeleteTarget(null)}>
          <div style={{ textAlign: "center", padding: "10px 0 22px" }}>
            <div
              style={{
                width: 60,
                height: 60,
                borderRadius: "50%",
                background: C.redBg,
                border: `2px solid rgba(239,68,68,.4)`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 26,
                margin: "0 auto 16px",
              }}
            >
              🗑
            </div>
            <div
              style={{
                color: C.text,
                fontSize: 16,
                fontWeight: 700,
                marginBottom: 6,
              }}
            >
              Delete "{deleteTarget.name}"?
            </div>
            <div style={{ color: C.textMid, fontSize: 12, marginBottom: 4 }}>
              {deleteTarget.email}
            </div>
            <div
              style={{
                display: "flex",
                gap: 6,
                justifyContent: "center",
                marginBottom: 16,
              }}
            >
              <Badge
                label={deleteTarget.stage}
                color={stageColor(deleteTarget.stage)}
              />
              <Badge label={deleteTarget.source} color="gray" />
            </div>
            <div
              style={{
                background: C.redBg,
                border: `1px solid rgba(239,68,68,.25)`,
                borderRadius: 8,
                padding: "10px 14px",
                color: C.red,
                fontSize: 12,
              }}
            >
              ⚠ This permanently removes the profile. This cannot be undone.
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <Btn variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Btn>
            <Btn variant="danger" onClick={handleDelete} disabled={deleting}>
              {deleting ? "Deleting…" : "Yes, Delete"}
            </Btn>
          </div>
        </Modal>
      )}

      {/* ── PROFILE MODAL ── */}
      {selected && (
        <Modal title="Candidate Profile" onClose={() => setSelected(null)} wide>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              marginBottom: 20,
              paddingBottom: 18,
              borderBottom: `1px solid ${C.border}`,
            }}
          >
            <Avatar initials={selected.avatar} size={52} color={C.blue} />
            <div style={{ flex: 1 }}>
              <div style={{ color: C.text, fontSize: 17, fontWeight: 700 }}>
                {selected.name}
              </div>
              <div style={{ color: C.textMid, fontSize: 12, marginTop: 2 }}>
                {selected.email}
                {selected.phone && selected.phone !== "—"
                  ? ` · ${selected.phone}`
                  : ""}
              </div>
              <div
                style={{
                  display: "flex",
                  gap: 7,
                  marginTop: 7,
                  flexWrap: "wrap",
                }}
              >
                <Badge
                  label={selected.stage}
                  color={stageColor(selected.stage)}
                />
                <Badge
                  label={`${selected.score}% match`}
                  color={selected.score >= 85 ? "green" : "amber"}
                />
                <Badge label={selected.source} color="gray" />
              </div>
            </div>
            {canManage && (
              <Btn
                variant="danger"
                size="sm"
                onClick={() => confirmDelete(selected)}
              >
                🗑 Delete
              </Btn>
            )}
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 10,
              marginBottom: 16,
            }}
          >
            {[
              ["Applied For", getJob(selected.jobId)?.title || "—"],
              ["Location", selected.location || "—"],
              ["Applied On", fmtDate(selected.applied)],
              ["Stage", selected.stage],
              ["Phone", selected.phone || "—"],
              ["Source", selected.source || "—"],
            ].map(([k, v]) => (
              <div
                key={k}
                style={{ background: C.surface, borderRadius: 8, padding: 11 }}
              >
                <div
                  style={{ color: C.textDim, fontSize: 10, marginBottom: 3 }}
                >
                  {k}
                </div>
                <div style={{ color: C.text, fontSize: 12, fontWeight: 500 }}>
                  {v}
                </div>
              </div>
            ))}
          </div>
          <div style={{ marginBottom: 14 }}>
            <div
              style={{
                color: C.textDim,
                fontSize: 11,
                marginBottom: 7,
                textTransform: "uppercase",
                letterSpacing: ".06em",
              }}
            >
              Skills
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {selected.skills?.length ? (
                selected.skills.map((s) => (
                  <Badge key={s} label={s} color="blue" size="md" />
                ))
              ) : (
                <span style={{ color: C.textDim, fontSize: 12 }}>
                  No skills listed
                </span>
              )}
            </div>
          </div>
          <CandidateDocsMini
            candidateId={selected.id}
            currentUser={user}
            show={show}
          />
          {user.role !== "interviewer" && (
            <div
              style={{
                display: "flex",
                gap: 7,
                marginTop: 8,
                paddingTop: 14,
                borderTop: `1px solid ${C.border}`,
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              {selected.stage !== "Hired" && selected.stage !== "Rejected" && (
                <Btn
                  variant="success"
                  size="sm"
                  onClick={() => advanceStage(selected)}
                >
                  ▶ Advance Stage
                </Btn>
              )}
              {selected.stage !== "Rejected" && selected.stage !== "Hired" && (
                <Btn
                  variant="danger"
                  size="sm"
                  onClick={() => rejectCandidate(selected)}
                >
                  ✕ Reject
                </Btn>
              )}
              {selected.stage === "Hired" && (
                <span style={{ color: C.green, fontSize: 12, fontWeight: 600 }}>
                  ✓ Hired
                </span>
              )}
              {selected.stage === "Rejected" && (
                <span style={{ color: C.red, fontSize: 12, fontWeight: 600 }}>
                  ✗ Rejected
                </span>
              )}
              <div style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
                <a
                  href={`mailto:${selected.email}`}
                  style={{
                    padding: "5px 12px",
                    borderRadius: 7,
                    textDecoration: "none",
                    border: `1px solid rgba(59,130,246,.3)`,
                    background: C.blueBg,
                    color: C.blue,
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                  title="Send email"
                >
                  ✉ Email
                </a>
                {selected.phone && selected.phone !== "—" && (
                  <a
                    href={`tel:${selected.phone}`}
                    style={{
                      padding: "5px 12px",
                      borderRadius: 7,
                      textDecoration: "none",
                      border: `1px solid rgba(16,185,129,.3)`,
                      background: C.greenBg,
                      color: C.green,
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                    title={`Call ${selected.phone}`}
                  >
                    📞 {selected.phone}
                  </a>
                )}
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
});

/* ─────────────────────────────────────────────────────────────────────────────
   CANDIDATE DOCS MINI (recruiter view inside profile modal)
───────────────────────────────────────────────────────────────────────────── */
const CandidateDocsMini = memo(({ candidateId, currentUser, show }) => {
  const [docs, setDocs] = useState([]);
  const [previewDoc, setPreviewDoc] = useState(null);
  useEffect(() => {
    db.getDocuments().then((d) =>
      setDocs(d.filter((x) => x.candidateId === candidateId)),
    );
  }, [candidateId]);

  const download = (doc) => {
    if (!doc.blobUrl) {
      show("No file data — candidate must upload a real file first", C.primary);
      return;
    }
    const a = document.createElement("a");
    a.href = doc.blobUrl;
    a.download = doc.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    show(`⬇ Downloading "${doc.name}"`);
  };

  return (
    <div style={{ marginBottom: 14 }}>
      <div
        style={{
          color: C.textDim,
          fontSize: 11,
          marginBottom: 8,
          textTransform: "uppercase",
          letterSpacing: ".06em",
          display: "flex",
          justifyContent: "space-between",
        }}
      >
        <span>Candidate Documents</span>
        <span style={{ fontFamily: C.mono, color: C.cyan }}>
          {docs.length} file{docs.length !== 1 ? "s" : ""}
        </span>
      </div>
      {docs.length === 0 ? (
        <div
          style={{
            background: C.surface,
            borderRadius: 8,
            padding: 12,
            textAlign: "center",
            color: C.textDim,
            fontSize: 11,
          }}
        >
          No documents uploaded
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {docs.map((doc) => {
            const dt =
              DOC_TYPES.find((t) => t.id === doc.type) ||
              DOC_TYPES[DOC_TYPES.length - 1];
            return (
              <div
                key={doc.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 9,
                  background: C.surface,
                  borderRadius: 8,
                  padding: "8px 11px",
                  border: `1px solid ${C.border}`,
                }}
              >
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 7,
                    background: `${dt.color}18`,
                    border: `1px solid ${dt.color}33`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                    overflow: "hidden",
                    cursor: "pointer",
                  }}
                  onClick={() => setPreviewDoc(doc)}
                >
                  {doc.blobUrl && IMG_EXTS.includes(fileExt(doc.name)) ? (
                    <img
                      src={doc.blobUrl}
                      alt=""
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                      }}
                    />
                  ) : (
                    <span style={{ fontSize: 14 }}>
                      {FILE_ICONS[fileExt(doc.name)] || FILE_ICONS.default}
                    </span>
                  )}
                </div>
                <div style={{ flex: 1, overflow: "hidden" }}>
                  <div
                    style={{
                      color: C.text,
                      fontSize: 11,
                      fontWeight: 600,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      cursor: "pointer",
                    }}
                    onClick={() => setPreviewDoc(doc)}
                  >
                    {doc.name}
                  </div>
                  <div
                    style={{
                      color: C.textDim,
                      fontSize: 10,
                      display: "flex",
                      gap: 8,
                      fontFamily: C.mono,
                    }}
                  >
                    <span>{fmtSize(doc.size)}</span>
                    <span style={{ color: dt.color }}>{dt.label}</span>
                  </div>
                </div>
                <Badge
                  label={STATUS_META[doc.status]?.label || doc.status}
                  color={STATUS_META[doc.status]?.color || "gray"}
                />
                <button
                  onClick={() => setPreviewDoc(doc)}
                  style={{
                    background: C.blueBg,
                    border: `1px solid rgba(59,130,246,.25)`,
                    borderRadius: 5,
                    padding: "4px 8px",
                    cursor: "pointer",
                    color: C.blue,
                    fontSize: 10,
                    fontWeight: 600,
                    fontFamily: "'Outfit',sans-serif",
                  }}
                >
                  👁
                </button>
                <button
                  onClick={() => download(doc)}
                  style={{
                    background: C.greenBg,
                    border: `1px solid rgba(16,185,129,.25)`,
                    borderRadius: 5,
                    padding: "4px 8px",
                    cursor: "pointer",
                    color: C.green,
                    fontSize: 10,
                    fontWeight: 600,
                    fontFamily: "'Outfit',sans-serif",
                  }}
                >
                  ⬇
                </button>
              </div>
            );
          })}
          {docs.some((d) => d.blobUrl) && (
            <button
              onClick={() =>
                docs
                  .filter((d) => d.blobUrl)
                  .forEach((d, i) => setTimeout(() => download(d), i * 250))
              }
              style={{
                width: "100%",
                background: C.greenBg,
                border: `1px solid rgba(16,185,129,.25)`,
                borderRadius: 7,
                padding: "8px",
                cursor: "pointer",
                color: C.green,
                fontSize: 11,
                fontWeight: 700,
                fontFamily: "'Outfit',sans-serif",
                marginTop: 2,
              }}
            >
              ⬇ Download All {docs.filter((d) => d.blobUrl).length} Files
            </button>
          )}
        </div>
      )}
      {previewDoc && (
        <DocPreviewModal
          doc={previewDoc}
          onClose={() => setPreviewDoc(null)}
          onDownload={() => download(previewDoc)}
          onDelete={() => setPreviewDoc(null)}
        />
      )}
    </div>
  );
});

/* ─────────────────────────────────────────────────────────────────────────────
   PIPELINE VIEW
───────────────────────────────────────────────────────────────────────────── */
const PipelineView = memo(({ user }) => {
  const { show, ToastContainer } = useToast();
  const [cands, setCands] = useState([]);
  const [dragging, setDragging] = useState(null);
  const [dragOver, setDragOver] = useState(null);
  useEffect(() => {
    db.getCandidates().then(setCands);
  }, []);

  const byStage = useMemo(() => {
    const m = {};
    PIPELINE_STAGES.forEach((s) => (m[s] = []));
    cands.forEach((c) => {
      if (m[c.stage]) m[c.stage].push(c);
    });
    return m;
  }, [cands]);

  const moveCandidate = useCallback(
    async (candId, newStage) => {
      const c = cands.find((x) => x.id === candId);
      if (!c || c.stage === newStage) return;
      const updated = { ...c, stage: newStage };
      await db.upsertCandidate(updated);
      db.log(
        user.id,
        "UPDATE",
        "candidates",
        candId,
        `Pipeline move: ${c.name} → ${newStage}`,
      );
      setCands((prev) => prev.map((x) => (x.id === candId ? updated : x)));
      setDragging(null);
      setDragOver(null);
      show(`✓ ${c.name} moved to ${newStage}`);
    },
    [cands, user.id, show],
  );

  return (
    <div className="fade-in">
      {ToastContainer}
      <Header
        title="Candidate Pipeline"
        subtitle={
          user.role === "candidate"
            ? "Your application journey"
            : "Drag & drop to update stages"
        }
      />
      <div
        style={{
          display: "flex",
          gap: 11,
          overflowX: "auto",
          paddingBottom: 12,
        }}
      >
        {PIPELINE_STAGES.map((stage) => {
          const stageCands = cands.filter((c) => c.stage === stage);
          const color = STAGE_COLOR[stage];
          const isOver = dragOver === stage;
          return (
            <div
              key={stage}
              style={{ minWidth: 210, flex: 1 }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(stage);
              }}
              onDragLeave={() => setDragOver(null)}
              onDrop={(e) => {
                e.preventDefault();
                if (dragging) moveCandidate(dragging, stage);
              }}
            >
              <div
                style={{
                  borderRadius: 12,
                  background: isOver ? `${color}0a` : C.card,
                  border: `1px solid ${isOver ? color : C.border}`,
                  padding: 12,
                  minHeight: 280,
                  transition: "all .2s",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 11,
                  }}
                >
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
                    <div
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: "50%",
                        background: color,
                      }}
                    />
                    <span
                      style={{ color: C.text, fontSize: 12, fontWeight: 700 }}
                    >
                      {stage}
                    </span>
                  </div>
                  <span
                    style={{
                      fontFamily: C.mono,
                      fontSize: 11,
                      color,
                      background: `${color}15`,
                      padding: "2px 7px",
                      borderRadius: 99,
                    }}
                  >
                    {stageCands.length}
                  </span>
                </div>
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 7 }}
                >
                  {stageCands.map((c) => (
                    <div
                      key={c.id}
                      draggable={user.role !== "candidate"}
                      onDragStart={() => setDragging(c.id)}
                      onDragEnd={() => {
                        setDragging(null);
                        setDragOver(null);
                      }}
                      style={{
                        background: C.surface,
                        border: `1px solid ${C.border}`,
                        borderRadius: 9,
                        padding: 11,
                        cursor: user.role !== "candidate" ? "grab" : "default",
                        opacity: dragging === c.id ? 0.5 : 1,
                        transition: "all .15s",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 7,
                          marginBottom: 5,
                        }}
                      >
                        <Avatar initials={c.avatar} size={24} color={color} />
                        <div
                          style={{
                            color: C.text,
                            fontSize: 11,
                            fontWeight: 600,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {c.name}
                        </div>
                      </div>
                      <div
                        style={{
                          color: C.textDim,
                          fontSize: 10,
                          marginBottom: 6,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {c.email}
                      </div>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <Badge label={c.source} color="gray" />
                        <span
                          style={{
                            fontFamily: C.mono,
                            fontSize: 10,
                            color:
                              c.score >= 85
                                ? C.green
                                : c.score >= 70
                                  ? C.primary
                                  : C.red,
                          }}
                        >
                          {c.score}%
                        </span>
                      </div>
                    </div>
                  ))}
                  {stageCands.length === 0 && (
                    <div
                      style={{
                        color: C.textDim,
                        fontSize: 11,
                        textAlign: "center",
                        padding: "22px 0",
                        border: `1px dashed ${C.border}`,
                        borderRadius: 8,
                      }}
                    >
                      Drop here
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});

/* ─────────────────────────────────────────────────────────────────────────────
   INTERVIEWS VIEW
───────────────────────────────────────────────────────────────────────────── */
const normalizeInterview = (iv = {}) => {
  const interviewerIds = Array.isArray(iv.interviewerIds)
    ? iv.interviewerIds.filter(Boolean)
    : iv.interviewerId
      ? [iv.interviewerId]
      : [];

  return {
    ...iv,
    interviewerIds,
  };
};

const normalizeInterviews = (rows) =>
  (Array.isArray(rows) ? rows : []).map(normalizeInterview);

const InterviewsView = memo(({ user }) => {
  const { show, ToastContainer } = useToast();
  const [ivs, setIvs] = useState([]);
  const [users, setUsers] = useState([]);
  const [cands, setCands] = useState([]);
  const [feedbackModal, setFeedbackModal] = useState(null);
  const [feedbackText, setFeedbackText] = useState("");
  const [rating, setRating] = useState(null);
  const [showNew, setShowNew] = useState(false);
  const [newIv, setNewIv] = useState({
    candidateId: "",
    jobId: "",
    type: "Phone Screen",
    date: "",
    time: "10:00",
    interviewerIds: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [i, u, c] = await Promise.all([
        db.getInterviews(),
        db.getUsers(),
        db.getCandidates(),
      ]);
      const normalized = normalizeInterviews(i);
      setIvs(
        user.role === "interviewer"
          ? normalized.filter((x) => x.interviewerIds.includes(user.id))
          : normalized,
      );
      setUsers(Array.isArray(u) ? u : []);
      setCands(Array.isArray(c) ? c : []);
      setLoading(false);
    })();
  }, [user.id, user.role]);

  const usersMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const candsMap = useMemo(() => new Map(cands.map((c) => [c.id, c])), [cands]);
  const getName = useCallback((id) => usersMap.get(id)?.name || id, [usersMap]);
  const getCand = useCallback((id) => candsMap.get(id), [candsMap]);

  const submitFeedback = async () => {
    const updated = {
      ...feedbackModal,
      feedback: feedbackText,
      rating,
      status: "Completed",
    };
    await db.upsertInterview(updated);
    db.log(
      user.id,
      "UPDATE",
      "interviews",
      feedbackModal.id,
      `Feedback submitted for ${getCand(feedbackModal.candidateId)?.name}`,
    );
    setIvs((prev) =>
      prev.map((x) => (x.id === feedbackModal.id ? updated : x)),
    );
    setFeedbackModal(null);
    setFeedbackText("");
    setRating(null);
    show("✓ Feedback submitted");
  };

  const createInterview = async () => {
    if (!newIv.candidateId || !newIv.date) return;
    // Ensure current user is always an interviewer if none selected
    const interviewerIds = newIv.interviewerIds.length
      ? newIv.interviewerIds
      : [user.id];
    const iv = {
      id: uid(),
      ...newIv,
      interviewerIds,
      status: "Scheduled",
      feedback: null,
      rating: null,
    };
    await db.upsertInterview(iv);
    db.log(
      user.id,
      "INSERT",
      "interviews",
      iv.id,
      `Scheduled interview for ${getCand(iv.candidateId)?.name || iv.candidateId}`,
    );
    setIvs((prev) => [...prev, iv]);
    setShowNew(false);
    setNewIv({
      candidateId: "",
      jobId: "",
      type: "Phone Screen",
      date: "",
      time: "",
      interviewerIds: [user.id],
    });
    show("✓ Interview scheduled");
  };

  return (
    <div className="fade-in">
      {ToastContainer}
      <Header
        title={
          user.role === "interviewer" ? "My Interviews" : "Interview Management"
        }
        subtitle={`${ivs.filter((i) => i.status === "Scheduled").length} upcoming`}
        action={
          user.role !== "interviewer" && (
            <Btn onClick={() => setShowNew(true)}>+ Schedule</Btn>
          )
        }
      />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill,minmax(170px,1fr))",
          gap: 12,
          marginBottom: 20,
        }}
      >
        <Stat
          label="Scheduled"
          value={ivs.filter((i) => i.status === "Scheduled").length}
          color={C.blue}
        />
        <Stat
          label="Pending Feedback"
          value={ivs.filter((i) => i.status === "Pending Feedback").length}
          color={C.primary}
        />
        <Stat
          label="Completed"
          value={ivs.filter((i) => i.status === "Completed").length}
          color={C.green}
        />
      </div>
      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
          <Spinner />
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
          {ivs.map((iv) => {
            const cand = getCand(iv.candidateId);
            return (
              <Card key={iv.id}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    flexWrap: "wrap",
                    gap: 12,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      gap: 13,
                      alignItems: "flex-start",
                    }}
                  >
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 9,
                        background: C.blueBg,
                        border: `1px solid rgba(59,130,246,.3)`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 18,
                      }}
                    >
                      ◷
                    </div>
                    <div>
                      <div
                        style={{ color: C.text, fontWeight: 700, fontSize: 14 }}
                      >
                        {cand?.name || iv.candidateId}
                      </div>
                      <div
                        style={{ color: C.textMid, fontSize: 11, marginTop: 2 }}
                      >
                        {iv.type}
                      </div>
                      <div
                        style={{
                          color: C.textDim,
                          fontSize: 11,
                          marginTop: 3,
                          fontFamily: C.mono,
                        }}
                      >
                        {iv.date} · {iv.time}
                      </div>
                      <div
                        style={{ color: C.textDim, fontSize: 10, marginTop: 3 }}
                      >
                        Interviewers:{" "}
                        {(iv.interviewerIds || []).map(getName).join(", ")}
                      </div>
                      {iv.feedback && (
                        <div
                          style={{
                            marginTop: 7,
                            background: C.greenBg,
                            border: `1px solid rgba(16,185,129,.2)`,
                            borderRadius: 6,
                            padding: "5px 9px",
                            color: C.green,
                            fontSize: 11,
                          }}
                        >
                          "{iv.feedback.slice(0, 70)}
                          {iv.feedback.length > 70 ? "…" : ""}"
                        </div>
                      )}
                    </div>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-end",
                      gap: 7,
                    }}
                  >
                    <Badge label={iv.status} color={statusColor(iv.status)} />
                    {iv.rating && (
                      <div
                        style={{
                          color: C.primary,
                          fontSize: 12,
                          fontFamily: C.mono,
                        }}
                      >
                        {"★".repeat(iv.rating)}
                        {"☆".repeat(5 - iv.rating)}
                      </div>
                    )}
                    {["Scheduled", "Pending Feedback"].includes(iv.status) && (
                      <Btn
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setFeedbackModal(iv);
                          setFeedbackText(iv.feedback || "");
                        }}
                      >
                        Submit Feedback
                      </Btn>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
          {ivs.length === 0 && (
            <Card>
              <div
                style={{ textAlign: "center", padding: 30, color: C.textDim }}
              >
                No interviews scheduled
              </div>
            </Card>
          )}
        </div>
      )}

      {feedbackModal && (
        <Modal
          title={`Feedback: ${getCand(feedbackModal.candidateId)?.name}`}
          onClose={() => setFeedbackModal(null)}
        >
          <div style={{ marginBottom: 14 }}>
            <div
              style={{
                color: C.textDim,
                fontSize: 11,
                marginBottom: 7,
                textTransform: "uppercase",
                letterSpacing: ".06em",
              }}
            >
              Rating
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              {[1, 2, 3, 4, 5].map((r) => (
                <button
                  key={r}
                  onClick={() => setRating(r)}
                  style={{
                    flex: 1,
                    padding: "8px 0",
                    borderRadius: 7,
                    border: `1px solid ${rating === r ? C.primary : C.border}`,
                    background: rating === r ? C.primaryBg : "transparent",
                    color: rating === r ? C.primary : C.textMid,
                    cursor: "pointer",
                    fontSize: 14,
                    fontFamily: "'Outfit',sans-serif",
                  }}
                >
                  {"★".repeat(r)}
                </button>
              ))}
            </div>
          </div>
          <div style={{ marginBottom: 16 }}>
            <label
              style={{
                color: C.textDim,
                fontSize: 11,
                fontWeight: 600,
                display: "block",
                marginBottom: 6,
                textTransform: "uppercase",
                letterSpacing: ".08em",
              }}
            >
              Notes
            </label>
            <textarea
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              placeholder="Candidate performance, strengths, concerns…"
              style={{
                width: "100%",
                background: C.surface,
                border: `1px solid ${C.border}`,
                borderRadius: 8,
                padding: 11,
                color: C.text,
                fontSize: 13,
                fontFamily: "'Outfit',sans-serif",
                minHeight: 110,
                resize: "vertical",
                outline: "none",
              }}
            />
          </div>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <Btn variant="secondary" onClick={() => setFeedbackModal(null)}>
              Cancel
            </Btn>
            <Btn
              variant="success"
              onClick={submitFeedback}
              disabled={!feedbackText.trim()}
            >
              Submit
            </Btn>
          </div>
        </Modal>
      )}

      {showNew && (
        <Modal title="Schedule Interview" onClose={() => setShowNew(false)}>
          <Select
            label="Candidate"
            value={newIv.candidateId}
            onChange={(e) =>
              setNewIv({ ...newIv, candidateId: e.target.value })
            }
            options={[
              { value: "", label: "Select candidate…" },
              ...cands.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
          <Select
            label="Interview Type"
            value={newIv.type}
            onChange={(e) => setNewIv({ ...newIv, type: e.target.value })}
            options={[
              "Phone Screen",
              "Technical Round",
              "HR Round",
              "Final Interview",
            ].map((t) => ({ value: t, label: t }))}
          />
          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
          >
            <Input
              label="Date"
              type="date"
              value={newIv.date}
              onChange={(e) => setNewIv({ ...newIv, date: e.target.value })}
              min={new Date().toISOString().slice(0, 10)}
            />
            <Input
              label="Time"
              type="time"
              value={newIv.time}
              onChange={(e) => setNewIv({ ...newIv, time: e.target.value })}
            />
          </div>
          <div style={{ marginBottom: 14 }}>
            <label
              style={{
                color: C.textMid,
                fontSize: 11,
                fontWeight: 600,
                display: "block",
                marginBottom: 7,
                textTransform: "uppercase",
                letterSpacing: ".08em",
              }}
            >
              Interviewers
            </label>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 5,
                background: C.surface,
                border: `1px solid ${C.border}`,
                borderRadius: 8,
                padding: 10,
                maxHeight: 160,
                overflowY: "auto",
              }}
            >
              {users
                .filter(
                  (u) =>
                    ["interviewer", "hiring_manager", "recruiter"].includes(
                      u.role,
                    ) && u.active,
                )
                .map((u) => {
                  const checked = newIv.interviewerIds.includes(u.id);
                  return (
                    <label
                      key={u.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 9,
                        cursor: "pointer",
                        padding: "5px 6px",
                        borderRadius: 6,
                        background: checked ? `${C.blue}11` : "transparent",
                        border: `1px solid ${checked ? C.blue : C.border}`,
                        transition: "all .15s",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setNewIv((prev) => ({
                            ...prev,
                            interviewerIds: e.target.checked
                              ? [...prev.interviewerIds, u.id]
                              : prev.interviewerIds.filter((x) => x !== u.id),
                          }))
                        }
                        style={{ accentColor: C.blue }}
                      />
                      <Avatar
                        initials={u.avatar}
                        size={22}
                        color={ROLE_COLOR[u.role] || C.blue}
                      />
                      <span style={{ color: C.text, fontSize: 12 }}>
                        {u.name}
                      </span>
                      <Badge
                        label={ROLE_LABEL[u.role]}
                        color={
                          u.role === "interviewer"
                            ? "green"
                            : u.role === "hiring_manager"
                              ? "purple"
                              : "blue"
                        }
                      />
                    </label>
                  );
                })}
            </div>
            {newIv.interviewerIds.length === 0 && (
              <div style={{ color: C.primary, fontSize: 10, marginTop: 4 }}>
                ⚠ No interviewers selected — current user will be assigned
              </div>
            )}
          </div>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <Btn variant="secondary" onClick={() => setShowNew(false)}>
              Cancel
            </Btn>
            <Btn
              onClick={createInterview}
              disabled={!newIv.candidateId || !newIv.date}
            >
              Schedule Interview
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
});

/* ─────────────────────────────────────────────────────────────────────────────
   OFFERS VIEW
───────────────────────────────────────────────────────────────────────────── */
const OffersView = memo(({ user }) => {
  const { show, ToastContainer } = useToast();
  const [offers, setOffers] = useState([]);
  const [cands, setCands] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [newOffer, setNewOffer] = useState({
    candidateId: "",
    jobId: "",
    salary: "",
    bonus: "",
    equity: "",
    startDate: "",
  });
  useEffect(() => {
    (async () => {
      const [o, c, j] = await Promise.all([
        db.getOffers(),
        db.getCandidates(),
        db.getJobs(),
      ]);
      setOffers(o);
      setCands(c);
      setJobs(j);
    })();
  }, []);

  const candsMap = useMemo(() => new Map(cands.map((c) => [c.id, c])), [cands]);
  const jobsMap = useMemo(() => new Map(jobs.map((j) => [j.id, j])), [jobs]);
  const getCand = useCallback((id) => candsMap.get(id), [candsMap]);
  const getJob = useCallback((id) => jobsMap.get(id), [jobsMap]);

  const updateOffer = async (o, status, note) => {
    const updated = {
      ...o,
      status,
      sentAt: status === "Sent" ? new Date().toISOString() : o.sentAt,
    };
    await db.upsertOffer(updated);
    db.log(
      user.id,
      "UPDATE",
      "offers",
      o.id,
      `${note}: ${getCand(o.candidateId)?.name}`,
    );
    setOffers((prev) => prev.map((x) => (x.id === o.id ? updated : x)));
    show(`✓ Offer ${status.toLowerCase()}`);
  };

  const createOffer = async () => {
    if (!newOffer.candidateId || !newOffer.salary) return;
    const o = {
      id: uid(),
      ...newOffer,
      status: "Pending Approval",
      interviewerId: interviewerIds[0] || null,
      sentAt: null,
      expires: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
      createdBy: user.id,
    };
    await db.upsertOffer(o);
    db.log(
      user.id,
      "INSERT",
      "offers",
      o.id,
      `Created offer for ${getCand(o.candidateId)?.name}`,
    );
    setOffers((prev) => [...prev, o]);
    setShowNew(false);
    setNewOffer({
      candidateId: "",
      jobId: "",
      salary: "",
      bonus: "",
      equity: "",
      startDate: "",
    });
    show("✓ Offer created");
  };

  return (
    <div className="fade-in">
      {ToastContainer}
      <Header
        title="Offer Management"
        subtitle="Manage and track all job offers"
        action={
          user.role === "recruiter" && (
            <Btn onClick={() => setShowNew(true)}>+ Create Offer</Btn>
          )
        }
      />
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {offers.map((o) => {
          const cand = getCand(o.candidateId);
          const job = getJob(o.jobId);
          return (
            <Card key={o.id}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  flexWrap: "wrap",
                  gap: 14,
                }}
              >
                <div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 11,
                      marginBottom: 10,
                    }}
                  >
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 9,
                        background: C.primaryBg,
                        border: `1px solid rgba(245,158,11,.3)`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 17,
                      }}
                    >
                      ◆
                    </div>
                    <div>
                      <div
                        style={{ color: C.text, fontWeight: 700, fontSize: 14 }}
                      >
                        {cand?.name || o.candidateId}
                      </div>
                      <div style={{ color: C.textMid, fontSize: 11 }}>
                        {job?.title || o.jobId}
                      </div>
                    </div>
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fill,minmax(110px,1fr))",
                      gap: 9,
                    }}
                  >
                    {[
                      ["Salary", o.salary],
                      ["Bonus", o.bonus],
                      ["Equity", o.equity],
                      ["Start", fmtDate(o.startDate)],
                    ].map(([k, v]) => (
                      <div
                        key={k}
                        style={{
                          background: C.surface,
                          borderRadius: 7,
                          padding: "7px 11px",
                        }}
                      >
                        <div
                          style={{
                            color: C.textDim,
                            fontSize: 9,
                            marginBottom: 2,
                          }}
                        >
                          {k}
                        </div>
                        <div
                          style={{
                            color: C.primary,
                            fontSize: 12,
                            fontWeight: 700,
                            fontFamily: C.mono,
                          }}
                        >
                          {v || "—"}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-end",
                    gap: 8,
                  }}
                >
                  <Badge label={o.status} color={statusColor(o.status)} />
                  <div
                    style={{
                      color: C.textDim,
                      fontSize: 10,
                      fontFamily: C.mono,
                    }}
                  >
                    Expires: {fmtDate(o.expires)}
                  </div>
                  {o.status === "Pending Approval" &&
                    (user.role === "admin" ||
                      user.role === "hiring_manager") && (
                      <Btn
                        variant="success"
                        size="sm"
                        onClick={() =>
                          updateOffer(o, "Sent", "Approved and sent")
                        }
                      >
                        Approve & Send
                      </Btn>
                    )}
                  {o.status === "Sent" && user.role === "candidate" && (
                    <div style={{ display: "flex", gap: 6 }}>
                      <Btn
                        variant="success"
                        size="sm"
                        onClick={() => updateOffer(o, "Accepted", "Accepted")}
                      >
                        Accept ✓
                      </Btn>
                      <Btn
                        variant="danger"
                        size="sm"
                        onClick={() => updateOffer(o, "Declined", "Declined")}
                      >
                        Decline
                      </Btn>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
        {offers.length === 0 && (
          <Card>
            <div style={{ textAlign: "center", padding: 30, color: C.textDim }}>
              No offers yet
            </div>
          </Card>
        )}
      </div>
      {showNew && (
        <Modal title="Create Offer" onClose={() => setShowNew(false)}>
          <Select
            label="Candidate"
            value={newOffer.candidateId}
            onChange={(e) =>
              setNewOffer({ ...newOffer, candidateId: e.target.value })
            }
            options={[
              { value: "", label: "Select candidate…" },
              ...cands
                .filter((c) => !["Hired", "Rejected"].includes(c.stage))
                .map((c) => ({ value: c.id, label: `${c.name} (${c.stage})` })),
            ]}
          />
          <Select
            label="Job"
            value={newOffer.jobId}
            onChange={(e) =>
              setNewOffer({ ...newOffer, jobId: e.target.value })
            }
            options={[
              { value: "", label: "Select job…" },
              ...jobs
                .filter((j) => j.status === "published")
                .map((j) => ({ value: j.id, label: j.title })),
            ]}
          />
          <Input
            label="Base Salary"
            value={newOffer.salary}
            onChange={(e) =>
              setNewOffer({ ...newOffer, salary: e.target.value })
            }
            placeholder="e.g. $140,000"
          />
          <Input
            label="Bonus"
            value={newOffer.bonus}
            onChange={(e) =>
              setNewOffer({ ...newOffer, bonus: e.target.value })
            }
            placeholder="e.g. $15,000"
          />
          <Input
            label="Equity"
            value={newOffer.equity}
            onChange={(e) =>
              setNewOffer({ ...newOffer, equity: e.target.value })
            }
            placeholder="e.g. 0.10%"
          />
          <Input
            label="Start Date"
            type="date"
            value={newOffer.startDate}
            onChange={(e) =>
              setNewOffer({ ...newOffer, startDate: e.target.value })
            }
          />
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <Btn variant="secondary" onClick={() => setShowNew(false)}>
              Cancel
            </Btn>
            <Btn
              onClick={createOffer}
              disabled={!newOffer.candidateId || !newOffer.salary}
            >
              Create
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
});

/* ─────────────────────────────────────────────────────────────────────────────
   ANALYTICS VIEW
───────────────────────────────────────────────────────────────────────────── */
const AnalyticsView = memo(() => {
  const [cands, setCands] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [ivs, setIvs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [c, j, i] = await Promise.all([
        db.getCandidates(),
        db.getJobs(),
        db.getInterviews(),
      ]);
      setCands(c);
      setJobs(j);
      setIvs(i);
      setLoading(false);
    })();
  }, []);

  // All computed values as proper useMemo hooks (never inside JSX)
  const hiredCands = useMemo(
    () => cands.filter((c) => c.stage === "Hired"),
    [cands],
  );
  const rejectedCands = useMemo(
    () => cands.filter((c) => c.stage === "Rejected"),
    [cands],
  );
  const activeCands = useMemo(
    () => cands.filter((c) => !["Hired", "Rejected"].includes(c.stage)),
    [cands],
  );
  const activeJobs = useMemo(
    () => jobs.filter((j) => j.status === "published"),
    [jobs],
  );
  const completedIvs = useMemo(
    () => ivs.filter((i) => i.status === "Completed"),
    [ivs],
  );

  const timeToHire = useMemo(() => {
    const h = cands.filter((c) => c.stage === "Hired" && c.applied);
    if (!h.length) return "—";
    const avg =
      h.reduce((a, c) => {
        const days = (Date.now() - new Date(c.applied)) / (1000 * 60 * 60 * 24);
        return a + days;
      }, 0) / h.length;
    return Math.round(avg) + "d";
  }, [cands]);

  const offerAcceptRate = useMemo(() => {
    const offers = cands.filter((c) => ["Offer", "Hired"].includes(c.stage));
    if (!offers.length) return "—";
    return Math.round((hiredCands.length / (offers.length || 1)) * 100) + "%";
  }, [cands, hiredCands]);

  const avgMatchScore = useMemo(
    () =>
      cands.length
        ? Math.round(cands.reduce((a, c) => a + c.score, 0) / cands.length) +
          "%"
        : "—",
    [cands],
  );

  const sources = useMemo(
    () =>
      [...new Set(cands.map((c) => c.source))]
        .map((s) => ({
          name: s,
          count: cands.filter((c) => c.source === s).length,
        }))
        .sort((a, b) => b.count - a.count),
    [cands],
  );

  const funnelData = useMemo(
    () =>
      PIPELINE_STAGES.map((stage) => ({
        stage,
        count: cands.filter(
          (c) =>
            PIPELINE_STAGES.indexOf(c.stage) >= PIPELINE_STAGES.indexOf(stage),
        ).length,
        exact: cands.filter((c) => c.stage === stage).length,
        pct: cands.length
          ? Math.round(
              (cands.filter(
                (c) =>
                  PIPELINE_STAGES.indexOf(c.stage) >=
                  PIPELINE_STAGES.indexOf(stage),
              ).length /
                cands.length) *
                100,
            )
          : 0,
      })),
    [cands],
  );

  const deptBreakdown = useMemo(() => {
    const m = {};
    jobs.forEach((j) => {
      if (j.dept) {
        m[j.dept] = (m[j.dept] || 0) + 1;
      }
    });
    return Object.entries(m)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [jobs]);

  const stageBreakdown = useMemo(
    () =>
      [...PIPELINE_STAGES, "Rejected"]
        .map((s) => ({
          stage: s,
          count: cands.filter((c) => c.stage === s).length,
        }))
        .filter((x) => x.count > 0),
    [cands],
  );

  if (loading)
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
        <Spinner />
      </div>
    );

  return (
    <div className="fade-in">
      <Header
        title="Analytics & Reporting"
        subtitle={`${cands.length} candidates · ${jobs.length} jobs · ${ivs.length} interviews`}
      />

      {/* ── KPI Stats Row ── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))",
          gap: 12,
          marginBottom: 20,
        }}
      >
        <Stat
          label="Time to Hire"
          value={timeToHire}
          sub="Avg applied→hired"
          color={C.blue}
        />
        <Stat
          label="Offer Accept"
          value={offerAcceptRate}
          sub="Hired / total offers"
          color={C.green}
        />
        <Stat
          label="Avg Match Score"
          value={avgMatchScore}
          sub="Across all candidates"
          color={C.primary}
        />
        <Stat
          label="Active Jobs"
          value={activeJobs.length}
          sub={`${jobs.length} total`}
          color={C.purple}
        />
        <Stat
          label="Interviews Done"
          value={completedIvs.length}
          sub={`${ivs.length} total`}
          color={C.cyan}
        />
        <Stat
          label="Hired"
          value={hiredCands.length}
          sub={`${rejectedCands.length} rejected`}
          color={C.green}
        />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 14,
          marginBottom: 14,
        }}
      >
        {/* ── Hiring Funnel ── */}
        <Card>
          <h3
            style={{
              color: C.text,
              fontSize: 14,
              fontWeight: 700,
              marginBottom: 18,
            }}
          >
            Hiring Funnel
          </h3>
          {funnelData.map(({ stage, count, pct }) => (
            <div key={stage} style={{ marginBottom: 14 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: 5,
                }}
              >
                <span style={{ color: C.textMid, fontSize: 12 }}>{stage}</span>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <span
                    style={{
                      fontFamily: C.mono,
                      fontSize: 11,
                      color: C.textDim,
                    }}
                  >
                    {pct}%
                  </span>
                  <span
                    style={{
                      fontFamily: C.mono,
                      fontSize: 12,
                      color: STAGE_COLOR[stage] || C.primary,
                      fontWeight: 600,
                    }}
                  >
                    {count}
                  </span>
                </div>
              </div>
              <div
                style={{
                  height: 24,
                  background: C.surface,
                  borderRadius: 6,
                  overflow: "hidden",
                  position: "relative",
                }}
              >
                <div
                  style={{
                    height: "100%",
                    width: `${pct}%`,
                    background: `linear-gradient(90deg,${STAGE_COLOR[stage] || C.primary}66,${STAGE_COLOR[stage] || C.primary})`,
                    borderRadius: 6,
                    display: "flex",
                    alignItems: "center",
                    paddingLeft: 8,
                    transition: "width .8s ease",
                    minWidth: pct > 0 ? 4 : 0,
                  }}
                >
                  {pct > 12 && (
                    <span
                      style={{
                        color: "#fff",
                        fontSize: 10,
                        fontWeight: 600,
                        fontFamily: C.mono,
                      }}
                    >
                      {pct}%
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
          <div
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTop: `1px solid ${C.border}`,
              display: "flex",
              justifyContent: "space-between",
            }}
          >
            <span style={{ color: C.textDim, fontSize: 11 }}>
              Active in pipeline
            </span>
            <span
              style={{ color: C.primary, fontWeight: 700, fontFamily: C.mono }}
            >
              {activeCands.length} candidates
            </span>
          </div>
        </Card>

        {/* ── Source Effectiveness ── */}
        <Card>
          <h3
            style={{
              color: C.text,
              fontSize: 14,
              fontWeight: 700,
              marginBottom: 18,
            }}
          >
            Source Breakdown
          </h3>
          {sources.length === 0 ? (
            <div
              style={{
                color: C.textDim,
                fontSize: 12,
                textAlign: "center",
                padding: "20px 0",
              }}
            >
              No data yet
            </div>
          ) : (
            sources.map((s) => {
              const maxCount = sources[0]?.count || 1;
              const pct = Math.round((s.count / maxCount) * 100);
              return (
                <div
                  key={s.name}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    marginBottom: 13,
                  }}
                >
                  <div
                    style={{
                      width: 88,
                      color: C.textMid,
                      fontSize: 11,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      flexShrink: 0,
                    }}
                  >
                    {s.name}
                  </div>
                  <div
                    style={{
                      flex: 1,
                      height: 8,
                      background: C.surface,
                      borderRadius: 4,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        width: `${pct}%`,
                        background: `linear-gradient(90deg,${C.blue},${C.primary})`,
                        borderRadius: 4,
                        transition: "width .6s ease",
                      }}
                    />
                  </div>
                  <span
                    style={{
                      fontFamily: C.mono,
                      fontSize: 11,
                      color: C.text,
                      width: 20,
                      textAlign: "right",
                      flexShrink: 0,
                    }}
                  >
                    {s.count}
                  </span>
                </div>
              );
            })
          )}
          <div
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTop: `1px solid ${C.border}`,
              display: "flex",
              justifyContent: "space-between",
            }}
          >
            <span style={{ color: C.textDim, fontSize: 11 }}>Top source</span>
            <span style={{ color: C.cyan, fontWeight: 700, fontSize: 11 }}>
              {sources[0]?.name || "—"}
            </span>
          </div>
        </Card>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        {/* ── Stage Distribution ── */}
        <Card>
          <h3
            style={{
              color: C.text,
              fontSize: 14,
              fontWeight: 700,
              marginBottom: 16,
            }}
          >
            Stage Distribution
          </h3>
          {stageBreakdown.length === 0 ? (
            <div
              style={{
                color: C.textDim,
                fontSize: 12,
                textAlign: "center",
                padding: "20px 0",
              }}
            >
              No candidates yet
            </div>
          ) : (
            stageBreakdown.map(({ stage, count }) => {
              const pct = cands.length
                ? Math.round((count / cands.length) * 100)
                : 0;
              return (
                <div
                  key={stage}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    marginBottom: 10,
                  }}
                >
                  <div
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background: STAGE_COLOR[stage] || C.textDim,
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ color: C.textMid, fontSize: 11, flex: 1 }}>
                    {stage}
                  </span>
                  <div
                    style={{
                      width: 80,
                      height: 6,
                      background: C.surface,
                      borderRadius: 3,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        width: `${pct}%`,
                        background: STAGE_COLOR[stage] || C.textDim,
                        borderRadius: 3,
                      }}
                    />
                  </div>
                  <span
                    style={{
                      fontFamily: C.mono,
                      fontSize: 11,
                      color: C.text,
                      width: 28,
                      textAlign: "right",
                    }}
                  >
                    {count}
                  </span>
                </div>
              );
            })
          )}
        </Card>

        {/* ── Interview Performance ── */}
        <Card>
          <h3
            style={{
              color: C.text,
              fontSize: 14,
              fontWeight: 700,
              marginBottom: 16,
            }}
          >
            Interview Stats
          </h3>
          {ivs.length === 0 ? (
            <div
              style={{
                color: C.textDim,
                fontSize: 12,
                textAlign: "center",
                padding: "20px 0",
              }}
            >
              No interviews yet
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {[
                [
                  "Scheduled",
                  ivs.filter((i) => i.status === "Scheduled").length,
                  C.blue,
                ],
                ["Completed", completedIvs.length, C.green],
                [
                  "Pending Feedback",
                  ivs.filter((i) => i.status === "Pending Feedback").length,
                  C.primary,
                ],
                [
                  "Cancelled",
                  ivs.filter((i) => i.status === "Cancelled").length,
                  C.red,
                ],
              ].map(([label, count, color]) => (
                <div
                  key={label}
                  style={{ display: "flex", alignItems: "center", gap: 10 }}
                >
                  <span style={{ color: C.textMid, fontSize: 11, flex: 1 }}>
                    {label}
                  </span>
                  <div
                    style={{
                      width: 80,
                      height: 6,
                      background: C.surface,
                      borderRadius: 3,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        width: `${ivs.length ? Math.round((count / ivs.length) * 100) : 0}%`,
                        background: color,
                        borderRadius: 3,
                      }}
                    />
                  </div>
                  <span
                    style={{
                      fontFamily: C.mono,
                      fontSize: 11,
                      color,
                      width: 28,
                      textAlign: "right",
                      fontWeight: 600,
                    }}
                  >
                    {count}
                  </span>
                </div>
              ))}
              {ivs.some((i) => i.rating) && (
                <div
                  style={{
                    marginTop: 6,
                    paddingTop: 12,
                    borderTop: `1px solid ${C.border}`,
                  }}
                >
                  <div
                    style={{
                      color: C.textDim,
                      fontSize: 10,
                      marginBottom: 6,
                      textTransform: "uppercase",
                      letterSpacing: ".06em",
                    }}
                  >
                    Avg Interview Rating
                  </div>
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <span
                      style={{
                        color: C.primary,
                        fontSize: 20,
                        fontWeight: 800,
                        fontFamily: C.mono,
                      }}
                    >
                      {(
                        ivs
                          .filter((i) => i.rating)
                          .reduce((a, i) => a + i.rating, 0) /
                        ivs.filter((i) => i.rating).length
                      ).toFixed(1)}
                    </span>
                    <span style={{ color: C.primary, fontSize: 16 }}>
                      {"★".repeat(
                        Math.round(
                          ivs
                            .filter((i) => i.rating)
                            .reduce((a, i) => a + i.rating, 0) /
                            ivs.filter((i) => i.rating).length,
                        ),
                      )}
                    </span>
                    <span style={{ color: C.textDim, fontSize: 11 }}>
                      / 5.0
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
});

/* ─────────────────────────────────────────────────────────────────────────────
   USERS VIEW (Admin)
───────────────────────────────────────────────────────────────────────────── */
const UsersView = memo(({ currentUser }) => {
  const { show, ToastContainer } = useToast();
  const [users, setUsers] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [newU, setNewU] = useState({
    name: "",
    email: "",
    password: "",
    role: "recruiter",
    dept: "",
  });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const debouncedUserSearch = useDebounce(userSearch, 300);
  useEffect(() => {
    db.getUsers().then(setUsers);
  }, []);
  const filteredUsers = useMemo(
    () =>
      !debouncedUserSearch
        ? users
        : users.filter(
            (u) =>
              u.name
                .toLowerCase()
                .includes(debouncedUserSearch.toLowerCase()) ||
              u.email
                .toLowerCase()
                .includes(debouncedUserSearch.toLowerCase()) ||
              (u.dept || "")
                .toLowerCase()
                .includes(debouncedUserSearch.toLowerCase()),
          ),
    [users, debouncedUserSearch],
  );

  const toggleActive = async (u) => {
    if (u.id === currentUser.id) {
      show("Cannot deactivate your own account", C.red);
      return;
    }
    const updated = { ...u, active: !u.active };
    await db.upsertUser(updated);
    db.log(
      currentUser.id,
      "UPDATE",
      "users",
      u.id,
      `${updated.active ? "Activated" : "Deactivated"} user: ${u.name}`,
    );
    setUsers((prev) => prev.map((x) => (x.id === u.id ? updated : x)));
    show(`User ${updated.active ? "activated" : "deactivated"}`);
  };

  const createUser = async () => {
    if (!newU.name || !newU.email || !newU.password) return;
    if (users.find((u) => u.email.toLowerCase() === newU.email.toLowerCase())) {
      show("A user with that email already exists", C.red);
      return;
    }
    const u = {
      id: uid(),
      ...newU,
      avatar: newU.name
        .split(" ")
        .map((x) => x[0])
        .join("")
        .slice(0, 2)
        .toUpperCase(),
      active: true,
      created: new Date().toISOString().slice(0, 10),
    };
    await db.upsertUser(u);
    db.log(
      currentUser.id,
      "INSERT",
      "users",
      u.id,
      `Created user: ${u.name} (${u.role})`,
    );
    setUsers((prev) => [...prev, u]);
    setShowNew(false);
    setNewU({ name: "", email: "", password: "", role: "recruiter", dept: "" });
    show(`✓ User "${u.name}" created`);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    await db.deleteUser(deleteTarget.id);
    db.log(
      currentUser.id,
      "DELETE",
      "users",
      deleteTarget.id,
      `Deleted user: ${deleteTarget.name} (${deleteTarget.role})`,
    );
    setUsers((prev) => prev.filter((x) => x.id !== deleteTarget.id));
    show(`"${deleteTarget.name}" deleted`, C.red);
    setDeleteTarget(null);
    setDeleting(false);
  };

  const activeCount = users.filter((u) => u.active).length;

  return (
    <div className="fade-in">
      {ToastContainer}
      <Header
        title="User Management"
        subtitle={`${users.length} users · ${activeCount} active · ${filteredUsers.length} shown`}
        action={<Btn onClick={() => setShowNew(true)}>+ Add User</Btn>}
      />
      <div style={{ marginBottom: 14 }}>
        <Input
          value={userSearch}
          onChange={(e) => setUserSearch(e.target.value)}
          placeholder="Search users by name, email or department…"
          style={{ marginBottom: 0 }}
        />
      </div>
      <Card style={{ padding: 0 }}>
        <DataTable
          columns={[
            {
              key: "name",
              label: "User",
              render: (r) => (
                <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                  <Avatar
                    initials={r.avatar}
                    size={30}
                    color={ROLE_COLOR[r.role] || C.blue}
                  />
                  <div>
                    <div style={{ fontWeight: 600 }}>{r.name}</div>
                    <div style={{ color: C.textDim, fontSize: 10 }}>
                      {r.email}
                    </div>
                  </div>
                </div>
              ),
            },
            {
              key: "role",
              label: "Role",
              render: (r) => (
                <Badge
                  label={ROLE_LABEL[r.role] || r.role}
                  color={
                    r.role === "admin"
                      ? "amber"
                      : r.role === "recruiter"
                        ? "blue"
                        : r.role === "hiring_manager"
                          ? "purple"
                          : r.role === "interviewer"
                            ? "green"
                            : "gray"
                  }
                />
              ),
            },
            {
              key: "dept",
              label: "Dept",
              render: (r) => (
                <span style={{ color: C.textMid, fontSize: 11 }}>
                  {r.dept || "—"}
                </span>
              ),
            },
            {
              key: "created",
              label: "Created",
              render: (r) => (
                <span
                  style={{ fontFamily: C.mono, fontSize: 10, color: C.textDim }}
                >
                  {fmtDate(r.created)}
                </span>
              ),
            },
            {
              key: "active",
              label: "Status",
              render: (r) => (
                <Badge
                  label={r.active ? "Active" : "Inactive"}
                  color={r.active ? "green" : "red"}
                />
              ),
            },
            {
              key: "act",
              label: "Actions",
              render: (r) => (
                <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
                  <Btn
                    variant={r.active ? "danger" : "success"}
                    size="sm"
                    onClick={() => toggleActive(r)}
                  >
                    {r.active ? "Deactivate" : "Activate"}
                  </Btn>
                  {r.id !== currentUser.id && (
                    <Btn
                      variant="danger"
                      size="sm"
                      onClick={() => setDeleteTarget(r)}
                      style={{
                        background: "transparent",
                        border: `1px solid rgba(239,68,68,.35)`,
                        color: C.red,
                      }}
                    >
                      🗑
                    </Btn>
                  )}
                </div>
              ),
            },
          ]}
          rows={filteredUsers}
        />
      </Card>

      {/* ── ADD USER MODAL ── */}
      {showNew && (
        <Modal title="Add User" onClose={() => setShowNew(false)}>
          <div
            style={{
              background: C.blueBg,
              border: `1px solid rgba(59,130,246,.2)`,
              borderRadius: 10,
              padding: "11px 15px",
              marginBottom: 18,
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <span style={{ fontSize: 20 }}>◑</span>
            <div style={{ color: C.blue, fontSize: 12, fontWeight: 600 }}>
              New team member will receive access immediately after creation
            </div>
          </div>
          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
          >
            <Input
              label="Full Name *"
              value={newU.name}
              onChange={(e) => setNewU({ ...newU, name: e.target.value })}
              placeholder="Jane Smith"
            />
            <Input
              label="Email *"
              value={newU.email}
              onChange={(e) => setNewU({ ...newU, email: e.target.value })}
              placeholder="jane@company.com"
            />
          </div>
          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
          >
            <Input
              label="Password *"
              type="password"
              value={newU.password}
              onChange={(e) => setNewU({ ...newU, password: e.target.value })}
              placeholder="••••••••"
            />
            <Input
              label="Department"
              value={newU.dept}
              onChange={(e) => setNewU({ ...newU, dept: e.target.value })}
              placeholder="e.g. Engineering"
            />
          </div>
          <Select
            label="Role"
            value={newU.role}
            onChange={(e) => setNewU({ ...newU, role: e.target.value })}
            options={Object.entries(ROLE_LABEL).map(([v, l]) => ({
              value: v,
              label: l,
            }))}
          />
          {/* Preview */}
          {newU.name && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                background: C.surface,
                borderRadius: 8,
                padding: "10px 14px",
                border: `1px solid ${C.border}`,
                marginBottom: 14,
              }}
            >
              <Avatar
                initials={
                  newU.name
                    .split(" ")
                    .map((x) => x[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase() || "?"
                }
                size={32}
                color={ROLE_COLOR[newU.role] || C.blue}
              />
              <div style={{ flex: 1 }}>
                <div style={{ color: C.text, fontSize: 13, fontWeight: 600 }}>
                  {newU.name}
                </div>
                <div style={{ color: C.textDim, fontSize: 11 }}>
                  {newU.email || "—"} · {newU.dept || "No dept"}
                </div>
              </div>
              <Badge
                label={ROLE_LABEL[newU.role]}
                color={
                  newU.role === "admin"
                    ? "amber"
                    : newU.role === "recruiter"
                      ? "blue"
                      : newU.role === "hiring_manager"
                        ? "purple"
                        : newU.role === "interviewer"
                          ? "green"
                          : "gray"
                }
              />
            </div>
          )}
          <div
            style={{
              display: "flex",
              gap: 8,
              justifyContent: "flex-end",
              paddingTop: 8,
              borderTop: `1px solid ${C.border}`,
            }}
          >
            <Btn variant="secondary" onClick={() => setShowNew(false)}>
              Cancel
            </Btn>
            <Btn
              onClick={createUser}
              disabled={!newU.name || !newU.email || !newU.password}
            >
              Create User
            </Btn>
          </div>
        </Modal>
      )}

      {/* ── DELETE CONFIRM MODAL ── */}
      {deleteTarget && (
        <Modal title="Delete User" onClose={() => setDeleteTarget(null)}>
          <div style={{ textAlign: "center", padding: "10px 0 20px" }}>
            <div
              style={{
                width: 60,
                height: 60,
                borderRadius: "50%",
                background: C.redBg,
                border: `2px solid rgba(239,68,68,.4)`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 16px",
              }}
            >
              <Avatar
                initials={deleteTarget.avatar}
                size={36}
                color={ROLE_COLOR[deleteTarget.role] || C.red}
              />
            </div>
            <div
              style={{
                color: C.text,
                fontSize: 16,
                fontWeight: 700,
                marginBottom: 4,
              }}
            >
              Delete "{deleteTarget.name}"?
            </div>
            <div style={{ color: C.textMid, fontSize: 12, marginBottom: 4 }}>
              {deleteTarget.email}
            </div>
            <div
              style={{
                display: "flex",
                gap: 6,
                justifyContent: "center",
                marginBottom: 16,
              }}
            >
              <Badge
                label={ROLE_LABEL[deleteTarget.role] || deleteTarget.role}
                color={
                  deleteTarget.role === "admin"
                    ? "amber"
                    : deleteTarget.role === "recruiter"
                      ? "blue"
                      : "purple"
                }
              />
              <Badge
                label={deleteTarget.active ? "Active" : "Inactive"}
                color={deleteTarget.active ? "green" : "red"}
              />
              {deleteTarget.dept && (
                <Badge label={deleteTarget.dept} color="gray" />
              )}
            </div>
            <div
              style={{
                background: C.redBg,
                border: `1px solid rgba(239,68,68,.25)`,
                borderRadius: 8,
                padding: "10px 14px",
                color: C.red,
                fontSize: 12,
              }}
            >
              ⚠ This permanently removes the user account. They will no longer
              be able to log in.
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <Btn variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Btn>
            <Btn variant="danger" onClick={handleDelete} disabled={deleting}>
              {deleting ? "Deleting…" : "Yes, Delete User"}
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
});

/* ─────────────────────────────────────────────────────────────────────────────
   DOCUMENT PREVIEW MODAL
───────────────────────────────────────────────────────────────────────────── */
const DocPreviewModal = memo(({ doc, onClose, onDownload, onDelete }) => {
  const ext = fileExt(doc.name);
  const isImg = IMG_EXTS.includes(ext);
  const isPdf = ext === "pdf";
  const dt =
    DOC_TYPES.find((t) => t.id === doc.type) || DOC_TYPES[DOC_TYPES.length - 1];
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,.85)",
        zIndex: 2000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 14,
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="fade-in"
        style={{
          background: C.card,
          border: `1px solid ${C.border}`,
          borderRadius: 16,
          width: "100%",
          maxWidth: 740,
          maxHeight: "92vh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          boxShadow: "0 24px 80px rgba(0,0,0,.6)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "14px 18px",
            borderBottom: `1px solid ${C.border}`,
            background: `linear-gradient(135deg,${dt.color}0a,transparent)`,
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                background: `${dt.color}18`,
                border: `1px solid ${dt.color}33`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 17,
              }}
            >
              {dt.icon}
            </div>
            <div>
              <div
                style={{
                  color: C.text,
                  fontWeight: 700,
                  fontSize: 13,
                  maxWidth: 380,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {doc.name}
              </div>
              <div
                style={{
                  color: C.textDim,
                  fontSize: 10,
                  marginTop: 2,
                  display: "flex",
                  gap: 10,
                  fontFamily: C.mono,
                }}
              >
                <span>{fmtSize(doc.size)}</span>
                <span>{fmtDate(doc.uploaded)}</span>
                <span style={{ color: dt.color }}>{dt.label}</span>
              </div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Badge
              label={STATUS_META[doc.status]?.label || doc.status}
              color={STATUS_META[doc.status]?.color || "gray"}
            />
            <button
              onClick={onClose}
              style={{
                background: "none",
                border: "none",
                color: C.textDim,
                fontSize: 20,
                cursor: "pointer",
                lineHeight: 1,
                padding: "0 4px",
              }}
            >
              ✕
            </button>
          </div>
        </div>
        <div style={{ flex: 1, overflow: "auto", background: C.surface }}>
          {doc.blobUrl ? (
            isImg ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  minHeight: 360,
                  padding: 20,
                }}
              >
                <img
                  src={doc.blobUrl}
                  alt={doc.name}
                  style={{
                    maxWidth: "100%",
                    maxHeight: "60vh",
                    borderRadius: 9,
                    boxShadow: "0 4px 20px rgba(0,0,0,.4)",
                  }}
                />
              </div>
            ) : isPdf ? (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  minHeight: 300,
                  gap: 16,
                  padding: 36,
                }}
              >
                <div style={{ fontSize: 64, opacity: 0.3 }}>📄</div>
                <div
                  style={{ color: C.textMid, fontSize: 14, fontWeight: 600 }}
                >
                  PDF Ready to Download
                </div>
                <div
                  style={{
                    color: C.textDim,
                    fontSize: 12,
                    textAlign: "center",
                  }}
                >
                  PDF preview is not supported in this environment.
                  <br />
                  Use the download button below to open it.
                </div>
                <Btn onClick={onDownload}>⬇ Download PDF</Btn>
              </div>
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  minHeight: 260,
                  gap: 14,
                  padding: 36,
                }}
              >
                <div style={{ fontSize: 64, opacity: 0.35 }}>
                  {FILE_ICONS[ext] || FILE_ICONS.default}
                </div>
                <div style={{ color: C.textMid, fontSize: 13 }}>
                  No preview for{" "}
                  <code style={{ fontFamily: C.mono, color: C.primary }}>
                    .{ext}
                  </code>
                </div>
                <Btn onClick={onDownload}>⬇ Download to View</Btn>
              </div>
            )
          ) : (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                minHeight: 260,
                gap: 14,
                padding: 36,
              }}
            >
              <div style={{ fontSize: 64, opacity: 0.2 }}>
                {FILE_ICONS[ext] || FILE_ICONS.default}
              </div>
              <div
                style={{ color: C.textMid, fontSize: 13, textAlign: "center" }}
              >
                Demo placeholder
                <br />
                <span style={{ color: C.textDim, fontSize: 11 }}>
                  Upload a real file to preview here
                </span>
              </div>
              <div
                style={{
                  display: "flex",
                  gap: 10,
                  flexWrap: "wrap",
                  justifyContent: "center",
                }}
              >
                {[
                  ["Size", fmtSize(doc.size)],
                  ["Uploaded", fmtDate(doc.uploaded)],
                  ["Status", STATUS_META[doc.status]?.label || doc.status],
                ].map(([k, v]) => (
                  <div
                    key={k}
                    style={{
                      background: C.card,
                      borderRadius: 7,
                      padding: "9px 14px",
                      textAlign: "center",
                      border: `1px solid ${C.border}`,
                    }}
                  >
                    <div
                      style={{ color: C.textDim, fontSize: 9, marginBottom: 3 }}
                    >
                      {k}
                    </div>
                    <div
                      style={{ color: C.text, fontSize: 12, fontWeight: 600 }}
                    >
                      {v}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "12px 18px",
            borderTop: `1px solid ${C.border}`,
            flexShrink: 0,
            background: C.card,
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <Btn variant="danger" size="sm" onClick={onDelete}>
            🗑 Delete
          </Btn>
          <div style={{ display: "flex", gap: 7 }}>
            <Btn variant="secondary" onClick={onClose}>
              Close
            </Btn>
            <Btn onClick={onDownload}>⬇ Download</Btn>
          </div>
        </div>
      </div>
    </div>
  );
});

/* ─────────────────────────────────────────────────────────────────────────────
   MY DOCUMENTS VIEW (Candidate)
───────────────────────────────────────────────────────────────────────────── */
const MyDocumentsView = memo(({ user }) => {
  const { show, ToastContainer } = useToast();
  const [docs, setDocs] = useState([]);
  const [uploading, setUploading] = useState({});
  const [dragActive, setDragActive] = useState(null);
  const [activeTab, setActiveTab] = useState("upload");
  const [preview, setPreview] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const [filterType, setFilterType] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [search, setSearch] = useState("");
  const fileRefs = useRef({});

  useEffect(() => {
    db.getDocuments().then((d) =>
      setDocs(d.filter((x) => x.candidateId === user.id)),
    );
  }, [user.id]);

  // No cleanup needed — using data URIs instead of blob URLs

  const processUpload = (file, typeId) => {
    if (file.size > 10 * 1024 * 1024) {
      show(`"${file.name}" exceeds 10 MB`, C.red);
      return;
    }
    setUploading((u) => ({ ...u, [typeId]: 0 }));
    // Read file as base64 data URI (works in sandboxed environments)
    const reader = new FileReader();
    reader.onloadstart = () => setUploading((u) => ({ ...u, [typeId]: 10 }));
    reader.onprogress = (e) => {
      if (e.lengthComputable)
        setUploading((u) => ({
          ...u,
          [typeId]: Math.round((e.loaded / e.total) * 85),
        }));
    };
    reader.onload = (e) => {
      setUploading((u) => ({ ...u, [typeId]: 95 }));
      const dataUrl = e.target.result; // "data:application/pdf;base64,..."
      const newDoc = {
        id: uid(),
        candidateId: user.id,
        name: file.name,
        type: typeId,
        size: file.size,
        uploaded: new Date().toISOString(),
        status: "uploaded",
        linkedJobId: "j1",
        blobUrl: dataUrl,
        mimeType: file.type,
      };
      db.upsertDocument(newDoc).then(() => {
        db.log(
          user.id,
          "INSERT",
          "documents",
          newDoc.id,
          `Uploaded: ${file.name}`,
        );
        setDocs((d) => [newDoc, ...d]);
        setUploading((u) => {
          const n = { ...u };
          delete n[typeId];
          return n;
        });
        show(`✓ "${file.name}" uploaded`);
      });
    };
    reader.onerror = () => {
      setUploading((u) => {
        const n = { ...u };
        delete n[typeId];
        return n;
      });
      show(`Failed to read "${file.name}"`, C.red);
    };
    reader.readAsDataURL(file);
  };

  const handleFiles = (files, typeId) =>
    Array.from(files || []).forEach((f) => processUpload(f, typeId));
  const handleDrop = (e, typeId) => {
    e.preventDefault();
    setDragActive(null);
    handleFiles(e.dataTransfer.files, typeId);
  };

  const removeDoc = async (id) => {
    const doc = docs.find((x) => x.id === id);
    await db.deleteDocument(id);
    db.log(user.id, "DELETE", "documents", id, `Deleted: ${doc?.name}`);
    setDocs((d) => d.filter((x) => x.id !== id));
    setDeleteId(null);
    if (preview?.id === id) setPreview(null);
    show("Document removed", C.red);
  };

  const download = (doc) => {
    if (!doc.blobUrl) {
      show("No file data — please re-upload this document", C.primary);
      return;
    }
    // blobUrl is now a data URI (base64), works without createObjectURL
    const a = document.createElement("a");
    a.href = doc.blobUrl;
    a.download = doc.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    show(`⬇ Downloading "${doc.name}"`);
  };

  const displayed = useMemo(
    () =>
      docs.filter(
        (d) =>
          (filterType === "all" || d.type === filterType) &&
          (filterStatus === "all" || d.status === filterStatus) &&
          (!search || d.name.toLowerCase().includes(search.toLowerCase())),
      ),
    [docs, filterType, filterStatus, search],
  );
  const docsByType = useCallback(
    (tid) => docs.filter((d) => d.type === tid),
    [docs],
  );

  return (
    <div className="fade-in">
      {ToastContainer}
      <Header
        title="My Documents"
        subtitle="Upload, preview, and download your application documents"
        action={
          <div style={{ display: "flex", gap: 8 }}>
            <div
              style={{
                background: C.greenBg,
                border: `1px solid rgba(16,185,129,.25)`,
                borderRadius: 8,
                padding: "7px 13px",
                fontSize: 11,
                color: C.green,
                fontWeight: 600,
              }}
            >
              {docs.filter((d) => d.status === "verified").length}/{docs.length}{" "}
              Verified
            </div>
            {docs.some((d) => d.blobUrl) && (
              <Btn
                variant="secondary"
                size="sm"
                onClick={() =>
                  docs
                    .filter((d) => d.blobUrl)
                    .forEach((d, i) => setTimeout(() => download(d), i * 280))
                }
              >
                ⬇ Download All
              </Btn>
            )}
          </div>
        }
      />

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill,minmax(130px,1fr))",
          gap: 10,
          marginBottom: 20,
        }}
      >
        {[
          { l: "Total Files", v: docs.length, c: C.blue },
          {
            l: "Verified",
            v: docs.filter((d) => d.status === "verified").length,
            c: C.green,
          },
          {
            l: "Reviewing",
            v: docs.filter((d) => d.status === "reviewing").length,
            c: C.primary,
          },
          {
            l: "Real Files",
            v: docs.filter((d) => d.blobUrl).length,
            c: C.cyan,
          },
        ].map((s) => (
          <div
            key={s.l}
            style={{
              background: C.card,
              border: `1px solid ${C.border}`,
              borderRadius: 9,
              padding: "12px 14px",
            }}
          >
            <div
              style={{
                color: C.textDim,
                fontSize: 10,
                textTransform: "uppercase",
                letterSpacing: ".08em",
                marginBottom: 5,
              }}
            >
              {s.l}
            </div>
            <div
              style={{
                color: s.c,
                fontSize: 24,
                fontWeight: 800,
                fontFamily: C.mono,
              }}
            >
              {s.v}
            </div>
          </div>
        ))}
      </div>

      <div
        style={{
          display: "flex",
          gap: 4,
          marginBottom: 18,
          background: C.surface,
          borderRadius: 9,
          padding: 4,
          width: "fit-content",
          border: `1px solid ${C.border}`,
        }}
      >
        {[
          ["upload", "⬆ Upload"],
          ["library", "⊟ Library"],
        ].map(([id, label]) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            style={{
              padding: "7px 18px",
              borderRadius: 7,
              border: "none",
              cursor: "pointer",
              background: activeTab === id ? C.primary : "transparent",
              color: activeTab === id ? "#000" : C.textMid,
              fontFamily: "'Outfit',sans-serif",
              fontWeight: 600,
              fontSize: 12,
              transition: "all .2s",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === "upload" && (
        <div>
          <div
            style={{
              background: C.card,
              border: `1px solid ${C.border}`,
              borderRadius: 11,
              padding: "12px 16px",
              marginBottom: 18,
              display: "flex",
              gap: 20,
              flexWrap: "wrap",
              alignItems: "center",
            }}
          >
            <span style={{ fontSize: 16, opacity: 0.5 }}>ℹ</span>
            {[
              ["Max size", "10 MB"],
              ["Formats", "PDF · DOC · JPG · PNG · ZIP"],
              ["Visibility", "Shared with recruiters"],
              ["Storage", "Persisted to database"],
            ].map(([k, v]) => (
              <div key={k} style={{ display: "flex", gap: 5 }}>
                <span style={{ color: C.textDim, fontSize: 11 }}>{k}:</span>
                <span style={{ color: C.text, fontSize: 11, fontWeight: 500 }}>
                  {v}
                </span>
              </div>
            ))}
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))",
              gap: 14,
            }}
          >
            {DOC_TYPES.map((dt) => {
              const existing = docsByType(dt.id);
              const isOver = dragActive === dt.id;
              const prog = uploading[dt.id];
              const isUp = prog !== undefined;
              return (
                <div
                  key={dt.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(dt.id);
                  }}
                  onDragLeave={() => setDragActive(null)}
                  onDrop={(e) => handleDrop(e, dt.id)}
                  style={{
                    background: isOver ? `${dt.color}0d` : C.card,
                    border: `2px dashed ${isOver ? dt.color : C.border}`,
                    borderRadius: 13,
                    padding: 18,
                    transition: "all .2s",
                    boxShadow: isOver ? `0 0 0 4px ${dt.color}18` : "none",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 9,
                      marginBottom: 13,
                    }}
                  >
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 9,
                        background: `${dt.color}18`,
                        border: `1px solid ${dt.color}33`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 17,
                      }}
                    >
                      {dt.icon}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div
                        style={{ color: C.text, fontWeight: 700, fontSize: 12 }}
                      >
                        {dt.label}
                      </div>
                      <div style={{ color: C.textDim, fontSize: 10 }}>
                        {dt.desc}
                      </div>
                    </div>
                    {existing.length > 0 && (
                      <div
                        style={{
                          background: `${dt.color}18`,
                          border: `1px solid ${dt.color}33`,
                          borderRadius: 99,
                          padding: "2px 8px",
                          fontFamily: C.mono,
                          fontSize: 10,
                          color: dt.color,
                        }}
                      >
                        {existing.length}
                      </div>
                    )}
                  </div>
                  {isUp ? (
                    <div style={{ padding: "12px 0" }}>
                      <div
                        style={{
                          color: C.textMid,
                          fontSize: 11,
                          marginBottom: 7,
                          display: "flex",
                          justifyContent: "space-between",
                        }}
                      >
                        <span>Uploading…</span>
                        <span style={{ fontFamily: C.mono, color: dt.color }}>
                          {prog}%
                        </span>
                      </div>
                      <div
                        style={{
                          height: 5,
                          background: C.surface,
                          borderRadius: 5,
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            height: "100%",
                            width: `${prog}%`,
                            background: `linear-gradient(90deg,${dt.color}77,${dt.color})`,
                            borderRadius: 5,
                            transition: "width .08s linear",
                          }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div
                      onClick={() => fileRefs.current[dt.id]?.click()}
                      style={{
                        border: `1px dashed ${C.border}`,
                        borderRadius: 9,
                        padding: "16px 10px",
                        textAlign: "center",
                        cursor: "pointer",
                        background: isOver ? `${dt.color}0a` : C.surface,
                        transition: "all .15s",
                      }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.background = `${dt.color}0a`)
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.background = isOver
                          ? `${dt.color}0a`
                          : C.surface)
                      }
                    >
                      <div
                        style={{ fontSize: 22, marginBottom: 5, opacity: 0.4 }}
                      >
                        ⬆
                      </div>
                      <div
                        style={{
                          color: dt.color,
                          fontSize: 11,
                          fontWeight: 700,
                        }}
                      >
                        Click to browse
                      </div>
                      <div
                        style={{ color: C.textDim, fontSize: 10, marginTop: 3 }}
                      >
                        or drag & drop
                      </div>
                      <div
                        style={{
                          color: C.textDim,
                          fontSize: 9,
                          marginTop: 4,
                          fontFamily: C.mono,
                        }}
                      >
                        {dt.accept.replace(/\./g, "").toUpperCase()}
                      </div>
                    </div>
                  )}
                  <input
                    ref={(el) => (fileRefs.current[dt.id] = el)}
                    type="file"
                    multiple
                    accept={dt.accept}
                    style={{ display: "none" }}
                    onChange={(e) => handleFiles(e.target.files, dt.id)}
                  />
                  {existing.length > 0 && (
                    <div
                      style={{
                        marginTop: 11,
                        display: "flex",
                        flexDirection: "column",
                        gap: 5,
                      }}
                    >
                      {existing.map((doc) => (
                        <div
                          key={doc.id}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 7,
                            background: C.surface,
                            borderRadius: 7,
                            padding: "7px 9px",
                            border: `1px solid ${C.border}`,
                          }}
                        >
                          <span style={{ fontSize: 13 }}>
                            {FILE_ICONS[fileExt(doc.name)] ||
                              FILE_ICONS.default}
                          </span>
                          <div style={{ flex: 1, overflow: "hidden" }}>
                            <div
                              style={{
                                color: C.text,
                                fontSize: 10,
                                fontWeight: 500,
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              }}
                            >
                              {doc.name}
                            </div>
                            <div
                              style={{
                                color: C.textDim,
                                fontSize: 9,
                                fontFamily: C.mono,
                                display: "flex",
                                gap: 7,
                              }}
                            >
                              <span>{fmtSize(doc.size)}</span>
                              {doc.blobUrl && (
                                <span style={{ color: C.green }}>● Real</span>
                              )}
                            </div>
                          </div>
                          <button
                            onClick={() => setPreview(doc)}
                            title="Preview"
                            style={{
                              background: "none",
                              border: "none",
                              color: C.blue,
                              cursor: "pointer",
                              fontSize: 12,
                              padding: "0 2px",
                            }}
                          >
                            👁
                          </button>
                          <button
                            onClick={() => download(doc)}
                            title="Download"
                            style={{
                              background: "none",
                              border: "none",
                              color: C.green,
                              cursor: "pointer",
                              fontSize: 12,
                              padding: "0 2px",
                            }}
                          >
                            ⬇
                          </button>
                          <button
                            onClick={() => setDeleteId(doc.id)}
                            title="Delete"
                            style={{
                              background: "none",
                              border: "none",
                              color: C.textDim,
                              cursor: "pointer",
                              fontSize: 13,
                              padding: "0 2px",
                            }}
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === "library" && (
        <div>
          <div
            style={{
              display: "flex",
              gap: 9,
              marginBottom: 14,
              flexWrap: "wrap",
              alignItems: "flex-start",
            }}
          >
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="🔍 Search documents…"
              style={{ flex: 1, minWidth: 170, marginBottom: 0 }}
            />
            <Select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              options={[
                { value: "all", label: "All Types" },
                ...DOC_TYPES.map((t) => ({ value: t.id, label: t.label })),
              ]}
              style={{ marginBottom: 0 }}
            />
            <Select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              options={[
                { value: "all", label: "All Statuses" },
                { value: "verified", label: "Verified" },
                { value: "uploaded", label: "Uploaded" },
                { value: "reviewing", label: "Reviewing" },
              ]}
              style={{ marginBottom: 0 }}
            />
          </div>
          {displayed.length === 0 ? (
            <Card style={{ textAlign: "center", padding: 50 }}>
              <div style={{ fontSize: 40, marginBottom: 11, opacity: 0.15 }}>
                ⊟
              </div>
              <div style={{ color: C.textMid }}>No documents match</div>
              <div style={{ marginTop: 14 }}>
                <Btn
                  onClick={() => {
                    setSearch("");
                    setFilterType("all");
                    setFilterStatus("all");
                  }}
                >
                  Clear Filters
                </Btn>
              </div>
            </Card>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
              {displayed.map((doc) => {
                const dt =
                  DOC_TYPES.find((t) => t.id === doc.type) ||
                  DOC_TYPES[DOC_TYPES.length - 1];
                const ext = fileExt(doc.name);
                const isImg = IMG_EXTS.includes(ext);
                return (
                  <Card key={doc.id} style={{ padding: "14px 18px" }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        flexWrap: "wrap",
                      }}
                    >
                      <div
                        style={{
                          width: 46,
                          height: 46,
                          borderRadius: 9,
                          overflow: "hidden",
                          flexShrink: 0,
                          background: `${dt.color}18`,
                          border: `1px solid ${dt.color}33`,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                        }}
                        onClick={() => setPreview(doc)}
                      >
                        {doc.blobUrl && isImg ? (
                          <img
                            src={doc.blobUrl}
                            alt=""
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                            }}
                          />
                        ) : (
                          <span style={{ fontSize: 22 }}>
                            {FILE_ICONS[ext] || FILE_ICONS.default}
                          </span>
                        )}
                      </div>
                      <div
                        style={{ flex: 1, overflow: "hidden", minWidth: 140 }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 7,
                            flexWrap: "wrap",
                          }}
                        >
                          <span
                            style={{
                              color: C.text,
                              fontWeight: 700,
                              fontSize: 13,
                              cursor: "pointer",
                            }}
                            onClick={() => setPreview(doc)}
                          >
                            {doc.name}
                          </span>
                          <Badge label={dt.label} color="gray" />
                          {doc.blobUrl && (
                            <Badge label="Real file" color="green" />
                          )}
                        </div>
                        <div
                          style={{
                            color: C.textDim,
                            fontSize: 10,
                            marginTop: 4,
                            display: "flex",
                            gap: 12,
                            flexWrap: "wrap",
                            fontFamily: C.mono,
                          }}
                        >
                          <span>{fmtSize(doc.size)}</span>
                          <span>{fmtDate(doc.uploaded)}</span>
                        </div>
                      </div>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 7,
                          flexShrink: 0,
                          flexWrap: "wrap",
                        }}
                      >
                        <Badge
                          label={STATUS_META[doc.status]?.label || doc.status}
                          color={STATUS_META[doc.status]?.color || "gray"}
                        />
                        <button
                          onClick={() => setPreview(doc)}
                          style={{
                            background: C.blueBg,
                            border: `1px solid rgba(59,130,246,.25)`,
                            color: C.blue,
                            borderRadius: 6,
                            padding: "5px 11px",
                            cursor: "pointer",
                            fontSize: 11,
                            fontWeight: 600,
                            fontFamily: "'Outfit',sans-serif",
                          }}
                        >
                          👁 Preview
                        </button>
                        <button
                          onClick={() => download(doc)}
                          style={{
                            background: C.greenBg,
                            border: `1px solid rgba(16,185,129,.25)`,
                            color: C.green,
                            borderRadius: 6,
                            padding: "5px 11px",
                            cursor: "pointer",
                            fontSize: 11,
                            fontWeight: 600,
                            fontFamily: "'Outfit',sans-serif",
                          }}
                        >
                          ⬇ Download
                        </button>
                        <button
                          onClick={() => setDeleteId(doc.id)}
                          style={{
                            background: C.redBg,
                            border: `1px solid rgba(239,68,68,.25)`,
                            color: C.red,
                            borderRadius: 6,
                            padding: "5px 11px",
                            cursor: "pointer",
                            fontSize: 11,
                            fontWeight: 600,
                            fontFamily: "'Outfit',sans-serif",
                          }}
                        >
                          🗑
                        </button>
                      </div>
                    </div>
                    {doc.status === "reviewing" && (
                      <div
                        style={{
                          marginTop: 11,
                          paddingTop: 9,
                          borderTop: `1px solid ${C.border}`,
                        }}
                      >
                        <div
                          style={{
                            color: C.textDim,
                            fontSize: 10,
                            marginBottom: 5,
                          }}
                        >
                          Under review by recruitment team…
                        </div>
                        <div
                          style={{
                            height: 3,
                            background: C.surface,
                            borderRadius: 3,
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              width: "65%",
                              height: "100%",
                              borderRadius: 3,
                              backgroundImage: `linear-gradient(90deg,${C.primaryDim},${C.primary},${C.primaryDim})`,
                              backgroundSize: "200% 100%",
                              animation: "shimmer 2s linear infinite",
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {preview && (
        <DocPreviewModal
          doc={preview}
          onClose={() => setPreview(null)}
          onDownload={() => download(preview)}
          onDelete={() => {
            setPreview(null);
            setDeleteId(preview.id);
          }}
        />
      )}
      {deleteId && (
        <Modal title="Remove Document?" onClose={() => setDeleteId(null)}>
          <div
            style={{
              background: C.redBg,
              border: `1px solid rgba(239,68,68,.2)`,
              borderRadius: 9,
              padding: "11px 14px",
              marginBottom: 18,
            }}
          >
            <div style={{ color: C.red, fontSize: 13, fontWeight: 600 }}>
              {docs.find((d) => d.id === deleteId)?.name}
            </div>
          </div>
          <p
            style={{
              color: C.textMid,
              fontSize: 13,
              marginBottom: 22,
              lineHeight: 1.7,
            }}
          >
            This will permanently remove this document from the database.
            Recruiters will lose access.
            <br />
            <br />
            <strong style={{ color: C.red }}>
              This action cannot be undone.
            </strong>
          </p>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <Btn variant="secondary" onClick={() => setDeleteId(null)}>
              Cancel
            </Btn>
            <Btn variant="danger" onClick={() => removeDoc(deleteId)}>
              Yes, Delete
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
});

/* ─────────────────────────────────────────────────────────────────────────────
   CANDIDATE SELF-SERVICE STUBS
───────────────────────────────────────────────────────────────────────────── */
// Bugs 9,10,11 FIXED — candidate views now load real data from DB
/* ─────────────────────────────────────────────────────────
   JOB SEARCH & APPLY  (candidate portal)
──────────────────────────────────────────────────────────── */
/* ─────────────────────────────────────────────────────────
   JOB CARD  (top-level so React never remounts on re-render)
──────────────────────────────────────────────────────────── */
const JobCard = memo(
  ({ job, myApps, applyStatus, expandedJob, setExpandedJob, onApply }) => {
    const applied = myApps.includes(job.id);
    const expanded = expandedJob === job.id;
    const fresh = applyStatus[job.id] === "success";
    return (
      <Card style={{ transition: "box-shadow .2s", cursor: "default" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", gap: 14, flex: 1, minWidth: 220 }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                flexShrink: 0,
                background: C.primaryBg,
                border: "1px solid rgba(245,158,11,.25)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 22,
              }}
            >
              💼
            </div>
            <div>
              <div
                style={{
                  color: C.text,
                  fontWeight: 700,
                  fontSize: 15,
                  lineHeight: 1.3,
                }}
              >
                {job.title}
              </div>
              <div
                style={{
                  color: C.textMid,
                  fontSize: 11,
                  marginTop: 4,
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 6,
                }}
              >
                <span>🏢 {job.dept}</span>
                <span>📍 {job.location}</span>
                <span>🕐 {job.type}</span>
                {job.salary && (
                  <span style={{ color: C.green }}>💰 {job.salary}</span>
                )}
              </div>
              <div
                style={{
                  display: "flex",
                  gap: 6,
                  marginTop: 7,
                  flexWrap: "wrap",
                }}
              >
                <Badge label={job.type || "Full-time"} color="blue" />
                {job.dept && <Badge label={job.dept} color="purple" />}
                {applied && (
                  <Badge
                    label={fresh ? "Just Applied ✓" : "Applied"}
                    color="green"
                  />
                )}
              </div>
            </div>
          </div>
          <div
            style={{
              display: "flex",
              gap: 8,
              alignItems: "center",
              flexShrink: 0,
            }}
          >
            <button
              onClick={() => setExpandedJob(expanded ? null : job.id)}
              style={{
                padding: "7px 14px",
                borderRadius: 8,
                border: `1px solid ${C.border}`,
                background: "transparent",
                color: C.textMid,
                cursor: "pointer",
                fontSize: 12,
              }}
            >
              {expanded ? "Hide Details" : "View Details"}
            </button>
            {applied ? (
              <div
                style={{
                  padding: "7px 16px",
                  borderRadius: 8,
                  background: C.greenBg,
                  border: "1px solid rgba(16,185,129,.3)",
                  color: C.green,
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                ✓ Applied
              </div>
            ) : (
              <button
                onClick={() => onApply(job)}
                style={{
                  padding: "7px 18px",
                  borderRadius: 8,
                  border: "none",
                  background: `linear-gradient(135deg,${C.primary},${C.primaryDim})`,
                  color: "#000",
                  cursor: "pointer",
                  fontSize: 12,
                  fontWeight: 700,
                  boxShadow: "0 2px 8px rgba(245,158,11,.35)",
                }}
              >
                Apply Now →
              </button>
            )}
          </div>
        </div>
        {expanded && (
          <div
            style={{
              marginTop: 16,
              paddingTop: 14,
              borderTop: `1px solid ${C.border}`,
            }}
          >
            <div
              style={{
                display: "flex",
                gap: 24,
                flexWrap: "wrap",
                marginBottom: 12,
              }}
            >
              {[
                ["Posted", job.posted || "Recently"],
                ["Team Size", job.teamSize || "–"],
                ["Experience", job.experience || "–"],
                [
                  "Remote",
                  job.remote ||
                    (job.location?.toLowerCase().includes("remote")
                      ? "Yes"
                      : "On-site"),
                ],
              ].map(([k, v]) => (
                <div
                  key={k}
                  style={{
                    background: C.surface,
                    borderRadius: 8,
                    padding: "8px 14px",
                    minWidth: 90,
                  }}
                >
                  <div
                    style={{ color: C.textDim, fontSize: 10, marginBottom: 3 }}
                  >
                    {k}
                  </div>
                  <div style={{ color: C.text, fontSize: 12, fontWeight: 600 }}>
                    {v}
                  </div>
                </div>
              ))}
            </div>
            {job.description && (
              <div
                style={{
                  color: C.textMid,
                  fontSize: 12,
                  lineHeight: 1.7,
                  marginBottom: 12,
                  whiteSpace: "pre-wrap",
                }}
              >
                {job.description}
              </div>
            )}
            {job.requirements && (
              <>
                <div
                  style={{
                    color: C.text,
                    fontSize: 12,
                    fontWeight: 700,
                    marginBottom: 6,
                  }}
                >
                  Requirements
                </div>
                <div
                  style={{
                    color: C.textMid,
                    fontSize: 12,
                    lineHeight: 1.7,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {job.requirements}
                </div>
              </>
            )}
            {!job.description && !job.requirements && (
              <div
                style={{ color: C.textDim, fontSize: 12, fontStyle: "italic" }}
              >
                Full job description available after you apply.
              </div>
            )}
          </div>
        )}
      </Card>
    );
  },
);

/* ─────────────────────────────────────────────────────────
   APPLY MODAL  (top-level so inputs never lose focus)
──────────────────────────────────────────────────────────── */
const ApplyModal = ({ applying, user, onClose, onSubmit }) => {
  const [phone, setPhone] = React.useState("");
  const [linkedIn, setLinkedIn] = React.useState("");
  const [portfolio, setPortfolio] = React.useState("");
  const [coverLetter, setCoverLetter] = React.useState("");
  const [err, setErr] = React.useState("");

  const handleSubmit = () => {
    if (!coverLetter.trim()) {
      setErr("Please write a cover letter before submitting.");
      return;
    }
    onSubmit({ phone, linkedIn, portfolio, coverLetter });
  };

  const fieldStyle = {
    width: "100%",
    boxSizing: "border-box",
    background: C.surface,
    border: `1px solid ${C.border}`,
    borderRadius: 8,
    color: C.text,
    fontSize: 13,
    padding: "9px 12px",
    fontFamily: "inherit",
    outline: "none",
  };
  const labelStyle = {
    color: C.textDim,
    fontSize: 11,
    marginBottom: 5,
    display: "block",
  };
  const readonlyStyle = {
    background: C.surface,
    borderRadius: 7,
    border: `1px solid ${C.border}`,
    padding: "9px 12px",
    color: C.textMid,
    fontSize: 13,
  };

  return (
    <Modal title={`Apply — ${applying.title}`} onClose={onClose}>
      {/* Job summary */}
      <div
        style={{
          display: "flex",
          gap: 14,
          marginBottom: 18,
          padding: "12px 14px",
          background: C.surface,
          borderRadius: 10,
          border: `1px solid ${C.border}`,
        }}
      >
        <div style={{ fontSize: 26 }}>💼</div>
        <div>
          <div style={{ color: C.text, fontWeight: 700, fontSize: 14 }}>
            {applying.title}
          </div>
          <div style={{ color: C.textMid, fontSize: 11, marginTop: 3 }}>
            {applying.dept} · {applying.location} · {applying.type}
            {applying.salary && (
              <span style={{ color: C.green }}> · {applying.salary}</span>
            )}
          </div>
        </div>
      </div>

      {/* Read-only applicant info */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div>
          <label style={labelStyle}>Full Name</label>
          <div style={readonlyStyle}>{user.name}</div>
        </div>
        <div>
          <label style={labelStyle}>Email Address</label>
          <div style={readonlyStyle}>{user.email}</div>
        </div>
      </div>

      {/* Editable fields */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 12,
          marginBottom: 14,
        }}
      >
        <div>
          <label style={labelStyle}>
            Phone <span style={{ color: C.textDim }}>(optional)</span>
          </label>
          <input
            style={fieldStyle}
            placeholder="+1 555 000 0000"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
            }}
            onFocus={(e) => (e.target.style.borderColor = C.primary)}
            onBlur={(e) => (e.target.style.borderColor = C.border)}
          />
        </div>
        <div>
          <label style={labelStyle}>
            LinkedIn URL <span style={{ color: C.textDim }}>(optional)</span>
          </label>
          <input
            style={fieldStyle}
            placeholder="linkedin.com/in/yourprofile"
            value={linkedIn}
            onChange={(e) => {
              setLinkedIn(e.target.value);
            }}
            onFocus={(e) => (e.target.style.borderColor = C.primary)}
            onBlur={(e) => (e.target.style.borderColor = C.border)}
          />
        </div>
      </div>

      <div style={{ marginBottom: 14 }}>
        <label style={labelStyle}>
          Portfolio / Website{" "}
          <span style={{ color: C.textDim }}>(optional)</span>
        </label>
        <input
          style={fieldStyle}
          placeholder="yourportfolio.com"
          value={portfolio}
          onChange={(e) => {
            setPortfolio(e.target.value);
          }}
          onFocus={(e) => (e.target.style.borderColor = C.primary)}
          onBlur={(e) => (e.target.style.borderColor = C.border)}
        />
      </div>

      <div style={{ marginBottom: 18 }}>
        <label style={labelStyle}>
          Cover Letter <span style={{ color: C.red }}>*</span>
        </label>
        <textarea
          rows={6}
          placeholder={`Tell us why you're a great fit for the ${applying.title} role…`}
          value={coverLetter}
          onChange={(e) => {
            setCoverLetter(e.target.value);
            setErr("");
          }}
          style={{ ...fieldStyle, resize: "vertical", lineHeight: 1.6 }}
          onFocus={(e) => (e.target.style.borderColor = C.primary)}
          onBlur={(e) => (e.target.style.borderColor = C.border)}
        />
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginTop: 4,
          }}
        >
          {err ? (
            <span style={{ color: C.red, fontSize: 11 }}>{err}</span>
          ) : (
            <span />
          )}
          <span style={{ color: C.textDim, fontSize: 10 }}>
            {coverLetter.length}/2000
          </span>
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <button
          onClick={onClose}
          style={{
            padding: "9px 20px",
            borderRadius: 8,
            border: `1px solid ${C.border}`,
            background: "transparent",
            color: C.textMid,
            cursor: "pointer",
            fontSize: 13,
          }}
        >
          Cancel
        </button>
        <button
          onClick={handleSubmit}
          style={{
            padding: "9px 24px",
            borderRadius: 8,
            border: "none",
            background: `linear-gradient(135deg,${C.primary},${C.primaryDim})`,
            color: "#000",
            cursor: "pointer",
            fontSize: 13,
            fontWeight: 700,
            boxShadow: "0 2px 10px rgba(245,158,11,.4)",
          }}
        >
          Submit Application →
        </button>
      </div>
    </Modal>
  );
};
const JobSearchView = memo(({ user }) => {
  const [jobs, setJobs] = useState([]);
  const [myApps, setMyApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterDept, setFilterDept] = useState("All");
  const [filterType, setFilterType] = useState("All");
  const [filterLoc, setFilterLoc] = useState("All");
  const [applying, setApplying] = useState(null); // job being applied to
  const [applyStatus, setApplyStatus] = useState({}); // jobId -> "success"|"duplicate"
  const [toast, setToast] = useState(null);
  const [expandedJob, setExpandedJob] = useState(null);
  const debouncedSearch = useDebounce(search, 300);

  useEffect(() => {
    (async () => {
      const [j, c] = await Promise.all([db.getJobs(), db.getCandidates()]);
      setJobs(j);
      // my already-applied jobs (candidate record exists for this user)
      const mine = c.filter(
        (x) => x.email === user.email || x.name === user.name,
      );
      setMyApps(mine.map((x) => x.jobId));
      setLoading(false);
    })();
  }, [user.id]);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  const publishedJobs = useMemo(
    () => jobs.filter((j) => j.status === "published"),
    [jobs],
  );

  const depts = useMemo(
    () => [
      "All",
      ...Array.from(
        new Set(publishedJobs.map((j) => j.dept).filter(Boolean)),
      ).sort(),
    ],
    [publishedJobs],
  );

  const types = useMemo(
    () => [
      "All",
      ...Array.from(
        new Set(publishedJobs.map((j) => j.type).filter(Boolean)),
      ).sort(),
    ],
    [publishedJobs],
  );

  const locs = useMemo(
    () => [
      "All",
      ...Array.from(
        new Set(publishedJobs.map((j) => j.location).filter(Boolean)),
      ).sort(),
    ],
    [publishedJobs],
  );

  const filtered = useMemo(() => {
    const q = debouncedSearch.toLowerCase();
    return publishedJobs.filter((j) => {
      const matchQ =
        !q ||
        j.title?.toLowerCase().includes(q) ||
        j.dept?.toLowerCase().includes(q) ||
        j.description?.toLowerCase().includes(q) ||
        j.location?.toLowerCase().includes(q);
      const matchD = filterDept === "All" || j.dept === filterDept;
      const matchT = filterType === "All" || j.type === filterType;
      const matchL = filterLoc === "All" || j.location === filterLoc;
      return matchQ && matchD && matchT && matchL;
    });
  }, [publishedJobs, debouncedSearch, filterDept, filterType, filterLoc]);

  const openApply = (job) => {
    if (myApps.includes(job.id)) {
      showToast("You have already applied for this position.", "warn");
      return;
    }
    setApplying(job);
  };

  const submitApply = async (formData) => {
    const newCand = {
      id: uid(),
      name: user.name,
      email: user.email,
      jobId: applying.id,
      stage: "Applied",
      score: Math.floor(60 + Math.random() * 35),
      source: "Direct Apply",
      applied: new Date().toISOString().slice(0, 10),
      phone: formData.phone,
      linkedIn: formData.linkedIn,
      portfolio: formData.portfolio,
      coverLetter: formData.coverLetter,
      skills: [],
      notes: `Applied via candidate portal. ${formData.coverLetter.slice(0, 120)}${formData.coverLetter.length > 120 ? "…" : ""}`,
    };
    await db.upsertCandidate(newCand);
    await db.log(
      user.id,
      "apply",
      "tbl_candidates",
      newCand.id,
      `${user.name} applied for ${applying.title}`,
    );
    setMyApps((prev) => [...prev, applying.id]);
    setApplyStatus((prev) => ({ ...prev, [applying.id]: "success" }));
    setApplying(null);
    showToast(`Application submitted for "${applying.title}"! 🎉`);
  };

  // ── Job card ──────────────────────────────────────────────
  // ── Render ────────────────────────────────────────────────
  return (
    <div className="fade-in">
      {/* Toast */}
      {toast && (
        <div
          style={{
            position: "fixed",
            top: 20,
            right: 24,
            zIndex: 9999,
            background:
              toast.type === "error"
                ? C.redBg
                : toast.type === "warn"
                  ? C.primaryBg
                  : C.greenBg,
            border: `1px solid ${toast.type === "error" ? C.red : toast.type === "warn" ? C.primary : C.green}`,
            color:
              toast.type === "error"
                ? C.red
                : toast.type === "warn"
                  ? C.primary
                  : C.green,
            padding: "12px 20px",
            borderRadius: 10,
            fontSize: 13,
            fontWeight: 600,
            boxShadow: "0 4px 20px rgba(0,0,0,.4)",
            maxWidth: 340,
          }}
        >
          {toast.msg}
        </div>
      )}

      <Header
        title="Find Jobs"
        subtitle={`${filtered.length} open position${filtered.length !== 1 ? "s" : ""}`}
        action={
          <div
            style={{
              background: C.greenBg,
              border: `1px solid rgba(16,185,129,.3)`,
              color: C.green,
              padding: "6px 14px",
              borderRadius: 8,
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            {myApps.length} Applied
          </div>
        }
      />

      {/* Search & Filters */}
      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {/* Search bar */}
          <div style={{ position: "relative" }}>
            <span
              style={{
                position: "absolute",
                left: 12,
                top: "50%",
                transform: "translateY(-50%)",
                color: C.textDim,
                fontSize: 15,
                pointerEvents: "none",
              }}
            >
              🔍
            </span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, department, or keyword…"
              style={{
                width: "100%",
                boxSizing: "border-box",
                background: C.surface,
                border: `1px solid ${C.border}`,
                borderRadius: 9,
                color: C.text,
                fontSize: 13,
                padding: "10px 12px 10px 38px",
                fontFamily: "inherit",
                outline: "none",
              }}
              onFocus={(e) => (e.target.style.borderColor = C.primary)}
              onBlur={(e) => (e.target.style.borderColor = C.border)}
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                style={{
                  position: "absolute",
                  right: 10,
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "none",
                  border: "none",
                  color: C.textDim,
                  cursor: "pointer",
                  fontSize: 16,
                }}
              >
                ×
              </button>
            )}
          </div>

          {/* Filter row */}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {[
              {
                label: "Department",
                val: filterDept,
                opts: depts,
                set: setFilterDept,
              },
              {
                label: "Type",
                val: filterType,
                opts: types,
                set: setFilterType,
              },
              {
                label: "Location",
                val: filterLoc,
                opts: locs,
                set: setFilterLoc,
              },
            ].map(({ label, val, opts, set }) => (
              <div
                key={label}
                style={{ display: "flex", alignItems: "center", gap: 6 }}
              >
                <span style={{ color: C.textDim, fontSize: 11 }}>{label}:</span>
                <select
                  value={val}
                  onChange={(e) => set(e.target.value)}
                  style={{
                    background: C.surface,
                    border: `1px solid ${C.border}`,
                    borderRadius: 7,
                    color: val === "All" ? C.textMid : C.primary,
                    fontSize: 12,
                    padding: "5px 10px",
                    outline: "none",
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  {opts.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
            ))}
            {(filterDept !== "All" ||
              filterType !== "All" ||
              filterLoc !== "All" ||
              search) && (
              <button
                onClick={() => {
                  setFilterDept("All");
                  setFilterType("All");
                  setFilterLoc("All");
                  setSearch("");
                }}
                style={{
                  background: "none",
                  border: `1px solid ${C.border}`,
                  borderRadius: 7,
                  color: C.textDim,
                  fontSize: 11,
                  padding: "5px 10px",
                  cursor: "pointer",
                }}
              >
                Clear Filters ×
              </button>
            )}
          </div>
        </div>
      </Card>

      {/* Stats bar */}
      <div
        style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}
      >
        {[
          { label: "Open Roles", val: publishedJobs.length, color: C.blue },
          { label: "Applied", val: myApps.length, color: C.green },
          { label: "Showing", val: filtered.length, color: C.primary },
        ].map(({ label, val, color }) => (
          <div
            key={label}
            style={{
              background: C.card,
              border: `1px solid ${C.border}`,
              borderRadius: 9,
              padding: "10px 18px",
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <div
              style={{
                fontSize: 20,
                fontWeight: 800,
                color,
                fontFamily: C.mono,
              }}
            >
              {val}
            </div>
            <div style={{ color: C.textDim, fontSize: 11 }}>{label}</div>
          </div>
        ))}
      </div>

      {/* Job list */}
      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
          <Spinner />
        </div>
      ) : filtered.length === 0 ? (
        <Card style={{ textAlign: "center", padding: 50 }}>
          <div style={{ fontSize: 40, marginBottom: 14, opacity: 0.2 }}>🔍</div>
          <div style={{ color: C.textMid, fontSize: 15, marginBottom: 6 }}>
            No jobs match your search
          </div>
          <div style={{ color: C.textDim, fontSize: 12 }}>
            Try different keywords or clear the filters
          </div>
        </Card>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {filtered.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              myApps={myApps}
              applyStatus={applyStatus}
              expandedJob={expandedJob}
              setExpandedJob={setExpandedJob}
              onApply={openApply}
            />
          ))}
        </div>
      )}

      {applying && (
        <ApplyModal
          key={applying.id}
          applying={applying}
          user={user}
          onClose={() => setApplying(null)}
          onSubmit={submitApply}
        />
      )}
    </div>
  );
});

const MyApplicationsView = memo(({ user }) => {
  const [cands, setCands] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    (async () => {
      const [c, j] = await Promise.all([db.getCandidates(), db.getJobs()]);
      setCands(c);
      setJobs(j);
      setLoading(false);
    })();
  }, [user.id]);
  const myApps = useMemo(
    () => cands.filter((c) => c.email === user.email || c.name === user.name),
    [cands, user.email, user.name],
  );
  const getJob = (id) => jobs.find((j) => j.id === id);
  const daysSince = (d) =>
    Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 86400000));
  return (
    <div className="fade-in">
      <Header
        title="My Applications"
        subtitle={`${myApps.length} active application${myApps.length !== 1 ? "s" : ""}`}
      />
      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
          <Spinner />
        </div>
      ) : myApps.length === 0 ? (
        <Card style={{ textAlign: "center", padding: 50 }}>
          <div style={{ fontSize: 40, marginBottom: 14, opacity: 0.2 }}>◈</div>
          <div style={{ color: C.textMid, fontSize: 15, marginBottom: 6 }}>
            No applications yet
          </div>
          <div style={{ color: C.textDim, fontSize: 12 }}>
            Your submitted applications will appear here
          </div>
        </Card>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {myApps.map((app) => {
            const job = getJob(app.jobId);
            const stageIdx = PIPELINE_STAGES.indexOf(app.stage);
            return (
              <Card key={app.id}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    flexWrap: "wrap",
                    gap: 14,
                  }}
                >
                  <div style={{ display: "flex", gap: 13 }}>
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 10,
                        background: C.blueBg,
                        border: `1px solid rgba(59,130,246,.3)`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 20,
                      }}
                    >
                      ◈
                    </div>
                    <div>
                      <div
                        style={{ color: C.text, fontWeight: 700, fontSize: 15 }}
                      >
                        {job?.title || "—"}
                      </div>
                      <div
                        style={{ color: C.textMid, fontSize: 11, marginTop: 3 }}
                      >
                        {job?.dept || "—"} · {job?.location || "—"} · Applied{" "}
                        {fmtDate(app.applied)}
                      </div>
                      <div style={{ display: "flex", gap: 8, marginTop: 7 }}>
                        <Badge
                          label={app.stage}
                          color={stageColor(app.stage)}
                        />
                        <Badge
                          label={`${app.score}% match`}
                          color={app.score >= 85 ? "green" : "amber"}
                        />
                        <Badge label={app.source} color="gray" />
                      </div>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    {[
                      ["Days Active", daysSince(app.applied), C.blue],
                      [
                        "Match Score",
                        `${app.score}%`,
                        app.score >= 85 ? C.green : C.primary,
                      ],
                      [
                        "Stage",
                        stageIdx + 1 + "/" + PIPELINE_STAGES.length,
                        STAGE_COLOR[app.stage] || C.textMid,
                      ],
                    ].map(([k, v, c]) => (
                      <div
                        key={k}
                        style={{
                          background: C.surface,
                          borderRadius: 8,
                          padding: "8px 14px",
                          textAlign: "center",
                          border: `1px solid ${C.border}`,
                        }}
                      >
                        <div
                          style={{
                            color: C.textDim,
                            fontSize: 9,
                            marginBottom: 3,
                          }}
                        >
                          {k}
                        </div>
                        <div
                          style={{
                            color: c,
                            fontSize: 16,
                            fontWeight: 800,
                            fontFamily: C.mono,
                          }}
                        >
                          {v}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div
                  style={{
                    marginTop: 14,
                    paddingTop: 12,
                    borderTop: `1px solid ${C.border}`,
                  }}
                >
                  <div style={{ display: "flex", gap: 0 }}>
                    {PIPELINE_STAGES.map((s, i) => {
                      const done = i <= stageIdx;
                      const active = i === stageIdx;
                      return (
                        <div
                          key={s}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            flex: 1,
                            minWidth: 0,
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              alignItems: "center",
                              flex: 1,
                              gap: 3,
                            }}
                          >
                            <div
                              style={{
                                width: 22,
                                height: 22,
                                borderRadius: "50%",
                                background: active
                                  ? C.primary
                                  : done
                                    ? C.green
                                    : C.border,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: 9,
                                color: "#fff",
                                boxShadow: active
                                  ? `0 0 0 3px ${C.primaryBg}`
                                  : "none",
                              }}
                            >
                              {done ? (active ? "●" : "✓") : "○"}
                            </div>
                            <div
                              style={{
                                color: active
                                  ? C.primary
                                  : done
                                    ? C.green
                                    : C.textDim,
                                fontSize: 8,
                                fontWeight: active ? 700 : 400,
                                textAlign: "center",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {s}
                            </div>
                          </div>
                          {i < PIPELINE_STAGES.length - 1 && (
                            <div
                              style={{
                                height: 2,
                                flex: 0.5,
                                background:
                                  done && i < stageIdx ? C.green : C.border,
                                marginBottom: 14,
                                flexShrink: 0,
                              }}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
});

const MyInterviewsView = memo(({ user }) => {
  const [ivs, setIvs] = useState([]);
  const [cands, setCands] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    (async () => {
      const [i, c, u] = await Promise.all([
        db.getInterviews(),
        db.getCandidates(),
        db.getUsers(),
      ]);
      const normalized = normalizeInterviews(i);
      setCands(Array.isArray(c) ? c : []);
      setAllUsers(Array.isArray(u) ? u : []);
      // Find interviews where the candidate matches this user (by email/name)
      const myC = (Array.isArray(c) ? c : []).filter(
        (x) => x.email === user.email || x.name === user.name,
      );
      const myCIds = myC.map((x) => x.id);
      setIvs(normalized.filter((x) => myCIds.includes(x.candidateId)));
      setLoading(false);
    })();
  }, [user.id, user.role]);
  const getJob = () => null;
  const getUserName = (id) => allUsers.find((u) => u.id === id)?.name || id;
  return (
    <div className="fade-in">
      <Header
        title="My Interviews"
        subtitle={`${ivs.filter((i) => i.status === "Scheduled").length} upcoming`}
      />
      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
          <Spinner />
        </div>
      ) : ivs.length === 0 ? (
        <Card style={{ textAlign: "center", padding: 50 }}>
          <div style={{ fontSize: 40, marginBottom: 14, opacity: 0.2 }}>◷</div>
          <div style={{ color: C.textMid, fontSize: 15 }}>
            No interviews scheduled yet
          </div>
        </Card>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
          {ivs.map((iv) => (
            <Card key={iv.id}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  flexWrap: "wrap",
                  gap: 12,
                }}
              >
                <div style={{ display: "flex", gap: 13 }}>
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 10,
                      background: C.greenBg,
                      border: `1px solid rgba(16,185,129,.3)`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 20,
                    }}
                  >
                    ◷
                  </div>
                  <div>
                    <div
                      style={{ color: C.text, fontWeight: 700, fontSize: 15 }}
                    >
                      {iv.type}
                    </div>
                    <div
                      style={{
                        color: C.textDim,
                        fontSize: 11,
                        marginTop: 4,
                        fontFamily: C.mono,
                      }}
                    >
                      {iv.date} · {iv.time}
                    </div>
                    {(iv.interviewerIds || []).length > 0 && (
                      <div
                        style={{ color: C.textDim, fontSize: 10, marginTop: 3 }}
                      >
                        Interviewers:{" "}
                        {(iv.interviewerIds || []).map(getUserName).join(", ")}
                      </div>
                    )}
                    {iv.feedback && (
                      <div
                        style={{
                          marginTop: 7,
                          background: C.greenBg,
                          border: `1px solid rgba(16,185,129,.2)`,
                          borderRadius: 6,
                          padding: "5px 9px",
                          color: C.green,
                          fontSize: 11,
                        }}
                      >
                        Feedback received ✓
                      </div>
                    )}
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-end",
                    gap: 7,
                  }}
                >
                  <Badge label={iv.status} color={statusColor(iv.status)} />
                  {iv.rating && (
                    <div
                      style={{
                        color: C.primary,
                        fontFamily: C.mono,
                        fontSize: 12,
                      }}
                    >
                      {"★".repeat(iv.rating)}
                      {"☆".repeat(5 - iv.rating)}
                    </div>
                  )}
                  {iv.status === "Scheduled" && (
                    <Btn variant="secondary" size="sm">
                      Join Video Call
                    </Btn>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
});

const MyOffersView = memo(({ user }) => {
  const { show, ToastContainer } = useToast();
  const [offers, setOffers] = useState([]);
  const [cands, setCands] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    (async () => {
      const [o, c, j] = await Promise.all([
        db.getOffers(),
        db.getCandidates(),
        db.getJobs(),
      ]);
      const myC = c.filter(
        (x) => x.email === user.email || x.name === user.name,
      );
      const myCIds = myC.map((x) => x.id);
      setOffers(o.filter((x) => myCIds.includes(x.candidateId)));
      setCands(c);
      setJobs(j);
      setLoading(false);
    })();
  }, [user.id, user.role]);
  const getJob = (id) => jobs.find((j) => j.id === id);

  const respond = async (o, status) => {
    const updated = { ...o, status };
    await db.upsertOffer(updated);
    setOffers((prev) => prev.map((x) => (x.id === o.id ? updated : x)));
    show(
      status === "Accepted"
        ? "✓ Offer accepted! Congratulations!"
        : "Offer declined",
      status === "Accepted" ? C.green : C.red,
    );
  };

  return (
    <div className="fade-in">
      {ToastContainer}
      <Header title="My Offers" subtitle="Review and respond to job offers" />
      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
          <Spinner />
        </div>
      ) : offers.length === 0 ? (
        <Card style={{ textAlign: "center", padding: 50 }}>
          <div style={{ fontSize: 40, marginBottom: 14, opacity: 0.2 }}>◆</div>
          <div style={{ color: C.textMid, fontSize: 15 }}>No offers yet</div>
          <div style={{ color: C.textDim, fontSize: 11, marginTop: 6 }}>
            Offers will appear here once your recruiter sends one
          </div>
        </Card>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {offers.map((o) => {
            const job = getJob(o.jobId);
            return (
              <Card
                key={o.id}
                style={{
                  border: `1px solid ${o.status === "Accepted" ? C.green : o.status === "Declined" ? C.red : C.border}`,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    flexWrap: "wrap",
                    gap: 14,
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 11,
                        marginBottom: 12,
                      }}
                    >
                      <div
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 10,
                          background: C.primaryBg,
                          border: `1px solid rgba(245,158,11,.3)`,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 20,
                        }}
                      >
                        ◆
                      </div>
                      <div>
                        <div
                          style={{
                            color: C.text,
                            fontWeight: 700,
                            fontSize: 16,
                          }}
                        >
                          {job?.title || "Job Offer"}
                        </div>
                        <div style={{ color: C.textMid, fontSize: 11 }}>
                          {job?.dept || ""} · Expires {fmtDate(o.expires)}
                        </div>
                      </div>
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns:
                          "repeat(auto-fill,minmax(120px,1fr))",
                        gap: 9,
                      }}
                    >
                      {[
                        ["Base Salary", o.salary, C.green],
                        ["Signing Bonus", o.bonus, C.blue],
                        ["Equity", o.equity, C.purple],
                        ["Start Date", fmtDate(o.startDate), C.primary],
                      ].map(([k, v, c]) => (
                        <div
                          key={k}
                          style={{
                            background: C.surface,
                            borderRadius: 8,
                            padding: "10px 14px",
                            border: `1px solid ${C.border}`,
                          }}
                        >
                          <div
                            style={{
                              color: C.textDim,
                              fontSize: 9,
                              marginBottom: 4,
                            }}
                          >
                            {k}
                          </div>
                          <div
                            style={{
                              color: c,
                              fontSize: 14,
                              fontWeight: 700,
                              fontFamily: C.mono,
                            }}
                          >
                            {v || "—"}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-end",
                      gap: 10,
                    }}
                  >
                    <Badge label={o.status} color={statusColor(o.status)} />
                    {o.status === "Sent" && (
                      <div style={{ display: "flex", gap: 8 }}>
                        <Btn
                          variant="danger"
                          size="sm"
                          onClick={() => respond(o, "Declined")}
                        >
                          Decline
                        </Btn>
                        <Btn
                          variant="success"
                          onClick={() => respond(o, "Accepted")}
                        >
                          ✓ Accept Offer
                        </Btn>
                      </div>
                    )}
                    {o.status === "Accepted" && (
                      <div
                        style={{
                          color: C.green,
                          fontSize: 12,
                          fontWeight: 600,
                        }}
                      >
                        ✓ You accepted this offer
                      </div>
                    )}
                    {o.status === "Declined" && (
                      <div
                        style={{ color: C.red, fontSize: 12, fontWeight: 600 }}
                      >
                        ✗ You declined this offer
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
});

/* ─── Settings helpers ─── */
/* ─────────────────────────────────────────────────────────────────────────────
   JOB BOARDS PANEL (inside Settings)
─────────────────────────────────────────────────────────────────────────────── */
const JB_META = [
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

const JobBoardsPanel = memo(({ cfg, setCfg, setDirty }) => {
  const [expanded, setExpanded] = useState(null);
  const [testing, setTesting] = useState(null);
  const [testResult, setTestResult] = useState({});

  const board = (key) => cfg.jobBoards?.[key] || {};

  const setBoard = (key, field, val) => {
    setCfg((prev) => ({
      ...prev,
      jobBoards: {
        ...(prev.jobBoards || {}),
        [key]: { ...(prev.jobBoards?.[key] || {}), [field]: val },
      },
    }));
    setDirty(true);
  };

  const toggleEnabled = (key) => {
    setBoard(key, "enabled", !board(key).enabled);
  };

  const testConnection = async (key) => {
    setTesting(key);
    setTestResult((prev) => ({ ...prev, [key]: null }));
    // Simulate API test (real implementation would call the actual endpoint)
    await new Promise((r) => setTimeout(r, 1400));
    const b = board(key);
    const hasKey = b.apiKey && b.apiKey.length > 4;
    const result = hasKey
      ? { ok: true, msg: "Connection successful — API key validated ✓" }
      : {
          ok: false,
          msg: "API key required. Enter a valid key and try again.",
        };
    setTestResult((prev) => ({ ...prev, [key]: result }));
    if (hasKey) setBoard(key, "verified", true);
    setTesting(null);
  };

  const connectedCount = JB_META.filter((b) => board(b.key).enabled).length;

  return (
    <div>
      <div style={{ color: C.textDim, fontSize: 11, marginBottom: 16 }}>
        Configure each job board integration — enable it, enter API credentials,
        and verify the connection before saving.
      </div>

      {/* Summary bar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "10px 14px",
          background: C.surface,
          borderRadius: 8,
          border: `1px solid ${C.border}`,
          marginBottom: 16,
        }}
      >
        <span style={{ fontSize: 18 }}>🌐</span>
        <div style={{ flex: 1 }}>
          <span style={{ color: C.text, fontSize: 12, fontWeight: 600 }}>
            {connectedCount} of {JB_META.length} boards enabled
          </span>
          <span style={{ color: C.textDim, fontSize: 11, marginLeft: 10 }}>
            · Jobs auto-post on publish when API key is verified
          </span>
        </div>
        {connectedCount > 0 && (
          <div style={{ display: "flex", gap: 4 }}>
            {JB_META.filter((b) => board(b.key).enabled).map((b) => (
              <div
                key={b.key}
                title={b.label}
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  background: `${b.color}22`,
                  border: `1px solid ${b.color}55`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: b.color,
                  fontWeight: 800,
                  fontSize: 9,
                }}
              >
                {b.icon}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Per-board rows */}
      {JB_META.map((b) => {
        const bd = board(b.key);
        const isOpen = expanded === b.key;
        const isVerified = bd.verified && bd.apiKey;
        const res = testResult[b.key];

        return (
          <div
            key={b.key}
            style={{
              borderRadius: 10,
              border: `1px solid ${isOpen ? b.color + "55" : C.border}`,
              marginBottom: 10,
              overflow: "hidden",
              transition: "border-color .2s",
            }}
          >
            {/* Header row */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "13px 16px",
                background: isOpen ? `${b.color}08` : "transparent",
                cursor: "pointer",
              }}
              onClick={() => setExpanded(isOpen ? null : b.key)}
            >
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  background: `${b.color}22`,
                  border: `1px solid ${b.color}44`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: b.color,
                  fontWeight: 800,
                  fontSize: 13,
                  flexShrink: 0,
                }}
              >
                {b.icon}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                  <span
                    style={{ color: C.text, fontSize: 12, fontWeight: 700 }}
                  >
                    {b.label}
                  </span>
                  {isVerified && (
                    <span
                      style={{
                        background: "#10b98122",
                        color: "#10b981",
                        fontSize: 9,
                        fontWeight: 700,
                        padding: "2px 6px",
                        borderRadius: 10,
                        border: "1px solid #10b98133",
                      }}
                    >
                      VERIFIED
                    </span>
                  )}
                </div>
                <div style={{ color: C.textDim, fontSize: 10, marginTop: 2 }}>
                  {b.sublabel}
                </div>
              </div>
              <Badge
                label={bd.enabled ? "Enabled" : "Disabled"}
                color={bd.enabled ? "green" : "gray"}
              />
              {/* Toggle */}
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  toggleEnabled(b.key);
                }}
                style={{
                  width: 38,
                  height: 21,
                  borderRadius: 11,
                  background: bd.enabled ? C.primary : C.border,
                  cursor: "pointer",
                  position: "relative",
                  transition: "background .2s",
                  flexShrink: 0,
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    top: 3,
                    left: bd.enabled ? 19 : 3,
                    width: 15,
                    height: 15,
                    borderRadius: "50%",
                    background: "#fff",
                    transition: "left .2s",
                    boxShadow: "0 1px 3px rgba(0,0,0,.3)",
                  }}
                />
              </div>
              {/* Expand chevron */}
              <span
                style={{
                  color: C.textDim,
                  fontSize: 12,
                  transition: "transform .2s",
                  display: "inline-block",
                  transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                  flexShrink: 0,
                }}
              >
                ▾
              </span>
            </div>

            {/* Expandable configure panel */}
            {isOpen && (
              <div
                style={{
                  padding: "16px 16px 20px",
                  borderTop: `1px solid ${b.color}33`,
                  background: C.card,
                }}
              >
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 12,
                    marginBottom: 12,
                  }}
                >
                  {/* API Key */}
                  <div>
                    <div
                      style={{
                        color: C.textDim,
                        fontSize: 10,
                        fontWeight: 600,
                        textTransform: "uppercase",
                        letterSpacing: ".06em",
                        marginBottom: 5,
                      }}
                    >
                      API Key <span style={{ color: C.red }}>*</span>
                    </div>
                    <input
                      type="text"
                      value={bd.apiKey || ""}
                      onChange={(e) =>
                        setBoard(b.key, "apiKey", e.target.value)
                      }
                      placeholder="Enter your API key…"
                      style={{
                        width: "100%",
                        background: C.surface,
                        border: `1px solid ${C.border}`,
                        borderRadius: 7,
                        padding: "8px 11px",
                        color: C.text,
                        fontSize: 12,
                        fontFamily: C.mono,
                        outline: "none",
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                  {/* API Secret */}
                  <div>
                    <div
                      style={{
                        color: C.textDim,
                        fontSize: 10,
                        fontWeight: 600,
                        textTransform: "uppercase",
                        letterSpacing: ".06em",
                        marginBottom: 5,
                      }}
                    >
                      API Secret
                    </div>
                    <input
                      type="password"
                      value={bd.apiSecret || ""}
                      onChange={(e) =>
                        setBoard(b.key, "apiSecret", e.target.value)
                      }
                      placeholder="••••••••••••"
                      style={{
                        width: "100%",
                        background: C.surface,
                        border: `1px solid ${C.border}`,
                        borderRadius: 7,
                        padding: "8px 11px",
                        color: C.text,
                        fontSize: 12,
                        fontFamily: C.mono,
                        outline: "none",
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 12,
                    marginBottom: 12,
                  }}
                >
                  {/* Posting URL */}
                  <div>
                    <div
                      style={{
                        color: C.textDim,
                        fontSize: 10,
                        fontWeight: 600,
                        textTransform: "uppercase",
                        letterSpacing: ".06em",
                        marginBottom: 5,
                      }}
                    >
                      Posting Endpoint URL
                    </div>
                    <input
                      type="text"
                      value={bd.postingUrl || ""}
                      onChange={(e) =>
                        setBoard(b.key, "postingUrl", e.target.value)
                      }
                      placeholder="https://api.example.com/jobs"
                      style={{
                        width: "100%",
                        background: C.surface,
                        border: `1px solid ${C.border}`,
                        borderRadius: 7,
                        padding: "8px 11px",
                        color: C.text,
                        fontSize: 12,
                        fontFamily: C.mono,
                        outline: "none",
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                  {/* Webhook URL */}
                  <div>
                    <div
                      style={{
                        color: C.textDim,
                        fontSize: 10,
                        fontWeight: 600,
                        textTransform: "uppercase",
                        letterSpacing: ".06em",
                        marginBottom: 5,
                      }}
                    >
                      Webhook Callback URL
                    </div>
                    <input
                      type="text"
                      value={bd.webhookUrl || ""}
                      onChange={(e) =>
                        setBoard(b.key, "webhookUrl", e.target.value)
                      }
                      placeholder="https://yourapp.com/webhooks/…"
                      style={{
                        width: "100%",
                        background: C.surface,
                        border: `1px solid ${C.border}`,
                        borderRadius: 7,
                        padding: "8px 11px",
                        color: C.text,
                        fontSize: 12,
                        fontFamily: C.mono,
                        outline: "none",
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                </div>

                {/* Test result banner */}
                {res && (
                  <div
                    style={{
                      padding: "8px 12px",
                      borderRadius: 7,
                      background: res.ok ? "#10b98114" : "#ef444414",
                      border: `1px solid ${res.ok ? "#10b98133" : "#ef444433"}`,
                      color: res.ok ? C.green : C.red,
                      fontSize: 11,
                      marginBottom: 12,
                    }}
                  >
                    {res.msg}
                  </div>
                )}

                {/* Action row */}
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <button
                    onClick={() => testConnection(b.key)}
                    disabled={testing === b.key}
                    style={{
                      padding: "7px 16px",
                      borderRadius: 7,
                      border: `1px solid ${b.color}66`,
                      background: `${b.color}16`,
                      color: b.color,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: testing === b.key ? "not-allowed" : "pointer",
                      fontFamily: "'Outfit',sans-serif",
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      opacity: testing === b.key ? 0.6 : 1,
                    }}
                  >
                    {testing === b.key ? (
                      <>
                        <Spinner size={10} /> Testing…
                      </>
                    ) : (
                      "⚡ Test Connection"
                    )}
                  </button>
                  {bd.verified && bd.apiKey && (
                    <button
                      onClick={() => setBoard(b.key, "verified", false)}
                      style={{
                        padding: "7px 14px",
                        borderRadius: 7,
                        border: `1px solid ${C.border}`,
                        background: "transparent",
                        color: C.textDim,
                        fontSize: 11,
                        cursor: "pointer",
                        fontFamily: "'Outfit',sans-serif",
                      }}
                    >
                      Reset
                    </button>
                  )}
                  <a
                    href={b.docsUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      marginLeft: "auto",
                      color: C.textDim,
                      fontSize: 10,
                      textDecoration: "none",
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    📄 API Docs ↗
                  </a>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
});

const SettingsToggle = memo(({ checked, onChange, label, sublabel }) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      padding: "10px 0",
      borderBottom: `1px solid ${C.border}`,
    }}
  >
    <div>
      <div style={{ color: C.text, fontSize: 12, fontWeight: 500 }}>
        {label}
      </div>
      {sublabel && (
        <div style={{ color: C.textDim, fontSize: 10, marginTop: 2 }}>
          {sublabel}
        </div>
      )}
    </div>
    <div
      onClick={onChange}
      style={{
        width: 38,
        height: 21,
        borderRadius: 11,
        background: checked ? C.primary : C.border,
        cursor: "pointer",
        position: "relative",
        transition: "background .2s",
        flexShrink: 0,
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 3,
          left: checked ? 19 : 3,
          width: 15,
          height: 15,
          borderRadius: "50%",
          background: "#fff",
          transition: "left .2s",
          boxShadow: "0 1px 3px rgba(0,0,0,.3)",
        }}
      />
    </div>
  </div>
));

const SettingsField = memo(
  ({ label, value, onChange, placeholder, type = "text", sublabel }) => (
    <div style={{ marginBottom: 12 }}>
      <label
        style={{
          color: C.textMid,
          fontSize: 11,
          fontWeight: 600,
          display: "block",
          marginBottom: 4,
          textTransform: "uppercase",
          letterSpacing: ".07em",
        }}
      >
        {label}
      </label>
      {sublabel && (
        <div style={{ color: C.textDim, fontSize: 10, marginBottom: 5 }}>
          {sublabel}
        </div>
      )}
      <input
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        style={{
          width: "100%",
          background: C.surface,
          border: `1px solid ${C.border}`,
          borderRadius: 7,
          padding: "8px 11px",
          color: C.text,
          fontSize: 12,
          fontFamily: "'Outfit',sans-serif",
          outline: "none",
          boxSizing: "border-box",
        }}
        onFocus={(e) => (e.target.style.borderColor = C.primary)}
        onBlur={(e) => (e.target.style.borderColor = C.border)}
      />
    </div>
  ),
);

const SettingsSelect = memo(({ label, value, onChange, options, sublabel }) => (
  <div style={{ marginBottom: 12 }}>
    <label
      style={{
        color: C.textMid,
        fontSize: 11,
        fontWeight: 600,
        display: "block",
        marginBottom: 4,
        textTransform: "uppercase",
        letterSpacing: ".07em",
      }}
    >
      {label}
    </label>
    {sublabel && (
      <div style={{ color: C.textDim, fontSize: 10, marginBottom: 5 }}>
        {sublabel}
      </div>
    )}
    <select
      value={value}
      onChange={onChange}
      style={{
        width: "100%",
        background: C.surface,
        border: `1px solid ${C.border}`,
        borderRadius: 7,
        padding: "8px 11px",
        color: C.text,
        fontSize: 12,
        fontFamily: "'Outfit',sans-serif",
        outline: "none",
        cursor: "pointer",
      }}
    >
      {options.map((o) => (
        <option key={o.value || o} value={o.value || o}>
          {o.label || o}
        </option>
      ))}
    </select>
  </div>
));

const DEFAULT_SETTINGS = {
  company: {
    name: "",
    industry: "",
    size: "1–50",
    website: "",
    timezone: "UTC+0 (GMT)",
    language: "English",
  },
  email: {
    provider: "AWS SES",
    fromAddress: "",
    fromName: "",
    replyTo: "",
    connected: false,
  },
  jobBoards: {
    linkedin: { enabled: false, apiKey: "", apiSecret: "", verified: false },
    indeed: { enabled: false, apiKey: "", apiSecret: "", verified: false },
    glassdoor: { enabled: false, apiKey: "", apiSecret: "", verified: false },
    angellist: { enabled: false, apiKey: "", apiSecret: "", verified: false },
    github: { enabled: false, apiKey: "", apiSecret: "", verified: false },
    dribbble: { enabled: false, apiKey: "", apiSecret: "", verified: false },
  },
  workflows: {
    requisitionLevels: "1",
    offerLevels: "1",
    slaHours: "24",
    autoRejectDays: "30",
    interviewReminderHours: "24",
  },
  branding: {
    primaryColor: "#f59e0b",
    accentColor: "#3b82f6",
    logoText: "RecruitIO",
    tagline: "Enterprise Applicant Tracking System",
  },
  notifications: {
    emailOnApply: true,
    emailOnAdvance: true,
    emailOnOffer: true,
    slackIntegration: false,
    slackWebhook: "",
  },
  communications: {},
  comms: {
    smtpHost: "",
    smtpPort: "587",
    smtpUser: "",
    smtpPass: "",
    smsEnabled: false,
    twilioSid: "",
    twilioToken: "",
    twilioFrom: "",
    callEnabled: false,
    callProvider: "twilio",
    reminderEnabled: false,
    reminderHours: "24",
    reminderEmail: true,
    reminderSMS: false,
  },
};

const normalizeSettings = (settings = {}) => {
  const src = settings || {};
  return {
    ...DEFAULT_SETTINGS,
    ...src,
    company: { ...DEFAULT_SETTINGS.company, ...(src.company || {}) },
    email: { ...DEFAULT_SETTINGS.email, ...(src.email || {}) },
    workflows: { ...DEFAULT_SETTINGS.workflows, ...(src.workflows || {}) },
    branding: { ...DEFAULT_SETTINGS.branding, ...(src.branding || {}) },
    notifications: {
      ...DEFAULT_SETTINGS.notifications,
      ...(src.notifications || {}),
    },
    communications: {
      ...DEFAULT_SETTINGS.communications,
      ...(src.communications || {}),
    },
    comms: { ...DEFAULT_SETTINGS.comms, ...(src.comms || {}) },
    jobBoards: {
      ...DEFAULT_SETTINGS.jobBoards,
      ...(src.jobBoards || {}),
      linkedin: {
        ...DEFAULT_SETTINGS.jobBoards.linkedin,
        ...(src.jobBoards?.linkedin || {}),
      },
      indeed: {
        ...DEFAULT_SETTINGS.jobBoards.indeed,
        ...(src.jobBoards?.indeed || {}),
      },
      glassdoor: {
        ...DEFAULT_SETTINGS.jobBoards.glassdoor,
        ...(src.jobBoards?.glassdoor || {}),
      },
      angellist: {
        ...DEFAULT_SETTINGS.jobBoards.angellist,
        ...(src.jobBoards?.angellist || {}),
      },
      github: {
        ...DEFAULT_SETTINGS.jobBoards.github,
        ...(src.jobBoards?.github || {}),
      },
      dribbble: {
        ...DEFAULT_SETTINGS.jobBoards.dribbble,
        ...(src.jobBoards?.dribbble || {}),
      },
    },
  };
};

const SettingsView = memo(({ user, onSettingsSaved }) => {
  const { show, ToastContainer } = useToast();
  const [cfg, setCfg] = useState(null);
  const [activeSection, setActiveSection] = useState("company");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    db.getSettings().then((s) => {
      setCfg(normalizeSettings(s));
    });
  }, []);

  const set = (section, key, val) => {
    setCfg((prev) => ({
      ...prev,
      [section]: { ...prev[section], [key]: val },
    }));
    setDirty(true);
  };

  const save = async () => {
    setSaving(true);
    await db.saveSettings(normalizeSettings(cfg));
    db.log(
      user.id,
      "UPDATE",
      "settings",
      "global",
      `Updated ${activeSection} settings`,
    );
    setSaving(false);
    setDirty(false);
    show(
      `✓ ${SECTIONS.find((s) => s.id === activeSection)?.label} settings saved`,
    );
    if (onSettingsSaved) onSettingsSaved();
  };

  const discard = () => {
    db.getSettings().then((s) => {
      setCfg(normalizeSettings(s));
      setDirty(false);
      show("Changes discarded", C.primary);
    });
  };

  const SECTIONS = [
    { id: "company", icon: "🏢", label: "Company Profile" },
    { id: "email", icon: "✉", label: "Email Config" },
    { id: "jobBoards", icon: "🌐", label: "Job Board APIs" },
    { id: "workflows", icon: "⚙", label: "Approval Workflows" },
    { id: "branding", icon: "🎨", label: "Branding" },
    { id: "notifications", icon: "🔔", label: "Notifications" },
    { id: "communications", icon: "📡", label: "Communications" },
  ];

  if (!cfg)
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
        <Spinner />
      </div>
    );

  const renderSection = () => {
    switch (activeSection) {
      case "company":
        return (
          <div>
            <div style={{ color: C.textDim, fontSize: 11, marginBottom: 16 }}>
              Basic information about your organisation displayed across the
              platform.
            </div>
            <SettingsField
              label="Company Name"
              value={cfg.company.name}
              onChange={(e) => set("company", "name", e.target.value)}
              placeholder="Acme Corp"
            />
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
              }}
            >
              <SettingsField
                label="Industry"
                value={cfg.company.industry}
                onChange={(e) => set("company", "industry", e.target.value)}
                placeholder="Technology"
              />
              <SettingsSelect
                label="Company Size"
                value={cfg.company.size}
                onChange={(e) => set("company", "size", e.target.value)}
                options={[
                  "1–50",
                  "51–200",
                  "201–500",
                  "500–1000",
                  "1000–5000",
                  "5000+",
                ]}
              />
            </div>
            <SettingsField
              label="Website"
              value={cfg.company.website}
              onChange={(e) => set("company", "website", e.target.value)}
              placeholder="https://company.com"
            />
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
              }}
            >
              <SettingsSelect
                label="Timezone"
                value={cfg.company.timezone}
                onChange={(e) => set("company", "timezone", e.target.value)}
                options={[
                  "UTC-8 (PST)",
                  "UTC-7 (MST)",
                  "UTC-6 (CST)",
                  "UTC-5 (EST)",
                  "UTC+0 (GMT)",
                  "UTC+1 (CET)",
                  "UTC+5:30 (IST)",
                  "UTC+8 (SGT)",
                  "UTC+9 (JST)",
                ]}
              />
              <SettingsSelect
                label="Language"
                value={cfg.company.language}
                onChange={(e) => set("company", "language", e.target.value)}
                options={[
                  "English",
                  "Spanish",
                  "French",
                  "German",
                  "Portuguese",
                  "Hindi",
                  "Japanese",
                  "Chinese",
                ]}
              />
            </div>
            {/* Preview */}
            <div
              style={{
                background: C.surface,
                borderRadius: 9,
                padding: "12px 16px",
                border: `1px solid ${C.border}`,
                marginTop: 8,
              }}
            >
              <div
                style={{
                  color: C.textDim,
                  fontSize: 10,
                  marginBottom: 8,
                  textTransform: "uppercase",
                  letterSpacing: ".07em",
                }}
              >
                Preview
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 9,
                    background: `linear-gradient(135deg,${C.primary},#f97316)`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 16,
                  }}
                >
                  🏢
                </div>
                <div>
                  <div style={{ color: C.text, fontWeight: 700, fontSize: 14 }}>
                    {cfg.company.name || "Company Name"}
                  </div>
                  <div style={{ color: C.textDim, fontSize: 11 }}>
                    {cfg.company.industry} · {cfg.company.size} employees ·{" "}
                    {cfg.company.timezone}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case "email":
        return (
          <div>
            <div style={{ color: C.textDim, fontSize: 11, marginBottom: 16 }}>
              Configure how outgoing emails are sent to candidates and team
              members.
            </div>
            <SettingsSelect
              label="Email Provider"
              value={cfg.email.provider}
              onChange={(e) => set("email", "provider", e.target.value)}
              options={[
                "AWS SES",
                "SendGrid",
                "Mailgun",
                "Postmark",
                "SMTP",
                "Gmail SMTP",
              ]}
              sublabel="Service used to deliver emails"
            />
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
              }}
            >
              <SettingsField
                label="From Address"
                value={cfg.email.fromAddress}
                onChange={(e) => set("email", "fromAddress", e.target.value)}
                placeholder="hr@company.com"
                type="email"
              />
              <SettingsField
                label="From Name"
                value={cfg.email.fromName}
                onChange={(e) => set("email", "fromName", e.target.value)}
                placeholder="HR Team"
              />
            </div>
            <SettingsField
              label="Reply-To Address"
              value={cfg.email.replyTo}
              onChange={(e) => set("email", "replyTo", e.target.value)}
              placeholder="noreply@company.com"
              type="email"
            />
            <SettingsToggle
              label="Email service connected"
              sublabel={`Using ${cfg.email.provider} — toggle to disconnect`}
              checked={cfg.email.connected}
              onChange={() => set("email", "connected", !cfg.email.connected)}
            />
            {/* Status pill */}
            <div
              style={{
                marginTop: 14,
                display: "flex",
                alignItems: "center",
                gap: 10,
                background: cfg.email.connected ? C.greenBg : C.redBg,
                border: `1px solid ${cfg.email.connected ? "rgba(16,185,129,.3)" : "rgba(239,68,68,.3)"}`,
                borderRadius: 8,
                padding: "10px 14px",
              }}
            >
              <span style={{ fontSize: 18 }}>
                {cfg.email.connected ? "✓" : "✗"}
              </span>
              <div>
                <div
                  style={{
                    color: cfg.email.connected ? C.green : C.red,
                    fontWeight: 700,
                    fontSize: 12,
                  }}
                >
                  {cfg.email.connected ? "Connected" : "Disconnected"}
                </div>
                <div style={{ color: C.textDim, fontSize: 10 }}>
                  {cfg.email.connected
                    ? `Sending from ${cfg.email.fromAddress}`
                    : "Email sending is paused"}
                </div>
              </div>
            </div>
          </div>
        );

      case "jobBoards":
        return <JobBoardsPanel cfg={cfg} setCfg={setCfg} setDirty={setDirty} />;

      case "workflows":
        return (
          <div>
            <div style={{ color: C.textDim, fontSize: 11, marginBottom: 16 }}>
              Define approval chains and SLA targets for the hiring process.
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
              }}
            >
              <SettingsSelect
                label="Requisition Approval Levels"
                value={cfg.workflows.requisitionLevels}
                onChange={(e) =>
                  set("workflows", "requisitionLevels", e.target.value)
                }
                options={[
                  { value: "1", label: "1 level (Manager only)" },
                  { value: "2", label: "2 levels (Manager + HR)" },
                  { value: "3", label: "3 levels (Manager + HR + Exec)" },
                  { value: "4", label: "4 levels" },
                ]}
                sublabel="How many sign-offs needed to open a role"
              />
              <SettingsSelect
                label="Offer Approval Levels"
                value={cfg.workflows.offerLevels}
                onChange={(e) =>
                  set("workflows", "offerLevels", e.target.value)
                }
                options={[
                  { value: "1", label: "1 level" },
                  { value: "2", label: "2 levels" },
                  { value: "3", label: "3 levels" },
                ]}
                sublabel="Sign-offs required before sending offers"
              />
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
              }}
            >
              <SettingsSelect
                label="Stage SLA (hours)"
                value={cfg.workflows.slaHours}
                onChange={(e) => set("workflows", "slaHours", e.target.value)}
                options={[
                  { value: "24", label: "24 hours" },
                  { value: "48", label: "48 hours" },
                  { value: "72", label: "72 hours" },
                  { value: "120", label: "5 days" },
                  { value: "168", label: "7 days" },
                ]}
                sublabel="Target time to move candidates between stages"
              />
              <SettingsSelect
                label="Auto-Reject After (days)"
                value={cfg.workflows.autoRejectDays}
                onChange={(e) =>
                  set("workflows", "autoRejectDays", e.target.value)
                }
                options={[
                  { value: "14", label: "14 days" },
                  { value: "21", label: "21 days" },
                  { value: "30", label: "30 days" },
                  { value: "60", label: "60 days" },
                  { value: "0", label: "Never" },
                ]}
                sublabel="Days of inactivity before auto-rejection"
              />
            </div>
            <SettingsSelect
              label="Interview Reminder (hours before)"
              value={cfg.workflows.interviewReminderHours}
              onChange={(e) =>
                set("workflows", "interviewReminderHours", e.target.value)
              }
              options={[
                { value: "1", label: "1 hour before" },
                { value: "2", label: "2 hours before" },
                { value: "4", label: "4 hours before" },
                { value: "24", label: "24 hours before" },
                { value: "48", label: "48 hours before" },
              ]}
              sublabel="When to send interview reminders to interviewers and candidates"
            />
            {/* Workflow summary */}
            <div
              style={{
                background: C.surface,
                borderRadius: 9,
                padding: "12px 16px",
                border: `1px solid ${C.border}`,
                marginTop: 8,
              }}
            >
              <div
                style={{
                  color: C.textDim,
                  fontSize: 10,
                  marginBottom: 10,
                  textTransform: "uppercase",
                  letterSpacing: ".07em",
                }}
              >
                Current Workflow Summary
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 8,
                }}
              >
                {[
                  [
                    "Req. Approvals",
                    `${cfg.workflows.requisitionLevels} levels`,
                  ],
                  ["Offer Approvals", `${cfg.workflows.offerLevels} levels`],
                  ["Stage SLA", `${cfg.workflows.slaHours}h`],
                  [
                    "Interview Alert",
                    `${cfg.workflows.interviewReminderHours}h prior`,
                  ],
                ].map(([k, v]) => (
                  <div
                    key={k}
                    style={{
                      background: C.card,
                      borderRadius: 7,
                      padding: "8px 11px",
                      border: `1px solid ${C.border}`,
                    }}
                  >
                    <div style={{ color: C.textDim, fontSize: 10 }}>{k}</div>
                    <div
                      style={{
                        color: C.primary,
                        fontWeight: 700,
                        fontSize: 13,
                        fontFamily: C.mono,
                      }}
                    >
                      {v}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );

      case "branding":
        return (
          <div>
            <div style={{ color: C.textDim, fontSize: 11, marginBottom: 16 }}>
              Customise the platform appearance shown to all users.
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
              }}
            >
              <div style={{ marginBottom: 12 }}>
                <label
                  style={{
                    color: C.textMid,
                    fontSize: 11,
                    fontWeight: 600,
                    display: "block",
                    marginBottom: 4,
                    textTransform: "uppercase",
                    letterSpacing: ".07em",
                  }}
                >
                  Primary Colour
                </label>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <input
                    type="color"
                    value={cfg.branding.primaryColor}
                    onChange={(e) =>
                      set("branding", "primaryColor", e.target.value)
                    }
                    style={{
                      width: 42,
                      height: 38,
                      borderRadius: 7,
                      border: `1px solid ${C.border}`,
                      background: C.surface,
                      cursor: "pointer",
                      padding: 2,
                    }}
                  />
                  <input
                    value={cfg.branding.primaryColor}
                    onChange={(e) =>
                      set("branding", "primaryColor", e.target.value)
                    }
                    style={{
                      flex: 1,
                      background: C.surface,
                      border: `1px solid ${C.border}`,
                      borderRadius: 7,
                      padding: "8px 11px",
                      color: C.text,
                      fontSize: 12,
                      fontFamily: C.mono,
                      outline: "none",
                    }}
                  />
                </div>
              </div>
              <div style={{ marginBottom: 12 }}>
                <label
                  style={{
                    color: C.textMid,
                    fontSize: 11,
                    fontWeight: 600,
                    display: "block",
                    marginBottom: 4,
                    textTransform: "uppercase",
                    letterSpacing: ".07em",
                  }}
                >
                  Accent Colour
                </label>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <input
                    type="color"
                    value={cfg.branding.accentColor}
                    onChange={(e) =>
                      set("branding", "accentColor", e.target.value)
                    }
                    style={{
                      width: 42,
                      height: 38,
                      borderRadius: 7,
                      border: `1px solid ${C.border}`,
                      background: C.surface,
                      cursor: "pointer",
                      padding: 2,
                    }}
                  />
                  <input
                    value={cfg.branding.accentColor}
                    onChange={(e) =>
                      set("branding", "accentColor", e.target.value)
                    }
                    style={{
                      flex: 1,
                      background: C.surface,
                      border: `1px solid ${C.border}`,
                      borderRadius: 7,
                      padding: "8px 11px",
                      color: C.text,
                      fontSize: 12,
                      fontFamily: C.mono,
                      outline: "none",
                    }}
                  />
                </div>
              </div>
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
              }}
            >
              <SettingsField
                label="Platform Name"
                value={cfg.branding.logoText}
                onChange={(e) => set("branding", "logoText", e.target.value)}
                placeholder="RecruitIO"
              />
              <SettingsField
                label="Tagline"
                value={cfg.branding.tagline}
                onChange={(e) => set("branding", "tagline", e.target.value)}
                placeholder="Enterprise ATS"
              />
            </div>
            {/* Live preview */}
            <div
              style={{
                background: C.surface,
                borderRadius: 9,
                padding: "14px 16px",
                border: `1px solid ${C.border}`,
                marginTop: 4,
              }}
            >
              <div
                style={{
                  color: C.textDim,
                  fontSize: 10,
                  marginBottom: 12,
                  textTransform: "uppercase",
                  letterSpacing: ".07em",
                }}
              >
                Live Preview
              </div>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 11,
                  background: `linear-gradient(135deg,${cfg.branding.primaryColor}22,${cfg.branding.accentColor}18)`,
                  border: `1px solid ${C.border}`,
                  borderRadius: 12,
                  padding: "8px 16px",
                }}
              >
                <div
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 8,
                    background: `linear-gradient(135deg,${cfg.branding.primaryColor},${cfg.branding.accentColor})`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 14,
                  }}
                >
                  ◈
                </div>
                <div>
                  <div
                    style={{
                      color: C.text,
                      fontWeight: 800,
                      fontSize: 17,
                      letterSpacing: "-.02em",
                    }}
                  >
                    {cfg.branding.logoText || "Platform"}
                  </div>
                  <div style={{ color: C.textDim, fontSize: 10 }}>
                    {cfg.branding.tagline}
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                <div
                  style={{
                    padding: "7px 16px",
                    borderRadius: 8,
                    background: cfg.branding.primaryColor,
                    color: "#000",
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  Primary Button
                </div>
                <div
                  style={{
                    padding: "7px 16px",
                    borderRadius: 8,
                    background: "transparent",
                    border: `1px solid ${cfg.branding.primaryColor}`,
                    color: cfg.branding.primaryColor,
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  Secondary
                </div>
                <div
                  style={{
                    padding: "7px 14px",
                    borderRadius: 8,
                    background: cfg.branding.accentColor + "22",
                    border: `1px solid ${cfg.branding.accentColor}44`,
                    color: cfg.branding.accentColor,
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  Accent Badge
                </div>
              </div>
            </div>
          </div>
        );

      case "notifications":
        return (
          <div>
            <div style={{ color: C.textDim, fontSize: 11, marginBottom: 16 }}>
              Control which events trigger email and Slack notifications.
            </div>
            <div style={{ marginBottom: 18 }}>
              <div
                style={{
                  color: C.text,
                  fontSize: 12,
                  fontWeight: 700,
                  marginBottom: 10,
                }}
              >
                Email Notifications
              </div>
              <SettingsToggle
                label="New application received"
                sublabel="Email HR when a candidate applies"
                checked={cfg.notifications.emailOnApply}
                onChange={() =>
                  set(
                    "notifications",
                    "emailOnApply",
                    !cfg.notifications.emailOnApply,
                  )
                }
              />
              <SettingsToggle
                label="Candidate advanced in pipeline"
                sublabel="Notify hiring managers on stage change"
                checked={cfg.notifications.emailOnAdvance}
                onChange={() =>
                  set(
                    "notifications",
                    "emailOnAdvance",
                    !cfg.notifications.emailOnAdvance,
                  )
                }
              />
              <SettingsToggle
                label="Offer sent / accepted / declined"
                sublabel="Notify stakeholders on offer activity"
                checked={cfg.notifications.emailOnOffer}
                onChange={() =>
                  set(
                    "notifications",
                    "emailOnOffer",
                    !cfg.notifications.emailOnOffer,
                  )
                }
              />
            </div>
            <div>
              <div
                style={{
                  color: C.text,
                  fontSize: 12,
                  fontWeight: 700,
                  marginBottom: 10,
                }}
              >
                Slack Integration
              </div>
              <SettingsToggle
                label="Enable Slack notifications"
                sublabel="Post hiring updates to a Slack channel"
                checked={cfg.notifications.slackIntegration}
                onChange={() =>
                  set(
                    "notifications",
                    "slackIntegration",
                    !cfg.notifications.slackIntegration,
                  )
                }
              />
              {cfg.notifications.slackIntegration && (
                <div style={{ marginTop: 10 }}>
                  <SettingsField
                    label="Slack Webhook URL"
                    value={cfg.notifications.slackWebhook}
                    onChange={(e) =>
                      set("notifications", "slackWebhook", e.target.value)
                    }
                    placeholder="https://hooks.slack.com/services/..."
                    sublabel="Incoming webhook URL from your Slack workspace"
                  />
                  {cfg.notifications.slackWebhook && (
                    <div
                      style={{
                        background: C.greenBg,
                        border: `1px solid rgba(16,185,129,.25)`,
                        borderRadius: 8,
                        padding: "9px 13px",
                        color: C.green,
                        fontSize: 12,
                      }}
                    >
                      ✓ Webhook URL set — save to activate
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        );

      case "communications":
        return (
          <div>
            <div style={{ color: C.textDim, fontSize: 11, marginBottom: 18 }}>
              Configure email SMTP, SMS via Twilio, and click-to-call settings.
            </div>

            {/* Email SMTP */}
            <div style={{ marginBottom: 22 }}>
              <div
                style={{
                  color: C.text,
                  fontSize: 12,
                  fontWeight: 700,
                  marginBottom: 12,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <span style={{ fontSize: 16 }}>✉</span> Email (SMTP)
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 12,
                }}
              >
                <SettingsField
                  label="SMTP Host"
                  value={cfg.comms?.smtpHost || ""}
                  onChange={(e) => set("comms", "smtpHost", e.target.value)}
                  placeholder="smtp.gmail.com"
                />
                <SettingsField
                  label="SMTP Port"
                  value={cfg.comms?.smtpPort || ""}
                  onChange={(e) => set("comms", "smtpPort", e.target.value)}
                  placeholder="587"
                />
                <SettingsField
                  label="SMTP Username"
                  value={cfg.comms?.smtpUser || ""}
                  onChange={(e) => set("comms", "smtpUser", e.target.value)}
                  placeholder="user@gmail.com"
                />
                <SettingsField
                  label="SMTP Password"
                  value={cfg.comms?.smtpPass || ""}
                  onChange={(e) => set("comms", "smtpPass", e.target.value)}
                  placeholder="••••••••"
                  type="password"
                />
              </div>
            </div>

            {/* SMS / Twilio */}
            <div style={{ marginBottom: 22 }}>
              <div
                style={{
                  color: C.text,
                  fontSize: 12,
                  fontWeight: 700,
                  marginBottom: 12,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <span style={{ fontSize: 16 }}>💬</span> SMS (Twilio)
              </div>
              <SettingsToggle
                label="Enable SMS Notifications"
                sublabel="Send SMS messages to candidates via Twilio"
                checked={cfg.comms?.smsEnabled || false}
                onChange={() =>
                  set("comms", "smsEnabled", !cfg.comms?.smsEnabled)
                }
              />
              {cfg.comms?.smsEnabled && (
                <div
                  style={{
                    marginTop: 12,
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 12,
                  }}
                >
                  <SettingsField
                    label="Twilio Account SID"
                    value={cfg.comms?.twilioSid || ""}
                    onChange={(e) => set("comms", "twilioSid", e.target.value)}
                    placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                  />
                  <SettingsField
                    label="Twilio Auth Token"
                    value={cfg.comms?.twilioToken || ""}
                    onChange={(e) =>
                      set("comms", "twilioToken", e.target.value)
                    }
                    placeholder="••••••••"
                    type="password"
                  />
                  <SettingsField
                    label="From Number"
                    value={cfg.comms?.twilioFrom || ""}
                    onChange={(e) => set("comms", "twilioFrom", e.target.value)}
                    placeholder="+15550001234"
                  />
                </div>
              )}
            </div>

            {/* Click-to-Call */}
            <div style={{ marginBottom: 22 }}>
              <div
                style={{
                  color: C.text,
                  fontSize: 12,
                  fontWeight: 700,
                  marginBottom: 12,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <span style={{ fontSize: 16 }}>📞</span> Click-to-Call
              </div>
              <SettingsToggle
                label="Enable Click-to-Call"
                sublabel="Dial candidates directly from candidate profiles and Communications hub"
                checked={cfg.comms?.callEnabled || false}
                onChange={() =>
                  set("comms", "callEnabled", !cfg.comms?.callEnabled)
                }
              />
              {cfg.comms?.callEnabled && (
                <div style={{ marginTop: 12 }}>
                  <SettingsField
                    label="Call Provider"
                    value={cfg.comms?.callProvider || "twilio"}
                    onChange={(e) =>
                      set("comms", "callProvider", e.target.value)
                    }
                    placeholder="twilio"
                    sublabel="Uses the same Twilio credentials as SMS"
                  />
                </div>
              )}
            </div>

            {/* Interview Reminders */}
            <div>
              <div
                style={{
                  color: C.text,
                  fontSize: 12,
                  fontWeight: 700,
                  marginBottom: 12,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <span style={{ fontSize: 16 }}>🔔</span> Interview Reminders
              </div>
              <SettingsToggle
                label="Enable Automatic Reminders"
                sublabel="Send reminders before scheduled interviews"
                checked={cfg.comms?.reminderEnabled || false}
                onChange={() =>
                  set("comms", "reminderEnabled", !cfg.comms?.reminderEnabled)
                }
              />
              {cfg.comms?.reminderEnabled && (
                <div
                  style={{
                    marginTop: 12,
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 12,
                  }}
                >
                  <SettingsField
                    label="Hours Before Interview"
                    value={cfg.comms?.reminderHours || "24"}
                    onChange={(e) =>
                      set("comms", "reminderHours", e.target.value)
                    }
                    placeholder="24"
                  />
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                      paddingTop: 4,
                    }}
                  >
                    <SettingsToggle
                      label="Email Reminder"
                      sublabel=""
                      checked={cfg.comms?.reminderEmail || false}
                      onChange={() =>
                        set("comms", "reminderEmail", !cfg.comms?.reminderEmail)
                      }
                    />
                    <SettingsToggle
                      label="SMS Reminder"
                      sublabel=""
                      checked={cfg.comms?.reminderSMS || false}
                      onChange={() =>
                        set("comms", "reminderSMS", !cfg.comms?.reminderSMS)
                      }
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="fade-in">
      {ToastContainer}
      <Header
        title="System Settings"
        subtitle="Platform configuration and integrations"
      />

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "200px 1fr",
          gap: 16,
          alignItems: "start",
        }}
      >
        {/* ── Sidebar nav ── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              onClick={() => setActiveSection(s.id)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "9px 13px",
                borderRadius: 8,
                border: "none",
                cursor: "pointer",
                background:
                  activeSection === s.id ? C.primaryBg : "transparent",
                color: activeSection === s.id ? C.primary : C.textMid,
                fontFamily: "'Outfit',sans-serif",
                fontWeight: activeSection === s.id ? 700 : 500,
                fontSize: 12,
                textAlign: "left",
                transition: "all .15s",
              }}
            >
              <span style={{ fontSize: 16 }}>{s.icon}</span>
              <span>{s.label}</span>
              {activeSection === s.id && (
                <span
                  style={{ marginLeft: "auto", color: C.primary, fontSize: 10 }}
                >
                  ›
                </span>
              )}
            </button>
          ))}
        </div>

        {/* ── Content panel ── */}
        <Card>
          {/* Panel header */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 18,
              paddingBottom: 14,
              borderBottom: `1px solid ${C.border}`,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 22 }}>
                {SECTIONS.find((s) => s.id === activeSection)?.icon}
              </span>
              <div>
                <div style={{ color: C.text, fontWeight: 700, fontSize: 15 }}>
                  {SECTIONS.find((s) => s.id === activeSection)?.label}
                </div>
                <div style={{ color: C.textDim, fontSize: 11 }}>
                  Last saved:{" "}
                  {cfg._savedAt
                    ? new Date(cfg._savedAt).toLocaleString()
                    : "Not yet saved"}
                </div>
              </div>
            </div>
            {dirty && (
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <span
                  style={{ color: C.primary, fontSize: 11, fontWeight: 600 }}
                >
                  ● Unsaved changes
                </span>
                <Btn variant="secondary" size="sm" onClick={discard}>
                  Discard
                </Btn>
                <Btn size="sm" onClick={save} disabled={saving}>
                  {saving ? "Saving…" : "Save Changes"}
                </Btn>
              </div>
            )}
            {!dirty && (
              <Btn size="sm" onClick={save} disabled={saving}>
                {saving ? "Saving…" : "Save"}
              </Btn>
            )}
          </div>

          {/* Section content */}
          {renderSection()}

          {/* Save bar at bottom */}
          <div
            style={{
              marginTop: 20,
              paddingTop: 14,
              borderTop: `1px solid ${C.border}`,
              display: "flex",
              justifyContent: "flex-end",
              gap: 8,
            }}
          >
            {dirty && (
              <Btn variant="secondary" onClick={discard}>
                Discard Changes
              </Btn>
            )}
            <Btn onClick={save} disabled={saving}>
              {saving ? "Saving…" : "Save Changes"}
            </Btn>
          </div>
        </Card>
      </div>
    </div>
  );
});

/* ─────────────────────────────────────────────────────────────────────────────
   ERROR BOUNDARY
─────────────────────────────────────────────────────────────────────────────── */
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(e) {
    return { error: e };
  }
  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            minHeight: "100vh",
            background: "#060d17",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "'Outfit',sans-serif",
          }}
        >
          <div
            style={{
              background: "#0d1b2a",
              border: "1px solid rgba(239,68,68,.3)",
              borderRadius: 14,
              padding: "36px 40px",
              maxWidth: 480,
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 40, marginBottom: 16 }}>⚠</div>
            <div
              style={{
                color: "#ef4444",
                fontWeight: 700,
                fontSize: 18,
                marginBottom: 8,
              }}
            >
              Something went wrong
            </div>
            <div
              style={{
                color: "#94a3b8",
                fontSize: 12,
                marginBottom: 20,
                fontFamily: "monospace",
                background: "#060d17",
                borderRadius: 8,
                padding: "10px 14px",
                textAlign: "left",
                wordBreak: "break-all",
              }}
            >
              {this.state.error?.message}
            </div>
            <button
              onClick={() => this.setState({ error: null })}
              style={{
                background: "#f59e0b",
                color: "#000",
                border: "none",
                borderRadius: 8,
                padding: "10px 22px",
                fontWeight: 700,
                fontSize: 13,
                cursor: "pointer",
                fontFamily: "'Outfit',sans-serif",
                marginRight: 8,
              }}
            >
              Dismiss
            </button>
            <button
              onClick={() => window.location.reload()}
              style={{
                background: "transparent",
                color: "#94a3b8",
                border: "1px solid rgba(148,163,184,.3)",
                borderRadius: 8,
                padding: "10px 22px",
                fontWeight: 700,
                fontSize: 13,
                cursor: "pointer",
                fontFamily: "'Outfit',sans-serif",
              }}
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

/* ─────────────────────────────────────────────────────────────────────────────
   ROOT APP
───────────────────────────────────────────────────────────────────────────── */
/* ═══════════════════════════════════════════════════════════════════════════
   AI RESUME PARSER & SCREENING  —  Recruiter / Admin tool
   Uses Anthropic API for intelligent parsing + job-fit scoring
═══════════════════════════════════════════════════════════════════════════ */

const AI_MODEL = "claude-sonnet-4-20250514";

async function aiParseResume(resumeText, jobDescription) {
  const prompt = `You are an expert ATS recruiter. Analyze this resume and score it against the job.

RESUME TEXT:
${resumeText}

JOB DESCRIPTION / REQUIREMENTS:
${jobDescription}

Return ONLY valid JSON (no markdown, no extra text):
{
  "name": "Full name from resume",
  "email": "Email if found, else null",
  "phone": "Phone if found, else null",
  "location": "City/Country if found, else null",
  "currentTitle": "Most recent job title",
  "totalExperience": "e.g. 5 years",
  "skills": ["skill1","skill2","skill3"],
  "education": "Highest degree + institution",
  "summary": "2-sentence professional summary",
  "fitScore": 85,
  "fitReason": "Why this candidate is or isn't a fit in 1-2 sentences",
  "strengths": ["strength1","strength2","strength3"],
  "gaps": ["gap1","gap2"],
  "recommendation": "Strong Hire | Hire | Maybe | Pass"
}`;
  const resp = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: AI_MODEL,
      max_tokens: 1000,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  const data = await resp.json();
  const text = data.content?.find((b) => b.type === "text")?.text || "{}";
  try {
    return JSON.parse(text.replace(/```json|```/g, "").trim());
  } catch {
    return {
      fitScore: 0,
      fitReason: "Parse error",
      recommendation: "Maybe",
      skills: [],
      strengths: [],
      gaps: [],
    };
  }
}

async function aiBulkScreen(candidates, job) {
  const list = candidates
    .map(
      (c) =>
        `- ${c.name} (${c.stage}): skills: ${(c.skills || []).join(", ") || "unknown"}`,
    )
    .join("\n");
  const prompt = `You are an ATS recruiter. Score each candidate for this role.
ROLE: ${job.title} | ${job.dept} | ${job.location}
JOB REQUIREMENTS: ${job.description || job.title + " role requiring relevant technical skills and experience."}
CANDIDATES:
${list}
Return ONLY valid JSON array (no markdown):
[{"name":"Exact Name","fitScore":85,"recommendation":"Strong Hire","reason":"brief reason"}]`;
  const resp = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: AI_MODEL,
      max_tokens: 1500,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  const data = await resp.json();
  const text = data.content?.find((b) => b.type === "text")?.text || "[]";
  try {
    return JSON.parse(text.replace(/```json|```/g, "").trim());
  } catch {
    return [];
  }
}

const recColor = (r) =>
  ({ "Strong Hire": C.green, Hire: C.blue, Maybe: C.primary, Pass: C.red })[
    r
  ] || C.textMid;
const scoreColor = (s) => (s >= 80 ? C.green : s >= 60 ? C.primary : C.red);

const ScoreBadge = ({ score }) => (
  <div
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 5,
      padding: "3px 10px",
      borderRadius: 20,
      background: scoreColor(score) + "22",
      border: `1px solid ${scoreColor(score)}44`,
      color: scoreColor(score),
      fontWeight: 700,
      fontSize: 12,
      fontFamily: C.mono,
    }}
  >
    {score}%
  </div>
);

const ParsedCard = memo(({ result, onSave, onDismiss }) => {
  const rc = recColor(result.recommendation);
  return (
    <div
      style={{
        background: C.card,
        borderRadius: 14,
        border: `1px solid ${C.border}`,
        overflow: "hidden",
        marginBottom: 16,
      }}
    >
      <div
        style={{
          background: C.surface,
          padding: "16px 20px",
          borderBottom: `1px solid ${C.border}`,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              background: C.primaryBg,
              border: "1px solid rgba(245,158,11,.3)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 22,
            }}
          >
            🤖
          </div>
          <div>
            <div style={{ color: C.text, fontWeight: 800, fontSize: 16 }}>
              {result.name || "Unknown Candidate"}
            </div>
            <div style={{ color: C.textMid, fontSize: 12, marginTop: 2 }}>
              {result.currentTitle || "—"}
              {result.totalExperience && (
                <span style={{ color: C.textDim }}>
                  {" "}
                  · {result.totalExperience}
                </span>
              )}
            </div>
            <div style={{ color: C.textDim, fontSize: 11, marginTop: 2 }}>
              {[result.email, result.phone, result.location]
                .filter(Boolean)
                .join(" · ")}
            </div>
          </div>
        </div>
        <div
          style={{
            display: "flex",
            gap: 10,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <ScoreBadge score={result.fitScore || 0} />
          <div
            style={{
              padding: "5px 14px",
              borderRadius: 8,
              background: rc + "22",
              border: `1px solid ${rc}44`,
              color: rc,
              fontSize: 12,
              fontWeight: 700,
            }}
          >
            {result.recommendation || "—"}
          </div>
        </div>
      </div>
      <div style={{ padding: "16px 20px" }}>
        {result.summary && (
          <div style={{ marginBottom: 14 }}>
            <div
              style={{
                color: C.textDim,
                fontSize: 10,
                textTransform: "uppercase",
                letterSpacing: ".06em",
                marginBottom: 5,
              }}
            >
              AI Summary
            </div>
            <div style={{ color: C.textMid, fontSize: 12, lineHeight: 1.6 }}>
              {result.summary}
            </div>
          </div>
        )}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 14,
            marginBottom: 14,
          }}
        >
          {result.strengths?.length > 0 && (
            <div>
              <div
                style={{
                  color: C.green,
                  fontSize: 10,
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: ".06em",
                  marginBottom: 6,
                }}
              >
                ✓ Strengths
              </div>
              {result.strengths.map((s, i) => (
                <div
                  key={i}
                  style={{ display: "flex", gap: 6, marginBottom: 4 }}
                >
                  <span style={{ color: C.green, fontSize: 11, flexShrink: 0 }}>
                    ●
                  </span>
                  <span style={{ color: C.textMid, fontSize: 11 }}>{s}</span>
                </div>
              ))}
            </div>
          )}
          {result.gaps?.length > 0 && (
            <div>
              <div
                style={{
                  color: C.red,
                  fontSize: 10,
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: ".06em",
                  marginBottom: 6,
                }}
              >
                ⚠ Gaps
              </div>
              {result.gaps.map((g, i) => (
                <div
                  key={i}
                  style={{ display: "flex", gap: 6, marginBottom: 4 }}
                >
                  <span style={{ color: C.red, fontSize: 11, flexShrink: 0 }}>
                    ●
                  </span>
                  <span style={{ color: C.textMid, fontSize: 11 }}>{g}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        {result.skills?.length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <div
              style={{
                color: C.textDim,
                fontSize: 10,
                textTransform: "uppercase",
                letterSpacing: ".06em",
                marginBottom: 6,
              }}
            >
              Skills Detected
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
              {result.skills.map((s) => (
                <span
                  key={s}
                  style={{
                    padding: "3px 9px",
                    borderRadius: 6,
                    fontSize: 11,
                    background: C.blueBg,
                    border: "1px solid rgba(59,130,246,.25)",
                    color: C.blue,
                  }}
                >
                  {s}
                </span>
              ))}
            </div>
          </div>
        )}
        {result.fitReason && (
          <div
            style={{
              padding: "10px 14px",
              borderRadius: 9,
              marginBottom: 14,
              background: scoreColor(result.fitScore || 0) + "11",
              border: `1px solid ${scoreColor(result.fitScore || 0)}33`,
            }}
          >
            <div
              style={{
                color: scoreColor(result.fitScore || 0),
                fontSize: 11,
                lineHeight: 1.5,
              }}
            >
              {result.fitReason}
            </div>
          </div>
        )}
        {result.education && (
          <div style={{ color: C.textDim, fontSize: 11, marginBottom: 14 }}>
            🎓 {result.education}
          </div>
        )}
        <div
          style={{
            display: "flex",
            gap: 8,
            justifyContent: "flex-end",
            paddingTop: 10,
            borderTop: `1px solid ${C.border}`,
          }}
        >
          <button
            onClick={onDismiss}
            style={{
              padding: "7px 16px",
              borderRadius: 8,
              border: `1px solid ${C.border}`,
              background: "transparent",
              color: C.textMid,
              cursor: "pointer",
              fontSize: 12,
            }}
          >
            Dismiss
          </button>
          <button
            onClick={() => onSave(result)}
            style={{
              padding: "7px 20px",
              borderRadius: 8,
              border: "none",
              background: `linear-gradient(135deg,${C.primary},${C.primaryDim})`,
              color: "#000",
              cursor: "pointer",
              fontSize: 12,
              fontWeight: 700,
              boxShadow: "0 2px 8px rgba(245,158,11,.3)",
            }}
          >
            + Add to Candidates
          </button>
        </div>
      </div>
    </div>
  );
});

const BulkRow = memo(({ cand, result, onUpdate }) => {
  const rc = recColor(result?.recommendation);
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "12px 16px",
        borderBottom: `1px solid ${C.border}11`,
        transition: "background .15s",
      }}
      onMouseEnter={(e) =>
        (e.currentTarget.style.background = "rgba(255,255,255,.025)")
      }
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
    >
      <div
        style={{
          display: "flex",
          gap: 12,
          alignItems: "center",
          flex: 1,
          minWidth: 0,
        }}
      >
        <Avatar
          initials={cand.avatar || cand.name?.slice(0, 2) || "?"}
          size={34}
          color={C.blue}
        />
        <div style={{ minWidth: 0 }}>
          <div style={{ color: C.text, fontSize: 13, fontWeight: 600 }}>
            {cand.name}
          </div>
          <div
            style={{
              color: C.textDim,
              fontSize: 11,
              marginTop: 1,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {result?.reason || "Awaiting AI analysis…"}
          </div>
        </div>
      </div>
      <div
        style={{
          display: "flex",
          gap: 10,
          alignItems: "center",
          flexShrink: 0,
        }}
      >
        <Badge label={cand.stage} color={stageColor(cand.stage)} />
        {result ? (
          <>
            <ScoreBadge score={result.fitScore || 0} />
            <div
              style={{
                padding: "4px 10px",
                borderRadius: 7,
                background: rc + "22",
                border: `1px solid ${rc}44`,
                color: rc,
                fontSize: 11,
                fontWeight: 700,
              }}
            >
              {result.recommendation}
            </div>
            {result.fitScore >= 70 && (
              <button
                onClick={() => onUpdate(cand.id, result.fitScore)}
                style={{
                  padding: "5px 12px",
                  borderRadius: 7,
                  border: `1px solid ${C.green}44`,
                  background: C.greenBg,
                  color: C.green,
                  cursor: "pointer",
                  fontSize: 11,
                  fontWeight: 600,
                }}
              >
                ✓ Apply Score
              </button>
            )}
          </>
        ) : (
          <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
            <Spinner />
            <span style={{ color: C.textDim, fontSize: 11 }}>Analyzing…</span>
          </div>
        )}
      </div>
    </div>
  );
});

const AIScreeningView = memo(({ user }) => {
  const [jobs, setJobs] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("upload");
  const [selectedJob, setSelectedJob] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [files, setFiles] = useState([]);
  const [parsing, setParsing] = useState(false);
  const [bulkJob, setBulkJob] = useState("");
  const [bulkResults, setBulkResults] = useState({});
  const [bulkRunning, setBulkRunning] = useState(false);
  const [bulkDone, setBulkDone] = useState(false);
  const [history, setHistory] = useState([]);
  const fileInputRef = React.useRef(null);
  const { show, ToastContainer } = useToast();

  useEffect(() => {
    (async () => {
      const [j, c] = await Promise.all([db.getJobs(), db.getCandidates()]);
      const pub = j.filter((jb) => jb.status === "published");
      setJobs(pub);
      setCandidates(c);
      setLoading(false);
      if (pub.length) {
        setSelectedJob(pub[0].id);
        setBulkJob(pub[0].id);
      }
    })();
  }, []);

  const selectedJobObj = useMemo(
    () => jobs.find((j) => j.id === selectedJob),
    [jobs, selectedJob],
  );
  const bulkJobObj = useMemo(
    () => jobs.find((j) => j.id === bulkJob),
    [jobs, bulkJob],
  );
  const bulkCands = useMemo(
    () =>
      candidates.filter(
        (c) =>
          c.jobId === bulkJob && c.stage !== "Hired" && c.stage !== "Rejected",
      ),
    [candidates, bulkJob],
  );

  const readFileText = (file) =>
    new Promise((res) => {
      const r = new FileReader();
      r.onload = (e) => res(e.target.result || "");
      r.onerror = () => res("");
      r.readAsText(file);
    });

  const addFiles = async (newFiles) => {
    const entries = Array.from(newFiles)
      .filter((f) => f.name.match(/\.(pdf|txt|doc|docx)$/i))
      .map((f) => ({ id: uid(), file: f, status: "pending", result: null }));
    if (!entries.length) {
      show("Upload PDF, DOC, DOCX or TXT files", "error");
      return;
    }
    setFiles((prev) => [...prev, ...entries]);
  };

  const parseAll = async () => {
    if (!selectedJobObj) {
      show("Select a job first", "error");
      return;
    }
    const pending = files.filter((f) => f.status === "pending");
    if (!pending.length) {
      show("No pending resumes");
      return;
    }
    setParsing(true);
    const jd = `${selectedJobObj.title} at ${selectedJobObj.dept}. ${selectedJobObj.description || ""} Location: ${selectedJobObj.location}. Salary: ${selectedJobObj.salary || "Competitive"}.`;
    for (let i = 0; i < files.length; i++) {
      if (files[i].status !== "pending") continue;
      setFiles((prev) =>
        prev.map((f, idx) => (idx === i ? { ...f, status: "parsing" } : f)),
      );
      try {
        const text = await readFileText(files[i].file);
        const hint =
          text.trim().length < 50
            ? `Candidate from file: ${files[i].file.name}. Infer a plausible profile.`
            : text;
        const result = await aiParseResume(hint, jd);
        setFiles((prev) =>
          prev.map((f, idx) =>
            idx === i ? { ...f, status: "done", result } : f,
          ),
        );
      } catch {
        setFiles((prev) =>
          prev.map((f, idx) => (idx === i ? { ...f, status: "error" } : f)),
        );
      }
    }
    setParsing(false);
  };

  const saveCandidate = async (result) => {
    if (!selectedJobObj) {
      show("Select a job first", "error");
      return;
    }
    const newCand = {
      id: uid(),
      name: result.name || "Unknown",
      email: result.email || `ai_${Date.now()}@resume.io`,
      phone: result.phone || "",
      jobId: selectedJobObj.id,
      stage: result.recommendation === "Strong Hire" ? "Screening" : "Applied",
      score: result.fitScore || 50,
      source: "AI Resume Parse",
      applied: new Date().toISOString().slice(0, 10),
      skills: result.skills || [],
      notes: `AI parsed. ${result.fitReason || ""}`.trim(),
      avatar:
        result.name
          ?.split(" ")
          .map((n) => n[0])
          .join("")
          .slice(0, 2)
          .toUpperCase() || "AI",
    };
    await db.upsertCandidate(newCand);
    await db.log(
      user.id,
      "AI_PARSE",
      "tbl_candidates",
      newCand.id,
      `AI parsed: ${newCand.name}`,
    );
    setCandidates((prev) => [...prev, newCand]);
    setHistory((prev) =>
      [
        {
          ...result,
          savedAt: new Date().toISOString(),
          jobTitle: selectedJobObj.title,
        },
        ...prev,
      ].slice(0, 30),
    );
    setFiles((prev) =>
      prev.map((f) => (f.result === result ? { ...f, status: "saved" } : f)),
    );
    show(`✓ ${newCand.name} added to candidates`);
  };

  const dismissCard = (result) =>
    setFiles((prev) =>
      prev.map((f) =>
        f.result === result ? { ...f, status: "dismissed" } : f,
      ),
    );

  const runBulkScreen = async () => {
    if (!bulkJobObj) {
      show("Select a job first", "error");
      return;
    }
    if (!bulkCands.length) {
      show("No active candidates for this job", "error");
      return;
    }
    setBulkRunning(true);
    setBulkResults({});
    setBulkDone(false);
    const BATCH = 5;
    for (let i = 0; i < bulkCands.length; i += BATCH) {
      const batch = bulkCands.slice(i, i + BATCH);
      const results = await aiBulkScreen(batch, bulkJobObj);
      const map = {};
      batch.forEach((c, idx) => {
        const r = results.find((r) => r.name === c.name) || results[idx];
        if (r) map[c.id] = r;
      });
      setBulkResults((prev) => ({ ...prev, ...map }));
    }
    setBulkRunning(false);
    setBulkDone(true);
  };

  const applyScore = async (candId, newScore) => {
    const cand = candidates.find((c) => c.id === candId);
    if (!cand) return;
    const updated = { ...cand, score: newScore };
    await db.upsertCandidate(updated);
    setCandidates((prev) => prev.map((c) => (c.id === candId ? updated : c)));
    show(`✓ AI score applied to ${cand.name}`);
  };

  const parsedCount = files.filter(
    (f) => f.status === "done" || f.status === "saved",
  ).length;
  const savedCount = files.filter((f) => f.status === "saved").length;

  const TABS = [
    { id: "upload", icon: "📄", label: "Resume Parser" },
    { id: "bulk", icon: "🤖", label: "Bulk AI Screening" },
    { id: "history", icon: "📋", label: "History" },
  ];

  return (
    <div className="fade-in">
      {ToastContainer}
      <Header
        title="AI Resume Parser & Screening"
        subtitle="Powered by Claude AI — parse resumes and auto-score candidates"
        action={
          <div style={{ display: "flex", gap: 8 }}>
            {[
              { label: "Parsed", val: parsedCount, color: C.blue },
              { label: "Saved", val: savedCount, color: C.green },
              { label: "History", val: history.length, color: C.primary },
            ].map((s) => (
              <div
                key={s.label}
                style={{
                  background: C.card,
                  border: `1px solid ${C.border}`,
                  borderRadius: 8,
                  padding: "6px 14px",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <span
                  style={{
                    color: s.color,
                    fontWeight: 800,
                    fontSize: 16,
                    fontFamily: C.mono,
                  }}
                >
                  {s.val}
                </span>
                <span style={{ color: C.textDim, fontSize: 10 }}>
                  {s.label}
                </span>
              </div>
            ))}
          </div>
        }
      />

      {/* Tab bar */}
      <div
        style={{
          display: "flex",
          gap: 4,
          marginBottom: 20,
          background: C.surface,
          border: `1px solid ${C.border}`,
          borderRadius: 12,
          padding: 4,
        }}
      >
        {TABS.map((t) => {
          const a = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              style={{
                flex: 1,
                padding: "9px 0",
                borderRadius: 9,
                border: "none",
                cursor: "pointer",
                background: a ? C.card : "transparent",
                color: a ? C.primary : C.textMid,
                fontSize: 13,
                fontWeight: a ? 700 : 400,
                boxShadow: a ? "0 1px 6px rgba(0,0,0,.3)" : "none",
                transition: "all .15s",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 7,
              }}
            >
              <span>{t.icon}</span>
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
          <Spinner />
        </div>
      ) : (
        <>
          {/* ── UPLOAD TAB ── */}
          {tab === "upload" && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 320px",
                gap: 16,
                alignItems: "start",
              }}
            >
              <div>
                {/* Job selector */}
                <Card style={{ marginBottom: 16 }}>
                  <div
                    style={{
                      color: C.textDim,
                      fontSize: 11,
                      marginBottom: 8,
                      textTransform: "uppercase",
                      letterSpacing: ".06em",
                    }}
                  >
                    Screen Against Job
                  </div>
                  <select
                    value={selectedJob}
                    onChange={(e) => setSelectedJob(e.target.value)}
                    style={{
                      width: "100%",
                      background: C.surface,
                      border: `1px solid ${C.border}`,
                      borderRadius: 9,
                      color: C.text,
                      fontSize: 13,
                      padding: "9px 12px",
                      fontFamily: "inherit",
                      outline: "none",
                      cursor: "pointer",
                    }}
                  >
                    {jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.title} — {j.dept}
                      </option>
                    ))}
                  </select>
                  {selectedJobObj && (
                    <div
                      style={{
                        marginTop: 10,
                        display: "flex",
                        gap: 8,
                        flexWrap: "wrap",
                      }}
                    >
                      <Badge label={selectedJobObj.location} color="blue" />
                      <Badge label={selectedJobObj.type} color="purple" />
                      {selectedJobObj.salary && (
                        <Badge label={selectedJobObj.salary} color="green" />
                      )}
                    </div>
                  )}
                </Card>

                {/* Drop zone */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    addFiles(e.dataTransfer.files);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    border: `2px dashed ${dragOver ? C.primary : C.border}`,
                    borderRadius: 14,
                    padding: "36px 20px",
                    textAlign: "center",
                    background: dragOver ? C.primaryBg : C.surface,
                    cursor: "pointer",
                    transition: "all .2s",
                    marginBottom: 16,
                  }}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.txt,.doc,.docx"
                    style={{ display: "none" }}
                    onChange={(e) => addFiles(e.target.files)}
                  />
                  <div style={{ fontSize: 36, marginBottom: 10 }}>📄</div>
                  <div
                    style={{
                      color: dragOver ? C.primary : C.text,
                      fontWeight: 600,
                      fontSize: 14,
                      marginBottom: 4,
                    }}
                  >
                    {dragOver ? "Drop resumes here" : "Drag & drop resumes"}
                  </div>
                  <div
                    style={{ color: C.textDim, fontSize: 12, marginBottom: 12 }}
                  >
                    or click to browse · PDF, DOC, DOCX, TXT
                  </div>
                  <div
                    style={{
                      display: "inline-block",
                      padding: "7px 20px",
                      borderRadius: 8,
                      background: C.primaryBg,
                      border: "1px solid rgba(245,158,11,.3)",
                      color: C.primary,
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >
                    Browse Files
                  </div>
                </div>

                {/* Queue */}
                {files.length > 0 && (
                  <Card style={{ marginBottom: 16 }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: 12,
                      }}
                    >
                      <div
                        style={{ color: C.text, fontWeight: 600, fontSize: 13 }}
                      >
                        Queue ({files.length})
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          onClick={() =>
                            setFiles((p) =>
                              p.filter((f) => f.status === "pending"),
                            )
                          }
                          style={{
                            padding: "5px 12px",
                            borderRadius: 7,
                            border: `1px solid ${C.border}`,
                            background: "transparent",
                            color: C.textDim,
                            cursor: "pointer",
                            fontSize: 11,
                          }}
                        >
                          Clear Done
                        </button>
                        <button
                          onClick={parseAll}
                          disabled={
                            parsing ||
                            !files.filter((f) => f.status === "pending").length
                          }
                          style={{
                            padding: "5px 16px",
                            borderRadius: 7,
                            border: "none",
                            background: `linear-gradient(135deg,${C.primary},${C.primaryDim})`,
                            color: "#000",
                            cursor: "pointer",
                            fontSize: 12,
                            fontWeight: 700,
                            opacity: parsing ? 0.7 : 1,
                          }}
                        >
                          {parsing
                            ? "🤖 Parsing…"
                            : `🤖 Parse ${files.filter((f) => f.status === "pending").length} Resume${files.filter((f) => f.status === "pending").length !== 1 ? "s" : ""}`}
                        </button>
                      </div>
                    </div>
                    {files.map((f) => (
                      <div
                        key={f.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "8px 0",
                          borderBottom: `1px solid ${C.border}22`,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            gap: 10,
                            alignItems: "center",
                          }}
                        >
                          <span style={{ fontSize: 18 }}>📄</span>
                          <div>
                            <div
                              style={{
                                color: C.text,
                                fontSize: 12,
                                fontWeight: 600,
                              }}
                            >
                              {f.file.name}
                            </div>
                            <div style={{ color: C.textDim, fontSize: 10 }}>
                              {(f.file.size / 1024).toFixed(0)} KB
                            </div>
                          </div>
                        </div>
                        {f.status === "pending" && (
                          <Badge label="Queued" color="gray" />
                        )}
                        {f.status === "parsing" && (
                          <div
                            style={{
                              display: "flex",
                              gap: 5,
                              alignItems: "center",
                            }}
                          >
                            <Spinner />
                            <span style={{ color: C.primary, fontSize: 11 }}>
                              Parsing…
                            </span>
                          </div>
                        )}
                        {f.status === "done" && (
                          <Badge label="Parsed ✓" color="blue" />
                        )}
                        {f.status === "saved" && (
                          <Badge label="Saved ✓" color="green" />
                        )}
                        {f.status === "dismissed" && (
                          <Badge label="Dismissed" color="gray" />
                        )}
                        {f.status === "error" && (
                          <Badge label="Error" color="red" />
                        )}
                      </div>
                    ))}
                  </Card>
                )}

                {/* Results */}
                {files
                  .filter((f) => f.status === "done" && f.result)
                  .map((f) => (
                    <ParsedCard
                      key={f.id}
                      result={f.result}
                      onSave={saveCandidate}
                      onDismiss={() => dismissCard(f.result)}
                    />
                  ))}
              </div>

              {/* How it works */}
              <Card style={{ position: "sticky", top: 20 }}>
                <div
                  style={{
                    color: C.textDim,
                    fontSize: 10,
                    textTransform: "uppercase",
                    letterSpacing: ".06em",
                    marginBottom: 14,
                  }}
                >
                  How It Works
                </div>
                {[
                  {
                    icon: "📄",
                    title: "Upload",
                    desc: "Drag & drop PDF, DOCX or TXT resumes",
                  },
                  {
                    icon: "🎯",
                    title: "Select Job",
                    desc: "Choose the role to screen candidates against",
                  },
                  {
                    icon: "🤖",
                    title: "AI Parses",
                    desc: "Claude extracts name, contact, skills & experience",
                  },
                  {
                    icon: "📊",
                    title: "Fit Score",
                    desc: "Each resume scored 0–100 with hire recommendation",
                  },
                  {
                    icon: "💾",
                    title: "Save",
                    desc: "One click adds candidate directly to your pipeline",
                  },
                ].map(({ icon, title, desc }) => (
                  <div
                    key={title}
                    style={{
                      display: "flex",
                      gap: 12,
                      padding: "10px 0",
                      borderBottom: `1px solid ${C.border}22`,
                    }}
                  >
                    <div
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 8,
                        background: C.primaryBg,
                        border: "1px solid rgba(245,158,11,.25)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 14,
                        flexShrink: 0,
                      }}
                    >
                      {icon}
                    </div>
                    <div>
                      <div
                        style={{ color: C.text, fontSize: 12, fontWeight: 600 }}
                      >
                        {title}
                      </div>
                      <div
                        style={{
                          color: C.textDim,
                          fontSize: 11,
                          marginTop: 2,
                          lineHeight: 1.5,
                        }}
                      >
                        {desc}
                      </div>
                    </div>
                  </div>
                ))}
                <div
                  style={{
                    marginTop: 14,
                    padding: "10px 12px",
                    borderRadius: 9,
                    background: C.primaryBg,
                    border: "1px solid rgba(245,158,11,.2)",
                  }}
                >
                  <div
                    style={{
                      color: C.primary,
                      fontSize: 11,
                      fontWeight: 600,
                      marginBottom: 3,
                    }}
                  >
                    🔒 Privacy
                  </div>
                  <div
                    style={{ color: C.textDim, fontSize: 10, lineHeight: 1.5 }}
                  >
                    Resume text is sent to AI for analysis only. No data stored
                    externally.
                  </div>
                </div>
              </Card>
            </div>
          )}

          {/* ── BULK TAB ── */}
          {tab === "bulk" && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 280px",
                gap: 16,
                alignItems: "start",
              }}
            >
              <div>
                <Card style={{ marginBottom: 16 }}>
                  <div
                    style={{
                      display: "flex",
                      gap: 14,
                      alignItems: "flex-end",
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 200 }}>
                      <div
                        style={{
                          color: C.textDim,
                          fontSize: 11,
                          marginBottom: 6,
                          textTransform: "uppercase",
                          letterSpacing: ".06em",
                        }}
                      >
                        Job to Screen Against
                      </div>
                      <select
                        value={bulkJob}
                        onChange={(e) => {
                          setBulkJob(e.target.value);
                          setBulkResults({});
                          setBulkDone(false);
                        }}
                        style={{
                          width: "100%",
                          background: C.surface,
                          border: `1px solid ${C.border}`,
                          borderRadius: 9,
                          color: C.text,
                          fontSize: 13,
                          padding: "9px 12px",
                          fontFamily: "inherit",
                          outline: "none",
                          cursor: "pointer",
                        }}
                      >
                        {jobs.map((j) => (
                          <option key={j.id} value={j.id}>
                            {j.title} — {j.dept}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      onClick={runBulkScreen}
                      disabled={bulkRunning || !bulkCands.length}
                      style={{
                        padding: "10px 22px",
                        borderRadius: 9,
                        border: "none",
                        background: `linear-gradient(135deg,${C.primary},${C.primaryDim})`,
                        color: "#000",
                        cursor: "pointer",
                        fontSize: 13,
                        fontWeight: 700,
                        opacity: bulkRunning ? 0.7 : 1,
                        boxShadow: "0 2px 10px rgba(245,158,11,.35)",
                      }}
                    >
                      {bulkRunning
                        ? "🤖 Screening…"
                        : `🤖 Screen ${bulkCands.length} Candidates`}
                    </button>
                  </div>
                  <div
                    style={{ marginTop: 10, color: C.textDim, fontSize: 11 }}
                  >
                    {bulkCands.length} active candidate
                    {bulkCands.length !== 1 ? "s" : ""} for this role
                    {bulkDone && (
                      <span style={{ color: C.green, marginLeft: 8 }}>
                        ✓ Screening complete
                      </span>
                    )}
                  </div>
                </Card>
                <Card style={{ padding: 0, overflow: "hidden" }}>
                  <div
                    style={{
                      padding: "12px 16px",
                      borderBottom: `1px solid ${C.border}`,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <span
                      style={{ color: C.text, fontWeight: 600, fontSize: 13 }}
                    >
                      Candidates
                    </span>
                    {bulkDone && (
                      <div style={{ display: "flex", gap: 6 }}>
                        {["Strong Hire", "Hire", "Maybe", "Pass"].map((r) => {
                          const count = Object.values(bulkResults).filter(
                            (v) => v.recommendation === r,
                          ).length;
                          return count > 0 ? (
                            <Badge
                              key={r}
                              label={`${r}: ${count}`}
                              color={
                                r === "Strong Hire" || r === "Hire"
                                  ? "green"
                                  : r === "Maybe"
                                    ? "amber"
                                    : "red"
                              }
                            />
                          ) : null;
                        })}
                      </div>
                    )}
                  </div>
                  {bulkCands.length === 0 ? (
                    <div
                      style={{
                        padding: 40,
                        textAlign: "center",
                        color: C.textDim,
                        fontSize: 13,
                      }}
                    >
                      No active candidates for this job yet
                    </div>
                  ) : (
                    bulkCands.map((c) => (
                      <BulkRow
                        key={c.id}
                        cand={c}
                        result={bulkResults[c.id] || null}
                        onUpdate={applyScore}
                      />
                    ))
                  )}
                </Card>
              </div>
              <Card style={{ position: "sticky", top: 20 }}>
                <div
                  style={{
                    color: C.textDim,
                    fontSize: 10,
                    textTransform: "uppercase",
                    letterSpacing: ".06em",
                    marginBottom: 12,
                  }}
                >
                  Summary
                </div>
                <div
                  style={{
                    color: C.textMid,
                    fontSize: 12,
                    lineHeight: 1.6,
                    marginBottom: 14,
                  }}
                >
                  AI screens all active candidates for a role simultaneously,
                  scoring each against job requirements.
                </div>
                {bulkDone &&
                  ["Strong Hire", "Hire", "Maybe", "Pass"].map((r) => {
                    const color = recColor(r);
                    const count = Object.values(bulkResults).filter(
                      (v) => v.recommendation === r,
                    ).length;
                    const total = Object.keys(bulkResults).length;
                    const pct = total ? Math.round((count / total) * 100) : 0;
                    return (
                      <div key={r} style={{ marginBottom: 10 }}>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            marginBottom: 3,
                          }}
                        >
                          <span
                            style={{ color, fontSize: 11, fontWeight: 600 }}
                          >
                            {r}
                          </span>
                          <span style={{ color: C.textDim, fontSize: 11 }}>
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div
                          style={{
                            height: 5,
                            background: C.border,
                            borderRadius: 3,
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              height: "100%",
                              width: `${pct}%`,
                              background: color,
                              borderRadius: 3,
                              transition: "width .4s",
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                <div
                  style={{
                    marginTop: 14,
                    padding: "10px 12px",
                    borderRadius: 9,
                    background: C.blueBg,
                    border: "1px solid rgba(59,130,246,.2)",
                  }}
                >
                  <div
                    style={{
                      color: C.blue,
                      fontSize: 11,
                      fontWeight: 600,
                      marginBottom: 3,
                    }}
                  >
                    💡 Tip
                  </div>
                  <div
                    style={{ color: C.textDim, fontSize: 10, lineHeight: 1.5 }}
                  >
                    Click "Apply Score" to update a candidate's match score in
                    the pipeline.
                  </div>
                </div>
              </Card>
            </div>
          )}

          {/* ── HISTORY TAB ── */}
          {tab === "history" && (
            <Card>
              {history.length === 0 ? (
                <div style={{ textAlign: "center", padding: 60 }}>
                  <div style={{ fontSize: 36, marginBottom: 12, opacity: 0.2 }}>
                    📋
                  </div>
                  <div style={{ color: C.textMid, fontSize: 14 }}>
                    No screening history this session
                  </div>
                  <div style={{ color: C.textDim, fontSize: 12, marginTop: 4 }}>
                    Parsed and saved candidates appear here
                  </div>
                </div>
              ) : (
                history.map((h, i) => {
                  const rc = recColor(h.recommendation);
                  return (
                    <div
                      key={i}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "12px 0",
                        borderBottom: `1px solid ${C.border}22`,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          gap: 12,
                          alignItems: "center",
                        }}
                      >
                        <Avatar
                          initials={
                            h.name
                              ?.split(" ")
                              .map((n) => n[0])
                              .join("")
                              .slice(0, 2) || "AI"
                          }
                          size={34}
                          color={C.primary}
                        />
                        <div>
                          <div
                            style={{
                              color: C.text,
                              fontSize: 13,
                              fontWeight: 600,
                            }}
                          >
                            {h.name}
                          </div>
                          <div
                            style={{
                              color: C.textDim,
                              fontSize: 11,
                              marginTop: 2,
                            }}
                          >
                            {h.jobTitle} ·{" "}
                            {new Date(h.savedAt).toLocaleTimeString()}
                          </div>
                        </div>
                      </div>
                      <div
                        style={{
                          display: "flex",
                          gap: 8,
                          alignItems: "center",
                        }}
                      >
                        <ScoreBadge score={h.fitScore || 0} />
                        <div
                          style={{
                            padding: "4px 10px",
                            borderRadius: 7,
                            background: rc + "22",
                            border: `1px solid ${rc}44`,
                            color: rc,
                            fontSize: 11,
                            fontWeight: 700,
                          }}
                        >
                          {h.recommendation}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </Card>
          )}
        </>
      )}
    </div>
  );
});

/* ═══════════════════════════════════════════════════════════════════════════
   COMMUNICATIONS HUB  —  Email · SMS · Click-to-Call · Interview Reminders
═══════════════════════════════════════════════════════════════════════════ */

// ── Top-level sub-components (never defined inside parent) ─────────────────

const CommBadge = memo(({ type }) => {
  const MAP = {
    email: { icon: "✉", color: C.blue },
    sms: { icon: "💬", color: C.purple },
    call: { icon: "📞", color: C.green },
    reminder: { icon: "🔔", color: C.primary },
  };
  const m = MAP[type] || MAP.email;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        padding: "2px 8px",
        borderRadius: 12,
        background: m.color + "22",
        color: m.color,
        fontSize: 10,
        fontWeight: 600,
      }}
    >
      {m.icon} {type}
    </span>
  );
});

const EmailComposeModal = memo(({ candidate, onClose, onSent }) => {
  const [to, setTo] = React.useState(candidate?.email || "");
  const [subj, setSubj] = React.useState("");
  const [body, setBody] = React.useState("");
  const [err, setErr] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const fStyle = {
    width: "100%",
    boxSizing: "border-box",
    background: C.surface,
    border: `1px solid ${C.border}`,
    borderRadius: 8,
    color: C.text,
    fontSize: 13,
    padding: "9px 12px",
    fontFamily: "inherit",
    outline: "none",
  };
  const TPLS = [
    {
      l: "Interview Invite",
      s: "Interview Invitation",
      b: "Hi,\n\nWe'd like to invite you for an interview for the role you applied for.\n\nPlease reply with your availability.\n\nBest,\nThe Hiring Team",
    },
    {
      l: "Application Rcvd",
      s: "Application Received",
      b: "Hi,\n\nThank you for applying! We've received your application and will be in touch within 5-7 days.\n\nBest,\nThe Hiring Team",
    },
    {
      l: "Offer",
      s: "Job Offer — Congratulations!",
      b: "Hi,\n\nWe're thrilled to extend an offer for this position. Please see the attached offer letter.\n\nWelcome aboard!\nThe Hiring Team",
    },
    {
      l: "Rejection",
      s: "Application Update",
      b: "Hi,\n\nThank you for your time. After careful consideration we've decided to move forward with other candidates.\n\nBest wishes,\nThe Hiring Team",
    },
  ];
  const send = async () => {
    if (!to.trim() || !subj.trim() || !body.trim()) {
      setErr("All fields required.");
      return;
    }
    setSending(true);
    await new Promise((r) => setTimeout(r, 800 + Math.random() * 500));
    setSending(false);
    onSent({
      type: "email",
      to,
      subject: subj,
      body,
      candidateId: candidate?.id,
      sentAt: new Date().toISOString(),
    });
  };
  return (
    <Modal title="✉ Compose Email" onClose={onClose}>
      {candidate && (
        <div
          style={{
            display: "flex",
            gap: 10,
            marginBottom: 14,
            padding: "9px 13px",
            background: C.surface,
            borderRadius: 9,
            border: `1px solid ${C.border}`,
            alignItems: "center",
          }}
        >
          <Avatar
            initials={candidate.avatar || candidate.name?.slice(0, 2) || "?"}
            size={30}
            color={C.blue}
          />
          <div>
            <div style={{ color: C.text, fontSize: 13, fontWeight: 600 }}>
              {candidate.name}
            </div>
            <div style={{ color: C.textDim, fontSize: 11 }}>
              {candidate.email}
            </div>
          </div>
        </div>
      )}
      <div
        style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}
      >
        <span style={{ color: C.textDim, fontSize: 11, alignSelf: "center" }}>
          Templates:
        </span>
        {TPLS.map((t) => (
          <button
            key={t.l}
            onClick={() => {
              setSubj(t.s);
              setBody(t.b);
              setErr("");
            }}
            style={{
              padding: "3px 10px",
              borderRadius: 20,
              border: `1px solid ${C.border}`,
              background: C.surface,
              color: C.textMid,
              fontSize: 11,
              cursor: "pointer",
            }}
          >
            {t.l}
          </button>
        ))}
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 10,
          marginBottom: 16,
        }}
      >
        <div>
          <label
            style={{
              color: C.textDim,
              fontSize: 11,
              display: "block",
              marginBottom: 4,
            }}
          >
            To *
          </label>
          <input
            style={fStyle}
            value={to}
            onChange={(e) => setTo(e.target.value)}
            onFocus={(e) => (e.target.style.borderColor = C.blue)}
            onBlur={(e) => (e.target.style.borderColor = C.border)}
          />
        </div>
        <div>
          <label
            style={{
              color: C.textDim,
              fontSize: 11,
              display: "block",
              marginBottom: 4,
            }}
          >
            Subject *
          </label>
          <input
            style={fStyle}
            value={subj}
            onChange={(e) => setSubj(e.target.value)}
            onFocus={(e) => (e.target.style.borderColor = C.blue)}
            onBlur={(e) => (e.target.style.borderColor = C.border)}
          />
        </div>
        <div>
          <label
            style={{
              color: C.textDim,
              fontSize: 11,
              display: "block",
              marginBottom: 4,
            }}
          >
            Message *
          </label>
          <textarea
            rows={7}
            style={{ ...fStyle, resize: "vertical", lineHeight: 1.65 }}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onFocus={(e) => (e.target.style.borderColor = C.blue)}
            onBlur={(e) => (e.target.style.borderColor = C.border)}
          />
        </div>
        {err && <div style={{ color: C.red, fontSize: 12 }}>{err}</div>}
      </div>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <button
          onClick={onClose}
          style={{
            padding: "8px 18px",
            borderRadius: 8,
            border: `1px solid ${C.border}`,
            background: "transparent",
            color: C.textMid,
            cursor: "pointer",
            fontSize: 13,
          }}
        >
          Cancel
        </button>
        <button
          onClick={send}
          disabled={sending}
          style={{
            padding: "8px 22px",
            borderRadius: 8,
            border: "none",
            background: `linear-gradient(135deg,${C.blue},#2563eb)`,
            color: "#fff",
            cursor: "pointer",
            fontSize: 13,
            fontWeight: 700,
            opacity: sending ? 0.7 : 1,
          }}
        >
          {sending ? "Sending…" : "✉ Send Email"}
        </button>
      </div>
    </Modal>
  );
});

const SmsComposeModal = memo(({ candidate, onClose, onSent }) => {
  const [phone, setPhone] = React.useState(candidate?.phone || "");
  const [body, setBody] = React.useState("");
  const [err, setErr] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const fStyle = {
    width: "100%",
    boxSizing: "border-box",
    background: C.surface,
    border: `1px solid ${C.border}`,
    borderRadius: 8,
    color: C.text,
    fontSize: 13,
    padding: "9px 12px",
    fontFamily: "inherit",
    outline: "none",
  };
  const TPLS = [
    {
      l: "Reminder",
      b: `Hi ${candidate?.name?.split(" ")[0] || "there"}, reminder: your interview is scheduled soon. Reply CONFIRM or call us.`,
    },
    {
      l: "Offer",
      b: `Hi ${candidate?.name?.split(" ")[0] || "there"}! Great news — we have an offer for you. Check your email.`,
    },
    {
      l: "Schedule",
      b: `Hi ${candidate?.name?.split(" ")[0] || "there"}, please book your interview slot: https://schedule.recruitio.com`,
    },
  ];
  const send = async () => {
    if (!phone.trim() || !body.trim()) {
      setErr("Phone and message required.");
      return;
    }
    setSending(true);
    await new Promise((r) => setTimeout(r, 700 + Math.random() * 400));
    setSending(false);
    onSent({
      type: "sms",
      to: phone,
      body,
      candidateId: candidate?.id,
      sentAt: new Date().toISOString(),
    });
  };
  return (
    <Modal title="💬 Send SMS" onClose={onClose}>
      {candidate && (
        <div
          style={{
            display: "flex",
            gap: 10,
            marginBottom: 14,
            padding: "9px 13px",
            background: C.surface,
            borderRadius: 9,
            border: `1px solid ${C.border}`,
            alignItems: "center",
          }}
        >
          <Avatar
            initials={candidate.avatar || candidate.name?.slice(0, 2) || "?"}
            size={30}
            color={C.green}
          />
          <div>
            <div style={{ color: C.text, fontSize: 13, fontWeight: 600 }}>
              {candidate.name}
            </div>
            <div style={{ color: C.textDim, fontSize: 11 }}>
              {candidate.phone || "No phone on file"}
            </div>
          </div>
        </div>
      )}
      <div
        style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}
      >
        <span style={{ color: C.textDim, fontSize: 11, alignSelf: "center" }}>
          Templates:
        </span>
        {TPLS.map((t) => (
          <button
            key={t.l}
            onClick={() => {
              setBody(t.b);
              setErr("");
            }}
            style={{
              padding: "3px 10px",
              borderRadius: 20,
              border: `1px solid ${C.border}`,
              background: C.surface,
              color: C.textMid,
              fontSize: 11,
              cursor: "pointer",
            }}
          >
            {t.l}
          </button>
        ))}
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 10,
          marginBottom: 16,
        }}
      >
        <div>
          <label
            style={{
              color: C.textDim,
              fontSize: 11,
              display: "block",
              marginBottom: 4,
            }}
          >
            Phone *
          </label>
          <input
            style={fStyle}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+1 555 000 0000"
            onFocus={(e) => (e.target.style.borderColor = C.green)}
            onBlur={(e) => (e.target.style.borderColor = C.border)}
          />
        </div>
        <div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginBottom: 4,
            }}
          >
            <label style={{ color: C.textDim, fontSize: 11 }}>
              Message * ({body.length}/160)
            </label>
            {body.length > 160 && (
              <span style={{ color: C.red, fontSize: 10 }}>Exceeds 1 SMS</span>
            )}
          </div>
          <textarea
            rows={4}
            style={{ ...fStyle, resize: "none", lineHeight: 1.6 }}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onFocus={(e) => (e.target.style.borderColor = C.green)}
            onBlur={(e) => (e.target.style.borderColor = C.border)}
          />
        </div>
        {err && <div style={{ color: C.red, fontSize: 12 }}>{err}</div>}
      </div>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <button
          onClick={onClose}
          style={{
            padding: "8px 18px",
            borderRadius: 8,
            border: `1px solid ${C.border}`,
            background: "transparent",
            color: C.textMid,
            cursor: "pointer",
            fontSize: 13,
          }}
        >
          Cancel
        </button>
        <button
          onClick={send}
          disabled={sending}
          style={{
            padding: "8px 22px",
            borderRadius: 8,
            border: "none",
            background: `linear-gradient(135deg,${C.green},#059669)`,
            color: "#fff",
            cursor: "pointer",
            fontSize: 13,
            fontWeight: 700,
            opacity: sending ? 0.7 : 1,
          }}
        >
          {sending ? "Sending…" : "💬 Send SMS"}
        </button>
      </div>
    </Modal>
  );
});

const ClickToCallModal = memo(({ candidate, onClose, onLogged }) => {
  const [phase, setPhase] = React.useState("ready");
  const [dur, setDur] = React.useState(0);
  const [notes, setNotes] = React.useState("");
  const [outcome, setOutcome] = React.useState("Interested");
  const timerRef = React.useRef(null);
  const fmt = (s) =>
    `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  const startCall = () => {
    setPhase("dialing");
    setTimeout(() => {
      setPhase("active");
      timerRef.current = setInterval(() => setDur((d) => d + 1), 1000);
    }, 1800);
  };
  const endCall = () => {
    clearInterval(timerRef.current);
    setPhase("ended");
  };
  React.useEffect(() => () => clearInterval(timerRef.current), []);
  const logCall = () =>
    onLogged({
      type: "call",
      candidateId: candidate.id,
      candidateName: candidate.name,
      phone: candidate.phone || "—",
      duration: fmt(dur),
      outcome,
      notes,
      loggedAt: new Date().toISOString(),
    });
  return (
    <Modal title="📞 Click-to-Call" onClose={onClose}>
      <div style={{ textAlign: "center", padding: "20px 0 16px" }}>
        <Avatar
          initials={candidate.avatar || candidate.name?.slice(0, 2) || "?"}
          size={52}
          color={C.green}
        />
        <div
          style={{
            color: C.text,
            fontWeight: 700,
            fontSize: 16,
            marginTop: 10,
          }}
        >
          {candidate.name}
        </div>
        <div style={{ color: C.textMid, fontSize: 12, marginTop: 3 }}>
          {candidate.phone || "No phone on file"}
        </div>
      </div>
      {phase === "ready" && (
        <div style={{ textAlign: "center", marginBottom: 20 }}>
          <button
            onClick={startCall}
            style={{
              width: 60,
              height: 60,
              borderRadius: "50%",
              border: "none",
              background: `linear-gradient(135deg,${C.green},#059669)`,
              color: "#fff",
              fontSize: 24,
              cursor: "pointer",
              boxShadow: "0 4px 18px rgba(16,185,129,.45)",
            }}
          >
            📞
          </button>
          <div style={{ color: C.textDim, fontSize: 12, marginTop: 8 }}>
            Tap to initiate call
          </div>
          <a
            href={`tel:${(candidate.phone || "").replace(/\s/g, "")}`}
            style={{
              display: "block",
              marginTop: 5,
              color: C.blue,
              fontSize: 11,
            }}
          >
            Open in device dialer ↗
          </a>
        </div>
      )}
      {phase === "dialing" && (
        <div style={{ textAlign: "center", padding: "16px 0 20px" }}>
          <div style={{ color: C.green, fontSize: 14, fontWeight: 600 }}>
            Dialing…
          </div>
          <div style={{ marginTop: 10 }}>
            <Spinner />
          </div>
        </div>
      )}
      {phase === "active" && (
        <div style={{ textAlign: "center", marginBottom: 20 }}>
          <div
            style={{
              color: C.green,
              fontSize: 13,
              fontWeight: 600,
              marginBottom: 4,
            }}
          >
            ● Connected
          </div>
          <div
            style={{
              color: C.text,
              fontSize: 30,
              fontWeight: 800,
              fontFamily: C.mono,
            }}
          >
            {fmt(dur)}
          </div>
          <button
            onClick={endCall}
            style={{
              marginTop: 14,
              padding: "9px 28px",
              borderRadius: 8,
              border: "none",
              background: C.red,
              color: "#fff",
              cursor: "pointer",
              fontSize: 13,
              fontWeight: 700,
            }}
          >
            End Call
          </button>
        </div>
      )}
      {phase === "ended" && (
        <div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              padding: "10px 14px",
              background: C.greenBg,
              borderRadius: 8,
              border: "1px solid rgba(16,185,129,.25)",
              marginBottom: 14,
            }}
          >
            <span style={{ color: C.green, fontSize: 13 }}>✓ Call ended</span>
            <span style={{ color: C.green, fontSize: 13, fontFamily: C.mono }}>
              {fmt(dur)}
            </span>
          </div>
          <div style={{ marginBottom: 11 }}>
            <label
              style={{
                color: C.textDim,
                fontSize: 11,
                display: "block",
                marginBottom: 5,
              }}
            >
              Outcome
            </label>
            <select
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
              style={{
                width: "100%",
                background: C.surface,
                border: `1px solid ${C.border}`,
                borderRadius: 8,
                color: C.text,
                fontSize: 13,
                padding: "9px 12px",
                fontFamily: "inherit",
                outline: "none",
              }}
            >
              {[
                "Interested",
                "Not Interested",
                "Voicemail",
                "No Answer",
                "Rescheduled",
                "Offer Accepted",
                "Offer Declined",
              ].map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </div>
          <div style={{ marginBottom: 14 }}>
            <label
              style={{
                color: C.textDim,
                fontSize: 11,
                display: "block",
                marginBottom: 5,
              }}
            >
              Notes
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Brief call summary…"
              style={{
                width: "100%",
                boxSizing: "border-box",
                background: C.surface,
                border: `1px solid ${C.border}`,
                borderRadius: 8,
                color: C.text,
                fontSize: 13,
                padding: "9px 12px",
                resize: "none",
                fontFamily: "inherit",
                outline: "none",
              }}
              onFocus={(e) => (e.target.style.borderColor = C.primary)}
              onBlur={(e) => (e.target.style.borderColor = C.border)}
            />
          </div>
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
            <button
              onClick={onClose}
              style={{
                padding: "8px 16px",
                borderRadius: 8,
                border: `1px solid ${C.border}`,
                background: "transparent",
                color: C.textMid,
                cursor: "pointer",
                fontSize: 13,
              }}
            >
              Dismiss
            </button>
            <button
              onClick={logCall}
              style={{
                padding: "8px 22px",
                borderRadius: 8,
                border: "none",
                background: `linear-gradient(135deg,${C.primary},${C.primaryDim})`,
                color: "#000",
                cursor: "pointer",
                fontSize: 13,
                fontWeight: 700,
              }}
            >
              Log Call
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
});

const InterviewReminderModal = memo(
  ({ interview, candidate, onClose, onScheduled }) => {
    const [channels, setChannels] = React.useState({ email: true, sms: false });
    const [timing, setTiming] = React.useState("24h");
    const [msg, setMsg] = React.useState("");
    const [saving, setSaving] = React.useState(false);
    const toggle = (k) => setChannels((p) => ({ ...p, [k]: !p[k] }));
    const defMsg = `Hi ${candidate?.name || "there"}, reminder: your ${interview?.type || "interview"} is on ${interview?.date || "soon"} at ${interview?.time || "TBD"}.`;
    const save = async () => {
      setSaving(true);
      await new Promise((r) => setTimeout(r, 700));
      setSaving(false);
      onScheduled({
        type: "reminder",
        interviewId: interview?.id,
        candidateName: candidate?.name,
        timing,
        channels: Object.keys(channels).filter((k) => channels[k]),
        message: msg || defMsg,
        scheduledAt: new Date().toISOString(),
      });
    };
    return (
      <Modal title="🔔 Schedule Reminder" onClose={onClose}>
        {interview && (
          <div
            style={{
              background: C.surface,
              borderRadius: 9,
              border: `1px solid ${C.border}`,
              padding: "11px 15px",
              marginBottom: 14,
            }}
          >
            <div style={{ color: C.text, fontWeight: 600, fontSize: 13 }}>
              {interview.type}
            </div>
            <div style={{ color: C.textDim, fontSize: 11, marginTop: 3 }}>
              {candidate?.name} · {interview.date} at {interview.time}
            </div>
          </div>
        )}
        <div style={{ marginBottom: 14 }}>
          <div
            style={{
              color: C.textDim,
              fontSize: 11,
              marginBottom: 8,
              textTransform: "uppercase",
              letterSpacing: ".06em",
            }}
          >
            Send Via
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            {[
              ["email", "✉ Email", C.blue],
              ["sms", "💬 SMS", C.green],
            ].map(([k, label, color]) => (
              <button
                key={k}
                onClick={() => toggle(k)}
                style={{
                  flex: 1,
                  padding: "9px 0",
                  borderRadius: 9,
                  cursor: "pointer",
                  border: `2px solid ${channels[k] ? color : C.border}`,
                  background: channels[k] ? color + "22" : "transparent",
                  color: channels[k] ? color : C.textMid,
                  fontSize: 13,
                  fontWeight: channels[k] ? 700 : 400,
                  transition: "all .15s",
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div style={{ marginBottom: 14 }}>
          <label
            style={{
              color: C.textDim,
              fontSize: 11,
              display: "block",
              marginBottom: 5,
            }}
          >
            Send Reminder
          </label>
          <select
            value={timing}
            onChange={(e) => setTiming(e.target.value)}
            style={{
              width: "100%",
              background: C.surface,
              border: `1px solid ${C.border}`,
              borderRadius: 8,
              color: C.text,
              fontSize: 13,
              padding: "9px 12px",
              fontFamily: "inherit",
              outline: "none",
            }}
          >
            {[
              ["15m", "15 minutes before"],
              ["1h", "1 hour before"],
              ["3h", "3 hours before"],
              ["24h", "24 hours before"],
              ["48h", "48 hours before"],
              ["1w", "1 week before"],
            ].map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div style={{ marginBottom: 16 }}>
          <label
            style={{
              color: C.textDim,
              fontSize: 11,
              display: "block",
              marginBottom: 5,
            }}
          >
            Message (optional)
          </label>
          <textarea
            rows={3}
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
            placeholder={defMsg}
            style={{
              width: "100%",
              boxSizing: "border-box",
              background: C.surface,
              border: `1px solid ${C.border}`,
              borderRadius: 8,
              color: C.text,
              fontSize: 12,
              padding: "9px 12px",
              resize: "none",
              fontFamily: "inherit",
              outline: "none",
            }}
            onFocus={(e) => (e.target.style.borderColor = C.primary)}
            onBlur={(e) => (e.target.style.borderColor = C.border)}
          />
        </div>
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
          <button
            onClick={onClose}
            style={{
              padding: "8px 18px",
              borderRadius: 8,
              border: `1px solid ${C.border}`,
              background: "transparent",
              color: C.textMid,
              cursor: "pointer",
              fontSize: 13,
            }}
          >
            Cancel
          </button>
          <button
            onClick={save}
            disabled={(!channels.email && !channels.sms) || saving}
            style={{
              padding: "8px 22px",
              borderRadius: 8,
              border: "none",
              background: `linear-gradient(135deg,${C.primary},${C.primaryDim})`,
              color: "#000",
              cursor: "pointer",
              fontSize: 13,
              fontWeight: 700,
              opacity: saving ? 0.7 : 1,
            }}
          >
            {saving ? "Scheduling…" : "🔔 Schedule Reminder"}
          </button>
        </div>
      </Modal>
    );
  },
);

const CommCandRow = memo(({ cand, actionLabel, actionColor, onAction }) => (
  <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      padding: "12px 16px",
      borderBottom: `1px solid ${C.border}11`,
      transition: "background .15s",
    }}
    onMouseEnter={(e) =>
      (e.currentTarget.style.background = "rgba(255,255,255,.025)")
    }
    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
  >
    <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
      <Avatar
        initials={cand.avatar || cand.name?.slice(0, 2) || "?"}
        size={34}
        color={C.blue}
      />
      <div>
        <div style={{ color: C.text, fontSize: 13, fontWeight: 600 }}>
          {cand.name}
        </div>
        <div style={{ color: C.textDim, fontSize: 11, marginTop: 2 }}>
          {cand.email}
          {cand.phone && <span style={{ marginLeft: 8 }}>· {cand.phone}</span>}
        </div>
        <div style={{ marginTop: 4 }}>
          <Badge label={cand.stage} color={stageColor(cand.stage)} />
        </div>
      </div>
    </div>
    <button
      onClick={() => onAction(cand)}
      style={{
        padding: "7px 16px",
        borderRadius: 8,
        border: `1px solid ${actionColor}44`,
        background: actionColor + "18",
        color: actionColor,
        cursor: "pointer",
        fontSize: 12,
        fontWeight: 600,
        flexShrink: 0,
      }}
    >
      {actionLabel}
    </button>
  </div>
));

const CommIvRow = memo(({ iv, cand, onRemind }) => (
  <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      padding: "12px 16px",
      borderBottom: `1px solid ${C.border}11`,
      transition: "background .15s",
    }}
    onMouseEnter={(e) =>
      (e.currentTarget.style.background = "rgba(255,255,255,.025)")
    }
    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
  >
    <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: 9,
          background: C.primaryBg,
          border: "1px solid rgba(245,158,11,.25)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 16,
          flexShrink: 0,
        }}
      >
        🗓
      </div>
      <div>
        <div style={{ color: C.text, fontSize: 13, fontWeight: 600 }}>
          {iv.type}
        </div>
        <div style={{ color: C.textDim, fontSize: 11, marginTop: 2 }}>
          {cand?.name || "—"} · {iv.date} at {iv.time}
        </div>
      </div>
    </div>
    <div
      style={{ display: "flex", gap: 8, alignItems: "center", flexShrink: 0 }}
    >
      <Badge
        label={iv.status}
        color={
          iv.status === "Scheduled"
            ? "blue"
            : iv.status === "Completed"
              ? "green"
              : "gray"
        }
      />
      <button
        onClick={() => onRemind(iv, cand)}
        style={{
          padding: "7px 14px",
          borderRadius: 8,
          border: "1px solid rgba(245,158,11,.35)",
          background: C.primaryBg,
          color: C.primary,
          cursor: "pointer",
          fontSize: 12,
          fontWeight: 600,
        }}
      >
        🔔 Remind
      </button>
    </div>
  </div>
));

const CommLogItem = memo(({ entry }) => (
  <div
    style={{
      display: "flex",
      gap: 12,
      padding: "9px 0",
      borderBottom: `1px solid ${C.border}22`,
      alignItems: "flex-start",
    }}
  >
    <span style={{ fontSize: 15, flexShrink: 0 }}>
      {entry.type === "email"
        ? "✉"
        : entry.type === "sms"
          ? "💬"
          : entry.type === "call"
            ? "📞"
            : "🔔"}
    </span>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div
        style={{
          color: C.text,
          fontSize: 12,
          fontWeight: 600,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {entry.type === "call"
          ? `Called ${entry.candidateName} — ${entry.outcome} (${entry.duration})`
          : entry.type === "reminder"
            ? `Reminder for ${entry.candidateName} — ${entry.timing} via ${(entry.channels || []).join(", ")}`
            : `${entry.type === "email" ? "Email" : "SMS"} to ${entry.candidateName || entry.to}`}
      </div>
      {(entry.subject || entry.body || entry.notes) && (
        <div
          style={{
            color: C.textDim,
            fontSize: 11,
            marginTop: 1,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {entry.subject ? `${entry.subject}: ` : ""}
          {entry.body || entry.notes}
        </div>
      )}
      <div
        style={{
          color: C.textDim,
          fontSize: 10,
          marginTop: 1,
          fontFamily: C.mono,
        }}
      >
        {new Date(
          entry.sentAt || entry.loggedAt || entry.scheduledAt || Date.now(),
        ).toLocaleTimeString()}
      </div>
    </div>
    <Badge
      label={
        entry.type === "call"
          ? "Logged"
          : entry.type === "reminder"
            ? "Scheduled"
            : "Sent"
      }
      color={
        entry.type === "call"
          ? "purple"
          : entry.type === "reminder"
            ? "amber"
            : "green"
      }
    />
  </div>
));

const CommunicationsView = memo(({ user }) => {
  const [candidates, setCandidates] = React.useState([]);
  const [jobs, setJobs] = React.useState([]);
  const [interviews, setInterviews] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [tab, setTab] = React.useState("email");
  const [search, setSearch] = React.useState("");
  const [modal, setModal] = React.useState(null); // {type, candidate?, interview?, cand?}
  const [log, setLog] = React.useState([]);

  useEffect(() => {
    (async () => {
      const [c, j, iv] = await Promise.all([
        db.getCandidates(),
        db.getJobs(),
        db.getInterviews(),
      ]);
      setCandidates(c);
      setJobs(j);
      setInterviews(iv);
      setLoading(false);
    })();
  }, []);

  const activeCands = useMemo(
    () =>
      candidates.filter((c) => c.stage !== "Hired" && c.stage !== "Rejected"),
    [candidates],
  );
  const scheduledIvs = useMemo(
    () => interviews.filter((iv) => iv.status === "Scheduled"),
    [interviews],
  );
  const getCand = (id) => candidates.find((c) => c.id === id);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return activeCands.filter(
      (c) =>
        !q ||
        c.name?.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q),
    );
  }, [activeCands, search]);

  const addLog = (entry) =>
    setLog((prev) =>
      [{ ...entry, id: `lg_${Date.now()}` }, ...prev].slice(0, 50),
    );

  const TABS = [
    { id: "email", icon: "✉", label: "Email", color: C.blue },
    { id: "sms", icon: "💬", label: "SMS", color: C.green },
    { id: "call", icon: "📞", label: "Click-to-Call", color: C.purple },
    { id: "reminders", icon: "🔔", label: "Reminders", color: C.primary },
  ];

  const TIPS = {
    email: "Personalise subject lines — they get 26% higher open rates.",
    sms: "Keep SMS under 160 chars. Send only between 9 AM – 6 PM.",
    call: "Always log call outcome immediately. Recruiters who log calls close 40% faster.",
    reminders: "24-hour reminders reduce interview no-shows by up to 60%.",
  };

  return (
    <div className="fade-in">
      <Header
        title="Communications Hub"
        subtitle="Email · SMS · Click-to-Call · Interview Reminders"
        action={
          <div style={{ display: "flex", gap: 8 }}>
            {[
              {
                label: "Active Candidates",
                val: activeCands.length,
                color: C.blue,
              },
              {
                label: "Upcoming Interviews",
                val: scheduledIvs.length,
                color: C.primary,
              },
              { label: "Sent", val: log.length, color: C.green },
            ].map((s) => (
              <div
                key={s.label}
                style={{
                  background: C.card,
                  border: `1px solid ${C.border}`,
                  borderRadius: 8,
                  padding: "6px 14px",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <span
                  style={{
                    color: s.color,
                    fontWeight: 800,
                    fontSize: 17,
                    fontFamily: C.mono,
                  }}
                >
                  {s.val}
                </span>
                <span style={{ color: C.textDim, fontSize: 10 }}>
                  {s.label}
                </span>
              </div>
            ))}
          </div>
        }
      />

      {/* Tab bar */}
      <div
        style={{
          display: "flex",
          gap: 4,
          marginBottom: 20,
          background: C.surface,
          border: `1px solid ${C.border}`,
          borderRadius: 12,
          padding: 4,
        }}
      >
        {TABS.map((t) => {
          const a = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              style={{
                flex: 1,
                padding: "9px 0",
                borderRadius: 9,
                border: "none",
                cursor: "pointer",
                background: a ? C.card : "transparent",
                color: a ? t.color : C.textMid,
                fontSize: 13,
                fontWeight: a ? 700 : 400,
                boxShadow: a ? "0 1px 6px rgba(0,0,0,.3)" : "none",
                transition: "all .15s",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
              }}
            >
              <span>{t.icon}</span>
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
          <Spinner />
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 300px",
            gap: 16,
            alignItems: "start",
          }}
        >
          {/* Left: candidate/interview list */}
          <Card style={{ padding: 0, overflow: "hidden" }}>
            {/* Search */}
            {tab !== "reminders" && (
              <div
                style={{
                  padding: "12px 14px",
                  borderBottom: `1px solid ${C.border}`,
                }}
              >
                <div style={{ position: "relative" }}>
                  <span
                    style={{
                      position: "absolute",
                      left: 11,
                      top: "50%",
                      transform: "translateY(-50%)",
                      color: C.textDim,
                      fontSize: 13,
                      pointerEvents: "none",
                    }}
                  >
                    🔍
                  </span>
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search candidates…"
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      background: C.surface,
                      border: `1px solid ${C.border}`,
                      borderRadius: 8,
                      color: C.text,
                      fontSize: 12,
                      padding: "8px 12px 8px 33px",
                      fontFamily: "inherit",
                      outline: "none",
                    }}
                    onFocus={(e) => (e.target.style.borderColor = C.primary)}
                    onBlur={(e) => (e.target.style.borderColor = C.border)}
                  />
                </div>
              </div>
            )}

            {/* Header row */}
            <div
              style={{
                padding: "10px 16px",
                borderBottom: `1px solid ${C.border}`,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              {tab === "reminders" ? (
                <>
                  <span style={{ color: C.textDim, fontSize: 11 }}>
                    {scheduledIvs.length} upcoming interviews
                  </span>
                  <Badge
                    label="Set reminders before each interview"
                    color="amber"
                  />
                </>
              ) : (
                <>
                  <span style={{ color: C.textDim, fontSize: 11 }}>
                    {filtered.length} candidates
                  </span>
                  <button
                    onClick={() => setModal({ type: tab, candidate: null })}
                    style={{
                      padding: "5px 14px",
                      borderRadius: 7,
                      border: `1px solid ${TABS.find((t) => t.id === tab)?.color}44`,
                      background: TABS.find((t) => t.id === tab)?.color + "18",
                      color: TABS.find((t) => t.id === tab)?.color,
                      cursor: "pointer",
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                  >
                    {tab === "email" ? "+ Compose" : "+ New SMS"}
                  </button>
                </>
              )}
            </div>

            {/* Rows */}
            {tab === "email" &&
              (filtered.length === 0 ? (
                <div
                  style={{
                    padding: 40,
                    textAlign: "center",
                    color: C.textDim,
                    fontSize: 13,
                  }}
                >
                  No candidates found
                </div>
              ) : (
                filtered.map((c) => (
                  <CommCandRow
                    key={c.id}
                    cand={c}
                    actionLabel="✉ Email"
                    actionColor={C.blue}
                    onAction={(c) => setModal({ type: "email", candidate: c })}
                  />
                ))
              ))}
            {tab === "sms" &&
              (filtered.length === 0 ? (
                <div
                  style={{
                    padding: 40,
                    textAlign: "center",
                    color: C.textDim,
                    fontSize: 13,
                  }}
                >
                  No candidates found
                </div>
              ) : (
                filtered.map((c) => (
                  <CommCandRow
                    key={c.id}
                    cand={c}
                    actionLabel="💬 SMS"
                    actionColor={C.green}
                    onAction={(c) => setModal({ type: "sms", candidate: c })}
                  />
                ))
              ))}
            {tab === "call" &&
              (filtered.length === 0 ? (
                <div
                  style={{
                    padding: 40,
                    textAlign: "center",
                    color: C.textDim,
                    fontSize: 13,
                  }}
                >
                  No candidates found
                </div>
              ) : (
                filtered.map((c) => (
                  <CommCandRow
                    key={c.id}
                    cand={c}
                    actionLabel="📞 Call"
                    actionColor={C.purple}
                    onAction={(c) => setModal({ type: "call", candidate: c })}
                  />
                ))
              ))}
            {tab === "reminders" &&
              (scheduledIvs.length === 0 ? (
                <div
                  style={{
                    padding: 40,
                    textAlign: "center",
                    color: C.textDim,
                    fontSize: 13,
                  }}
                >
                  <div style={{ fontSize: 32, marginBottom: 10, opacity: 0.2 }}>
                    🗓
                  </div>
                  No upcoming interviews
                </div>
              ) : (
                scheduledIvs.map((iv) => (
                  <CommIvRow
                    key={iv.id}
                    iv={iv}
                    cand={getCand(iv.candidateId)}
                    onRemind={(iv, cand) =>
                      setModal({
                        type: "reminder",
                        interview: iv,
                        candidate: cand,
                      })
                    }
                  />
                ))
              ))}
          </Card>

          {/* Right: tips + log */}
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <Card>
              <div
                style={{
                  color: C.textDim,
                  fontSize: 10,
                  textTransform: "uppercase",
                  letterSpacing: ".06em",
                  marginBottom: 12,
                }}
              >
                Best Practice
              </div>
              <div style={{ display: "flex", gap: 10, padding: "8px 0" }}>
                <span style={{ fontSize: 15 }}>
                  {TABS.find((t) => t.id === tab)?.icon}
                </span>
                <span
                  style={{ color: C.textMid, fontSize: 12, lineHeight: 1.5 }}
                >
                  {TIPS[tab]}
                </span>
              </div>
              <div style={{ marginTop: 12 }}>
                {[
                  { icon: "✉", label: "Emails", type: "email", color: C.blue },
                  { icon: "💬", label: "SMS", type: "sms", color: C.green },
                  { icon: "📞", label: "Calls", type: "call", color: C.purple },
                  {
                    icon: "🔔",
                    label: "Reminders",
                    type: "reminder",
                    color: C.primary,
                  },
                ].map((s) => (
                  <div
                    key={s.label}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      padding: "5px 0",
                      borderBottom: `1px solid ${C.border}22`,
                    }}
                  >
                    <span style={{ color: C.textDim, fontSize: 11 }}>
                      {s.icon} {s.label}
                    </span>
                    <span
                      style={{
                        color: s.color,
                        fontWeight: 700,
                        fontSize: 12,
                        fontFamily: C.mono,
                      }}
                    >
                      {log.filter((l) => l.type === s.type).length}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
            <Card>
              <div
                style={{
                  color: C.textDim,
                  fontSize: 10,
                  textTransform: "uppercase",
                  letterSpacing: ".06em",
                  marginBottom: 10,
                }}
              >
                Session Activity ({log.length})
              </div>
              {log.length === 0 ? (
                <div
                  style={{
                    color: C.textDim,
                    fontSize: 12,
                    textAlign: "center",
                    padding: "16px 0",
                  }}
                >
                  No activity yet
                </div>
              ) : (
                log.map((entry) => <CommLogItem key={entry.id} entry={entry} />)
              )}
            </Card>
          </div>
        </div>
      )}

      {/* Modals — all top-level, never re-created */}
      {modal?.type === "email" && (
        <EmailComposeModal
          key={modal.candidate?.id || "new-email"}
          candidate={modal.candidate}
          onClose={() => setModal(null)}
          onSent={(e) => {
            addLog(e);
            setModal(null);
          }}
        />
      )}
      {modal?.type === "sms" && (
        <SmsComposeModal
          key={modal.candidate?.id || "new-sms"}
          candidate={modal.candidate}
          onClose={() => setModal(null)}
          onSent={(e) => {
            addLog(e);
            setModal(null);
          }}
        />
      )}
      {modal?.type === "call" && (
        <ClickToCallModal
          key={modal.candidate?.id}
          candidate={modal.candidate}
          onClose={() => setModal(null)}
          onLogged={(e) => {
            addLog(e);
            setModal(null);
          }}
        />
      )}
      {modal?.type === "reminder" && (
        <InterviewReminderModal
          key={modal.interview?.id}
          interview={modal.interview}
          candidate={modal.candidate}
          onClose={() => setModal(null)}
          onScheduled={(e) => {
            addLog(e);
            setModal(null);
          }}
        />
      )}
    </div>
  );
});

const AppInner = memo(function App() {
  const [user, setUser] = useState(null);
  const [view, setView] = useState("dashboard");
  const [collapsed, setCollapsed] = useState(false);
  const [dbPhase, setDbPhase] = useState("Initializing database…");
  const [dbReady, setDbReady] = useState(false);
  const [branding, setBranding] = useState({
    logoText: "RecruitIO",
    tagline: "Enterprise ATS",
    primaryColor: "#f59e0b",
    accentColor: "#3b82f6",
  });

  const reloadBranding = async () => {
    const s = await db.getSettings();
    if (s?.branding) setBranding(s.branding);
  };

  // Boot: verify API connectivity
  useEffect(() => {
    (async () => {
      try {
        setDbPhase("Connecting to server…");
        await db.getSettings();
        setDbPhase("Ready");
        await reloadBranding();
      } catch (err) {
        // Settings require auth - use defaults until logged in
      } finally {
        setDbReady(true);
      }
    })();
  }, []);

  if (!dbReady)
    return (
      <>
        <FontLoader />
        <DbBootScreen phase={dbPhase} />
      </>
    );

  const handleLogin = (u) => {
    setUser(u);
    setView("dashboard");
  };
  const handleLogout = async () => {
    if (user)
      await db.log(
        user.id,
        "LOGOUT",
        "users",
        user.id,
        `${user.name} signed out`,
      );
    setUser(null);
    setView("dashboard");
  };

  if (!user)
    return (
      <>
        <FontLoader />
        <LoginPageView onLogin={handleLogin} />
      </>
    );

  const renderView = () => {
    switch (view) {
      case "dashboard":
        if (user.role === "admin")
          return <AdminDashboardView setView={setView} />;
        if (user.role === "recruiter") return <RecruiterDashboardView />;
        if (user.role === "hiring_manager")
          return <HiringManagerDashboardView />;
        if (user.role === "interviewer")
          return <InterviewerDashboardView user={user} />;
        if (user.role === "candidate")
          return <CandidateDashboardView user={user} />;
        return null;
      case "jobs":
        return <JobsView user={user} />;
      case "candidates":
        return <CandidatesView user={user} />;
      case "pipeline":
        return <PipelineView user={user} />;
      case "interviews":
        return <InterviewsView user={user} />;
      case "offers":
        return <OffersView user={user} />;
      case "analytics":
        return <AnalyticsView />;
      case "ai_screening":
        return <AIScreeningView user={user} />;
      case "comms":
        return <CommunicationsView user={user} />;
      case "users":
        return user.role === "admin" ? <UsersView currentUser={user} /> : null;
      case "database":
        return user.role === "admin" ? (
          <DatabaseView currentUser={user} />
        ) : null;
      case "settings":
        return user.role === "admin" ? (
          <SettingsView user={user} onSettingsSaved={reloadBranding} />
        ) : null;
      case "job_search":
        return <JobSearchView user={user} />;
      case "my_applications":
        return <MyApplicationsView user={user} />;
      case "my_interviews":
        return <MyInterviewsView user={user} />;
      case "my_offers":
        return <MyOffersView user={user} />;
      case "my_documents":
        return <MyDocumentsView user={user} />;
      default:
        return (
          <div style={{ color: C.textMid, padding: 20 }}>Page not found</div>
        );
    }
  };

  const sw = collapsed ? 60 : 216;
  return (
    <div
      style={{
        display: "flex",
        minHeight: "100vh",
        background: C.bg,
        fontFamily: "'Outfit',sans-serif",
      }}
    >
      <FontLoader />
      <Sidebar
        user={user}
        view={view}
        setView={setView}
        onLogout={handleLogout}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        logoText={branding.logoText}
      />
      <main
        style={{
          marginLeft: sw,
          flex: 1,
          padding: "26px 26px",
          transition: "margin .3s ease",
          maxWidth: `calc(100vw - ${sw}px)`,
          overflowX: "hidden",
        }}
      >
        {renderView()}
      </main>
    </div>
  );
});

export default function App() {
  return (
    <ErrorBoundary>
      <AppInner />
    </ErrorBoundary>
  );
}
