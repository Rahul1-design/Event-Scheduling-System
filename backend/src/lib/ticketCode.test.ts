import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it } from "node:test";
import { createTicketCode, readTicketCode } from "./ticketCode";

const secret = "unit-test-secret-value";

describe("ticket codes", () => {
  it("round-trips a valid code", () => {
    const id = randomUUID();
    const result = readTicketCode(createTicketCode(id, secret), secret);
    assert.deepEqual(result, { ok: true, ticketId: id });
  });

  it("rejects a code signed with a different secret", () => {
    const code = createTicketCode(randomUUID(), secret);
    assert.deepEqual(readTicketCode(code, "another-secret-value!"), { ok: false });
  });

  it("rejects tampering with the id or the signature", () => {
    const id = randomUUID();
    const code = createTicketCode(id, secret);
    const [, sig] = code.split(".");
    assert.deepEqual(readTicketCode(`${randomUUID()}.${sig}`, secret), { ok: false });
    assert.deepEqual(readTicketCode(`${id}.${sig.slice(0, -2)}AA`, secret), { ok: false });
  });

  it("rejects malformed input", () => {
    for (const bad of ["", "abc", "a.b.c", "not-a-uuid.sig", `${randomUUID()}.`]) {
      assert.deepEqual(readTicketCode(bad, secret), { ok: false });
    }
  });
});
