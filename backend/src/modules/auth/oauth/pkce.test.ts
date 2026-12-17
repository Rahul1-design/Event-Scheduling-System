import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { challengeFor, generateState, generateVerifier, statesMatch } from "./pkce";

describe("challengeFor", () => {
  it("matches the official PKCE test vector from RFC 7636", () => {
    assert.equal(
      challengeFor("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"),
      "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
    );
  });
});

describe("generators", () => {
  it("produce long, URL-safe, different values each time", () => {
    const a = generateVerifier();
    const b = generateVerifier();
    assert.notEqual(a, b);
    assert.match(a, /^[A-Za-z0-9_-]{43,}$/);
    assert.match(generateState(), /^[A-Za-z0-9_-]{30,}$/);
  });
});

describe("statesMatch", () => {
  it("accepts identical states", () => {
    assert.equal(statesMatch("abc123", "abc123"), true);
  });

  it("rejects different, differently sized, or empty states", () => {
    assert.equal(statesMatch("abc123", "abc124"), false);
    assert.equal(statesMatch("abc", "abcd"), false);
    assert.equal(statesMatch("", ""), false);
  });
});
