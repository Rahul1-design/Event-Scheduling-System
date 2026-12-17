import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Helpers that protect the Google sign-in redirect.
 *
 *  - `state` is a random value we send to Google and must get back unchanged.
 *    It proves the browser that returns is the same one that started sign-in
 *    (this blocks cross-site request forgery).
 *  - PKCE: we make a secret `verifier`, send only its hash (the `challenge`),
 *    and reveal the verifier when swapping the code for tokens. A stolen code
 *    is useless without the verifier.
 */
export function generateState(): string {
  return randomBytes(24).toString("base64url");
}

export function generateVerifier(): string {
  return randomBytes(32).toString("base64url");
}

export function challengeFor(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

/** Constant-time comparison of the state from the URL and the one in our cookie. */
export function statesMatch(fromUrl: string, fromCookie: string): boolean {
  const a = Buffer.from(fromUrl);
  const b = Buffer.from(fromCookie);
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
}
