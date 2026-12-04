import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import pg from "pg";
import { resolveReportOperator } from "./resolve-report-operator.mjs";
import { enrollReleaseTester, EnrollmentConflict } from "./enroll-release-tester.mjs";
import { provisionNoncommercialBudget, FundingConflict } from "./noncommercial-budget.mjs";

const manifest = {
  "20261121_phase02c_initial": "d79088cf6d074033a017e28fe888f22cc65dee7136e9fd9d044de227497c8a3a",
  "20261121_phase02d_auth_projects": "0676683c33f1377708ec8e94e8b1b3357c0e686fb190de69dc86b4b4f7d04b31",
  "20261122_phase01_newsletter": "a70a340d8cda8e1ca34d6647d3948a166350e604c8d50e771d316c76ffc1e281",
  "20261122_studio_mnml": "c1fe3ae758eefcf1e9b50f9b269be1e99ee1df2be8e8da22b8b8b1e4b5b0c0e1",
  "20261127_maya_submission_settings": "5825ab4799f85af62d58d8129e13b930cf753dd3527197a24c3a13926a0e7708",
  "20261128_controlled_render_campaign": "039120e84b647352504cabe8e7c0bfc994c2cacffb28a0b16a8ab78e5d7237bc",
  "20261129_live_billing_usage": "ff24bd7dfd2e7a925c0a3d838aae9dac435eb6251cda1ee089018c76420703cb",
  "20261129_retail_supplier_budget": "ac888e5ed001a3601ca91342356c72292c9a8df8ab3f0d75dbc556bb7fb6ba21",
  "20261129_workspace_preferences": "6915371868c4f4805729bcf65aeb5e86200dc1408ff0a5204da5fad21f0f9474",
  "20261130_owned_image_favorites": "e932a71eda2d850ac96f21f64c28d9a3411b914a7f67b1b8210d67d67a50fa14",
  "20261130_support_and_privacy": "03ebd13e27ee36ce91783a062f1b1a496af78d492623b4a816629e467c6848b4",
  "20261201_guest_studio": "f89c782a52be91ccfe4d1c382bcf306a1170e0e5fdee8adcd203b7438b975982",
  "20261204_provider_funded_guest_reservations": "6b74fda5fff920eb441ce3595862c70e6d720fa64e9aabc42aee28f877df2223",
};
const role = "vastunord_prod_migrator";
const host = "ep-shiny-block-bhmlplzm.c-10.eu-central-1.aws.neon.tech";
const names = Object.keys(manifest);
const dir = new URL("../prisma/migrations/", import.meta.url);
let client;
let stage = "manifest";
try {
  const files = (await readdir(dir, { withFileTypes: true })).filter(e => e.isDirectory()).map(e => e.name).sort();
  if (JSON.stringify(files) !== JSON.stringify(names)) throw Error();
  for (const name of names) {
    const sql = await readFile(new URL(name + "/migration.sql", dir));
    if (createHash("sha256").update(sql).digest("hex") !== manifest[name]) throw Error();
  }
  const mode = process.argv[2];
  if (!["--apply", "--status", "--check-manifest", "--apply-provider-ledger", "--runtime-grants", "--enroll-tester","--fund-noncommercial","--newsletter-grants","--resolve-report-operator"].includes(mode)) throw Error();
  if (mode === "--check-manifest") {
    console.log("Verified reviewed migration files:", names.length);
  } else {
    stage = "pinned connection";
    let input = "";
    for await (const chunk of process.stdin) {
      input += chunk;
      if (input.length > 1024) throw Error();
    }
    const password = input.replace(/\r?\n$/, "");
    if (!password || /[\r\n\0]/.test(password)) throw Error();
    client = new pg.Client({ host, database: "neondb", user: role, password,
      ssl: { rejectUnauthorized: true }, connectionTimeoutMillis: 10000, statement_timeout: 10000 });
    await client.connect();
    const {rows:[identity]} = await client.query(`SELECT current_database()='neondb' AND current_user=$1 AND
      current_setting('neon.branch_id')='br-wild-unit-bhin6sli' AND current_setting('neon.endpoint_id')='ep-shiny-block-bhmlplzm'
      AND current_schema()='public' AND has_schema_privilege(current_user,'public','CREATE')
      AND NOT has_database_privilege(current_user,current_database(),'CREATE')
      AND NOT pg_has_role(current_user,'neon_superuser','MEMBER')
      AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname=current_user AND rolcanlogin
      AND NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)) AS ok`,[role]);
    if (!identity.ok) throw Error();
    stage = "schema ownership";
    const foreign = await client.query(`SELECT 1 FROM pg_class c JOIN pg_namespace n ON c.relnamespace=n.oid
      WHERE n.nspname='public' AND c.relkind IN ('r','p','v','S') AND c.relowner<>current_user::regrole
      AND NOT EXISTS (SELECT FROM pg_depend d WHERE d.classid='pg_class'::regclass AND d.objid=c.oid AND d.deptype='e') LIMIT 1`);
    if (foreign.rowCount) throw Error();
    if (!(await client.query("SELECT pg_try_advisory_lock(72282611) AS locked")).rows[0].locked) throw Error();
    stage = "history";
    async function history() {
      const { rows:[row] } = await client.query(`SELECT to_regclass('public."_prisma_migrations"') AS history`);
      if (!row.history) {
        const existing = await client.query("SELECT 1 FROM pg_tables WHERE schemaname='public' LIMIT 1");
        if (existing.rowCount) throw Error();
        return 0;
      }
      const records = await client.query("SELECT migration_name,checksum,finished_at,rolled_back_at FROM public._prisma_migrations ORDER BY started_at,id");
      if (!records.rows.every((r,i) => r.finished_at && !r.rolled_back_at && r.migration_name===names[i] && r.checksum===manifest[names[i]])) throw Error();
      return records.rowCount;
    }
    const applied = await history();
    if(mode==="--resolve-report-operator"){
      stage="verified report operator identity and workspace";
      if(applied!==names.length) throw Error();
      // This fingerprint is an identifier, never a login token or a credential.
      console.log("Verified report operator SHA256:",await resolveReportOperator(client,process.env.VN_RESOLVE_REPORT_OPERATOR));
    }
    console.log("Verified Production identity and reviewed migration history:", applied);
    if (applied === names.length && mode === "--status") {
      const {rows:[inventory]} = await client.query(`SELECT
        (SELECT count(*)::int FROM pg_tables WHERE schemaname='public') AS tables,
        (SELECT count(*)::int FROM pg_indexes WHERE schemaname='public') AS indexes,
        (SELECT count(*)::int FROM pg_constraint WHERE connamespace='public'::regnamespace AND contype='f') AS foreign_keys,
        (SELECT count(*)::int FROM "TestRenderAttempt") AS engineering_attempts,
        (SELECT count(*)::int FROM "TestRenderAttempt" WHERE state IN ('RESERVED','UNCERTAIN')) AS held_attempts,
        EXISTS (SELECT 1 FROM "User" WHERE lower(email)='contact@vastu.no' AND "deletionRequestedAt" IS NULL) AS acceptance_registered,
        EXISTS (SELECT 1 FROM "User" u JOIN "Session" s ON s."userId"=u.id
          WHERE u.email='contact@vastu.no' AND u."emailVerified" AND u."deletionRequestedAt" IS NULL
          AND s."expiresAt">NOW()) AS acceptance_has_active_session,
        (SELECT count(*)::int FROM "User" WHERE email='contact@vastu.no' AND "emailVerified" AND "deletionRequestedAt" IS NULL) AS verified_engineering_tester`);
      console.log("Production catalogue and engineering ledger:", inventory);
      // Read-only evidence for the existing campaign. Never log private media,
      // customer details, prompts, project identifiers or session credentials.
      const { rows: usage } = await client.query(`SELECT a.state,
        a."settledMicrousd" AS settled_micro_usd, j.state AS job_state,
        j."chargedUsd" AS charged_usd, j."refundedUsd" AS refunded_usd,
        CASE WHEN j."providerJobId" ~ '^[0-9]{1,20}$' THEN j."providerJobId" END AS provider_reference,
        j."sourceAssetId" IS NOT NULL AS has_source, j."outputAssetId" IS NOT NULL AS has_output
        FROM "TestRenderAttempt" a JOIN "RenderJob" j ON j.id=a.id
        JOIN "Workspace" w ON w.id=j."workspaceId" AND w."personalOwnerId"=a."userId"
        JOIN "User" u ON u.id=a."userId" AND u."emailVerified"
        WHERE a."campaignId"=$1 AND u.email=$2 ORDER BY a."createdAt" LIMIT 5`,
        ["mnml-674349-release-acceptance", "contact@vastu.no"]);
      console.log("Controlled campaign settlement evidence:", usage);
    }
    if (mode === "--enroll-tester") {
      stage = "controlled enrollment";
      if (applied !== names.length) throw Error();
      console.log("Controlled acceptance enrollment", await enrollReleaseTester(client));
    }
    if (mode === "--fund-noncommercial") {
      stage = "bounded noncommercial funding";
      if (applied !== names.length) throw Error();
      console.log("Shared still-image allowance:",await provisionNoncommercialBudget(client, process.env));
    }
    if (mode === "--runtime-grants" || mode === "--newsletter-grants") {
      stage = "runtime grants";
      if (applied !== names.length) throw Error();
      const {rows:[runtime]} = await client.query(`SELECT rolcanlogin AND NOT
        (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls OR
        pg_has_role(oid,'neon_superuser','MEMBER') OR
        has_database_privilege(oid,current_database(),'CREATE') OR
        has_schema_privilege(oid,'public','CREATE')) AS limited FROM pg_roles WHERE rolname=$1`, ["vastunord_prod_runtime"]);
      if (!runtime?.limited) throw Error();
      await client.query("BEGIN");
      await client.query("SET LOCAL search_path TO public, pg_catalog");
      if (mode === "--newsletter-grants") {
        await client.query(await readFile(new URL("./production-newsletter-grants.sql",import.meta.url),"utf8"));
      } else {
        await client.query(await readFile(new URL("./production-runtime-grants.sql",import.meta.url),"utf8"));
        await client.query(await readFile(new URL("./production-billing-grants.sql",import.meta.url),"utf8"));
        await client.query(await readFile(new URL("./production-retail-grants.sql",import.meta.url),"utf8"));
        await client.query(await readFile(new URL("./production-guest-grants.sql",import.meta.url),"utf8"));
      }
      await client.query("COMMIT");
      console.log("Applied reviewed runtime table and column grants.");
    }
    if ((mode === "--apply" || mode === "--apply-provider-ledger") && applied < names.length) {
      if (mode !== "--apply-provider-ledger" || applied !== names.indexOf("20261204_provider_funded_guest_reservations")) {
        throw Error("Unexpected Production migration baseline");
      }
      stage = "Prisma deploy";
      const url = new URL("postgresql://" + host + "/neondb?sslmode=verify-full");
      url.username = role;
      url.password = encodeURIComponent(password);
      const prisma = fileURLToPath(new URL("../node_modules/prisma/build/index.js",import.meta.url));
      const result = spawnSync(process.execPath,[prisma,"migrate","deploy"],{cwd:fileURLToPath(new URL("../",import.meta.url)),env:{...process.env,DIRECT_DATABASE_URL:url.href},stdio:"ignore",timeout:120000});
      if (result.status !== 0 || await history() !== names.length) throw Error();
      console.log("Verified completed Production migration checksums:", names.length);
    }
  }
} catch (error) {
  console.error("Production migration check failed at",stage);
  if (error instanceof EnrollmentConflict || error instanceof FundingConflict) console.error(error.message);
  process.exitCode = 1;
} finally { if (client) await client.end().catch(()=>{}); }
