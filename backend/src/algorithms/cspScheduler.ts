import { contains, hasConflict, overlaps, type TimeInterval } from "./intervalScheduling";

/**
 * Venue and time assignment as a Constraint Satisfaction Problem.
 *
 * Variables : one per event (which venue and start time does it get?).
 * Domains   : every (venue, start) candidate that already satisfies the unary
 *             constraints - capacity, venue availability, the event's own
 *             preferred window, and existing bookings at that venue.
 * Constraints (binary): two events may not overlap in time at the same venue.
 *
 * Solved with backtracking search, using
 *  - MRV (minimum remaining values) to pick the most constrained event next,
 *  - least-constraining ordering (earliest start, then tightest-fitting venue),
 *  - forward checking to prune conflicting candidates after each assignment.
 */

export interface SchedulingEvent {
  id: string;
  attendees: number;
  durationMs: number;
  /** Optional preferred window the whole event must fall inside. */
  window?: TimeInterval;
}

export interface SchedulingVenue {
  id: string;
  capacity: number;
  /** Published bookable windows. An event must fit completely inside one. */
  availability: readonly TimeInterval[];
  /** Time already taken by other events. */
  busy: readonly TimeInterval[];
}

export interface Assignment {
  eventId: string;
  venueId: string;
  start: number;
  end: number;
}

export interface ScheduleOptions {
  /** Granularity of candidate start times. Default 30 minutes. */
  stepMs?: number;
  /** Safety limit on search nodes. Default 200,000. */
  maxNodes?: number;
}

export type ScheduleResult =
  | { status: "SOLVED"; assignments: Assignment[]; nodesExplored: number }
  | { status: "NO_SOLUTION"; assignments: null; nodesExplored: number; unschedulableEventIds: string[] }
  | { status: "LIMIT_REACHED"; assignments: null; nodesExplored: number; unschedulableEventIds: string[] };

const DEFAULT_STEP_MS = 30 * 60 * 1000;
const DEFAULT_MAX_NODES = 200_000;

interface Candidate {
  venueId: string;
  capacity: number;
  start: number;
  end: number;
}

/** All (venue, start) candidates that satisfy the unary constraints for one event. */
export function buildDomain(event: SchedulingEvent, venues: readonly SchedulingVenue[], stepMs = DEFAULT_STEP_MS): Candidate[] {
  const domain: Candidate[] = [];
  for (const venue of venues) {
    if (venue.capacity < event.attendees) continue;
    for (const slot of venue.availability) {
      const lower = event.window ? Math.max(slot.start, event.window.start) : slot.start;
      const upper = event.window ? Math.min(slot.end, event.window.end) : slot.end;
      for (let start = lower; start + event.durationMs <= upper; start += stepMs) {
        const candidate = { start, end: start + event.durationMs };
        if (contains(slot, candidate) && !hasConflict(candidate, venue.busy)) {
          domain.push({ venueId: venue.id, capacity: venue.capacity, ...candidate });
        }
      }
    }
  }
  return domain.sort(
    (a, b) => a.start - b.start || a.capacity - b.capacity || (a.venueId < b.venueId ? -1 : a.venueId > b.venueId ? 1 : 0),
  );
}

export function solveSchedule(
  events: readonly SchedulingEvent[],
  venues: readonly SchedulingVenue[],
  options: ScheduleOptions = {},
): ScheduleResult {
  const stepMs = options.stepMs ?? DEFAULT_STEP_MS;
  const maxNodes = options.maxNodes ?? DEFAULT_MAX_NODES;

  const initial = new Map<string, Candidate[]>();
  for (const event of events) {
    if (event.durationMs <= 0 || event.attendees <= 0) {
      initial.set(event.id, []);
    } else {
      initial.set(event.id, buildDomain(event, venues, stepMs));
    }
  }

  const impossible = events.filter((event) => (initial.get(event.id) ?? []).length === 0).map((event) => event.id);
  if (impossible.length > 0) {
    return { status: "NO_SOLUTION", assignments: null, nodesExplored: 0, unschedulableEventIds: impossible };
  }

  const attendeesById = new Map(events.map((event) => [event.id, event.attendees]));
  let nodes = 0;
  let aborted = false;

  function search(domains: Map<string, Candidate[]>, assigned: Assignment[]): Assignment[] | null {
    if (domains.size === 0) {
      return assigned;
    }
    nodes += 1;
    if (nodes > maxNodes) {
      aborted = true;
      return null;
    }

    // MRV: pick the event with the fewest remaining options (ties: bigger event first).
    let pickedId = "";
    let pickedDomain: Candidate[] = [];
    for (const [eventId, domain] of domains) {
      const better =
        pickedId === "" ||
        domain.length < pickedDomain.length ||
        (domain.length === pickedDomain.length &&
          ((attendeesById.get(eventId) ?? 0) > (attendeesById.get(pickedId) ?? 0) ||
            ((attendeesById.get(eventId) ?? 0) === (attendeesById.get(pickedId) ?? 0) && eventId < pickedId)));
      if (better) {
        pickedId = eventId;
        pickedDomain = domain;
      }
    }

    for (const candidate of pickedDomain) {
      // Forward checking: remove options that would clash with this choice.
      const next = new Map<string, Candidate[]>();
      let deadEnd = false;
      for (const [eventId, domain] of domains) {
        if (eventId === pickedId) continue;
        const pruned = domain.filter((other) => other.venueId !== candidate.venueId || !overlaps(other, candidate));
        if (pruned.length === 0) {
          deadEnd = true;
          break;
        }
        next.set(eventId, pruned);
      }
      if (deadEnd) continue;

      const result = search(next, [
        ...assigned,
        { eventId: pickedId, venueId: candidate.venueId, start: candidate.start, end: candidate.end },
      ]);
      if (result) return result;
      if (aborted) return null;
    }
    return null;
  }

  const solution = search(new Map(initial), []);
  if (solution) {
    const order = new Map(events.map((event, index) => [event.id, index]));
    solution.sort((a, b) => (order.get(a.eventId) ?? 0) - (order.get(b.eventId) ?? 0));
    return { status: "SOLVED", assignments: solution, nodesExplored: nodes };
  }
  return {
    status: aborted ? "LIMIT_REACHED" : "NO_SOLUTION",
    assignments: null,
    nodesExplored: nodes,
    unschedulableEventIds: [],
  };
}
