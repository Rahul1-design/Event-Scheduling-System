import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkSlot, validateSchedules, type SlotCheckInput } from "./rules";

const H = 3600_000;
const now = 1_000 * H;

function input(overrides: Partial<SlotCheckInput> = {}, venue: Partial<SlotCheckInput["venue"]> = {}): SlotCheckInput {
  return {
    now,
    start: now + 10 * H,
    durationMs: 2 * H,
    attendees: 50,
    venue: {
      isActive: true,
      capacity: 100,
      availability: [{ start: now + 8 * H, end: now + 20 * H }],
      busy: [],
      ...venue,
    },
    ...overrides,
  };
}

describe("checkSlot", () => {
  it("accepts a valid slot", () => {
    assert.equal(checkSlot(input()), null);
  });

  it("allows back-to-back events", () => {
    assert.equal(
      checkSlot(input({}, { busy: [{ start: now + 8 * H, end: now + 10 * H }, { start: now + 12 * H, end: now + 14 * H }] })),
      null,
    );
  });

  it("rejects a start in the past", () => {
    assert.equal(checkSlot(input({ start: now - H }))?.code, "START_IN_PAST");
  });

  it("rejects inactive venues", () => {
    assert.equal(checkSlot(input({}, { isActive: false }))?.code, "VENUE_INACTIVE");
  });

  it("rejects when the venue is too small", () => {
    const violation = checkSlot(input({ attendees: 500 }));
    assert.equal(violation?.code, "CAPACITY_EXCEEDED");
    assert.equal(violation?.status, 422);
  });

  it("rejects when the slot is not fully inside published availability", () => {
    assert.equal(checkSlot(input({ start: now + 19 * H }))?.code, "VENUE_UNAVAILABLE");
    assert.equal(checkSlot(input({}, { availability: [] }))?.code, "VENUE_UNAVAILABLE");
  });

  it("does not allow a slot to straddle two separate windows", () => {
    const venue = { availability: [{ start: now + 8 * H, end: now + 11 * H }, { start: now + 11 * H + 1, end: now + 20 * H }] };
    assert.equal(checkSlot(input({}, venue))?.code, "VENUE_UNAVAILABLE");
  });

  it("reports conflicts with details and a 409 status", () => {
    const violation = checkSlot(input({}, { busy: [{ start: now + 11 * H, end: now + 13 * H }] }));
    assert.equal(violation?.code, "SCHEDULING_CONFLICT");
    assert.equal(violation?.status, 409);
    assert.ok(violation?.details);
  });

  it("accepts extra time covered by special opening hours", () => {
    const venue = {
      availability: [{ start: now + 8 * H, end: now + 20 * H }],
      specialHours: [{ start: now + 21 * H, end: now + 23 * H }],
    };
    assert.equal(checkSlot(input({ start: now + 21 * H }, venue)), null);
  });

  it("lets a closure override regular and special opening hours", () => {
    for (const closed of [
      { start: now + 10 * H, end: now + 11 * H },
      { start: now + 21 * H, end: now + 22 * H },
    ]) {
      const venue = {
        availability: [{ start: now + 8 * H, end: now + 20 * H }],
        specialHours: [{ start: now + 21 * H, end: now + 23 * H }],
        closures: [closed],
      };
      const start = closed.start === now + 10 * H ? now + 10 * H : now + 21 * H;
      const violation = checkSlot(input({ start }, venue));
      assert.equal(violation?.code, "VENUE_CLOSED");
      assert.equal(violation?.status, 422);
    }
  });
});

describe("validateSchedules", () => {
  const venue = {
    isActive: true,
    capacity: 100,
    availability: [{ start: now + 8 * H, end: now + 40 * H }],
    busy: [] as Array<{ start: number; end: number }>,
  };

  it("accepts multiple daily occurrences that do not overlap", () => {
    const result = validateSchedules({
      now,
      attendees: 50,
      venue,
      schedules: [
        { startsAt: now + 9 * H, endsAt: now + 11 * H },
        { startsAt: now + 33 * H, endsAt: now + 35 * H },
      ],
    });
    assert.deepEqual(result, []);
  });

  it("collects every invalid occurrence with its index", () => {
    const result = validateSchedules({
      now,
      attendees: 50,
      venue,
      schedules: [
        { startsAt: now - H, endsAt: now + H },
        { startsAt: now + 9 * H, endsAt: now + 11 * H },
        { startsAt: now + 5 * H, endsAt: now + 7 * H },
      ],
    });
    assert.deepEqual(result.map((entry) => [entry.index, entry.code]), [
      [0, "START_IN_PAST"],
      [2, "VENUE_UNAVAILABLE"],
    ]);
  });

  it("flags overlapping entries within the same event", () => {
    const result = validateSchedules({
      now,
      attendees: 50,
      venue,
      schedules: [
        { startsAt: now + 9 * H, endsAt: now + 12 * H },
        { startsAt: now + 11 * H, endsAt: now + 13 * H },
      ],
    });
    assert.deepEqual(result.map((entry) => [entry.index, entry.code]), [[1, "SCHEDULE_OVERLAP"]]);
    assert.deepEqual(result[0].details, { overlapsIndex: 0 });
  });

  it("checks each occurrence against existing venue bookings and closures", () => {
    const result = validateSchedules({
      now,
      attendees: 50,
      venue: {
        ...venue,
        busy: [{ start: now + 33 * H, end: now + 34 * H }],
        closures: [{ start: now + 56 * H, end: now + 57 * H }],
      },
      schedules: [
        { startsAt: now + 33 * H, endsAt: now + 35 * H },
        { startsAt: now + 56 * H, endsAt: now + 59 * H },
      ],
    });
    assert.deepEqual(result.map((entry) => [entry.index, entry.code]), [
      [0, "SCHEDULING_CONFLICT"],
      [1, "VENUE_CLOSED"],
    ]);
  });
});
