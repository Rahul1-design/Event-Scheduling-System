import { findConflicts, fitsWithinAny, mergeIntervals, overlaps, type TimeInterval } from "../../algorithms";

/**
 * Pure business rules for placing one event in one venue at one time.
 * No database access here, so the rules are easy to unit-test.
 */
export interface SlotCheckInput {
  now: number;
  start: number;
  durationMs: number;
  attendees: number;
  venue: {
    isActive: boolean;
    capacity: number;
    /** Published bookable windows. */
    availability: readonly TimeInterval[];
    /** Date-specific opening windows that add to regular availability. */
    specialHours?: readonly TimeInterval[];
    /** Periods when the whole venue is closed; closures override open hours. */
    closures?: readonly TimeInterval[];
    /** Time already taken by other active events at this venue. */
    busy: readonly TimeInterval[];
  };
}

export type SlotViolationCode =
  | "START_IN_PAST"
  | "VENUE_INACTIVE"
  | "CAPACITY_EXCEEDED"
  | "VENUE_UNAVAILABLE"
  | "VENUE_CLOSED"
  | "SCHEDULING_CONFLICT"
  | "SCHEDULE_OVERLAP";

export interface SlotViolation {
  code: SlotViolationCode;
  status: number;
  message: string;
  details?: unknown;
}

export function checkSlot(input: SlotCheckInput): SlotViolation | null {
  const { now, start, durationMs, attendees, venue } = input;
  const slot: TimeInterval = { start, end: start + durationMs };

  if (start <= now) {
    return { code: "START_IN_PAST", status: 422, message: "The event must start in the future" };
  }
  if (!venue.isActive) {
    return { code: "VENUE_INACTIVE", status: 422, message: "This venue is not accepting events" };
  }
  if (venue.capacity < attendees) {
    return {
      code: "CAPACITY_EXCEEDED",
      status: 422,
      message: `The venue holds ${venue.capacity} people but the event expects ${attendees}`,
    };
  }

  const closures = findConflicts(slot, venue.closures ?? []);
  if (closures.length > 0) {
    return {
      code: "VENUE_CLOSED",
      status: 422,
      message: "The venue is closed during part of this time",
      details: {
        closures: closures.map((c) => ({
          startsAt: new Date(c.start).toISOString(),
          endsAt: new Date(c.end).toISOString(),
        })),
      },
    };
  }

  const openWindows = mergeIntervals([...venue.availability, ...(venue.specialHours ?? [])]);
  if (!fitsWithinAny(slot, openWindows)) {
    return {
      code: "VENUE_UNAVAILABLE",
      status: 422,
      message: "The venue is not open for this whole time",
    };
  }

  const conflicts = findConflicts(slot, venue.busy);
  if (conflicts.length > 0) {
    return {
      code: "SCHEDULING_CONFLICT",
      status: 409,
      message: "The venue is already booked for part of this time",
      details: {
        conflicts: conflicts.map((c) => ({
          startsAt: new Date(c.start).toISOString(),
          endsAt: new Date(c.end).toISOString(),
        })),
      },
    };
  }
  return null;
}

export interface ScheduleIntervalInput {
  startsAt: number;
  endsAt: number;
}

export interface ScheduleViolation extends SlotViolation {
  /** Zero-based index in the submitted schedule list. */
  index: number;
  start: number;
  end: number;
}

export interface ScheduleValidationInput extends Omit<SlotCheckInput, "start" | "durationMs"> {
  schedules: readonly ScheduleIntervalInput[];
}

/**
 * Validates every requested occurrence separately, keeps all problems instead
 * of stopping at the first one, and flags entries that overlap each other.
 */
export function validateSchedules(input: ScheduleValidationInput): ScheduleViolation[] {
  const { now, attendees, venue, schedules } = input;
  const violations: ScheduleViolation[] = [];
  const seen = new Map<number, ScheduleViolation>();

  const add = (violation: ScheduleViolation) => {
    if (seen.has(violation.index)) return;
    seen.set(violation.index, violation);
    violations.push(violation);
  };

  schedules.forEach((schedule, index) => {
    const start = schedule.startsAt;
    const end = schedule.endsAt;
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      add({
        index,
        start,
        end,
        code: "VENUE_UNAVAILABLE",
        status: 422,
        message: "This schedule entry must end after it starts",
      });
      return;
    }
    const violation = checkSlot({
      now,
      start,
      durationMs: end - start,
      attendees,
      venue,
    });
    if (violation) add({ ...violation, index, start, end });
  });

  for (let i = 0; i < schedules.length; i += 1) {
    for (let j = i + 1; j < schedules.length; j += 1) {
      const a = schedules[i];
      const b = schedules[j];
      if (overlaps({ start: a.startsAt, end: a.endsAt }, { start: b.startsAt, end: b.endsAt })) {
        add({
          index: j,
          start: b.startsAt,
          end: b.endsAt,
          code: "SCHEDULE_OVERLAP",
          status: 422,
          message: "This schedule entry overlaps another entry for the same event",
          details: { overlapsIndex: i },
        });
      }
    }
  }

  return violations.sort((a, b) => a.index - b.index);
}
