import React, { memo } from "react";
import { C } from "../../constants/colors.js";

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

export default Select;
