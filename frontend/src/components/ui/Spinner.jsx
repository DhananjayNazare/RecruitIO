import React, { memo } from "react";
import { C } from "../../constants/colors.js";

const Spinner = memo(() => (
  <div
    className="spin"
    style={{
      width: 20,
      height: 20,
      border: `2px solid ${C.border}`,
      borderTopColor: C.primary,
      borderRadius: "50%",
      flexShrink: 0,
    }}
  />
));

export default Spinner;
