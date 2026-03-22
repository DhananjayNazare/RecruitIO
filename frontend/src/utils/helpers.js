import { PIPELINE_STAGES } from "../constants/config.js";
import { C } from "../constants/colors.js";

export const uid = () =>
  `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
export const fmtSize = (b) =>
  b < 1024
    ? `${b}B`
    : b < 1048576
      ? `${(b / 1024).toFixed(1)}KB`
      : `${(b / 1048576).toFixed(1)}MB`;
export const fmtDate = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";
export const fmtTs = (d) =>
  d
    ? new Date(d).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";
export const fileExt = (n) => (n || "").split(".").pop().toLowerCase();

export const stageColor = (s) =>
  ({
    Applied: "gray",
    Screening: "blue",
    Interview: "purple",
    Offer: "amber",
    Hired: "green",
    Rejected: "red",
  })[s] || "gray";

export const statusColor = (s) => {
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

export const recColor = (r) =>
  ({ "Strong Hire": C.green, Hire: C.blue, Maybe: C.primary, Pass: C.red })[
    r
  ] || C.textMid;
export const scoreColor = (s) =>
  s >= 80 ? C.green : s >= 60 ? C.primary : C.red;
