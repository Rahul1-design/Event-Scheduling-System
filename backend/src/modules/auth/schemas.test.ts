import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { loginSchema, registerSchema } from "./schemas";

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

  it("rejects venue manager self-registration and short passwords", () => {
    const result = registerSchema.safeParse({
      name: "Manager",
      email: "manager@events.local",
      password: "short",
      role: "VENUE_MANAGER",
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
