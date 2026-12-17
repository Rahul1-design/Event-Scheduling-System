import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { loginSchema, registerSchema, resendVerificationSchema, verifyEmailSchema } from "./schemas";

describe("auth schemas", () => {
  it("accepts an organizer registration and normalizes email", () => {
    const parsed = registerSchema.parse({
      name: "Ada Organizer",
      email: "Ada@Events.Local",
      password: "correct-horse",
      role: "EVENT_ORGANIZER",
    });
    assert.equal(parsed.email, "ada@events.local");
    assert.equal(parsed.role, "EVENT_ORGANIZER");
  });

  it("accepts a venue manager registration and rejects admin self-registration", () => {
    const manager = registerSchema.safeParse({
      name: "Manager",
      email: "manager@events.local",
      password: "correct-horse",
      role: "VENUE_MANAGER",
    });
    assert.equal(manager.success, true);

    const admin = registerSchema.safeParse({
      name: "Admin",
      email: "admin@events.local",
      password: "correct-horse",
      role: "ADMIN",
    });
    assert.equal(admin.success, false);
  });

  it("rejects short passwords", () => {
    const result = registerSchema.safeParse({
      name: "Attendee",
      email: "attendee@events.local",
      password: "short",
      role: "ATTENDEE",
    });
    assert.equal(result.success, false);
  });

  it("rejects login without a password", () => {
    const result = loginSchema.safeParse({
      email: "ada@events.local",
      password: "",
    });
    assert.equal(result.success, false);
  });
});

describe("email verification schemas", () => {
  it("accepts exactly six digits and normalises the email", () => {
    const parsed = verifyEmailSchema.parse({ email: " Student@Example.COM ", code: "042917" });
    assert.equal(parsed.email, "student@example.com");
    assert.equal(parsed.code, "042917");
  });

  it("rejects codes that are not six digits", () => {
    for (const code of ["12345", "1234567", "12345a", "12 456", ""]) {
      assert.equal(verifyEmailSchema.safeParse({ email: "a@b.com", code }).success, false, code);
    }
  });

  it("requires a valid email to resend", () => {
    assert.equal(resendVerificationSchema.safeParse({ email: "nope" }).success, false);
    assert.equal(resendVerificationSchema.safeParse({ email: "a@b.com" }).success, true);
  });
});
