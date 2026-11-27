import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * E-ticket codes look like `<ticketId>.<signature>`. The signature is an
 * HMAC of the ticket id, so a code cannot be forged without the server secret,
 * and a scanner can reject fake codes before touching the database.
 */
const SIGNATURE_BYTES = 16;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function signature(ticketId: string, secret: string): Buffer {
  return createHmac("sha256", secret).update(ticketId).digest().subarray(0, SIGNATURE_BYTES);
}

export function createTicketCode(ticketId: string, secret: string): string {
  return `${ticketId}.${signature(ticketId, secret).toString("base64url")}`;
}

export type ParsedTicketCode = { ok: true; ticketId: string } | { ok: false };

export function readTicketCode(code: string, secret: string): ParsedTicketCode {
  const parts = code.trim().split(".");
  if (parts.length !== 2) return { ok: false };
  const [ticketId, provided] = parts;
  if (!UUID_PATTERN.test(ticketId)) return { ok: false };

  const expected = signature(ticketId, secret);
  const actual = Buffer.from(provided, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return { ok: false };
  }
  return { ok: true, ticketId: ticketId.toLowerCase() };
}
