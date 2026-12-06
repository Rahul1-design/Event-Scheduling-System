export function LoadingState({ label = "Loading..." }: { label?: string }) {
  return (
    <div role="status" className="flex flex-col gap-3" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div className="h-6 w-1/3 animate-pulse rounded bg-line" />
      <div className="h-24 animate-pulse rounded-md bg-line/70" />
      <div className="h-24 animate-pulse rounded-md bg-line/70" />
    </div>
  );
}
