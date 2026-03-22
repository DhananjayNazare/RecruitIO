import React, { memo } from "react";
import { C } from "../../constants/colors.js";

const Card = memo(({ children, style = {}, onClick }) => (
  <div
    onClick={onClick}
    style={{
      background: C.card,
      border: `1px solid ${C.border}`,
      borderRadius: 12,
      padding: 20,
      transition: "all .2s",
      cursor: onClick ? "pointer" : "default",
      ...style,
    }}
    onMouseEnter={(e) => {
      if (onClick) e.currentTarget.style.borderColor = C.borderHi;
    }}
    onMouseLeave={(e) => {
      if (onClick) e.currentTarget.style.borderColor = C.border;
    }}
  >
    {children}
  </div>
));

export default Card;
