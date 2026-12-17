import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { decideGoogleSignIn, type DecisionInput, type KnownUser } from "./signInDecision";

const verified = (id = "u1", isActive = true): KnownUser => ({ id, isActive, emailVerifiedAt: new Date() });
const unverified = (id = "u2"): KnownUser => ({ id, isActive: true, emailVerifiedAt: null });

const base: DecisionInput = { googleEmailVerified: true, linkedUser: null, emailUser: null, role: undefined };

describe("decideGoogleSignIn", () => {
  it("rejects when Google has not verified the email", () => {
    assert.deepEqual(decideGoogleSignIn({ ...base, googleEmailVerified: false, linkedUser: verified() }), {
      action: "REJECT",
      reason: "GOOGLE_EMAIL_UNVERIFIED",
    });
  });

  it("signs in a returning Google user", () => {
    assert.deepEqual(decideGoogleSignIn({ ...base, linkedUser: verified("abc") }), { action: "SIGN_IN", userId: "abc" });
  });

  it("blocks a deactivated user, whether found by Google link or by email", () => {
    const off = verified("x", false);
    assert.deepEqual(decideGoogleSignIn({ ...base, linkedUser: off }), { action: "REJECT", reason: "ACCOUNT_DISABLED" });
    assert.deepEqual(decideGoogleSignIn({ ...base, emailUser: off }), { action: "REJECT", reason: "ACCOUNT_DISABLED" });
  });

  it("links Google to an existing verified account with the same email", () => {
    assert.deepEqual(decideGoogleSignIn({ ...base, emailUser: verified("abc") }), { action: "LINK", userId: "abc" });
  });

  it("links to an UNVERIFIED account but resets its password, so a pretender loses access", () => {
    assert.deepEqual(decideGoogleSignIn({ ...base, emailUser: unverified("p") }), {
      action: "LINK_AND_RESET_PASSWORD",
      userId: "p",
    });
  });

  it("creates a new account when a role was chosen", () => {
    assert.deepEqual(decideGoogleSignIn({ ...base, role: "EVENT_ORGANIZER" }), { action: "CREATE", role: "EVENT_ORGANIZER" });
    assert.deepEqual(decideGoogleSignIn({ ...base, role: "ATTENDEE" }), { action: "CREATE", role: "ATTENDEE" });
  });

  it("does not guess a role: unknown people without a role are rejected", () => {
    assert.deepEqual(decideGoogleSignIn(base), { action: "REJECT", reason: "NO_ACCOUNT" });
  });

  it("prefers the Google link over a same-email account", () => {
    assert.deepEqual(decideGoogleSignIn({ ...base, linkedUser: verified("linked"), emailUser: verified("other") }), {
      action: "SIGN_IN",
      userId: "linked",
    });
  });
});
