import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { changePasswordSchema, setStatusSchema, updateProfileSchema } from "./schemas";

describe("user schemas", () => {
  it("requires at least one profile field", () => {
    assert.equal(updateProfileSchema.safeParse({}).success, false);
    assert.equal(updateProfileSchema.safeParse({ phone: null }).success, true);
  });

  it("requires a new password that is long enough and different", () => {
    assert.equal(changePasswordSchema.safeParse({ currentPassword: "oldpassword", newPassword: "short" }).success, false);
    assert.equal(changePasswordSchema.safeParse({ currentPassword: "samepassword", newPassword: "samepassword" }).success, false);
    assert.equal(changePasswordSchema.safeParse({ currentPassword: "oldpassword", newPassword: "newpassword1" }).success, true);
  });

  it("requires a boolean status", () => {
    assert.equal(setStatusSchema.safeParse({ isActive: "yes" }).success, false);
  });
});
