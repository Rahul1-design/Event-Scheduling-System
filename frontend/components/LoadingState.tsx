import { Icon } from "./Icon";

export function LoadingState({ label = "Loading..." }: { label?: string }) {
  return (
    <div role="status" className="flex flex-col gap-3" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div className="flex items-center gap-2 text-sm text-muted">
        <Icon name="loader" className="h-4 w-4 animate-spin" />
        {label}
      </div>
      <div className="h-6 w-1/3 animate-pulse rounded-lg bg-line" />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="h-28 animate-pulse rounded-xl bg-line/70" />
        <div className="h-28 animate-pulse rounded-xl bg-line/70" />
      </div>
    </div>
  );
}
