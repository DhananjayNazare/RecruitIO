import { EXCEL_STORAGE_KEY, EXCEL_META_KEY } from "../constants/config.js";
import { storage } from "./storage.js";
import { C } from "../constants/colors.js";

// Build flat row array from candidate + jobs map
export const buildExcelRows = (candidates, jobsMap) =>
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
export const generateXLSXBase64 = (rows) => {
  if (!window.XLSX) return null;
  const wb = window.XLSX.utils.book_new();

  const ws = window.XLSX.utils.json_to_sheet(rows);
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
  const range = window.XLSX.utils.decode_range(ws["!ref"]);
  for (let Col = range.s.c; Col <= range.e.c; Col++) {
    const cellAddr = window.XLSX.utils.encode_cell({ r: 0, c: Col });
    if (!ws[cellAddr]) continue;
    ws[cellAddr].s = {
      font: { bold: true, color: { rgb: "FFFFFF" }, sz: 11 },
      fill: { fgColor: { rgb: "1A3A5C" } },
      alignment: { horizontal: "center", vertical: "center" },
      border: { bottom: { style: "medium", color: { rgb: "F59E0B" } } },
    };
  }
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
export const downloadXLSXFromBase64 = (b64, filename) => {
  const mimeType =
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const a = document.createElement("a");
  a.href = `data:${mimeType};base64,${b64}`;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
};
