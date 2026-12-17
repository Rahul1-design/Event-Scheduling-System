import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CODE_TTL_MS, MAX_ATTEMPTS, RESEND_COOLDOWN_MS } from "../../lib/verificationCode";
import { evaluateAttempt, resendWaitMs } from "./verificationRules";

const now = 1_000_000;
const base = { now, expiresAt: now + CODE_TTL_MS, attempts: 0, codeMatches: true };

describe("evaluateAttempt", () => {
  it("verifies a correct, unexpired code", () => {
    assert.equal(evaluateAttempt(base), "VERIFIED");
  });

  it("reports a wrong code", () => {
    assert.equal(evaluateAttempt({ ...base, codeMatches: false }), "WRONG_CODE");
  });

  it("rejects an expired code even if it is correct", () => {
    assert.equal(evaluateAttempt({ ...base, expiresAt: now - 1 }), "EXPIRED");
    assert.equal(evaluateAttempt({ ...base, expiresAt: now }), "EXPIRED");
  });

  it("allows the last permitted attempt", () => {
    assert.equal(evaluateAttempt({ ...base, attempts: MAX_ATTEMPTS - 1 }), "VERIFIED");
  });

  it("locks the code after too many wrong attempts, even for the right code", () => {
    assert.equal(evaluateAttempt({ ...base, attempts: MAX_ATTEMPTS }), "TOO_MANY_ATTEMPTS");
  });

  it("reports the lockout before the expiry", () => {
    assert.equal(evaluateAttempt({ ...base, attempts: MAX_ATTEMPTS, expiresAt: now - 1 }), "TOO_MANY_ATTEMPTS");
  });
});

describe("resendWaitMs", () => {
  it("allows the first send immediately", () => {
    assert.equal(resendWaitMs(null, now), 0);
  });

  it("makes the user wait right after a send", () => {
    assert.equal(resendWaitMs(now, now), RESEND_COOLDOWN_MS);
    assert.equal(resendWaitMs(now - 20_000, now), RESEND_COOLDOWN_MS - 20_000);
  });

  it("allows a resend once the cooldown has passed", () => {
    assert.equal(resendWaitMs(now - RESEND_COOLDOWN_MS, now), 0);
    assert.equal(resendWaitMs(now - RESEND_COOLDOWN_MS - 5_000, now), 0);
  });
});
