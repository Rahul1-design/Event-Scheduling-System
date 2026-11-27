import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it } from "node:test";
import { autoScheduleSchema, createEventSchema, updateEventSchema } from "./schemas";

const base = { title: "Tech Meetup", expectedAttendees: 80, durationMinutes: 120, ticketPrice: 10 };

describe("event schemas", () => {
  it("accepts a valid event", () => {
    assert.equal(createEventSchema.safeParse(base).success, true);
  });

  it("rejects bad numbers", () => {
    assert.equal(createEventSchema.safeParse({ ...base, expectedAttendees: 0 }).success, false);
    assert.equal(createEventSchema.safeParse({ ...base, durationMinutes: 5 }).success, false);
    assert.equal(createEventSchema.safeParse({ ...base, ticketPrice: -1 }).success, false);
  });

  it("requires both window ends and a window long enough for the event", () => {
    assert.equal(createEventSchema.safeParse({ ...base, windowStart: "2027-01-01T00:00:00Z" }).success, false);
    assert.equal(
      createEventSchema.safeParse({ ...base, windowStart: "2027-01-01T00:00:00Z", windowEnd: "2027-01-01T01:00:00Z" }).success,
      false,
    );
    assert.equal(
      createEventSchema.safeParse({ ...base, windowStart: "2027-01-01T00:00:00Z", windowEnd: "2027-01-02T00:00:00Z" }).success,
      true,
    );
  });

  it("requires at least one field on update", () => {
    assert.equal(updateEventSchema.safeParse({}).success, false);
    assert.equal(updateEventSchema.safeParse({ title: "New title" }).success, true);
  });

  it("limits and de-duplicates auto-schedule ids", () => {
    const id = randomUUID();
    assert.equal(autoScheduleSchema.safeParse({ eventIds: [] }).success, false);
    assert.equal(autoScheduleSchema.safeParse({ eventIds: [id, id] }).success, false);
    assert.equal(autoScheduleSchema.parse({ eventIds: [id] }).dryRun, false);
    assert.equal(autoScheduleSchema.safeParse({ eventIds: Array.from({ length: 11 }, () => randomUUID()) }).success, false);
  });
});

describe("malformed input does not crash refinements", () => {
  it("returns a validation failure for garbage dates", () => {
    assert.equal(createEventSchema.safeParse({ ...base, windowStart: "nope", windowEnd: "also-nope" }).success, false);
    assert.equal(createEventSchema.safeParse({ ...base, windowStart: "nope", windowEnd: "2027-01-01T00:00:00Z" }).success, false);
  });
});
