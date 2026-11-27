import { findConflicts, fitsWithinAny, type TimeInterval } from "../../algorithms";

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
    /** Time already taken by other active events at this venue. */
    busy: readonly TimeInterval[];
  };
}

export type SlotViolationCode =
  | "START_IN_PAST"
  | "VENUE_INACTIVE"
  | "CAPACITY_EXCEEDED"
  | "VENUE_UNAVAILABLE"
  | "SCHEDULING_CONFLICT";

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
  if (!fitsWithinAny(slot, venue.availability)) {
    return {
      code: "VENUE_UNAVAILABLE",
      status: 422,
      message: "The venue has not published availability covering this whole time",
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
