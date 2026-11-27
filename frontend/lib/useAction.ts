"use client";

import { useCallback, useState } from "react";
import { errorMessage } from "./api";

/** Wraps a mutation with pending and error state. Returns true when it succeeded. */
export function useAction() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const run = useCallback(async (action: () => Promise<unknown>, fallback = "Action failed"): Promise<boolean> => {
    setPending(true);
    setError("");
    try {
      await action();
      return true;
    } catch (caught) {
      setError(errorMessage(caught, fallback));
      return false;
    } finally {
      setPending(false);
    }
  }, []);

  return { run, pending, error, clearError: () => setError("") };
}
