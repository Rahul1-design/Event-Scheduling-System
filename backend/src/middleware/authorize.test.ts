import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { NextFunction, Request, Response } from "express";
import { AppError } from "../lib/errors";
import { authorize } from "./authorize";

function runAuthorize(role: "VENUE_MANAGER" | "EVENT_ORGANIZER" | "ATTENDEE" | null) {
  const req = {
    user: role
      ? {
          id: "user-1",
          name: "Test User",
          email: "test@events.local",
          role,
          phone: null,
          isActive: true,
        }
      : undefined,
  } as Request;
  let captured: unknown;
  const next: NextFunction = (error?: unknown) => {
    captured = error;
  };
  authorize("VENUE_MANAGER")(req, {} as Response, next);
  return captured;
}

describe("authorize", () => {
  it("allows a matching role", () => {
    assert.equal(runAuthorize("VENUE_MANAGER"), undefined);
  });

  it("rejects a signed-in user with a different role", () => {
    const error = runAuthorize("ATTENDEE");
    assert.ok(error instanceof AppError);
    assert.equal(error.status, 403);
    assert.equal(error.code, "FORBIDDEN");
  });

  it("rejects a missing user", () => {
    const error = runAuthorize(null);
    assert.ok(error instanceof AppError);
    assert.equal(error.status, 401);
    assert.equal(error.code, "UNAUTHORIZED");
  });
});
