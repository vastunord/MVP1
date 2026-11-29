import assert from "node:assert/strict";
import { test } from "node:test";
import { canonicalAccountNavigation, productionAccountOrigin } from "../src/lib/auth-navigation.ts";
import { productionAuthOrigin } from "../src/server/auth-readiness.ts";
import { studioReturn } from "../src/lib/studio-return.ts";

const production = { APP_ENV: "production", VERCEL_ENV: "production" };
const deployment = "https://vastunord-a7qh789pn-vastu-nord.vercel.app";

test("Production account navigation reaches the trusted origin before credentials are entered", () => {
  assert.equal(productionAccountOrigin, productionAuthOrigin);
  for (const host of [deployment, "https://vastunord-web-git-feat-v7-brand-photo-entry-vastu-nord.vercel.app"]) {
    for (const path of [
      "/login", "/en/signup", "/forgot-password?intent=room-upload",
      "/en/reset-password?token=fixture-only&returnTo=%2Fapp%2Fprofile",
      "/verify-email", "/en/onboarding", "/app/profile", "/app/dashboard",
      "/en/login?returnTo=%2Fapp%2Frenders%3Fproject%3Dp1%26render%3Dr1",
    ]) {
      for (const method of ["GET", "HEAD"]) {
        const original = new URL(path, host);
        const destination = canonicalAccountNavigation(original, method, production);
        assert.ok(destination);
        assert.equal(destination.origin, productionAuthOrigin);
        assert.equal(destination.pathname, original.pathname);
        assert.equal(destination.search, original.search);
      }
    }
  }
});

test("canonical navigation leaves local testing, other hosts, API callbacks and mutations untouched", () => {
  for (const host of [productionAuthOrigin, "http://127.0.0.1:3114", "http://localhost:3100", "https://other-project.vercel.app", "https://vastunord-a7qh789pn-vastu-nord.vercel.app.attacker.invalid", "https://vastunord-a7qh789pn-nride.vercel.app"]) {
    assert.equal(canonicalAccountNavigation(new URL("/login", host), "GET", production), null);
  }
  for (const env of [{}, { APP_ENV: "development" }, { APP_ENV: "production" }, { APP_ENV: "preview", VERCEL_ENV: "preview" }]) {
    assert.equal(canonicalAccountNavigation(new URL("/login", deployment), "GET", env), null);
  }
  for (const path of ["/login", "/en/forgot-password", "/app/profile"]) {
    assert.equal(canonicalAccountNavigation(new URL(path, deployment), "POST", production), null);
  }
  for (const path of ["/api/auth/sign-in/email", "/api/auth/callback/google?code=fixture", "/api/auth/reset-password/fixture", "/api/billing/webhooks/stripe", "/_next/static/chunk.js", "/application"]) {
    for (const method of ["GET", "POST"]) {
      assert.equal(canonicalAccountNavigation(new URL(path, deployment), method, production), null);
    }
  }
});

test("an external returnTo cannot replace the canonical destination or become a Studio return", () => {
  const destination = canonicalAccountNavigation(new URL("/en/login?returnTo=https%3A%2F%2Fattacker.invalid%2Fapp", deployment), "GET", production);
  assert.equal(destination?.origin, productionAuthOrigin);
  assert.equal(studioReturn(destination?.searchParams.get("returnTo")), null);
});
