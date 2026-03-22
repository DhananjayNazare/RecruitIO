import React, { memo, useCallback, useEffect, useState } from "react";
import db from "../../api.js";
import { C } from "../../constants/colors.js";
import {
  DOC_TYPES,
  FILE_ICONS,
  IMG_EXTS,
  STATUS_META,
} from "../../constants/config.js";
import { fileExt, fmtSize } from "../../utils/helpers.js";
import { Badge } from "../ui/index.js";
import { DocPreviewModal } from "./DocPreviewModal.jsx";

export const CandidateDocsMini = memo(({ candidateId, show }) => {
  const [docs, setDocs] = useState([]);
  const [previewDoc, setPreviewDoc] = useState(null);

  useEffect(() => {
    db.getDocuments().then((d) =>
      setDocs(d.filter((x) => x.candidateId === candidateId)),
    );
  }, [candidateId]);

  const download = useCallback(
    (doc) => {
      if (!doc.blobUrl) {
        show(
          "No file data — candidate must upload a real file first",
          C.primary,
        );
        return;
      }
      const a = document.createElement("a");
      a.href = doc.blobUrl;
      a.download = doc.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      show(`⬇ Downloading "${doc.name}"`);
    },
    [show],
  );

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
