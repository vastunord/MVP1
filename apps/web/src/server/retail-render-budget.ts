import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { RenderError, mnmlConfig } from "./mnml.ts";
import { studioPersistenceReady } from "./studio-readiness.ts";
import { controlledRenderingAllowanceReady } from "../lib/studio-test-access.ts";

type Reader = Pick<PrismaClient,"$queryRaw">;
type Env = Record<string,string|undefined>;
export type RenderFundingSource = "acceptance" | "retail" | "noncommercial";
const sponsoredPrefix = "noncommercial-";
export const providerDailyFunding = "noncommercial-provider-daily";

export async function existingRenderFunding(db:Reader,userId:string,projectId:string,id:string){
  const [schema] = await db.$queryRaw<{installed:boolean}[]>`SELECT to_regclass('public."RetailSupplierAttempt"') IS NOT NULL AS installed`;
  if(!schema.installed){
    const [saved]=await db.$queryRaw<{id:string}[]>`SELECT t."campaignId" AS id FROM "TestRenderAttempt" t JOIN "RenderJob" j ON j.id=t.id
      JOIN "Workspace" w ON w.id=j."workspaceId" WHERE j.id=${id} AND j."projectId"=${projectId} AND w."personalOwnerId"=${userId} AND t."userId"=${userId}`;
    return saved?{source:"acceptance" as const,id:saved.id}:null;
  }
  const [saved]=await db.$queryRaw<{source:RenderFundingSource;id:string}[]>`SELECT CASE WHEN r."jobId" IS NULL THEN 'acceptance'
    WHEN starts_with(r."budgetId",${sponsoredPrefix}) THEN 'noncommercial' ELSE 'retail' END AS source,
    COALESCE(r."budgetId",t."campaignId") AS id FROM "RenderJob" j JOIN "Workspace" w ON w.id=j."workspaceId"
    LEFT JOIN "RetailSupplierAttempt" r ON r."jobId"=j.id LEFT JOIN "TestRenderAttempt" t ON t.id=j.id
    WHERE j.id=${id} AND j."projectId"=${projectId} AND w."personalOwnerId"=${userId} AND (r."jobId" IS NOT NULL OR t.id IS NOT NULL)`;
  return saved || null;
}

function supplierDispatchEnabled(env: Env) {
  return env.VERCEL_ENV==="production" && env.APP_ENV==="production" &&
    env.VERCEL_PROJECT_ID==="prj_LyZA1xMnM4efg5U8SIAfGD4GIDc0" && env.MEDIA_UPLOADS_ENABLED==="true" &&
    (env.BLOB_READ_WRITE_TOKEN || env.VERCEL_OIDC_TOKEN || env.VERCEL==="1") &&
    env.MNML_SUBMISSION_ENABLED==="true" && Boolean(mnmlConfig(env));
}

export function retailBudgetId(env: Env) {
  const id = env.MNML_RETAIL_BUDGET_ID;
  return supplierDispatchEnabled(env) && env.BILLING_PAID_USAGE_ENABLED === "true"
    && id && /^[\w-]{1,80}$/.test(id) && !id.startsWith(sponsoredPrefix) ? id : null;
}

export function noncommercialBudgetId(env: Env) {
  const id = env.MNML_NONCOMMERCIAL_BUDGET_ID;
  return supplierDispatchEnabled(env) && id && id!==providerDailyFunding && /^noncommercial-[\w-]{1,66}$/.test(id)
    && id !== env.MNML_RETAIL_BUDGET_ID && id !== env.MNML_TEST_CAMPAIGN_ID ? id : null;
}
export function guestBudgetId(env:Env) {
  if (env.MNML_GUEST_SUBMISSION_ENABLED!=="true") return null;
  return env.VN_STUDIO_ACTIVATION_MODE==="public"
    ? supplierDispatchEnabled(env) ? providerDailyFunding : null
    : noncommercialBudgetId(env);
}

export async function retailSupplyReady(db:Reader,env:Env,units=1){
  return supplierCapacityReady(db,retailBudgetId(env),units,true);
}

export async function noncommercialSupplyReady(db:Reader,env:Env){
  return supplierCapacityReady(db,noncommercialBudgetId(env),1,false);
}

async function supplierCapacityReady(db:Reader,budget:string|null,units:number,paid:boolean){
  if(!budget || !Number.isSafeInteger(units) || units<1 || !await studioPersistenceReady(db))return false;
  const [limits]=await db.$queryRaw<{ready:boolean}[]>`
    SELECT EXISTS(SELECT 1 FROM "RetailSupplierBudget" b WHERE b.id=${budget} AND active AND "startsAt"<=now() AND "endsAt">now()
      AND isfinite("startsAt") AND isfinite("endsAt") AND "maxUnitMicrousd"=99000
      AND (SELECT count(*) FROM "RetailSupplierAttempt" WHERE "budgetId"=b.id)+${units}<=b."maxAttempts"
      AND COALESCE((SELECT sum("reservedMicrousd") FROM "RetailSupplierAttempt" WHERE "budgetId"=b.id),0)+${units}::bigint*99000<=b."maxMicrousd")
      AND has_column_privilege(current_user,'public."RetailSupplierBudget"','id','UPDATE')
      AND has_column_privilege(current_user,'public."RetailSupplierAttempt"','jobId','INSERT')
      AND has_column_privilege(current_user,'public."RetailSupplierAttempt"','state','UPDATE')
      AND has_column_privilege(current_user,'public."RetailSupplierAttempt"','settledMicrousd','UPDATE')
      AND (NOT ${paid}::boolean OR (has_table_privilege(current_user,'public."PaidRenderReservation"','INSERT')
      AND has_table_privilege(current_user,'public."BillingAgreement"','INSERT') AND has_table_privilege(current_user,'public."BillingCharge"','INSERT')
      AND has_table_privilege(current_user,'public."BillingWebhook"','INSERT') AND has_column_privilege(current_user,'public."BillingAgreement"','providerCustomerId','UPDATE')
      AND has_column_privilege(current_user,'public."BillingCharge"','receiptUrl','UPDATE'))) AS ready`;
  return limits.ready;
}

// A checkout promises a full period. Protect outstanding offers and current unconsumed
// prepaid units before exposing capacity to another payer. Lock the operator budget when
// checking in the transaction that persists the new checkout intent.
export async function retailOfferCapacity(db:Reader,env:Env,userId:string,units:number,lock=false){
  const id=retailBudgetId(env);
  if(!id || !await retailSupplyReady(db,env,units))return false;
  if(lock)await db.$queryRaw`SELECT id FROM "RetailSupplierBudget" WHERE id=${id} FOR UPDATE`;
  const [row]=await db.$queryRaw<{ready:boolean}[]>`
    WITH outstanding AS (
      SELECT COALESCE(sum(GREATEST(c."includedUnits"-(SELECT count(*) FROM "PaidRenderReservation" p
        JOIN "RenderJob" j ON j.id=p."jobId" WHERE p."chargeId"=c.id AND j.state IN ('QUEUED','RUNNING','SUCCEEDED')),0)),0) AS n
      FROM "BillingCharge" c JOIN "BillingAgreement" a ON a.id=c."agreementId"
      WHERE c.state IN ('PAID','PENDING') AND c."periodEnd">now() AND a."userId"<>${userId}
    ), pending AS (
      SELECT COALESCE(sum((a."planSnapshot"->>'monthlyUnits')::int),0) AS n FROM "BillingAgreement" a
      WHERE a.state IN ('PENDING','ACTIVE') AND a."userId"<>${userId} AND NOT EXISTS (
        SELECT FROM "BillingCharge" c WHERE c."agreementId"=a.id AND c."periodEnd">now() AND c.state IN ('PAID','PENDING'))
    ), held AS (
      SELECT count(*) AS attempts,coalesce(sum("reservedMicrousd"),0) AS total FROM "RetailSupplierAttempt" WHERE "budgetId"=${id}
    ) SELECT EXISTS(SELECT FROM "RetailSupplierBudget" b,outstanding,pending,held WHERE b.id=${id} AND active
      AND b."startsAt"<=now() AND b."endsAt">=now()+interval '1 month' AND b."maxUnitMicrousd">=99000
      AND b."maxAttempts">=held.attempts+outstanding.n+pending.n+${units}
      AND b."maxMicrousd">=held.total+(outstanding.n+pending.n+${units})*99000) AS ready`;
  return row.ready;
}

export async function renderFunding(db:Reader,userId:string,env:Env=process.env){
  if (env.MNML_NONCOMMERCIAL_BUDGET_ID !== undefined) {
    const id = noncommercialBudgetId(env);
    if (!id || !await noncommercialSupplyReady(db,env)) return null;
    const [account] = await db.$queryRaw<{active:boolean}[]>`SELECT EXISTS(SELECT FROM "User"
      WHERE id=${userId} AND "emailVerified" AND "deletionRequestedAt" IS NULL) AS active`;
    return account.active ? {source:"noncommercial" as const,id} : null;
  }
  const budgetId=retailBudgetId(env);
  if(budgetId){
    const [period]=await db.$queryRaw<{remaining:boolean;paid:boolean}[]>`
      WITH periods AS (SELECT c.id,c."includedUnits" FROM "BillingCharge" c JOIN "BillingAgreement" a ON a.id=c."agreementId"
        WHERE a."userId"=${userId} AND c.state='PAID' AND c."capturedAmount"=c.amount AND c."refundedAmount"=0
        AND c."periodStart"<=now() AND c."periodEnd">now())
      SELECT EXISTS (SELECT FROM periods) AS paid,EXISTS (SELECT FROM periods p WHERE p."includedUnits">
        (SELECT count(*) FROM "PaidRenderReservation" r JOIN "RenderJob" j ON j.id=r."jobId"
         WHERE r."chargeId"=p.id AND j.state IN ('SUCCEEDED','QUEUED','RUNNING'))) AS remaining`;
    if(period.paid) return period.remaining && await retailSupplyReady(db,env) ? {source:"retail" as const,id:budgetId}:null;
  }
  return await controlledRenderingAllowanceReady(db,userId,env) ? {source:"acceptance" as const,id:env.MNML_TEST_CAMPAIGN_ID!}:null;
}

export async function reserveRetailSupply(tx:Prisma.TransactionClient,budgetId:string,jobId:string,model:unknown,endpoint:string,count:unknown,quote:number){
  if(model!=="v4.5-fast" || count!==1 || endpoint!=="renders" || quote!==99000)throw new RenderError(403,"Unsupported commercial rendering request");
  if (budgetId===providerDailyFunding) {
    // This row records the liability. MNML funds and meters the request.
    await tx.$executeRaw`INSERT INTO "RetailSupplierAttempt"("jobId","budgetId","reservedMicrousd") VALUES(${jobId},NULL,${quote})`;
    return;
  }
  const [b]=await tx.$queryRaw<{maxAttempts:number;maxMicrousd:bigint;maxUnitMicrousd:number}[]>`
    SELECT "maxAttempts","maxMicrousd","maxUnitMicrousd" FROM "RetailSupplierBudget" WHERE id=${budgetId} AND active
    AND isfinite("startsAt") AND isfinite("endsAt") AND "startsAt"<=now() AND "endsAt">now() FOR UPDATE`;
  if(!b || b.maxUnitMicrousd<quote)throw new RenderError(503,"Supplier allowance unavailable");
  const [saved]=await tx.$queryRaw<{budgetId:string;reservedMicrousd:number}[]>`SELECT "budgetId","reservedMicrousd" FROM "RetailSupplierAttempt" WHERE "jobId"=${jobId}`;
  if(saved){
    if(saved.budgetId!==budgetId || saved.reservedMicrousd!==quote)throw new RenderError(409,"Supplier reservation conflict");
    return;
  }
  const [prior]=await tx.$queryRaw<{attempts:number;held:bigint}[]>`SELECT count(*)::int AS attempts, COALESCE(sum("reservedMicrousd"),0)::bigint AS held FROM "RetailSupplierAttempt" WHERE "budgetId"=${budgetId}`;
  if(prior.attempts>=b.maxAttempts || BigInt(prior.held)+BigInt(quote)>BigInt(b.maxMicrousd))throw new RenderError(429,"Supplier allowance exhausted");
  await tx.$executeRaw`INSERT INTO "RetailSupplierAttempt"("jobId","budgetId","reservedMicrousd") VALUES(${jobId},${budgetId},${quote})`;
}

export async function claimRetailSupply(tx:Prisma.TransactionClient,budgetId:string,id:string){
  if (budgetId===providerDailyFunding) {
    const count=await tx.$executeRaw`UPDATE "RetailSupplierAttempt" SET state='UNCERTAIN'
      WHERE "jobId"=${id} AND "budgetId" IS NULL AND state='RESERVED'`;
    return {count};
  }
  const changed=await tx.$executeRaw`UPDATE "RetailSupplierAttempt" s SET state='UNCERTAIN' FROM "RetailSupplierBudget" b WHERE b.id=s."budgetId" AND b.id=${budgetId}
    AND b.active AND isfinite(b."startsAt") AND isfinite(b."endsAt") AND b."startsAt"<=now() AND b."endsAt">now()
    AND s."jobId"=${id} AND s.state='RESERVED'`;
  return {count:changed};
}

export async function settleRetailSupply(tx:Prisma.TransactionClient,id:string,gross:number,refunded:number){
  const [binding]=await tx.$queryRaw<{available:boolean}[]>`SELECT to_regclass('public."RetailSupplierAttempt"') IS NOT NULL AS available`;
  if(!binding.available)return;
  await tx.$executeRaw`UPDATE "RetailSupplierAttempt" SET
    state=CASE WHEN ${gross} BETWEEN 0 AND "reservedMicrousd" AND ${refunded} BETWEEN 0 AND ${gross} THEN 'SETTLED' ELSE 'UNCERTAIN' END,
    "settledMicrousd"=CASE WHEN ${gross} BETWEEN 0 AND "reservedMicrousd" AND ${refunded} BETWEEN 0 AND ${gross} THEN ${gross-refunded}::int ELSE NULL END
    WHERE "jobId"=${id} AND state<>'RESERVED'`;
}
