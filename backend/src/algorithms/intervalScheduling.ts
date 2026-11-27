/**
 * Interval scheduling utilities.
 *
 * All intervals are half-open: [start, end). Two intervals that merely touch
 * (one ends exactly when the other starts) do NOT conflict, so back-to-back
 * events are allowed. Times are epoch milliseconds.
 */

export interface TimeInterval {
  start: number;
  end: number;
}

export function isValidInterval(interval: TimeInterval): boolean {
  return Number.isFinite(interval.start) && Number.isFinite(interval.end) && interval.start < interval.end;
}

export function overlaps(a: TimeInterval, b: TimeInterval): boolean {
  return a.start < b.end && b.start < a.end;
}

export function contains(outer: TimeInterval, inner: TimeInterval): boolean {
  return outer.start <= inner.start && inner.end <= outer.end;
}

/** Returns every existing interval that overlaps the candidate. O(n). */
export function findConflicts<T extends TimeInterval>(candidate: TimeInterval, existing: readonly T[]): T[] {
  return existing.filter((interval) => overlaps(candidate, interval));
}

export function hasConflict(candidate: TimeInterval, existing: readonly TimeInterval[]): boolean {
  return existing.some((interval) => overlaps(candidate, interval));
}

/** True when the candidate lies completely inside at least one window. */
export function fitsWithinAny(candidate: TimeInterval, windows: readonly TimeInterval[]): boolean {
  return windows.some((window) => contains(window, candidate));
}

/**
 * Finds every pair of overlapping intervals in a list using a sorted sweep.
 * O(n log n + k) where k is the number of conflicting pairs.
 */
export function findOverlappingPairs<T extends TimeInterval>(intervals: readonly T[]): Array<[T, T]> {
  const sorted = [...intervals].sort((a, b) => a.start - b.start || a.end - b.end);
  const pairs: Array<[T, T]> = [];
  for (let i = 0; i < sorted.length; i += 1) {
    for (let j = i + 1; j < sorted.length; j += 1) {
      if (sorted[j].start >= sorted[i].end) {
        break;
      }
      pairs.push([sorted[i], sorted[j]]);
    }
  }
  return pairs;
}

/** Merges overlapping or touching intervals into a minimal sorted set. */
export function mergeIntervals(intervals: readonly TimeInterval[]): TimeInterval[] {
  const sorted = intervals
    .filter(isValidInterval)
    .map((interval) => ({ start: interval.start, end: interval.end }))
    .sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: TimeInterval[] = [];
  for (const interval of sorted) {
    const last = merged[merged.length - 1];
    if (last && interval.start <= last.end) {
      last.end = Math.max(last.end, interval.end);
    } else {
      merged.push(interval);
    }
  }
  return merged;
}

/**
 * Returns the gaps inside `window` that are not covered by `busy` and are at
 * least `minDuration` long.
 */
export function findFreeSlots(
  window: TimeInterval,
  busy: readonly TimeInterval[],
  minDuration = 1,
): TimeInterval[] {
  if (!isValidInterval(window)) {
    return [];
  }
  const free: TimeInterval[] = [];
  let cursor = window.start;
  for (const block of mergeIntervals(busy)) {
    if (block.end <= window.start) continue;
    if (block.start >= window.end) break;
    if (block.start - cursor >= minDuration) {
      free.push({ start: cursor, end: block.start });
    }
    cursor = Math.max(cursor, block.end);
  }
  if (window.end - cursor >= minDuration) {
    free.push({ start: cursor, end: window.end });
  }
  return free;
}

/**
 * Classic interval scheduling (greedy by earliest finish time): selects the
 * largest possible set of mutually non-overlapping intervals.
 */
export function selectMaxNonOverlapping<T extends TimeInterval>(intervals: readonly T[]): T[] {
  const sorted = [...intervals].filter(isValidInterval).sort((a, b) => a.end - b.end || a.start - b.start);
  const selected: T[] = [];
  let lastEnd = -Infinity;
  for (const interval of sorted) {
    if (interval.start >= lastEnd) {
      selected.push(interval);
      lastEnd = interval.end;
    }
  }
  return selected;
}
