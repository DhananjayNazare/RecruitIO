import React, { memo } from "react";
import { C } from "../../constants/colors.js";

const Modal = memo(({ title, children, onClose, wide = false }) => (
  <div
    style={{
      position: "fixed",
      inset: 0,
      background: "rgba(0,0,0,.82)",
      zIndex: 1000,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: 16,
    }}
    onClick={(e) => e.target === e.currentTarget && onClose()}
  >
    <div
      className="fade-in"
      style={{
        background: C.card,
        border: `1px solid ${C.border}`,
        borderRadius: 16,
        padding: 28,
        width: "100%",
        maxWidth: wide ? 780 : 560,
        maxHeight: "92vh",
        overflowY: "auto",
        boxShadow: "0 24px 80px rgba(0,0,0,.6)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 22,
        }}
      >
        <h3 style={{ color: C.text, fontSize: 17, fontWeight: 700 }}>
          {title}
        </h3>
        <button
          onClick={onClose}
          style={{
            background: "none",
            border: "none",
            color: C.textDim,
            fontSize: 20,
            cursor: "pointer",
          }}
        >
          ✕
        </button>
      </div>
      {children}
    </div>
  </div>
));

export default Modal;
