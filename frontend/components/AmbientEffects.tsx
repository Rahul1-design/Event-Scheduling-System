"use client";

import { useSnowEnabled } from "@/lib/effects";
import { Snowfall } from "./Snowfall";

export function AmbientEffects() {
  const snow = useSnowEnabled();
  if (!snow) return null;
  return <Snowfall />;
}
