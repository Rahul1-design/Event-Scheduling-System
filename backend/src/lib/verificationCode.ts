import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

/**
 * One-time email verification codes.
 *
 * A 6-digit code has only 1,000,000 possibilities, so a plain hash would be
 * easy to reverse if the database leaked. We use HMAC with a server secret
 * instead: without the secret, the stored hash is useless to an attacker.
 */
export const CODE_LENGTH = 6;
export const CODE_TTL_MS = 10 * 60 * 1000;
export const MAX_ATTEMPTS = 5;
export const RESEND_COOLDOWN_MS = 60 * 1000;

/** Cryptographically secure random code. Math.random() is predictable, so never use it here. */
export function generateCode(): string {
  return String(randomInt(0, 10 ** CODE_LENGTH)).padStart(CODE_LENGTH, "0");
}

export function hashCode(code: string, secret: string): string {
  return createHmac("sha256", secret).update(code).digest("hex");
}

/** Constant-time comparison, so response timing leaks nothing about the code. */
export function codesMatch(code: string, expectedHash: string, secret: string): boolean {
  const actual = Buffer.from(hashCode(code, secret), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
