import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

type StatTone = "brand" | "ok" | "gold" | "danger" | "neutral";

const tones: Record<StatTone, string> = {
  brand: "bg-accent-soft text-accent-strong",
  ok: "bg-ok-soft text-ok",
  gold: "bg-gold/15 text-gold",
  danger: "bg-danger-soft text-danger",
  neutral: "bg-canvas text-muted",
};

type StatProps = {
  label: string;
  value: string | number | ReactNode;
  hint?: string;
  icon?: IconName;
  tone?: StatTone;
  className?: string;
};

export function Stat({ label, value, hint, icon, tone = "brand", className = "" }: StatProps) {
  return (
    <div className={`card-surface lift group rounded-2xl p-4 sm:p-5 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-muted">{label}</p>
        {icon ? (
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-105 ${tones[tone]}`}>
            <Icon name={icon} className="h-[1.1rem] w-[1.1rem]" />
          </span>
        ) : null}
      </div>
      <p className="mt-2 font-display text-4xl font-bold tracking-tight text-ink">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}
