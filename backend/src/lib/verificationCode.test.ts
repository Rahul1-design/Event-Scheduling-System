import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CODE_LENGTH, codesMatch, generateCode, hashCode } from "./verificationCode";

const secret = "unit-test-secret-value";

describe("generateCode", () => {
  it("always returns exactly 6 digits, including leading zeros", () => {
    for (let i = 0; i < 500; i += 1) {
      assert.match(generateCode(), new RegExp(`^\\d{${CODE_LENGTH}}$`));
    }
  });

  it("does not return the same code every time", () => {
    const codes = new Set(Array.from({ length: 50 }, () => generateCode()));
    assert.ok(codes.size > 1);
  });
});

describe("hashCode and codesMatch", () => {
  it("accepts the right code", () => {
    assert.equal(codesMatch("123456", hashCode("123456", secret), secret), true);
  });

  it("rejects a wrong code", () => {
    assert.equal(codesMatch("123457", hashCode("123456", secret), secret), false);
  });

  it("rejects a hash made with a different secret", () => {
    assert.equal(codesMatch("123456", hashCode("123456", "another-secret-value"), secret), false);
  });

  it("never stores the code itself", () => {
    assert.ok(!hashCode("123456", secret).includes("123456"));
  });

  it("rejects a malformed stored hash instead of throwing", () => {
    assert.equal(codesMatch("123456", "not-hex", secret), false);
    assert.equal(codesMatch("123456", "", secret), false);
  });
});
