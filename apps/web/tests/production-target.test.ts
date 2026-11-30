import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  isProductionDatabase,
  productionPool,
  productionRuntimeRole,
  productionBindingChecks,
} from "../src/server/production-target.ts";
test("Production refuses Development, owners, alternate databases and connection overrides", () => {
  const scoped = new URL(
    "postgres://" +
      productionRuntimeRole +
      ":fixture@" +
      productionPool +
      "/neondb?sslmode=require&channel_binding=require",
  );
  assert.equal(isProductionDatabase(scoped.href), true);
  for (const [key, value] of Object.entries({
    hostname: "localhost",
    username: "neondb_owner",
    password: "",
    port: "5433",
    pathname: "/postgres",
    search: "?sslmode=disable",
  })) {
    const other = new URL(scoped);
    Reflect.set(other, key, value);
    assert.equal(isProductionDatabase(other.href), false, key);
  }
  assert.equal(isProductionDatabase(scoped.href + "&host=localhost"), false);
  assert.equal(isProductionDatabase(scoped.href + "&sslmode=disable"), false);
});
test("binding diagnostics report only boolean checks", () => {
  const url = `postgres://${productionRuntimeRole}:fixture@${productionPool}/neondb?channel_binding=require&sslmode=require`;
  assert.ok(Object.values(productionBindingChecks(url)).every(Boolean));
  assert.equal(productionBindingChecks(url.replace(productionPool, "example.com")).host, false);
  assert.equal(productionBindingChecks("invalid").parseable, false);
  assert.equal(JSON.stringify(productionBindingChecks(url)).includes("fixture"), false);
});

test("a cold server can start while an enabled release still fails its database preflight", () => {
  const cwd = fileURLToPath(new URL("../", import.meta.url));
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: "production",
    PATH: process.env.PATH, SystemRoot: process.env.SystemRoot,
    VERCEL_ENV: "production", APP_ENV: "production", NEXT_RUNTIME: "nodejs",
    VERCEL_PROJECT_ID: "prj_LyZA1xMnM4efg5U8SIAfGD4GIDc0",
    VN_VERIFY_RELEASE: "1", MEDIA_RECONCILIATION_ENABLED: "true",
  };
  const startup = spawnSync(process.execPath, ["--experimental-strip-types", "--input-type=module", "-e",
    "import { existsSync } from 'node:fs'; if (existsSync('src/instrumentation.ts')) await (await import('./src/instrumentation.ts')).register?.();"],
    { cwd, env, encoding: "utf8" });
  assert.equal(startup.status, 0, startup.stderr);
  const buildCheck = spawnSync(process.execPath, ["--experimental-strip-types", "scripts/verify-production-target.mjs"], { cwd, env, encoding: "utf8" });
  assert.equal(buildCheck.status, 1);
  assert.match(buildCheck.stderr, /Cannot enable Production services on an unverified database/);
});
