"use client";

import { useCallback, useState } from "react";
import { errorMessage } from "./api";
import { useToast } from "./toast";

/** Wraps a mutation with pending and error state. Returns true when it succeeded. */
export function useAction() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const { toast } = useToast();

  const run = useCallback(
    async (action: () => Promise<unknown>, fallback = "Action failed", successMessage?: string): Promise<boolean> => {
      setPending(true);
      setError("");
      try {
        await action();
        if (successMessage) toast(successMessage, "success");
        return true;
      } catch (caught) {
        const message = errorMessage(caught, fallback);
        setError(message);
        toast(message, "error");
        return false;
      } finally {
        setPending(false);
      }
    },
    [toast],
  );

  return { run, pending, error, clearError: () => setError("") };
}
