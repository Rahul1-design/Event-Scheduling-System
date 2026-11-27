import type { ReactNode } from "react";
import { ErrorState } from "./ErrorState";
import { LoadingState } from "./LoadingState";

type QueryProps<T> = {
  query: { data: T | undefined; error: string | undefined; loading: boolean; reload: () => void };
  children: (data: T) => ReactNode;
};

/** Renders loading, error and success states for a `useQuery` result. */
export function Query<T>({ query, children }: QueryProps<T>) {
  if (query.loading) return <LoadingState />;
  if (query.data === undefined) {
    return <ErrorState message={query.error ?? "Could not load data"} onRetry={query.reload} />;
  }
  return (
    <>
      {query.error ? <ErrorState message={query.error} onRetry={query.reload} /> : null}
      {children(query.data)}
    </>
  );
}
