"use client";

import ReactSnowfall from "react-snowfall";

/**
 * Full-viewport snowfall powered by react-snowfall. The canvas is fixed behind
 * the page content (main sits at z-10) and ignores pointer events.
 */
export function Snowfall() {
  return (
    <ReactSnowfall
      color="#8fa3c2"
      snowflakeCount={180}
      speed={[0.4, 1.6]}
      wind={[-0.4, 0.8]}
      radius={[0.6, 2.2]}
      opacity={[0.35, 0.8]}
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100%",
        zIndex: 0,
        pointerEvents: "none",
      }}
    />
  );
}
