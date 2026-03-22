import React, { memo } from "react";
import { C } from "../../constants/colors.js";

const Header = memo(({ title, subtitle, action }) => (
  <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "flex-start",
      marginBottom: 24,
    }}
  >
    <div>
      <h1
        style={{
          color: C.text,
          fontSize: 22,
          fontWeight: 800,
          letterSpacing: "-.02em",
        }}
      >
        {title}
      </h1>
      {subtitle && (
        <p style={{ color: C.textMid, fontSize: 12, marginTop: 4 }}>
          {subtitle}
        </p>
      )}
    </div>
    {action}
  </div>
));

export default Header;
