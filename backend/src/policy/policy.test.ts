import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { AuthUser, RoleName } from "../lib/authUser";
import { AppError } from "../lib/errors";
import { eventResource, venueResource } from "./permissions";
import { assertCan, can, hasCapability } from "./policy";

function user(role: RoleName, id = "user-1"): AuthUser {
  return { id, name: "Test", email: `${id}@events.local`, role, phone: null, isActive: true };
}

const admin = user("ADMIN", "admin");
const organizer = user("EVENT_ORGANIZER", "org");
const manager = user("VENUE_MANAGER", "mgr");
const otherManager = user("VENUE_MANAGER", "mgr-2");
const attendee = user("ATTENDEE", "att");

const ownEvent = eventResource({ organizerId: "org", venue: { managerId: "mgr" } });
const otherEvent = eventResource({ organizerId: "someone", venue: { managerId: "mgr-2" } });

describe("hasCapability", () => {
  it("lets organizers create events but not venue managers", () => {
    assert.equal(hasCapability(organizer, "event:create"), true);
    assert.equal(hasCapability(manager, "event:create"), false);
    assert.equal(hasCapability(attendee, "event:create"), false);
  });

  it("lets venue managers approve events", () => {
    assert.equal(hasCapability(manager, "event:approve"), true);
    assert.equal(hasCapability(organizer, "event:approve"), false);
  });

  it("reserves account management for administrators only", () => {
    assert.equal(hasCapability(admin, "user:manage"), true);
    assert.equal(hasCapability(admin, "user:view"), true);
    assert.equal(hasCapability(manager, "user:manage"), false);
    assert.equal(hasCapability(organizer, "user:manage"), false);
    assert.equal(hasCapability(attendee, "user:manage"), false);
  });

  it("does not give administrators business-role powers", () => {
    assert.equal(hasCapability(admin, "event:create"), false);
    assert.equal(hasCapability(admin, "event:approve"), false);
    assert.equal(hasCapability(admin, "venue:create"), false);
  });
});

describe("can with ownership", () => {
  it("lets an organizer edit only their own event", () => {
    assert.equal(can(organizer, "event:update", ownEvent), true);
    assert.equal(can(organizer, "event:update", otherEvent), false);
  });

  it("lets a venue manager approve only events at their venue", () => {
    assert.equal(can(manager, "event:approve", ownEvent), true);
    assert.equal(can(otherManager, "event:approve", ownEvent), false);
  });

  it("lets either party cancel or finalise a shared event", () => {
    for (const capability of ["event:cancel", "event:finalize"] as const) {
      assert.equal(can(organizer, capability, ownEvent), true);
      assert.equal(can(manager, capability, ownEvent), true);
      assert.equal(can(manager, capability, otherEvent), false);
    }
  });

  it("scopes staff booking actions to their own event or venue", () => {
    for (const capability of ["booking:list", "booking:process", "booking:refund", "ticket:verify"] as const) {
      assert.equal(can(organizer, capability, ownEvent), true);
      assert.equal(can(manager, capability, ownEvent), true);
      assert.equal(can(organizer, capability, otherEvent), false);
    }
  });

  it("lets attendees view events without ownership", () => {
    assert.equal(can(attendee, "event:view", otherEvent), true);
  });

  it("scopes venue actions to the owning manager", () => {
    const venue = venueResource({ managerId: "mgr" });
    assert.equal(can(manager, "venue:update", venue), true);
    assert.equal(can(otherManager, "venue:update", venue), false);
    assert.equal(can(organizer, "venue:update", venue), false);
  });
});

describe("assertCan", () => {
  it("throws a 403 AppError when denied", () => {
    assert.throws(
      () => assertCan(manager, "event:create", ownEvent),
      (error: unknown) => error instanceof AppError && error.status === 403,
    );
  });

  it("does not throw when allowed", () => {
    assert.doesNotThrow(() => assertCan(organizer, "event:update", ownEvent));
  });
});
