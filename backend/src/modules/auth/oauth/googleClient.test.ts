import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import { buildAuthUrl, exchangeCode, fetchProfile, GoogleRequestError, type GoogleConfig } from "./googleClient";

let server: Server;
let baseUrl = "";
let lastTokenBody = "";
let lastAuthHeader = "";

before(async () => {
  server = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      res.setHeader("Content-Type", "application/json");
      if (req.url === "/token") {
        lastTokenBody = body;
        const ok = new URLSearchParams(body).get("code") === "good-code";
        res.statusCode = ok ? 200 : 400;
        res.end(JSON.stringify(ok ? { access_token: "tok-123" } : { error: "invalid_grant" }));
      } else if (req.url === "/userinfo") {
        lastAuthHeader = String(req.headers.authorization);
        res.end(JSON.stringify({ sub: "g-1", email: " Student@Example.COM ", email_verified: true, name: "Sita Rai" }));
      } else if (req.url === "/userinfo-bad") {
        res.end(JSON.stringify({ name: "No Email" }));
      } else {
        res.statusCode = 404;
        res.end("{}");
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => {
  server.close();
});

const config = (): GoogleConfig => ({
  clientId: "client-id",
  clientSecret: "client-secret",
  redirectUri: "http://localhost:4000/api/v1/auth/google/callback",
  tokenUrl: `${baseUrl}/token`,
  userInfoUrl: `${baseUrl}/userinfo`,
});

describe("buildAuthUrl", () => {
  it("includes everything Google needs, including state and PKCE", () => {
    const url = new URL(buildAuthUrl(config(), { state: "st", challenge: "ch" }));
    assert.equal(url.origin + url.pathname, "https://accounts.google.com/o/oauth2/v2/auth");
    assert.equal(url.searchParams.get("client_id"), "client-id");
    assert.equal(url.searchParams.get("response_type"), "code");
    assert.equal(url.searchParams.get("scope"), "openid email profile");
    assert.equal(url.searchParams.get("state"), "st");
    assert.equal(url.searchParams.get("code_challenge"), "ch");
    assert.equal(url.searchParams.get("code_challenge_method"), "S256");
    assert.equal(url.searchParams.get("redirect_uri"), "http://localhost:4000/api/v1/auth/google/callback");
  });
});

describe("exchangeCode", () => {
  it("sends the code, secret and PKCE verifier, and returns the access token", async () => {
    const result = await exchangeCode(config(), { code: "good-code", verifier: "my-verifier" });
    assert.equal(result.accessToken, "tok-123");
    const sent = new URLSearchParams(lastTokenBody);
    assert.equal(sent.get("grant_type"), "authorization_code");
    assert.equal(sent.get("client_secret"), "client-secret");
    assert.equal(sent.get("code_verifier"), "my-verifier");
  });

  it("throws a clear error when Google rejects the code", async () => {
    await assert.rejects(exchangeCode(config(), { code: "bad", verifier: "v" }), GoogleRequestError);
  });
});

describe("fetchProfile", () => {
  it("sends the bearer token and normalises the email", async () => {
    const profile = await fetchProfile(config(), "tok-123");
    assert.equal(lastAuthHeader, "Bearer tok-123");
    assert.deepEqual(profile, { sub: "g-1", email: "student@example.com", emailVerified: true, name: "Sita Rai" });
  });

  it("rejects a profile with no email", async () => {
    await assert.rejects(fetchProfile({ ...config(), userInfoUrl: `${baseUrl}/userinfo-bad` }, "t"), GoogleRequestError);
  });
});
