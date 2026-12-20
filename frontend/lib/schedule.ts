import type { Availability, BusyBlock, ScheduleMode, VenueClosure, VenueSpecialHours } from "./types";

export const MAX_SCHEDULE_DAYS = 366;
export const MIN_SCHEDULE_MINUTES = 15;
export const SCHEDULE_MODE_LABELS: Record<ScheduleMode, string> = {
  SINGLE: "Single day",
  MULTI_DAY: "Multi-day continuous",
  DAILY: "Daily recurring",
};

const DAY_MS = 24 * 60 * 60 * 1000;

export type TimeRange = { start: number; end: number };
export type CustomTimes = Record<string, { startTime: string; endTime: string }>;

export type DraftScheduleRow = {
  key: string;
  index: number;
  date: string;
  startTime: string;
  endTime: string;
  startsAt: Date | null;
  endsAt: Date | null;
  issues: string[];
};

export type ScheduleRowsInput = {
  mode: ScheduleMode;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  customTimes?: CustomTimes;
};

export type VenueValidationData = {
  isActive?: boolean;
  capacity?: number;
  availability: readonly Pick<Availability, "startsAt" | "endsAt">[];
  busy: readonly BusyBlock[];
  specialHours?: readonly Pick<VenueSpecialHours, "startsAt" | "endsAt">[];
  closures?: readonly Pick<VenueClosure, "startsAt" | "endsAt">[];
};

export function parseDateInput(value: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return { year, month, day };
}

export function parseTimeInput(value: string): { hour: number; minute: number } | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

export function combineLocalDateTime(dateValue: string, timeValue: string): Date | null {
  const date = parseDateInput(dateValue);
  const time = parseTimeInput(timeValue);
  if (!date || !time) return null;
  const result = new Date(date.year, date.month - 1, date.day, time.hour, time.minute, 0, 0);
  return Number.isNaN(result.getTime()) ? null : result;
}

export function dateInputFromDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function timeInputFromDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function dateInputFromIso(value: string | null | undefined): string {
  return value ? dateInputFromDate(new Date(value)) : "";
}

export function timeInputFromIso(value: string | null | undefined): string {
  return value ? timeInputFromDate(new Date(value)) : "";
}

export function positiveDateRange(startDate: string, endDate: string): { dates: string[]; error?: string } {
  const start = parseDateInput(startDate);
  const end = parseDateInput(endDate);
  if (!start || !end) return { dates: [], error: "Choose both a start date and an end date." };
  const startMs = Date.UTC(start.year, start.month - 1, start.day);
  const endMs = Date.UTC(end.year, end.month - 1, end.day);
  if (endMs < startMs) return { dates: [], error: "End date must be on or after the start date." };
  const count = Math.floor((endMs - startMs) / DAY_MS) + 1;
  if (count > MAX_SCHEDULE_DAYS) {
    return { dates: [], error: `A schedule can cover at most ${MAX_SCHEDULE_DAYS} days.` };
  }
  const dates: string[] = [];
  for (let offset = 0; offset < count; offset += 1) {
    const date = new Date(startMs + offset * DAY_MS);
    dates.push(`${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`);
  }
  return { dates };
}

function rowFromFields(
  key: string,
  index: number,
  date: string,
  startTime: string,
  endTime: string,
  extraIssues: string[] = [],
  endDate = date,
): DraftScheduleRow {
  const issues = [...extraIssues];
  const startsAt = combineLocalDateTime(date, startTime);
  const endsAt = combineLocalDateTime(endDate, endTime);
  if (!startsAt) issues.push(`Choose a valid start time for ${date || "this day"}.`);
  if (!endsAt) issues.push(`Choose a valid end time for ${date || "this day"}.`);
  if (startsAt && endsAt) {
    const minutes = (endsAt.getTime() - startsAt.getTime()) / 60_000;
    if (minutes <= 0) {
      issues.push("End time must be after start time.");
    } else if (minutes < MIN_SCHEDULE_MINUTES) {
      issues.push(`A session must last at least ${MIN_SCHEDULE_MINUTES} minutes.`);
    }
  }
  return { key, index, date, startTime, endTime, startsAt, endsAt, issues };
}

/** Builds the exact list of occupied intervals that will be saved. */
export function buildScheduleRows(input: ScheduleRowsInput): { rows: DraftScheduleRow[]; rangeError?: string } {
  const { mode, startDate, endDate, startTime, endTime, customTimes } = input;

  if (mode === "SINGLE") {
    const issues: string[] = [];
    if (!startDate) issues.push("Choose a date.");
    return {
      rows: [rowFromFields(`single-${startDate}-${startTime}-${endTime}`, 0, startDate, startTime, endTime, issues)],
    };
  }

  if (mode === "MULTI_DAY") {
    const issues: string[] = [];
    if (!startDate) issues.push("Choose a start date.");
    if (!endDate) issues.push("Choose an end date.");
    const startsAt = startDate ? combineLocalDateTime(startDate, startTime) : null;
    const endsAt = endDate ? combineLocalDateTime(endDate, endTime) : null;
    if (startsAt && endsAt) {
      const minutes = (endsAt.getTime() - startsAt.getTime()) / 60_000;
      if (minutes <= 0) issues.push("The end date and time must be after the start date and time.");
      else if (minutes < MIN_SCHEDULE_MINUTES) issues.push(`A session must last at least ${MIN_SCHEDULE_MINUTES} minutes.`);
    }
    return {
      rows: [rowFromFields(`multi-${startDate}-${startTime}-${endDate}-${endTime}`, 0, startDate, startTime, endTime, issues, endDate)],
    };
  }

  const { dates, error } = positiveDateRange(startDate, endDate);
  if (error) return { rows: [], rangeError: error };
  const rows = dates.map((date, index) => {
    const times = customTimes?.[date] ?? { startTime, endTime };
    return rowFromFields(`daily-${date}`, index, date, times.startTime, times.endTime);
  });
  return { rows };
}

export function durationMinutesForRows(mode: ScheduleMode, rows: readonly DraftScheduleRow[]): number {
  const valid = rows.filter((row): row is DraftScheduleRow & { startsAt: Date; endsAt: Date } => !!row.startsAt && !!row.endsAt);
  if (valid.length === 0) return MIN_SCHEDULE_MINUTES;
  const duration = (row: DraftScheduleRow & { startsAt: Date; endsAt: Date }) =>
    Math.max(1, Math.round((row.endsAt.getTime() - row.startsAt.getTime()) / 60_000));
  if (mode === "DAILY") return Math.max(MIN_SCHEDULE_MINUTES, ...valid.map(duration));
  if (mode === "MULTI_DAY") {
    const first = Math.min(...valid.map((row) => row.startsAt.getTime()));
    const last = Math.max(...valid.map((row) => row.endsAt.getTime()));
    return Math.max(MIN_SCHEDULE_MINUTES, Math.round((last - first) / 60_000));
  }
  return Math.max(MIN_SCHEDULE_MINUTES, duration(valid[0]));
}

function mergeRanges(ranges: readonly TimeRange[]): TimeRange[] {
  const sorted = ranges
    .filter((range) => range.end > range.start)
    .map((range) => ({ ...range }))
    .sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: TimeRange[] = [];
  for (const range of sorted) {
    const last = merged[merged.length - 1];
    if (last && range.start <= last.end) last.end = Math.max(last.end, range.end);
    else merged.push(range);
  }
  return merged;
}

function rangeOverlaps(a: TimeRange, b: TimeRange): boolean {
  return a.start < b.end && b.start < a.end;
}

function insideAny(range: TimeRange, windows: readonly TimeRange[]): boolean {
  return windows.some((window) => window.start <= range.start && range.end <= window.end);
}

function minutesFromRow(row: DraftScheduleRow): number {
  if (!row.startsAt || !row.endsAt) return 0;
  return (row.endsAt.getTime() - row.startsAt.getTime()) / 60_000;
}

/**
 * Mirrors the server's validation so the preview can point at the exact day.
 * Returns a map of row key to human-readable problems.
 */
export function evaluateScheduleRows(
  rows: readonly DraftScheduleRow[],
  options: { nowMs: number; attendees: number; venue?: VenueValidationData | null },
): Map<string, string[]> {
  const issues = new Map<string, string[]>();
  const add = (key: string, message: string) => {
    const list = issues.get(key) ?? [];
    if (!list.includes(message)) list.push(message);
    issues.set(key, list);
  };

  for (const row of rows) {
    for (const issue of row.issues) add(row.key, issue);
    if (!row.startsAt || !row.endsAt) continue;
    if (row.startsAt.getTime() <= options.nowMs) {
      add(row.key, "This session starts in the past. Choose a future time.");
    }
  }

  const validRows = rows.filter((row): row is DraftScheduleRow & { startsAt: Date; endsAt: Date } =>
    !!row.startsAt && !!row.endsAt && row.endsAt.getTime() > row.startsAt.getTime() && row.startsAt.getTime() > options.nowMs,
  );

  for (let i = 0; i < validRows.length; i += 1) {
    for (let j = i + 1; j < validRows.length; j += 1) {
      if (rangeOverlaps(
        { start: validRows[i].startsAt.getTime(), end: validRows[i].endsAt.getTime() },
        { start: validRows[j].startsAt.getTime(), end: validRows[j].endsAt.getTime() },
      )) {
        add(validRows[i].key, "This session overlaps another session in this event.");
        add(validRows[j].key, "This session overlaps another session in this event.");
      }
    }
  }

  const venue = options.venue;
  if (!venue) return issues;

  const closureRanges = (venue.closures ?? []).map((closure) => ({
    start: new Date(closure.startsAt).getTime(),
    end: new Date(closure.endsAt).getTime(),
  }));
  const openWindows = mergeRanges([
    ...venue.availability.map((window) => ({ start: new Date(window.startsAt).getTime(), end: new Date(window.endsAt).getTime() })),
    ...(venue.specialHours ?? []).map((window) => ({ start: new Date(window.startsAt).getTime(), end: new Date(window.endsAt).getTime() })),
  ]);
  const busyRanges = venue.busy.map((block) => ({
    start: new Date(block.startsAt).getTime(),
    end: new Date(block.endsAt).getTime(),
  }));

  for (const row of validRows) {
    if (venue.isActive === false) {
      add(row.key, "This venue is not accepting events.");
      continue;
    }
    if (venue.capacity !== undefined && venue.capacity < options.attendees) {
      add(row.key, `The venue holds ${venue.capacity} people but the event expects ${options.attendees}.`);
      continue;
    }
    const session = { start: row.startsAt.getTime(), end: row.endsAt.getTime() };
    if (closureRanges.some((closure) => rangeOverlaps(session, closure))) {
      add(row.key, "The venue is closed during part of this session.");
    } else if (!insideAny(session, openWindows)) {
      add(row.key, "This session is outside the venue's opening hours.");
    }
    if (busyRanges.some((block) => rangeOverlaps(session, block))) {
      add(row.key, "This session overlaps an existing booking at this venue.");
    }
  }
  return issues;
}

export function rowsToSchedulePayload(rows: readonly DraftScheduleRow[]): Array<{ startsAt: string; endsAt: string }> {
  return rows
    .filter((row): row is DraftScheduleRow & { startsAt: Date; endsAt: Date } => !!row.startsAt && !!row.endsAt)
    .map((row) => ({ startsAt: row.startsAt.toISOString(), endsAt: row.endsAt.toISOString() }));
}

export function scheduleRowMinutes(row: DraftScheduleRow): number {
  return minutesFromRow(row);
}
