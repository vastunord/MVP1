import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import {
  authReadiness,
  oauthConfiguration,
} from "../src/server/auth-readiness.ts";

const origin = "https://vastunord-auth.example.invalid";
const email = {
  BETTER_AUTH_URL: origin,
  BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
  DATABASE_URL: "postgres://local@localhost/fixture",
  AUTH_EMAIL_PROVIDER: "resend",
  RESEND_API_KEY: "fixture",
  AUTH_EMAIL_FROM: "fixture@example.invalid",
};
const configured = {
  ...email,
  GOOGLE_OAUTH_ENABLED: "true",
  GOOGLE_CLIENT_ID: "google-test",
  GOOGLE_CLIENT_SECRET: "fixture",
  GITHUB_OAUTH_ENABLED: "true",
  GITHUB_CLIENT_ID: "github-test",
  GITHUB_CLIENT_SECRET: "fixture",
  APPLE_OAUTH_ENABLED: "true",
  APPLE_CLIENT_ID: "no.vastu.test",
  APPLE_CLIENT_SECRET: "unused",
};

test("optional providers gate independently of working email authentication", () => {
  assert.deepEqual(authReadiness(email).providers, []);
  assert.deepEqual(authReadiness(configured).providers, ["google"]);
  assert.deepEqual(authReadiness({...configured, GOOGLE_OAUTH_ENABLED:"false"}).providers, []);
  assert.deepEqual(authReadiness({...configured, GOOGLE_CLIENT_SECRET:""}).providers, []);
  assert.equal(
    authReadiness({
      ...configured,
      APP_ENV: "development",
      VERCEL_ENV: "preview",
    }).ready,
    false,
  );
  assert.equal(
    authReadiness({
      ...configured,
      APP_ENV: "production",
      VERCEL_ENV: "production",
      AUTH_ENABLED: "false",
    }).ready,
    false,
  );
});

test("Better Auth starts each browser flow and rejects provider cancellations without creating accounts", async () => {
  const config = oauthConfiguration(configured);
  const records = { verification: [], user: [], account: [], session: [] };
  const auth = betterAuth({
    ...config,
    database: memoryAdapter(records),
    baseURL: origin,
    secret: email.BETTER_AUTH_SECRET,
    account: {
      accountLinking: { enabled: false },
      storeStateStrategy: "database",
      skipStateCookieCheck: false,
    },
    logger: { disabled: true },
  });
  const authorizeHosts = {
    google: "accounts.google.com",
    github: "github.com",
    apple: "appleid.apple.com",
  };
  for (const provider of ["google", "github", "apple"] as const) {
    const response = await auth.handler(
      new Request(origin + "/api/auth/sign-in/social", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: origin },
        body: JSON.stringify({
          provider,
          callbackURL: "/app",
          errorCallbackURL: "/en/login?oauth=incomplete",
          disableRedirect: true,
        }),
      }),
    );
    if (provider !== "google") {
      assert.ok(response.status >= 400 && response.status < 500);
      continue;
    }
    assert.equal(response.status, 200);
    const destination = new URL((await response.json()).url);
    assert.equal(destination.hostname, authorizeHosts[provider]);
    const callback = origin + "/api/auth/callback/" + provider;
    assert.equal(destination.searchParams.get("redirect_uri"), callback);
    const state = destination.searchParams.get("state");
    assert.ok(state);
    const cookie = response.headers.getSetCookie().find((entry) => entry.includes(".state="));
    assert.ok(cookie);
    const cancellation = new URL(callback);
    cancellation.searchParams.set("error", "access_denied");
    cancellation.searchParams.set("state", state);
    const denied = await auth.handler(new Request(cancellation, { headers: { Cookie: cookie.split(";")[0] } }));
    assert.equal(denied.status, 302);
    const returned = new URL(denied.headers.get("location")!, origin);
    assert.equal(returned.pathname, "/en/login");
    assert.equal(returned.searchParams.get("error"), "access_denied");
    assert.equal(records.user.length + records.account.length + records.session.length, 0);
    const forged = new URL(callback);
    forged.searchParams.set("code", "synthetic-code");
    forged.searchParams.set("state", "invalid-state");
    const rejected = await auth.handler(new Request(forged, { headers: { Cookie: cookie.split(";")[0] } }));
    assert.equal(rejected.status, 302);
    assert.equal(records.user.length + records.account.length + records.session.length, 0);

  }
});

test("social sign-in rejects an external callback destination", async () => {
  const records = { verification: [], user: [], account: [], session: [] };
  const auth = betterAuth({
    ...oauthConfiguration(configured),
    database: memoryAdapter(records),
    baseURL: origin,
    secret: email.BETTER_AUTH_SECRET,
    account: { accountLinking: { enabled: false }, storeStateStrategy: "database", skipStateCookieCheck: false },
    logger: { disabled: true },
  });
  for (const field of ["callbackURL", "errorCallbackURL"] as const) {
    const body = { provider: "google", callbackURL: "/app", errorCallbackURL: "/en/login?oauth=incomplete", disableRedirect: true, [field]: "https://untrusted.example.invalid/return" };
    const response = await auth.handler(new Request(origin + "/api/auth/sign-in/social", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify(body),
    }));
    assert.equal(response.status, 403, `${field} must not accept an external origin`);
    assert.equal(records.user.length + records.account.length + records.session.length, 0);
  }
});
