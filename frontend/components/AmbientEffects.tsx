"use client";

import FallingLeaves from "@/app/ui/FallingLeaves";
import { useLeavesEnabled, useSnowEnabled } from "@/lib/effects";
import { Snowfall } from "./Snowfall";

export function AmbientEffects() {
  const snow = useSnowEnabled();
  const leaves = useLeavesEnabled();
  if (!snow && !leaves) return null;
  return (
    <>
      {snow ? <Snowfall /> : null}
      {leaves ? <FallingLeaves /> : null}
    </>
  );
}
