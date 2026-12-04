// Operator-only Vercel build entry. No HTTP route imports this module.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { fundingFields, readFundingTerms, FundingConflict } from "./noncommercial-budget.mjs";
import { verifyTestRenderQuote } from "../src/server/mnml-test-quote.ts";
import { isProductionDatabase, productionRuntimeRole } from "../src/server/production-target.ts";

import { branch, endpoint, neonReader, verifyNeonMetadata } from "./neon-metadata.mjs";

const role = "vastunord_prod_migrator";
const host = endpoint + ".c-10.eu-central-1.aws.neon.tech";

export function pinnedPassword(uri) {
  let parsed;
  try { parsed = new URL(uri); } catch { throw Error("Invalid migrator URI"); }
  if (!["postgresql:", "postgres:"].includes(parsed.protocol) || parsed.hostname !== host ||
      parsed.pathname !== "/neondb" || parsed.username !== role || !parsed.password ||
      (parsed.port && parsed.port !== "5432") || parsed.hash ||
      !["require", "verify-full"].includes(parsed.searchParams.get("sslmode")))
    throw Error("Unexpected direct migrator target");
  return decodeURIComponent(parsed.password);
}

export async function runOperator(env, http = fetch, invoke = runPinned, checkRuntime = verifyRuntimeIdentity) {
  const operation = env.VN_NEON_OPERATOR;
  if (!["apply-reviewed", "enroll-verified", "inspect-reviewed", "fund-noncommercial","newsletter-grants","apply-provider-ledger"].includes(operation)) return;
  if (env.VERCEL_ENV !== "production" || env.APP_ENV !== "production" ||
      env.VERCEL_PROJECT_ID !== "prj_LyZA1xMnM4efg5U8SIAfGD4GIDc0")
    throw Error("Unexpected operator project");
  if (operation === "fund-noncommercial") {
    const terms=readFundingTerms(env);
    if (env.VN_REQUIRE_MNML_FUNDING_PROBE==="1") {
      const key=env.MNMLAPI?.trim() || env.MNML_API_KEY?.trim();
      const verified=key ? await verifyTestRenderQuote(key,http,2,terms.attempts).catch(()=>null) : null;
      if (verified!==99000 || BigInt(terms.cap)!==BigInt(terms.attempts*verified))
        throw Error("Unexpected approved funding quote or balance");
    }
  }
  if (operation === "apply-provider-ledger") {
    const key=env.MNMLAPI?.trim() || env.MNML_API_KEY?.trim();
    if (!key || await verifyTestRenderQuote(key,http,2,5,true)!==99000)
      throw Error("MNML public funding could not be verified");
  }
  const binding = env.NeonCodexAdmin?.trim();
  if (!binding) throw Error("NeonCodexAdmin unavailable in operator context");
  if (/^postgres(ql)?:/i.test(binding))
    throw Error("NeonCodexAdmin is a database URI; independent recovery metadata unavailable in this binding");
  const read = neonReader(binding, http);
  await verifyNeonMetadata(read);
  const query = new URLSearchParams({ branch_id: branch, endpoint_id: endpoint, database_name: "neondb",
    role_name: role, pooled: "false" });
  const password = pinnedPassword((await read("/connection_uri?" + query, "migrator binding")).uri);
  invoke("--status", password);
  await checkRuntime(env.DATABASE_URL);
  if (operation === "apply-provider-ledger") {
    invoke("--apply-provider-ledger",password);
    invoke("--status",password);
    return;
  }
  if (operation === "newsletter-grants") {
    invoke("--newsletter-grants",password);
    return;
  }
  if (operation === "inspect-reviewed") {
    if(env.VN_RESOLVE_REPORT_OPERATOR) {
      if(!["contact","operator"].includes(env.VN_RESOLVE_REPORT_OPERATOR)) throw Error("Unexpected report operator selection");
      invoke("--resolve-report-operator",password,{VN_RESOLVE_REPORT_OPERATOR:env.VN_RESOLVE_REPORT_OPERATOR});
    }
    if (env.VN_CHECK_DEPLOYED_RENDER_SCHEDULER === "1")
      await checkDeployedRenderScheduler(env.CRON_SECRET, http);
    return;
  }
  if (operation === "fund-noncommercial") {
    const terms = Object.fromEntries(fundingFields.map(key => [key, env[key]]));
    invoke("--fund-noncommercial", password, terms);
    return;
  }
  const modes = operation === "enroll-verified" ? ["--enroll-tester", "--status"] : ["--apply", "--runtime-grants", "--status"];
  for (const mode of modes) invoke(mode, password);
  if (operation === "apply-reviewed" && env.VN_APPLY_NEWSLETTER_GRANTS === "1")
    invoke("--newsletter-grants",password);
}

// Explicit operator invocation of the currently promoted reconciliation handler.
// It polls jobs that already have a provider reference. It cannot submit a render.
export async function checkDeployedRenderScheduler(secret, http = fetch) {
  if (!secret) throw Error("Missing scheduler binding");
  const reply = await http("https://vastunord-web.vercel.app/api/internal/render-reconcile", {
    headers: { Authorization: "Bearer " + secret },
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(65000),
  });
  if (!reply.ok) throw Error("Unexpected render scheduler HTTP " + reply.status);
  const { checked, completed } = await reply.json();
  if (![0, 1].includes(checked) || ![0, 1].includes(completed) || completed > checked)
    throw Error("Unexpected render scheduler result");
  console.log("Deployed render scheduler authenticated. Checked:", checked, "completed:", completed);
}

async function verifyRuntimeIdentity(value) {
  if (!isProductionDatabase(value)) throw Error("Unexpected runtime connection binding");
  const url = new URL(value);
  const client = new pg.Client({
    host: url.hostname, database: "neondb", user: productionRuntimeRole,
    password: decodeURIComponent(url.password), ssl: {rejectUnauthorized: true},
    connectionTimeoutMillis: 10000, statement_timeout: 5000,
  });
  try {
    await client.connect();
    await client.query("BEGIN READ ONLY");
    const {rows: [row]} = await client.query(`SELECT current_database()='neondb'
      AND current_user=$1 AND current_setting('neon.branch_id',true)=$2
      AND current_setting('neon.endpoint_id',true)=$3
      AND has_database_privilege(current_user,current_database(),'CONNECT')
      AND has_schema_privilege(current_user,'public','USAGE')
      AND NOT has_schema_privilege(current_user,'public','CREATE')
      AND NOT has_database_privilege(current_user,current_database(),'CREATE')
      AND NOT pg_has_role(current_user,'neon_superuser','MEMBER')
      AND rolcanlogin AND NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
      AS limited FROM pg_roles WHERE rolname=current_user`, [productionRuntimeRole, branch, endpoint]);
    if (row?.limited !== true) throw Error();
    await client.query("ROLLBACK");
    console.log("Verified separate Production runtime connection and limited privileges before DDL.");
  } catch {
    throw Error("Unexpected runtime identity, permissions or connection failure before DDL");
  } finally { await client.end().catch(() => {}); }
}

function runPinned(mode, password, funding = {}) {
  // The reviewed runner consumes standard input. Only nonsecret diagnostic text
  // from that runner goes to the build log. Prisma uses the pinned direct host.
  const childEnv = Object.fromEntries(["PATH","Path","SystemRoot","TEMP","TMP","HOME","LANG"]
    .filter(key => process.env[key]).map(key => [key, process.env[key]]));
  const result = spawnSync(process.execPath, [fileURLToPath(new URL("./production-migrations.mjs", import.meta.url)), mode],
    { input: password, env: {...childEnv, ...funding}, stdio: ["pipe", "inherit", "inherit"], timeout: 155000 });
  if (result.status !== 0) throw Error("Pinned migration runner failed at " + mode);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { await runOperator(process.env); } catch (error) {
    const safe = /^(NeonCodexAdmin |Neon API |Pinned migration runner failed at |Unexpected |Invalid migrator URI)/;
    console.error(error instanceof FundingConflict || safe.test(error.message) ? error.message : "Protected Neon request failed before completion");
    process.exitCode = 1;
  }
}
