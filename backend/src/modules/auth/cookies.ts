import type { CookieOptions, Response } from "express";
import { env } from "../../config/env";

/** Cookie helpers shared by the password login and the Google login. */
export const refreshCookieName = "refreshToken";
export const oauthStateCookie = "oauth_state";
export const oauthVerifierCookie = "oauth_verifier";
export const oauthRoleCookie = "oauth_role";

const OAUTH_COOKIE_MAX_AGE_MS = 10 * 60 * 1000;

function refreshCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/v1/auth",
    maxAge: env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
  };
}

export function setRefreshCookie(res: Response, token: string): void {
  res.cookie(refreshCookieName, token, refreshCookieOptions());
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(refreshCookieName, refreshCookieOptions());
}

/**
 * Short-lived cookies that remember the sign-in attempt while the user is on
 * Google's page. sameSite "lax" is required: Google sends the browser back with
 * a normal link click, and "strict" cookies would not be sent on that return trip.
 */
function oauthCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/v1/auth",
    maxAge: OAUTH_COOKIE_MAX_AGE_MS,
  };
}

export function setOAuthCookies(res: Response, values: { state: string; verifier: string; role?: string }): void {
  res.cookie(oauthStateCookie, values.state, oauthCookieOptions());
  res.cookie(oauthVerifierCookie, values.verifier, oauthCookieOptions());
  if (values.role) {
    res.cookie(oauthRoleCookie, values.role, oauthCookieOptions());
  }
}

export function clearOAuthCookies(res: Response): void {
  for (const name of [oauthStateCookie, oauthVerifierCookie, oauthRoleCookie]) {
    res.clearCookie(name, oauthCookieOptions());
  }
}
