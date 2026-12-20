import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it } from "node:test";
import { autoScheduleSchema, createEventSchema, scheduleEventSchema, updateEventSchema } from "./schemas";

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

  it("accepts valid single-day, multi-day and daily schedules", () => {
    const entry = { startsAt: "2027-01-01T09:00:00Z", endsAt: "2027-01-01T11:00:00Z" };
    assert.equal(createEventSchema.safeParse({ ...base, scheduleMode: "SINGLE", schedules: [entry] }).success, true);
    assert.equal(
      createEventSchema.safeParse({
        ...base,
        scheduleMode: "MULTI_DAY",
        schedules: [{ startsAt: "2027-01-01T09:00:00Z", endsAt: "2027-01-03T17:00:00Z" }],
      }).success,
      true,
    );
    assert.equal(
      createEventSchema.safeParse({
        ...base,
        scheduleMode: "DAILY",
        schedules: [entry, { startsAt: "2027-01-02T09:00:00Z", endsAt: "2027-01-02T11:00:00Z" }],
      }).success,
      true,
    );
  });

  it("enforces schedule shapes per mode", () => {
    const entry = { startsAt: "2027-01-01T09:00:00Z", endsAt: "2027-01-01T11:00:00Z" };
    const second = { startsAt: "2027-01-02T09:00:00Z", endsAt: "2027-01-02T11:00:00Z" };
    assert.equal(createEventSchema.safeParse({ ...base, scheduleMode: "SINGLE", schedules: [entry, second] }).success, false);
    assert.equal(createEventSchema.safeParse({ ...base, scheduleMode: "MULTI_DAY", schedules: [entry, second] }).success, false);
    assert.equal(
      createEventSchema.safeParse({
        ...base,
        scheduleMode: "SINGLE",
        schedules: [{ startsAt: "2027-01-01T11:00:00Z", endsAt: "2027-01-01T09:00:00Z" }],
      }).success,
      false,
    );
  });

  it("rejects blank schedules and venue assignment without entries", () => {
    assert.equal(createEventSchema.safeParse({ ...base, schedules: [] }).success, false);
    assert.equal(createEventSchema.safeParse({ ...base, venueId: randomUUID() }).success, false);
  });

  it("accepts schedule-only updates and explicit scheduling payloads", () => {
    const schedules = [{ startsAt: "2027-01-01T09:00:00Z", endsAt: "2027-01-01T11:00:00Z" }];
    assert.equal(updateEventSchema.safeParse({ schedules }).success, true);
    assert.equal(scheduleEventSchema.safeParse({ venueId: randomUUID(), schedules }).success, true);
    assert.equal(scheduleEventSchema.safeParse({ venueId: randomUUID(), startsAt: schedules[0].startsAt }).success, true);
    assert.equal(scheduleEventSchema.safeParse({ venueId: randomUUID() }).success, true);
    assert.equal(
      scheduleEventSchema.safeParse({ venueId: randomUUID(), startsAt: schedules[0].startsAt, schedules }).success,
      false,
    );
  });
});

describe("malformed input does not crash refinements", () => {
  it("returns a validation failure for garbage dates", () => {
    assert.equal(createEventSchema.safeParse({ ...base, windowStart: "nope", windowEnd: "also-nope" }).success, false);
    assert.equal(createEventSchema.safeParse({ ...base, windowStart: "nope", windowEnd: "2027-01-01T00:00:00Z" }).success, false);
  });
});
