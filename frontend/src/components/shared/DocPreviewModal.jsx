import React, { memo } from "react";
import { C } from "../../constants/colors.js";
import {
  DOC_TYPES,
  FILE_ICONS,
  IMG_EXTS,
  STATUS_META,
} from "../../constants/config.js";
import { fileExt, fmtDate, fmtSize } from "../../utils/helpers.js";
import { Badge, Btn } from "../ui/index.js";

export const DocPreviewModal = memo(
  ({ doc, onClose, onDownload, onDelete }) => {
    const ext = fileExt(doc.name);
    const isImg = IMG_EXTS.includes(ext);
    const isPdf = ext === "pdf";
    const dt =
      DOC_TYPES.find((t) => t.id === doc.type) ||
      DOC_TYPES[DOC_TYPES.length - 1];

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
                  style={{
                    color: C.textMid,
                    fontSize: 13,
                    textAlign: "center",
                  }}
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
                        style={{
                          color: C.textDim,
                          fontSize: 9,
                          marginBottom: 3,
                        }}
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
  },
);
