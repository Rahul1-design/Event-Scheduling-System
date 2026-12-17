"use client";

import { useEffect, useState } from "react";

/** Counts down once per second. Used for the "resend code" wait. */
export function useCountdown(initialSeconds = 0) {
  const [seconds, setSeconds] = useState(initialSeconds);

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => setSeconds((current) => current - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  return { seconds, start: (from = 60) => setSeconds(from) };
}
