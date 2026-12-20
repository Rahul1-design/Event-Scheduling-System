"use client";

import { Icon } from "@/components/Icon";
import { setLeavesEnabled, setSnowEnabled, useLeavesEnabled, useSnowEnabled } from "@/lib/effects";

type EffectsControlsProps = {
  className?: string;
  variant?: "nav" | "surface";
};

export function EffectsControls({ className = "", variant = "nav" }: EffectsControlsProps) {
  const snow = useSnowEnabled();
  const leaves = useLeavesEnabled();

  const buttonClass = (enabled: boolean) => {
    const style =
      variant === "nav"
        ? enabled
          ? "border-frost/40 bg-accent/20 text-frost hover:border-frost/60 hover:bg-accent/30"
          : "border-white/15 bg-white/5 text-nav-muted hover:border-white/30 hover:bg-white/10 hover:text-nav-text"
        : enabled
          ? "border-accent/40 bg-accent-soft text-accent-strong hover:border-accent"
          : "border-line bg-surface text-muted hover:border-accent hover:bg-canvas hover:text-ink";
    return `group inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${style}`;
  };

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <button
        type="button"
        onClick={() => setSnowEnabled(!snow)}
        aria-label={snow ? "Turn snowfall off" : "Turn snowfall on"}
        aria-pressed={snow}
        title={snow ? "Snowfall: on" : "Snowfall: off"}
        className={buttonClass(snow)}
      >
        <Icon name="snowflake" className="h-[1.1rem] w-[1.1rem]" />
      </button>
      <button
        type="button"
        onClick={() => setLeavesEnabled(!leaves)}
        aria-label={leaves ? "Turn falling leaves off" : "Turn falling leaves on"}
        aria-pressed={leaves}
        title={leaves ? "Falling leaves: on" : "Falling leaves: off"}
        className={buttonClass(leaves)}
      >
        <Icon name="leaf" className="h-[1.1rem] w-[1.1rem]" />
      </button>
    </div>
  );
}
