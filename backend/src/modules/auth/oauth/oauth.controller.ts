import type { Request, Response } from "express";
import { z } from "zod";
import { env } from "../../../config/env";
import { asyncHandler } from "../../../middleware/asyncHandler";
import {
  clearOAuthCookies,
  oauthRoleCookie,
  oauthStateCookie,
  oauthVerifierCookie,
  setOAuthCookies,
  setRefreshCookie,
} from "../cookies";
import { buildAuthUrl, exchangeCode, fetchProfile } from "./googleClient";
import { getGoogleConfig, OAuthSignInError, signInWithGoogle } from "./oauth.service";
import { challengeFor, generateState, generateVerifier, statesMatch } from "./pkce";

const roleSchema = z.enum(["EVENT_ORGANIZER", "ATTENDEE", "VENUE_MANAGER"]);

/** Full address of a page in the frontend. */
function frontendUrl(path: string): string {
  return new URL(path, env.CORS_ORIGIN).toString();
}

/** The frontend uses this to decide whether to show the Google button. */
export const providers = asyncHandler(async (_req: Request, res: Response) => {
  res.json({ google: getGoogleConfig() !== null });
});

/** Step 1: send the browser to Google. */
export const googleStart = asyncHandler(async (req: Request, res: Response) => {
  const config = getGoogleConfig();
  if (!config) {
    res.redirect(frontendUrl("/login?error=google_failed"));
    return;
  }

  // The role is only used if this turns out to be a brand-new account.
  const role = roleSchema.safeParse(req.query.role);
  const state = generateState();
  const verifier = generateVerifier();

  setOAuthCookies(res, { state, verifier, role: role.success ? role.data : undefined });
  res.redirect(buildAuthUrl(config, { state, challenge: challengeFor(verifier) }));
});

/** Step 2: Google sends the browser back here with a one-time code. */
export const googleCallback = asyncHandler(async (req: Request, res: Response) => {
  const fail = (code: string) => res.redirect(frontendUrl(`/login?error=${code}`));

  const cookieState = req.cookies?.[oauthStateCookie] as string | undefined;
  const verifier = req.cookies?.[oauthVerifierCookie] as string | undefined;
  const roleCookie = roleSchema.safeParse(req.cookies?.[oauthRoleCookie]);
  clearOAuthCookies(res);

  try {
    const config = getGoogleConfig();
    if (!config) return fail("google_failed");

    if (typeof req.query.error === "string") {
      return fail(req.query.error === "access_denied" ? "google_denied" : "google_failed");
    }

    const { code, state } = req.query;
    if (typeof code !== "string" || typeof state !== "string" || !cookieState || !verifier) {
      return fail("google_failed");
    }
    if (!statesMatch(state, cookieState)) {
      return fail("google_failed");
    }

    const { accessToken } = await exchangeCode(config, { code, verifier });
    const profile = await fetchProfile(config, accessToken);
    const session = await signInWithGoogle(profile, roleCookie.success ? roleCookie.data : undefined);

    // The frontend finds the session by itself: it asks /auth/refresh on load, and this cookie answers.
    setRefreshCookie(res, session.refreshToken);
    return res.redirect(frontendUrl("/dashboard"));
  } catch (error) {
    if (error instanceof OAuthSignInError) return fail(error.code);
    console.error("Google sign-in failed", error);
    return fail("google_failed");
  }
});
