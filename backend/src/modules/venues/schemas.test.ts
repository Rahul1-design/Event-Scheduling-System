import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { availabilitySchema, createVenueSchema, updateVenueSchema } from "./schemas";

describe("venue schemas", () => {
  it("accepts a valid venue and trims text", () => {
    const parsed = createVenueSchema.parse({ name: "  Grand Hall ", address: "1 Main St", city: "Kathmandu", capacity: 300 });
    assert.equal(parsed.name, "Grand Hall");
  });

  it("rejects non-positive or fractional capacity", () => {
    for (const capacity of [0, -5, 10.5]) {
      assert.equal(createVenueSchema.safeParse({ name: "Hall", address: "Street 1", city: "City", capacity }).success, false);
    }
  });

  it("requires at least one field on update", () => {
    assert.equal(updateVenueSchema.safeParse({}).success, false);
    assert.equal(updateVenueSchema.safeParse({ isActive: false }).success, true);
  });

  it("validates availability ordering and minimum length", () => {
    assert.equal(availabilitySchema.safeParse({ startsAt: "2027-01-01T10:00:00Z", endsAt: "2027-01-01T09:00:00Z" }).success, false);
    assert.equal(availabilitySchema.safeParse({ startsAt: "2027-01-01T10:00:00Z", endsAt: "2027-01-01T10:10:00Z" }).success, false);
    const ok = availabilitySchema.parse({ startsAt: "2027-01-01T10:00:00Z", endsAt: "2027-01-01T18:00:00Z" });
    assert.ok(ok.startsAt instanceof Date);
  });

  it("rejects dates without a timezone offset", () => {
    assert.equal(availabilitySchema.safeParse({ startsAt: "2027-01-01T10:00:00", endsAt: "2027-01-01T18:00:00" }).success, false);
  });
});
