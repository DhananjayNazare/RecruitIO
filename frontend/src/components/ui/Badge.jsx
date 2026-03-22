import React, { memo } from "react";
import { C } from "../../constants/colors.js";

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

export default Badge;
