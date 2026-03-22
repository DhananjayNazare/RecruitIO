import React, { memo } from "react";
import { C } from "../../constants/colors.js";
import { Spinner } from "../ui/index.js";

export const DbBootScreen = memo(({ phase }) => (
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
