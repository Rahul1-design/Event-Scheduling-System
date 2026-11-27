import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkSlot, type SlotCheckInput } from "./rules";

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
});
