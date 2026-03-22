import React, { memo } from "react";
import { C } from "../../constants/colors.js";
import Card from "./Card.jsx";

const Stat = memo(({ label, value, sub, color = C.primary, icon }) => (
  <Card>
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
      }}
    >
      <div>
        <div
          style={{
            color: C.textMid,
            fontSize: 11,
            fontWeight: 500,
            marginBottom: 8,
            textTransform: "uppercase",
            letterSpacing: ".1em",
          }}
        >
          {label}
        </div>
        <div
          style={{
            color,
            fontSize: 30,
            fontWeight: 800,
            lineHeight: 1,
            fontFamily: C.mono,
          }}
        >
          {value}
        </div>
        {sub && (
          <div style={{ color: C.textDim, fontSize: 11, marginTop: 6 }}>
            {sub}
          </div>
        )}
      </div>
      {icon && <div style={{ fontSize: 26, opacity: 0.5 }}>{icon}</div>}
    </div>
  </Card>
));

export default Stat;
