import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { deriveEventPhase, isTerminal, type LifecycleEvent } from "./eventLifecycle";

const H = 3600_000;
const now = new Date(1_000 * H);

function event(overrides: Partial<LifecycleEvent> = {}): LifecycleEvent {
  return {
    status: "SCHEDULED",
    startsAt: new Date(now.getTime() + 10 * H),
    endsAt: new Date(now.getTime() + 12 * H),
    ...overrides,
  };
}

describe("deriveEventPhase", () => {
  it("mirrors workflow statuses", () => {
    for (const status of ["DRAFT", "PENDING_APPROVAL", "REJECTED", "CANCELLED", "COMPLETED", "NOT_HELD"] as const) {
      const view = deriveEventPhase(event({ status }), now);
      assert.equal(view.phase, status);
      assert.equal(view.outcomePending, false);
      assert.equal(view.canFinalize, false);
    }
  });

  it("is upcoming before the start", () => {
    const view = deriveEventPhase(event(), now);
    assert.equal(view.phase, "UPCOMING");
    assert.equal(view.outcomePending, false);
    assert.equal(view.canFinalize, false);
  });

  it("is in progress between start and end", () => {
    const view = deriveEventPhase(event({ startsAt: new Date(now.getTime() - H), endsAt: new Date(now.getTime() + H) }), now);
    assert.equal(view.phase, "IN_PROGRESS");
    assert.equal(view.canFinalize, false);
  });

  it("is awaiting outcome once the end time has passed", () => {
    const view = deriveEventPhase(event({ startsAt: new Date(now.getTime() - 2 * H), endsAt: new Date(now.getTime() - H) }), now);
    assert.equal(view.phase, "AWAITING_OUTCOME");
    assert.equal(view.outcomePending, true);
    assert.equal(view.canFinalize, true);
  });

  it("treats the start boundary as in progress", () => {
    const view = deriveEventPhase(event({ startsAt: now, endsAt: new Date(now.getTime() + H) }), now);
    assert.equal(view.phase, "IN_PROGRESS");
  });

  it("treats the end boundary as awaiting outcome", () => {
    const view = deriveEventPhase(event({ startsAt: new Date(now.getTime() - H), endsAt: now }), now);
    assert.equal(view.phase, "AWAITING_OUTCOME");
  });

  it("does not finalize a scheduled event with missing times", () => {
    const view = deriveEventPhase(event({ startsAt: null, endsAt: null }), now);
    assert.equal(view.phase, "UPCOMING");
    assert.equal(view.canFinalize, false);
  });
});

describe("isTerminal", () => {
  it("recognises terminal statuses", () => {
    assert.equal(isTerminal("CANCELLED"), true);
    assert.equal(isTerminal("COMPLETED"), true);
    assert.equal(isTerminal("NOT_HELD"), true);
    assert.equal(isTerminal("SCHEDULED"), false);
    assert.equal(isTerminal("DRAFT"), false);
  });
});
