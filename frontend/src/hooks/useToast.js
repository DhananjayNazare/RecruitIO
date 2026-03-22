import React, { useState, useCallback, memo } from "react";
import { C } from "../constants/colors.js";

const ToastItem = memo(({ msg, color }) => (
  <div
    className="fade-in"
    style={{
      background: C.card2,
      border: `1px solid ${color}44`,
      borderLeft: `4px solid ${color}`,
      borderRadius: 10,
      padding: "11px 18px",
      color: C.text,
      fontSize: 13,
      fontWeight: 500,
      boxShadow: "0 8px 32px rgba(0,0,0,.5)",
      display: "flex",
      alignItems: "center",
      gap: 10,
      maxWidth: 340,
    }}
  >
    <span style={{ color, fontSize: 16 }}>●</span>
    {msg}
  </div>
));

const ToastShelf = memo(({ toasts }) => (
  <div
    style={{
      position: "fixed",
      top: 16,
      right: 16,
      zIndex: 9999,
      display: "flex",
      flexDirection: "column",
      gap: 8,
    }}
  >
    {toasts.map((t) => (
      <ToastItem key={t.id} msg={t.msg} color={t.color} />
    ))}
  </div>
));

export const useToast = () => {
  const [toasts, setToasts] = useState([]);
  const show = useCallback((msg, color = C.green) => {
    const id = Date.now();
    setToasts((t) => [...t, { id, msg, color }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);
  const ToastContainer = <ToastShelf toasts={toasts} />;
  return { show, ToastContainer };
};
