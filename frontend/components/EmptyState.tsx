import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

type EmptyStateProps = { title: string; description?: string; action?: ReactNode; icon?: IconName };

export function EmptyState({ title, description, action, icon = "calendar" }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line-strong bg-surface/70 px-6 py-9 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent-strong">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <p className="mt-1 font-semibold text-ink">{title}</p>
      {description ? <p className="max-w-lg text-sm text-muted">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
