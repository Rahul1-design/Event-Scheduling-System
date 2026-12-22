import { Button } from "./Button";
import { Icon } from "./Icon";

type ErrorStateProps = {
  message: string;
  onRetry?: () => void;
};

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger"
    >
      <span className="flex items-start gap-2 leading-6">
        <Icon name="alert-circle" className="mt-1 h-4 w-4 shrink-0" />
        <span>{message}</span>
      </span>
      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}
