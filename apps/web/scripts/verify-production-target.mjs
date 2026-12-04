// The existing demo can build with private services closed. A release enabling
// them must prove that the actual protected Vercel configuration is usable.
import pg from "pg";
import { studioVerificationStatus } from "../src/server/studio-challenge.ts";
import { releaseServiceChecks } from "../src/server/release-service-checks.ts";
import { readStudioExposure } from "../src/server/studio-daily-cost.ts";
import { guestRenderAllowance, guestIdentity } from "../src/server/guest-studio.ts";
import { controlledTestEmails } from "../src/server/studio-activation.ts";
import { studioPersistenceReady } from "../src/server/studio-readiness.ts";
import { controlledRenderingAllowanceReady } from "../src/lib/studio-test-access.ts";
import { noncommercialSupplyReady } from "../src/server/retail-render-budget.ts";
import { mnmlPublicAccountStatus, verifyTestRenderQuote } from "../src/server/mnml-test-quote.ts";
import { restrictedSupplierLedger } from "./noncommercial-budget.mjs";
import {
  isProductionDatabase,
  productionRuntimeRole,
} from "../src/server/production-target.ts";

export async function guestStudioPermissions(db) {
  const {rows:[guest]}=await db.query(`SELECT NOT EXISTS (
    SELECT FROM (VALUES ('GuestStudioSession','SELECT'),('GuestStudioSession','INSERT'),
      ('GuestStudioAttempt','SELECT'),('AuditEvent','SELECT'),('AuditEvent','INSERT'),('AssetVersion','SELECT')) p(tbl,op)
    WHERE NOT coalesce(has_table_privilege(current_user,to_regclass(format('public.%I',tbl)),op),false))
    AND NOT EXISTS (
      SELECT FROM unnest(ARRAY['jobId','sessionHash','ipHash']) c(col)
      WHERE NOT coalesce(has_column_privilege(current_user,to_regclass('public."GuestStudioAttempt"'),col,'INSERT'),false))
    AND has_column_privilege(current_user,to_regclass('public."GuestStudioAttempt"'),'emailHash','UPDATE')
    AND has_column_privilege(current_user,to_regclass('public."GuestStudioAttempt"'),'deliveredAt','UPDATE')
    AND has_column_privilege(current_user,to_regclass('public."Asset"'),'state','UPDATE') AS ready`);
  return guest.ready === true;
}

if (process.env.VERCEL_ENV === "production") {
  if (process.env.VN_PRANA_DIAGNOSTIC === "1") {
    const {get, put, head} = await import("@vercel/blob");
    try {
      const record = await get("operations/prana/visitor-quota-v1.json", {access:"private", storeId:process.env.BLOB_STORE_ID, useCache:false});
      const window = record?.statusCode === 200 ? await new Response(record.stream).json() : null;
      const hour = Math.floor(Date.now()/3600000);
      const entries = window?.day === Math.floor(hour/24) && Array.isArray(window.entries) ? window.entries : [];
      console.log("Prana quota diagnostic", JSON.stringify({present:!!record, today:entries.length, currentHour:entries.filter(entry=>entry.hour===hour).length, legacy:!!window?.callers, legacyCurrent:window?.hour===hour, legacyCount:Array.isArray(window?.callers)?window.callers.length:0}));
      if (record && window) {
        try {
          const metadata = await head("operations/prana/visitor-quota-v1.json", {storeId:process.env.BLOB_STORE_ID});
          console.log("Prana quota etag comparison", JSON.stringify({same:metadata.etag===record.blob.etag, weak:record.blob.etag.startsWith("W/"), readQuoted:record.blob.etag.startsWith('"'), headQuoted:metadata.etag.startsWith('"')}));
          await put("operations/prana/visitor-quota-v1.json", JSON.stringify(window), {access:"private",storeId:process.env.BLOB_STORE_ID,contentType:"application/json",addRandomSuffix:false,allowOverwrite:true,ifMatch:metadata.etag});
          console.log("Prana quota conditional write", "ok");
        } catch (error) {
          const message = String(error?.message || "");
          console.log("Prana quota conditional write failed", JSON.stringify({name:error?.name,precondition:/precondition/i.test(message),overwrite:/overwrite/i.test(message),permission:/permission|forbidden|access denied/i.test(message),authentication:/token|unauthorized/i.test(message),etag:/etag|if.match/i.test(message)}));
        }
      }
    } catch (error) { console.log("Prana quota diagnostic failed", error?.name); }
    try {
      const endpoint = new URL(process.env.AzureProjectEndPoint);
      if (endpoint.protocol !== "https:" || !/(?:\.services\.ai\.azure\.com|\.openai\.azure\.com)$/i.test(endpoint.hostname)) throw Error("Invalid endpoint");
      const response = await fetch(endpoint.href.replace(/\/$/,"")+"/openai/v1/chat/completions", {
        method:"POST", redirect:"error", signal:AbortSignal.timeout(30000),
        headers:{"api-key":process.env.AzureOpenAIAPI,"Content-Type":"application/json"},
        body:JSON.stringify({model:process.env.AZURE_OPENAI_DEPLOYMENT,max_completion_tokens:900,messages:[{role:"user",content:"Reply with a short suggestion for reading-room lighting."}]}),
      });
      const result = await response.json().catch(()=>({}));
      console.log("Prana Azure diagnostic", JSON.stringify({status:response.status, code:result?.error?.code, completion:!!result?.choices?.[0]?.message?.content, finish:result?.choices?.[0]?.finish_reason}));
    } catch (error) { console.log("Prana Azure diagnostic failed",error?.name); }
  }
  if (process.env.VN_PROBE_RELEASE_PROVIDERS === "1") {
    const { probeReleaseProviders, checkPranaReplies } = await import("./probe-release-providers.mjs");
    console.log("VN read-only provider evidence", await probeReleaseProviders(process.env));
    if (process.env.VN_CHECK_PRANA_REPLIES === "1")
      console.log("VN synthetic Prana provider replies", await checkPranaReplies(process.env));
  }
  if (process.env.VN_PROBE_STUDIO_READONLY === "1") {
    const key=process.env.MNMLAPI?.trim() || process.env.MNML_API_KEY?.trim();
    const verified=Boolean(key && await verifyTestRenderQuote(key,fetch,2,5).catch(()=>null)===99000);
    console.log("VN read-only MNML approved price, references and balance for five:",verified);
    const publicAccount=key ? await mnmlPublicAccountStatus(key).catch(()=>null) : null;
    console.log("VN read-only MNML public account",JSON.stringify(publicAccount));
  }
  const url = process.env.DATABASE_URL;
  console.log("Studio mailbox readiness", studioVerificationStatus(process.env));
  const serviceChecks = releaseServiceChecks(process.env);
  if (Object.keys(serviceChecks).length) console.log("VN Production service bindings", serviceChecks);
  if (Object.values(serviceChecks).includes(false)) throw new Error("An enabled Production service binding failed verification.");
  const enabled = [
    "AUTH_ENABLED",
    "MEDIA_UPLOADS_ENABLED",
    "MEDIA_RECONCILIATION_ENABLED",
    "MNML_RENDERING_ENABLED",
    "NEWSLETTER_ENABLED",
  ].some((key) => process.env[key] === "true");
  let verified = false;
  if (isProductionDatabase(url)) {
    const parsed = new URL(url);
    const db = new pg.Client({
      host: parsed.hostname,
      database: "neondb",
      user: productionRuntimeRole,
      password: decodeURIComponent(parsed.password),
      ssl: { rejectUnauthorized: true },
      connectionTimeoutMillis: 6000,
      statement_timeout: 4000,
      application_name: "vastunord-release-readiness",
    });
    let probeStage = "connect";
    try {
      await db.connect();
      probeStage = "identity";
      await db.query("BEGIN READ ONLY");
      const {
        rows: [r],
      } = await db.query(
        `SELECT current_database()='neondb' AS db,
        current_setting('neon.branch_id', true)='br-wild-unit-bhin6sli' AS branch,
        current_user=$1 AS role, NOT has_database_privilege(current_user, current_database(), 'CREATE') AS limited_db,
        NOT has_schema_privilege(current_user, 'public', 'CREATE') AS limited_schema,
        NOT pg_has_role(current_user,'neon_superuser','MEMBER') AS limited_role,
        to_regclass('public."_prisma_migrations"') IS NOT NULL AS history,
        to_regclass('public."User"') IS NOT NULL AND to_regclass('public."Session"') IS NOT NULL
          AND to_regclass('public."Project"') IS NOT NULL AND to_regclass('public."Asset"') IS NOT NULL AS tables`,
        [productionRuntimeRole],
      );
      const restricted =
        r.branch &&
        r.db &&
        r.role &&
        r.limited_db &&
        r.limited_schema &&
        r.limited_role;
      verified = Boolean(restricted && r.tables && r.history);
      if (verified && serviceChecks.newsletter) {
        probeStage = "newsletter subscriber and throttle permissions";
        const {rows:[grants]} = await db.query(`SELECT NOT EXISTS (
          SELECT FROM (VALUES ('NewsletterSubscriber','SELECT','id,email,locale,consentVersion,requestedAt,lastAttemptAt,confirmedAt,unsubscribedAt'),
            ('NewsletterSubscriber','INSERT','id,email,locale,consentVersion,source,requestedAt,lastAttemptAt'),
            ('NewsletterSubscriber','UPDATE','locale,consentVersion,requestedAt,lastAttemptAt,confirmedAt,unsubscribedAt'),
            ('NewsletterRateBucket','SELECT','key,count,expiresAt'),('NewsletterRateBucket','INSERT','key,count,expiresAt'),
            ('NewsletterRateBucket','UPDATE','count')) p(tbl,op,cols), unnest(string_to_array(cols,',')) col
          WHERE NOT has_column_privilege(current_user,format('public.%I',tbl),col,op))
          AND has_table_privilege(current_user,'public."NewsletterRateBucket"','DELETE')
          AND NOT has_table_privilege(current_user,'public."NewsletterSubscriber"','DELETE,TRUNCATE')
          AND NOT has_column_privilege(current_user,'public."NewsletterSubscriber"','email','UPDATE') AS ready`);
        verified = grants.ready === true;
        console.log("VN Production double opt-in subscriber permissions",verified);
      }
      if (verified && serviceChecks.authentication) {
        probeStage = "authentication";
        const { rows: [permission] } = await db.query(`SELECT NOT EXISTS (
          SELECT 1 FROM (VALUES
            ('User', 'SELECT,INSERT,UPDATE'), ('Account','SELECT,INSERT,UPDATE'),
            ('Session','SELECT,INSERT,UPDATE,DELETE'), ('Verification','SELECT,INSERT,UPDATE,DELETE'),
            ('RateLimit','SELECT,INSERT,UPDATE,DELETE'), ('Project','SELECT,INSERT'),
            ('Workspace','SELECT,INSERT'), ('Membership','SELECT,INSERT')
          ) AS perms(rel,ops) CROSS JOIN LATERAL unnest(string_to_array(ops,',')) AS op
          WHERE NOT coalesce(has_table_privilege(current_user,to_regclass(format('public.%I',rel)),op),false)
        ) AS ready`);
        verified = permission.ready === true;
        console.log("VN Production authentication table permissions", verified);
        if(verified){
          await db.query('SELECT "preferredLocale","preferredTheme",bio,"profilePhotoId","profileCoverId","updatesReadAt","showRenderUpdates","showCreditUpdates","guidanceDismissed" FROM "User" WHERE false');
          await db.query('SELECT "jobId",state,source,"campaignSettlement" FROM "AccountRenderUsage" WHERE false');
          const {rows:[prefs]}=await db.query(`SELECT bool_and(has_column_privilege(current_user,'public."User"',col,'UPDATE')) AS ok
            FROM unnest(ARRAY['name','bio','profilePhotoId','profileCoverId','updatesReadAt','preferredLocale','preferredTheme','showRenderUpdates','showCreditUpdates','guidanceDismissed']) col`);
          verified=prefs.ok===true;
          console.log("VN Production account preferences and owned usage permissions",verified);
          if(verified) {
            probeStage = "support and consent receipts";
            const {rows:[intake]}=await db.query(`SELECT
              has_table_privilege(current_user,'public."SupportRequest"','INSERT') AND
              has_table_privilege(current_user,'public."SupportRequest"','SELECT') AND
              has_column_privilege(current_user,'public."SupportRequest"','notifiedAt','UPDATE') AND
              has_column_privilege(current_user,'public."SupportRequest"','resolvedAt','UPDATE') AND
              has_column_privilege(current_user,'public."SupportRequest"','resolvedBy','UPDATE') AND
              NOT has_column_privilege(current_user,'public."SupportRequest"','message','UPDATE') AND
              has_table_privilege(current_user,'public."PrivacyReceipt"','INSERT') AND
              has_table_privilege(current_user,'public."PrivacyReceipt"','SELECT') AND
              NOT has_table_privilege(current_user,'public."PrivacyReceipt"','UPDATE') AND
              has_table_privilege(current_user,'public."RateLimit"','INSERT') AND
              has_column_privilege(current_user,'public."RateLimit"','count','UPDATE') AS ok`);
            verified=intake.ok===true;
            console.log("VN Production support and consent receipt permissions",verified);
          }
        }
      }
      if (verified && serviceChecks.privateMedia) {
        probeStage = "private media";
        const { rows: [permission] } = await db.query(`SELECT
          has_table_privilege(current_user,'public."Asset"','SELECT') AND
          has_table_privilege(current_user,'public."Asset"','INSERT') AND
          has_table_privilege(current_user,'public."Asset"','DELETE') AND
          has_column_privilege(current_user,'public."Asset"','state','UPDATE') AND
          has_column_privilege(current_user,'public."Asset"','isFavorite','UPDATE') AND
          has_table_privilege(current_user,'public."UploadIntent"','SELECT') AND
          has_table_privilege(current_user,'public."UploadIntent"','INSERT') AND
          has_table_privilege(current_user,'public."UploadIntent"','DELETE') AND
          has_column_privilege(current_user,'public."UploadIntent"','completedAt','UPDATE') AND
          has_table_privilege(current_user,'public."AssetVersion"','INSERT') AS ready`);
        verified = permission.ready === true;
        console.log("VN Production private asset permissions", verified);
      }
      if (verified && serviceChecks.rendering) {
        probeStage = "rendering";
        // Reuse the exact parameterized schema/permission checks from the Studio.
        const queryAdapter = { async $queryRaw(parts, ...values) {
          const sql = parts.reduce((text, part, i) => text + (i ? "$" + i : "") + part, "");
          return (await db.query(sql, values)).rows;
        }};
        verified = await studioPersistenceReady(queryAdapter);
        console.log("VN Production rendering schema and permissions", verified);
        // Exhausting the test campaign must never stop sign-in or saved gallery reads.
        // The same allowance check runs before every dispatch. Here it also gates a new build.
        if (verified && serviceChecks.controlledSubmission) {
          probeStage = "test allowance";
          const { rows } = await db.query('SELECT id FROM "User" WHERE email=$1 AND "emailVerified"=true',
            ["contact@vastu.no"]);
          verified = rows.length === 1 && await controlledRenderingAllowanceReady(queryAdapter, rows[0].id);
          console.log("VN Production enrolled tester and available allowance", verified);
        }
        if (verified && serviceChecks.noncommercialSubmission) {
          probeStage = "shared still-image funding";
          verified = await restrictedSupplierLedger(db) && await noncommercialSupplyReady(queryAdapter, process.env);
          console.log("VN Production active shared supplier budget and capacity for one still",verified);
          if (verified) {
            probeStage = "shared still-image quote";
            const key = process.env.MNMLAPI?.trim() || process.env.MNML_API_KEY?.trim();
            verified = Boolean(key && await verifyTestRenderQuote(key) === 99000);
            console.log("VN Production read-only MNML v4.5-fast quote and single-attempt balance",verified);
          }
        }
      }
      if (verified && serviceChecks.guestActivation) {
        probeStage="guest ledger and private intake";
        const grantsReady = await guestStudioPermissions(db);
        console.log("VN Production guest least-privilege grants", grantsReady);
        const key=process.env.MNMLAPI?.trim() || process.env.MNML_API_KEY?.trim();
        const publicAccess=serviceChecks.publicSubmission===true;
        if (publicAccess) {
          const {rows:[ledger]}=await db.query(`SELECT
            EXISTS (SELECT FROM pg_attribute WHERE attrelid=to_regclass('public."RetailSupplierAttempt"')
              AND attname='budgetId' AND NOT attnotnull AND NOT attisdropped)
            AND has_column_privilege(current_user,'public."RetailSupplierAttempt"','jobId','INSERT')
            AND has_column_privilege(current_user,'public."RetailSupplierAttempt"','state','UPDATE')
            AND has_column_privilege(current_user,'public."RetailSupplierAttempt"','settledMicrousd','UPDATE') AS ready`);
          verified=ledger.ready===true && await restrictedSupplierLedger(db);
          console.log("VN Production provider-funded reservation ledger",verified);
        }
        verified=verified && grantsReady && Boolean(key && await verifyTestRenderQuote(key,fetch,2,5,publicAccess)===99000);
        console.log("VN Production guest schema, permissions and configured model capacity",verified);
      }
      if (verified && process.env.VN_PROBE_STUDIO_READONLY==="1") {
        const {rows:[tables]} = await db.query(`SELECT to_regclass('public."RetailSupplierAttempt"') IS NOT NULL AS supplier,
          to_regclass('public."RetailSupplierBudget"') IS NOT NULL AS budgets`);
        if (tables.supplier && tables.budgets) {
          const adapter = {$queryRaw: async (parts,...values) => (await db.query(parts.reduce((text,part,i)=>text+(i?"$"+i:"")+part,""),values)).rows};
          const {settled,held,earlier,exposure,overrun}=await readStudioExposure(adapter);
          const {rows:[counts]}=await db.query(`SELECT
            (SELECT count(*)::int FROM "RetailSupplierBudget" WHERE active AND id LIKE 'noncommercial-%'
             AND "startsAt"<=now() AND "endsAt">now()) AS "activeSponsoredBudgets",
            (SELECT count(*)::int FROM "RenderJob" WHERE "providerJobId" IS NOT NULL) AS "recordedProviderJobs",
            (SELECT coalesce(sum("chargedUsd"*1000000),0)::bigint FROM "RenderJob") AS "recordedGrossMicrousd"`);
          console.log("VN Production read-only Studio ledger",JSON.stringify({settled,held,earlier,exposure,overrun,...counts}));
          const controlled = process.env.VN_STUDIO_ACTIVATION_MODE === "controlled";
          const controlledEvidence = process.env.VN_PROBE_STUDIO_CONTROLLED_ACTIVITY === "1";
          if (controlled || controlledEvidence) {
            probeStage = "bounded controlled budget and mailbox allowance";
            const {rows:[budget]} = await db.query(`SELECT b.active AND b."startsAt" <= now() AND now() < b."endsAt" AS active,
              b."endsAt", b."maxAttempts", b."maxMicrousd", b."maxUnitMicrousd",
              count(a."jobId")::int AS attempts, coalesce(sum(a."reservedMicrousd"),0)::bigint AS "committedMicrousd",
              count(*) FILTER(WHERE a.state='RESERVED')::int AS pending,
              count(*) FILTER(WHERE a.state='UNCERTAIN')::int AS uncertain
              FROM "RetailSupplierBudget" b LEFT JOIN "RetailSupplierAttempt" a ON a."budgetId"=b.id
              WHERE b.id=$1 GROUP BY b.id`, [process.env.MNML_NONCOMMERCIAL_BUDGET_ID]);
            const principals=controlledTestEmails().map(address=>guestIdentity("email",address,process.env.BETTER_AUTH_SECRET));
            const allowance=principals.length ? await guestRenderAllowance(adapter, principals[0]) : null;
            const capacitySafe=Boolean(principals.length && (!controlled || principals.length===2) &&
              budget?.active && budget.maxAttempts===5 && String(budget.maxMicrousd)==="495000" &&
              budget.maxUnitMicrousd===99000 && !overrun && BigInt(exposure) <= 10000000n);
            if (controlled) verified=capacitySafe;
            console.log("VN Production controlled readiness",JSON.stringify({verified:capacitySafe,authorizedTesters:principals.length,budget,allowance}));
            if (controlledEvidence) {
              const id=process.env.MNML_NONCOMMERCIAL_BUDGET_ID;
              const {rows:[mailbox]}=await db.query(`SELECT count(*)::int AS "verifiedSessions"
                FROM "Verification" WHERE id LIKE 'vn:studio-mail:session:%' AND value=ANY($1::text[]) AND "expiresAt">now()`,[principals]);
              const {rows:[totals]}=await db.query(`WITH scoped AS (
                SELECT j."submissionSettings"->>'batch' AS batch,j."providerJobId",j.state,a.state AS accounting,
                  g."deliveredAt",j."chargedUsd",a."settledMicrousd",
                  EXISTS (SELECT FROM "AssetVersion" v WHERE v."assetId"=asset.id AND v."workspaceId"=asset."workspaceId"
                    AND v.version=1 AND v.sha256 IS NOT NULL) AS master,
                  EXISTS (SELECT FROM "AssetVersion" v WHERE v."assetId"=asset.id AND v."workspaceId"=asset."workspaceId"
                    AND v.version IN (2,3) AND v.sha256 IS NOT NULL) AS marked,
                  EXISTS (SELECT FROM "AuditEvent" e WHERE e."workspaceId"=asset."workspaceId" AND e."targetId"=asset.id
                    AND e.action='render.export.created' AND e.metadata#>>'{qr,verified}'='true') AS qr
                FROM "RetailSupplierAttempt" a JOIN "RenderJob" j ON j.id=a."jobId"
                JOIN "GuestStudioAttempt" g ON g."jobId"=j.id
                JOIN "AuditEvent" admission ON admission."workspaceId"=j."workspaceId"
                  AND admission.action='studio.render.batch.admitted'
                  AND admission.metadata->>'digest'=j."submissionSettings"->>'manifestDigest'
                  AND (admission.metadata->'children') ? j.id
                  AND admission.metadata#>>'{manifest,supplierScope}'='mnml-api-terms-20261023-private-synthetic-evaluation'
                LEFT JOIN "Asset" asset ON asset.id=j."outputAssetId" AND asset."workspaceId"=j."workspaceId"
                  AND asset."projectId"=j."projectId" AND asset.state='VALIDATED'
                WHERE a."budgetId"=$1 AND g."emailHash"=ANY($2::text[])
              ), group_sizes AS (SELECT count(*) AS outputs FROM scoped GROUP BY batch)
              SELECT count(*)::int AS outputs,count("providerJobId")::int AS "providerJobs",
                count(*) FILTER(WHERE state='SUCCEEDED')::int AS ready,
                count(*) FILTER(WHERE accounting IN ('RESERVED','UNCERTAIN'))::int AS open,
                count(*) FILTER(WHERE "deliveredAt" IS NOT NULL)::int AS "emailAccepted",
                count(*) FILTER(WHERE master AND marked)::int AS "bothHashedVersions",
                count(*) FILTER(WHERE qr)::int AS "storedWithVerifiedQr",
                (SELECT count(*)::int FROM group_sizes WHERE outputs=1) AS singles,
                (SELECT count(*)::int FROM group_sizes WHERE outputs>1) AS "multiOutputBatches",
                coalesce(sum("chargedUsd"*1000000),0)::bigint AS "grossMicrousd",
                coalesce(sum("settledMicrousd"),0)::bigint AS "settledMicrousd" FROM scoped`,[id,principals]);
              console.log("VN Production controlled outcomes",JSON.stringify({mailbox,totals}));
            }
          }
        }
      }
      console.log(
        "VN Production verification | pinned pool: matched | actual restricted identity:",
        restricted ? "matched" : "failed",
        "| base tables/history:",
        r.history && r.tables ? "present" : "missing",
      );
      await db.query("ROLLBACK");
    } catch (error) {
      verified = false;
      const code = typeof error?.code === "string" && /^(?:[0-9A-Z]{5}|ETIMEDOUT|ENOTFOUND|ECONNRESET|ECONNREFUSED)$/.test(error.code)
        ? error.code : "unclassified";
      console.log("VN Production read-only release check failed", { stage: probeStage, code });
    } finally {
      await db.end().catch(() => {});
    }
  } else {
    console.log(
      "VN Production verification | pinned pool/database/role configuration: mismatch or absent | connection skipped",
    );
  }
  if (enabled && !verified)
    throw new Error(
      "Cannot enable Production services on an unverified database.",
    );
}
