"use client";

import { FallingLeaves as Leaves } from "falling-leaves/react";

export default function FallingLeaves() {
  return (
    <Leaves
      fullScreen
      shapes={["ginkgo"]}
      speed={[1, 2]}
      wind={[-1, 1]}
      respectReducedMotion={false}
      zIndex={1}
    />
  );
}
