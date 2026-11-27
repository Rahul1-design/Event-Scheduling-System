"use client";

import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "./api";
import { useAuth } from "./auth";

type Result<T> = { key: string; data?: T; error?: string };

/**
 * Loads data from the API once the session is ready. Stale data stays visible
 * while a reload is in flight, so lists do not flash empty after an action.
 */
export function useQuery<T>(path: string | null) {
  const { request, user, ready } = useAuth();
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<Result<T>>({ key: "" });
  const enabled = ready && !!user && path !== null;
  const key = `${path}#${version}`;

  useEffect(() => {
    if (!enabled || path === null) return;
    let active = true;
    request<T>(path)
      .then((data) => {
        if (active) setResult({ key, data });
      })
      .catch((error: unknown) => {
        if (active) setResult((previous) => ({ key, data: previous.data, error: errorMessage(error, "Could not load data") }));
      });
    return () => {
      active = false;
    };
  }, [enabled, key, path, request]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);
  const current = result.key === key;
  return {
    data: result.data,
    error: current ? result.error : undefined,
    loading: enabled && !current && result.data === undefined,
    refreshing: enabled && !current,
    reload,
  };
}
