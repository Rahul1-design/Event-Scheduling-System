import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it } from "node:test";
import { createBookingSchema, payBookingSchema } from "./schemas";

describe("booking schemas", () => {
  it("defaults tier to REGULAR", () => {
    assert.equal(createBookingSchema.parse({ eventId: randomUUID(), seats: 2 }).tier, "REGULAR");
  });

  it("limits seats per booking", () => {
    for (const seats of [0, 11, 1.5]) {
      assert.equal(createBookingSchema.safeParse({ eventId: randomUUID(), seats }).success, false);
    }
  });

  it("rejects bad event ids and tiers", () => {
    assert.equal(createBookingSchema.safeParse({ eventId: "nope", seats: 1 }).success, false);
    assert.equal(createBookingSchema.safeParse({ eventId: randomUUID(), seats: 1, tier: "GOLD" }).success, false);
  });

  it("defaults payment outcome to SUCCESS and rejects unknown values", () => {
    assert.equal(payBookingSchema.parse({}).outcome, "SUCCESS");
    assert.equal(payBookingSchema.safeParse({ outcome: "MAYBE" }).success, false);
  });
});
