"use client";

import { Icon } from "@/components/Icon";
import { setSnowEnabled, useSnowEnabled } from "@/lib/effects";

type EffectsControlsProps = {
  className?: string;
  variant?: "nav" | "surface";
};

export function EffectsControls({ className = "", variant = "nav" }: EffectsControlsProps) {
  const snow = useSnowEnabled();

  const buttonClass = snow
    ? "border-accent/40 bg-accent-soft text-accent-strong hover:border-accent"
    : variant === "nav"
      ? "border-line bg-canvas/60 text-muted hover:border-line-strong hover:bg-canvas hover:text-ink"
      : "border-line bg-surface text-muted hover:border-line-strong hover:bg-canvas hover:text-ink";

  return (
    <button
      type="button"
      onClick={() => setSnowEnabled(!snow)}
      aria-label={snow ? "Turn snowfall off" : "Turn snowfall on"}
      aria-pressed={snow}
      title={snow ? "Snowfall: on" : "Snowfall: off"}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${buttonClass} ${className}`}
    >
      <Icon name="snowflake" className="h-[1.1rem] w-[1.1rem]" />
    </button>
  );
}
