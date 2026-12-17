import { MAX_ATTEMPTS, RESEND_COOLDOWN_MS } from "../../lib/verificationCode";

/**
 * Pure business rules for email verification. No database, no clock, no
 * email: everything is passed in, so every rule can be unit-tested.
 */
export type AttemptOutcome = "VERIFIED" | "WRONG_CODE" | "EXPIRED" | "TOO_MANY_ATTEMPTS";

export interface AttemptInput {
  now: number;
  expiresAt: number;
  /** Wrong attempts already used on this code, not counting the current one. */
  attempts: number;
  codeMatches: boolean;
}

/**
 * Order matters. Too many attempts is checked first, so a locked code stays
 * locked even if the attacker finally guesses it. Expiry comes next.
 */
export function evaluateAttempt({ now, expiresAt, attempts, codeMatches }: AttemptInput): AttemptOutcome {
  if (attempts >= MAX_ATTEMPTS) return "TOO_MANY_ATTEMPTS";
  if (now >= expiresAt) return "EXPIRED";
  return codeMatches ? "VERIFIED" : "WRONG_CODE";
}

/** Milliseconds until another code may be sent. 0 means it can be sent now. */
export function resendWaitMs(lastSentAt: number | null, now: number): number {
  if (lastSentAt === null) return 0;
  return Math.max(0, lastSentAt + RESEND_COOLDOWN_MS - now);
}
