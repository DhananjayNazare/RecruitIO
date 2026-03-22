import React, { memo } from "react";
import { C } from "../../constants/colors.js";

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

export default Input;
