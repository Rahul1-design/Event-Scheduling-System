import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hashToken, refreshExpiry } from "./tokens";

describe("refresh tokens", () => {
  it("stores a hash that differs from the raw token", () => {
    const token = "sample-refresh-token";
    const hashed = hashToken(token);
    assert.notEqual(hashed, token);
    assert.equal(hashed, hashToken(token));
    assert.equal(hashed.length, 64);
  });

  it("sets expiry the requested number of days ahead", () => {
    const now = Date.parse("2026-11-15T00:00:00.000Z");
    const expiry = refreshExpiry(7, now);
    assert.equal(expiry.toISOString(), "2026-11-22T00:00:00.000Z");
  });
});
