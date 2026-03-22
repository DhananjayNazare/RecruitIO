import React, { memo } from "react";
import { C } from "../../constants/colors.js";

const Avatar = memo(({ initials, size = 36, color = C.blue }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: "50%",
      background: `linear-gradient(135deg,${color}22,${color}44)`,
      border: `1px solid ${color}55`,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: size * 0.33,
      fontWeight: 700,
      color,
      fontFamily: C.mono,
      flexShrink: 0,
    }}
  >
    {initials}
  </div>
));

export default Avatar;
