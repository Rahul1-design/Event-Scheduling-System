import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { overlaps } from "./intervalScheduling";
import { buildDomain, solveSchedule, type SchedulingEvent, type SchedulingVenue } from "./cspScheduler";

const HOUR = 60 * 60 * 1000;
const h = (n: number) => n * HOUR;

const venue = (id: string, capacity: number, availability: Array<[number, number]>, busy: Array<[number, number]> = []): SchedulingVenue => ({
  id,
  capacity,
  availability: availability.map(([start, end]) => ({ start: h(start), end: h(end) })),
  busy: busy.map(([start, end]) => ({ start: h(start), end: h(end) })),
});

const event = (id: string, attendees: number, hours: number, window?: [number, number]): SchedulingEvent => ({
  id,
  attendees,
  durationMs: h(hours),
  window: window ? { start: h(window[0]), end: h(window[1]) } : undefined,
});

const opts = { stepMs: HOUR };

function assertValid(result: ReturnType<typeof solveSchedule>, events: SchedulingEvent[], venues: SchedulingVenue[]) {
  assert.equal(result.status, "SOLVED");
  assert.ok(result.assignments);
  const assignments = result.assignments;
  assert.equal(assignments.length, events.length);
  for (const a of assignments) {
    const ev = events.find((e) => e.id === a.eventId)!;
    const ve = venues.find((v) => v.id === a.venueId)!;
    assert.ok(ve.capacity >= ev.attendees, "capacity");
    assert.equal(a.end - a.start, ev.durationMs, "duration");
    assert.ok(ve.availability.some((s) => s.start <= a.start && a.end <= s.end), "availability");
    assert.ok(!ve.busy.some((b) => overlaps(b, a)), "busy");
    if (ev.window) assert.ok(ev.window.start <= a.start && a.end <= ev.window.end, "window");
  }
  for (let i = 0; i < assignments.length; i += 1) {
    for (let j = i + 1; j < assignments.length; j += 1) {
      if (assignments[i].venueId === assignments[j].venueId) {
        assert.ok(!overlaps(assignments[i], assignments[j]), "no double booking");
      }
    }
  }
}

describe("buildDomain", () => {
  it("excludes venues that are too small and slots that clash with busy time", () => {
    const venues = [venue("small", 10, [[0, 10]]), venue("big", 100, [[0, 10]], [[2, 4]])];
    const domain = buildDomain(event("e", 50, 2), venues, HOUR);
    assert.ok(domain.every((c) => c.venueId === "big"));
    assert.ok(domain.every((c) => !overlaps(c, { start: h(2), end: h(4) })));
    assert.deepEqual(domain.map((c) => c.start / HOUR), [0, 4, 5, 6, 7, 8]);
  });

  it("respects the event's preferred window", () => {
    const domain = buildDomain(event("e", 5, 2, [3, 7]), [venue("v", 10, [[0, 24]])], HOUR);
    assert.deepEqual(domain.map((c) => c.start / HOUR), [3, 4, 5]);
  });
});

describe("solveSchedule", () => {
  it("schedules a single event at the earliest valid slot in the tightest venue", () => {
    const venues = [venue("big", 500, [[0, 10]]), venue("fit", 60, [[0, 10]])];
    const events = [event("e1", 50, 2)];
    const result = solveSchedule(events, venues, opts);
    assertValid(result, events, venues);
    assert.equal(result.assignments?.[0].venueId, "fit");
    assert.equal(result.assignments?.[0].start, 0);
  });

  it("schedules several events in one venue without overlap", () => {
    const venues = [venue("v", 100, [[0, 6]])];
    const events = [event("a", 10, 2), event("b", 10, 2), event("c", 10, 2)];
    assertValid(solveSchedule(events, venues, opts), events, venues);
  });

  it("packs events across venues when windows force specific placements", () => {
    // b can only run 2-4 and c only 0-2, so a must take whatever slot is left.
    const venues = [venue("v1", 100, [[0, 4]]), venue("v2", 100, [[0, 2]])];
    const events = [event("a", 10, 2), event("b", 10, 2, [2, 4]), event("c", 10, 2, [0, 2])];
    const result = solveSchedule(events, venues, opts);
    assertValid(result, events, venues);
    const b = result.assignments?.find((x) => x.eventId === "b");
    assert.equal(b?.venueId, "v1");
    assert.equal(b?.start, h(2));
  });

  it("explores alternatives (nodes > events) when forward checking cannot decide", () => {
    const venues = [venue("v", 100, [[0, 4]])];
    const events = [event("a", 10, 2), event("b", 10, 2)];
    const result = solveSchedule(events, venues, opts);
    assertValid(result, events, venues);
    assert.ok(result.nodesExplored >= 2);
  });

  it("reports NO_SOLUTION when events cannot all fit together", () => {
    const venues = [venue("v", 100, [[0, 3]])];
    const events = [event("a", 10, 2), event("b", 10, 2)];
    const result = solveSchedule(events, venues, opts);
    assert.equal(result.status, "NO_SOLUTION");
    assert.equal(result.assignments, null);
  });

  it("identifies events that have no possible placement at all", () => {
    const venues = [venue("v", 20, [[0, 10]])];
    const events = [event("ok", 10, 2), event("toobig", 500, 2), event("toolong", 10, 20)];
    const result = solveSchedule(events, venues, opts);
    assert.equal(result.status, "NO_SOLUTION");
    assert.deepEqual(result.status === "NO_SOLUTION" ? result.unschedulableEventIds.sort() : [], ["toobig", "toolong"]);
  });

  it("avoids existing bookings", () => {
    const venues = [venue("v", 100, [[0, 10]], [[0, 5]])];
    const events = [event("a", 10, 3)];
    const result = solveSchedule(events, venues, opts);
    assertValid(result, events, venues);
    assert.equal(result.assignments?.[0].start, h(5));
  });

  it("stops at the node limit instead of running forever", () => {
    // Unsatisfiable on the last event after many combinations.
    const venues = [venue("v1", 100, [[0, 12]]), venue("v2", 100, [[0, 12]])];
    const events = Array.from({ length: 8 }, (_, i) => event(`e${i}`, 10, 3));
    events.push(event("blocker", 10, 3, [0, 3]));
    events.push(event("blocker2", 10, 3, [0, 3]));
    events.push(event("blocker3", 10, 3, [0, 3]));
    const result = solveSchedule(events, venues, { stepMs: HOUR, maxNodes: 5 });
    assert.ok(result.status === "LIMIT_REACHED" || result.status === "NO_SOLUTION");
    assert.equal(result.assignments, null);
  });

  it("is deterministic", () => {
    const venues = [venue("v1", 100, [[0, 8]]), venue("v2", 100, [[0, 8]])];
    const events = [event("a", 10, 2), event("b", 10, 2), event("c", 10, 2)];
    assert.deepEqual(solveSchedule(events, venues, opts), solveSchedule(events, venues, opts));
  });
});
