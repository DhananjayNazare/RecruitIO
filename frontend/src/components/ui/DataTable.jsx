import React, { memo, useEffect, useState } from "react";
import { C } from "../../constants/colors.js";
import { PAGE_SIZE } from "../../constants/config.js";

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
            Showing {page * PAGE_SIZE + 1}-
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

export default DataTable;
