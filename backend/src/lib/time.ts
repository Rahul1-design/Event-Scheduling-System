import type { TimeInterval } from "../algorithms";

export const MINUTE_MS = 60 * 1000;

export function toInterval(startsAt: Date, endsAt: Date): TimeInterval {
  return { start: startsAt.getTime(), end: endsAt.getTime() };
}

export function ceilToStep(timeMs: number, stepMs: number): number {
  return Math.ceil(timeMs / stepMs) * stepMs;
}
