import React, { memo } from "react";
import { C } from "../../constants/colors.js";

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

export default Btn;
