/**
 * Talks to Google over HTTPS. Uses Node's built-in fetch, so no extra package
 * is needed. Everything it needs is passed in, which keeps it testable.
 */
export interface GoogleConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  authUrl?: string;
  tokenUrl?: string;
  userInfoUrl?: string;
}

export interface GoogleProfile {
  /** Google's permanent id for this person. It never changes, even if their email does. */
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
}

const DEFAULTS = {
  authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
  tokenUrl: "https://oauth2.googleapis.com/token",
  userInfoUrl: "https://openidconnect.googleapis.com/v1/userinfo",
};

const REQUEST_TIMEOUT_MS = 10_000;

export class GoogleRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GoogleRequestError";
  }
}

/** The address of Google's "choose an account" page. */
export function buildAuthUrl(config: GoogleConfig, params: { state: string; challenge: string }): string {
  const url = new URL(config.authUrl ?? DEFAULTS.authUrl);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", params.state);
  url.searchParams.set("code_challenge", params.challenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

/** Swaps the one-time code Google sent back for an access token. */
export async function exchangeCode(
  config: GoogleConfig,
  input: { code: string; verifier: string },
): Promise<{ accessToken: string }> {
  const response = await fetch(config.tokenUrl ?? DEFAULTS.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: input.code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: "authorization_code",
      code_verifier: input.verifier,
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new GoogleRequestError(`Google token request failed with status ${response.status}`);
  }
  const data = (await response.json()) as { access_token?: unknown };
  if (typeof data.access_token !== "string") {
    throw new GoogleRequestError("Google did not return an access token");
  }
  return { accessToken: data.access_token };
}

/** Reads the signed-in person's name and email from Google. */
export async function fetchProfile(config: GoogleConfig, accessToken: string): Promise<GoogleProfile> {
  const response = await fetch(config.userInfoUrl ?? DEFAULTS.userInfoUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new GoogleRequestError(`Google profile request failed with status ${response.status}`);
  }

  const data = (await response.json()) as Record<string, unknown>;
  if (typeof data.sub !== "string" || typeof data.email !== "string") {
    throw new GoogleRequestError("Google profile is missing the id or email");
  }
  return {
    sub: data.sub,
    email: data.email.trim().toLowerCase(),
    emailVerified: data.email_verified === true,
    name: typeof data.name === "string" ? data.name : "",
  };
}
