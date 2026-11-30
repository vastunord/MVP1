import { createHash, randomUUID } from "node:crypto";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { retailOfferCapacity } from "./retail-render-budget.ts";
import {
  approvedPlan,
  checkoutReady,
  merchant,
  nextMonthlyBoundary,
  renewalStart,
  type Environment,
  type Gateway,
  type Plan,
} from "./billing-policy.ts";
import {
  agreementStatus,
  createCheckout,
  verifiedMerchantCheckout,
  resumeCheckout,
  billingPortal,
  gatewayClient,
  scheduleVippsCharge,
  stopAgreement,
  stripePayment,
  vippsPayment,
  type Agreement,
  type Payment,
} from "./billing-providers.ts";

type Tx = Prisma.TransactionClient;
type RecordRow = Agreement & { state: string; userId: string };
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const consentKey = (p: Plan) =>
  digest(
    JSON.stringify([
      p.code,
      p.priceOre,
      p.monthlyUnits,
      p.currency,
      p.interval,
      p.taxInclusive,
      p.termsVersion,
      p.rollover, p.expires,
      p.termsNb,
      p.termsEn,
      p.stripePriceId,
    ]),
  );

export async function billingOverview(
  db: PrismaClient,
  userId: string,
  env: Environment,
) {
  const plan = approvedPlan(env);
  const configured = (["vipps", "stripe"] as const).filter((p) =>
    checkoutReady(p, env, plan),
  );
  const providers:Gateway[]=[];
  if(configured.length && plan && await retailOfferCapacity(db,env,userId,plan.monthlyUnits)){
    const readiness=await Promise.allSettled(configured.map(async p=>await verifiedMerchantCheckout(p,await gatewayClient(p,env),plan)));
    for(const [i,status] of readiness.entries())if(status.status==="fulfilled" && status.value)providers.push(configured[i]);
  }
  const agreements = await db.$queryRaw<
    { provider: string; state: string; portal:boolean; title:string|null }[]
  >`SELECT provider,state,"planSnapshot"->>'title' title,(provider='stripe' AND "providerCustomerId" IS NOT NULL) AS portal FROM "BillingAgreement" WHERE "userId"=${userId} ORDER BY "createdAt" DESC LIMIT 5`;
  const charges = await db.$queryRaw<
    {
      amount: number;
      captured: number;
      refunded: number;
      state: string;
      start: Date;
      end: Date;
      units: number;
      used: number;
      held: number;
      current: boolean;
      receipt: string|null;
      reference: string|null;
      provider: string; title:string|null;id:string;
    }[]
  >`
    SELECT c.id,a.provider,a."planSnapshot"->>'title' title,c.amount,c."receiptUrl" AS receipt,c."providerRef" AS reference,c."capturedAmount" AS captured,c."refundedAmount" AS refunded,c.state,c."periodStart" AS start,c."periodEnd" AS end,c."includedUnits" AS units,(c.state='PAID' AND c."capturedAmount"=c.amount AND c."refundedAmount"=0 AND c."periodStart"<=now() AND now()<c."periodEnd") AS current,
      (SELECT count(*)::int FROM "AccountRenderUsage" u WHERE u."chargeId"=c.id AND u."userId"=a."userId" AND u.state='SUCCEEDED') AS used,
      (SELECT count(*)::int FROM "AccountRenderUsage" u WHERE u."chargeId"=c.id AND u."userId"=a."userId" AND u.state IN ('QUEUED','RUNNING')) AS held
    FROM "BillingCharge" c JOIN "BillingAgreement" a ON a.id=c."agreementId"
    WHERE a."userId"=${userId} ORDER BY c."periodStart" DESC LIMIT 50`;
  const usage = await db.$queryRaw<{ source: string; completed: number; pending: number }[]>`
    SELECT CASE WHEN s."jobId" IS NOT NULL THEN 'NONCOMMERCIAL' ELSE u.source END AS source,
      count(*) FILTER (WHERE u.state='SUCCEEDED')::int AS completed,
      count(*) FILTER (WHERE u.state IN ('QUEUED','RUNNING'))::int AS pending
    FROM "AccountRenderUsage" u LEFT JOIN "RetailSupplierAttempt" s ON s."jobId"=u."jobId"
      AND u.source='HISTORICAL' AND starts_with(s."budgetId",'noncommercial-')
    WHERE u."userId"=${userId} GROUP BY 1 ORDER BY 1`;
  return {
    providers,
    plan:
      plan && providers.length
        ? {
            title: plan.title,
            amount: plan.priceOre,
            units: plan.monthlyUnits,
            terms: plan.termsVersion,
            termsNb: plan.termsNb,
            termsEn: plan.termsEn,
            consentKey: consentKey(plan),
          }
        : null,
    agreements,
    charges,
    usage,
  };
}

export async function beginCheckout(
  db: PrismaClient,
  userId: string,
  p: Gateway,
  consent: unknown,
  env: Environment,
) {
  const plan = approvedPlan(env),
    mid = merchant(p, env);
  if (
    !mid ||
    !plan ||
    !checkoutReady(p, env, plan) ||
    consent !== consentKey(plan) ||
    !(await retailOfferCapacity(db, env, userId,plan.monthlyUnits))
  )
    throw Error("Checkout unavailable");
  const client=await gatewayClient(p,env);
  if(!await verifiedMerchantCheckout(p,client,plan))throw Error("Merchant setup unavailable");
  const agreement = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext(${userId})::bigint)`;
    const [prior] = await tx.$queryRaw<
      RecordRow[]
    >`SELECT * FROM "BillingAgreement" WHERE "userId"=${userId} AND state IN ('ACTIVE','PENDING','PAST_DUE') FOR UPDATE`;
    if (prior) {
      if (
        prior.state !== "PENDING" ||
        prior.merchantId !== mid ||
        prior.provider !== p ||
        consentKey(prior.planSnapshot) !== consent ||
        (!prior.checkoutId && !prior.agreementRef && Date.now() - prior.createdAt.getTime() > 20 * 3600000)
      )
        throw Error("Existing agreement needs reconciliation");
      return prior;
    }
    if(!await retailOfferCapacity(tx,env,userId,plan.monthlyUnits,true))throw Error("Commercial capacity unavailable");
    const [row] = await tx.$queryRaw<
      RecordRow[]
    >`INSERT INTO "BillingAgreement"(id,"userId",provider,"merchantId","planSnapshot")
    VALUES(${randomUUID()},${userId},${p},${mid},${JSON.stringify(plan)}::jsonb) RETURNING *`;
    return row;
  });
  const resumed = await resumeCheckout(agreement,client);
  if(resumed)return {url:resumed};
  const r = await createCheckout(agreement, client);
  await db.$transaction(async (tx) => {
    await tx.$executeRaw`UPDATE "BillingAgreement" SET "checkoutId"=COALESCE("checkoutId",${r.checkoutId}::text),"agreementRef"=COALESCE("agreementRef",${r.agreementRef}::text) WHERE id=${agreement.id}`;
    if (r.chargeRef)
      await tx.$executeRaw`INSERT INTO "BillingCharge"(id,"agreementId","providerRef",amount,currency,"periodStart","periodEnd","includedUnits")
      VALUES(${randomUUID()},${agreement.id},${r.chargeRef},${plan.priceOre},'NOK',${agreement.createdAt},${nextMonthlyBoundary(agreement.createdAt)},${plan.monthlyUnits}) ON CONFLICT ("agreementId","periodStart") DO NOTHING`;
  });
  return { url: r.url };
}

async function recordPayment(tx: Tx, a: Agreement, p: Payment) {
  if (p.start && p.end)
    await tx.$executeRaw`INSERT INTO "BillingCharge"(id,"agreementId","providerRef",amount,currency,"periodStart","periodEnd","includedUnits")
    VALUES(${randomUUID()},${a.id},${p.ref},${p.amount},'NOK',${p.start},${p.end},${a.planSnapshot.monthlyUnits}) ON CONFLICT ("agreementId","providerRef") DO NOTHING`;
  const changed = await tx.$executeRaw`UPDATE "BillingCharge" SET
    "receiptUrl"=COALESCE(${p.receiptUrl ?? null}::text,"receiptUrl"),
    state=CASE WHEN ${p.captured}<"capturedAmount" OR ${p.refunded}<"refundedAmount" THEN state ELSE ${p.state} END,
    "capturedAmount"=greatest("capturedAmount",${p.captured}),"refundedAmount"=greatest("refundedAmount",${p.refunded})
    WHERE "agreementId"=${a.id} AND "providerRef"=${p.ref} AND amount=${p.amount}`;
  if (changed !== 1) throw Error("Charge linkage pending");
}

type EventData = {
  id?: string;
  type?: string;
  account?: string;
  livemode?: boolean;
  data?: {
    object?: {
      id?: string;
      charge?: string;
      client_reference_id?: string;
      subscription?: string;
      invoice?: string;
      metadata?: { agreement?: string };
    };
  };
  msn?: string;
  eventType?: string;
  agreementId?: string;
  chargeId?: string;
};
export async function processBillingEvent(
  db: PrismaClient,
  p: Gateway,
  raw: string,
  env: Environment,
  send = fetch,
) {
  const e = JSON.parse(raw) as EventData,
    mid = merchant(p, env);
  if (!mid) throw Error("Merchant unavailable");
  if (
    p === "stripe"
      ? !e.livemode || (e.account && e.account !== mid) || !e.id || !e.type
      : String(e.msn) !== mid
  )
    throw Error("Merchant mismatch");
  const obj = e.data?.object;
  const type = p === "stripe" ? e.type! : e.eventType || "";
  if (
    p === "stripe" &&
    ![
      "checkout.session.completed",
      "checkout.session.expired",
      "invoice.paid",
      "invoice.payment_failed",
      "invoice.voided",
      "charge.refunded",
      "charge.dispute.created",
      "charge.dispute.updated",
      "charge.dispute.closed",
      "customer.subscription.updated",
      "customer.subscription.deleted",
    ].includes(type)
  )
    return;
  const key = p === "stripe" ? e.id! : digest(raw);
  await db.$transaction(
    async (tx) => {
      const fresh =
        await tx.$executeRaw`INSERT INTO "BillingWebhook"(provider,"merchantId","eventId") VALUES(${p},${mid},${key}) ON CONFLICT DO NOTHING`;
      if (!fresh) return;
      const client = await gatewayClient(p, env, send);
      const sessionEvent = type.startsWith("checkout.session.");
      const subEvent = type.startsWith("customer.subscription.");
      let sub =
        p === "vipps" ? e.agreementId : subEvent ? obj?.id : obj?.subscription;
      let invoice = type.startsWith("invoice.") ? obj?.id : undefined;
      if (type === "charge.refunded" || type.startsWith("charge.dispute.")) {
        const charge = type === "charge.refunded" ? obj?.id : obj?.charge;
        if (!charge || !/^ch_[a-zA-Z0-9]+$/.test(charge))
          throw Error("Unrecognized charge");
        const ch = await client<{ invoice: string | null; livemode: boolean }>(
          "charges/" + charge,
        );
        if (!ch.livemode || !ch.invoice) return;
        invoice = ch.invoice;
      }
      if (invoice) {
        if (!/^in_[a-zA-Z0-9]+$/.test(invoice))
          throw Error("Unrecognized invoice");
        sub =
          (await client<{ subscription: string | null }>("invoices/" + invoice))
            .subscription || undefined;
        if (!sub) return;
      }
      const local = sessionEvent ? obj?.client_reference_id : undefined;
      if (!sub && !local) throw Error("Missing agreement link");
      const [a] = await tx.$queryRaw<
        RecordRow[]
      >`SELECT * FROM "BillingAgreement" WHERE provider=${p} AND "merchantId"=${mid} AND
      (id=${local || null}::text OR "agreementRef"=${sub || null}::text) FOR UPDATE`;
      if (!a) throw Error("Agreement linkage pending");
      if (sessionEvent) {
        if (
          !obj?.id ||
          obj.id !== a.checkoutId ||
          !/^cs_live_[a-zA-Z0-9]+$/.test(obj.id)
        )
          throw Error("Session linkage pending");
        const session = await client<{
          id: string;
          livemode: boolean;
          status: string;
          subscription: string;
          customer: string;
          client_reference_id: string;
        }>("checkout/sessions/" + obj.id);
        if (
          !session.livemode ||
          session.client_reference_id !== a.id ||
          session.id !== a.checkoutId
        )
          throw Error("Unexpected session");
        if (session.status === "expired") {
          await tx.$executeRaw`UPDATE "BillingAgreement" SET state='EXPIRED' WHERE id=${a.id} AND state='PENDING'`;
          return;
        }
        if (
          session.status !== "complete" ||
          !/^cus_[a-zA-Z0-9]+$/.test(session.customer || "") || (a.providerCustomerId && a.providerCustomerId!==session.customer) ||
          !session.subscription ||
          (a.agreementRef && a.agreementRef !== session.subscription)
        )
          throw Error("Unexpected checkout state");
        a.agreementRef = session.subscription;
        a.providerCustomerId=session.customer;
        await tx.$executeRaw`UPDATE "BillingAgreement" SET "agreementRef"=${a.agreementRef},"providerCustomerId"=${session.customer} WHERE id=${a.id}`;
      }
      const state = await agreementStatus(client, a);
      await tx.$executeRaw`UPDATE "BillingAgreement" SET state=${state} WHERE id=${a.id}`;
      if (p === "vipps" && e.chargeId)
        await recordPayment(tx, a, await vippsPayment(client, a, e.chargeId));
      if (invoice)
        await recordPayment(tx, a, await stripePayment(client, a, invoice));
    },
    { timeout: 55000 },
  );
}

export async function cancelBilling(
  db: PrismaClient,
  userId: string,
  env: Environment,
) {
  const [a] = await db.$queryRaw<
    RecordRow[]
  >`SELECT * FROM "BillingAgreement" WHERE "userId"=${userId} AND state IN ('ACTIVE','PENDING','PAST_DUE')`;
  if (!a || !a.agreementRef || merchant(a.provider, env) !== a.merchantId)
    throw Error("Agreement unavailable");
  const client = await gatewayClient(a.provider, env);
  let state = await agreementStatus(client, a);
  if (!["STOPPED", "EXPIRED"].includes(state)) {
    await stopAgreement(client, a);
    state = await agreementStatus(client, a);
  }
  await db.$executeRaw`UPDATE "BillingAgreement" SET state=${state} WHERE id=${a.id} AND "userId"=${userId}`;
}

export async function openCustomerPortal(db:PrismaClient,userId:string,env:Environment){
  const mid=merchant("stripe",env);
  if(!mid)throw Error("Merchant unavailable");
  const [a]=await db.$queryRaw<RecordRow[]>`SELECT * FROM "BillingAgreement" WHERE "userId"=${userId} AND provider='stripe' AND "merchantId"=${mid} AND "providerCustomerId" IS NOT NULL ORDER BY "createdAt" DESC LIMIT 1`;
  if(!a)throw Error("Account unavailable");
  return {url:await billingPortal(a,await gatewayClient("stripe",env))};
}

export async function scheduleRenewals(db: PrismaClient, env: Environment,send=fetch) {
  const mid = merchant("vipps", env);
  if (!mid || env.BILLING_RENEWALS_ENABLED !== "true")
    throw Error("Scheduler unavailable");
  const rows = await db.$queryRaw<
    (RecordRow & { due: Date })[]
  >`SELECT a.*,c."periodEnd" AS due FROM "BillingAgreement" a
    JOIN LATERAL (SELECT "periodEnd" FROM "BillingCharge" WHERE "agreementId"=a.id AND "providerRef" IS NOT NULL ORDER BY "periodEnd" DESC LIMIT 1) c ON true
    WHERE a.provider='vipps' AND a."merchantId"=${mid} AND a.state='ACTIVE' AND c."periodEnd"<=now()+interval '5 days' ORDER BY c."periodEnd" LIMIT 100`;
  if (!rows.length) return { examined: 0, pending: 0 };
  const client = await gatewayClient("vipps", env,send);
  let pending = 0;
  for (const a of rows) {
    try {
      if (!(await retailOfferCapacity(db, env, a.userId,a.planSnapshot.monthlyUnits))) {
        pending++;
        continue;
      }
      const id = digest(a.id + "|" + a.due.toISOString()).slice(0, 40);
      if(await agreementStatus(client,a)!=="ACTIVE"){pending++;continue;}
      const target=renewalStart(a.due,new Date());
      const [charge] = await db.$transaction(async tx=>{
        if(!await retailOfferCapacity(tx,env,a.userId,a.planSnapshot.monthlyUnits,true))throw Error("Commercial capacity unavailable");
        return tx.$queryRaw<{ id: string; providerRef: string | null }[]>`INSERT INTO "BillingCharge"(id,"agreementId",amount,currency,"periodStart","periodEnd","includedUnits")
      VALUES(${id},${a.id},${a.planSnapshot.priceOre},'NOK',${target},${nextMonthlyBoundary(target, target===a.due?a.createdAt.getUTCDate():target.getUTCDate())},${a.planSnapshot.monthlyUnits})
      ON CONFLICT DO NOTHING RETURNING id,"providerRef"`;
      });
      // Claim once before contacting the merchant. An ambiguous response must be reconciled by externalId.
      if (!charge) {
        const proof = await vippsPayment(client, a, id);
        await db.$executeRaw`UPDATE "BillingCharge" SET "providerRef"=${proof.ref} WHERE id=${id} AND "agreementId"=${a.id} AND "providerRef" IS NULL`;
        continue;
      }
      const ref = await scheduleVippsCharge(client, a, id, target);
      await db.$executeRaw`UPDATE "BillingCharge" SET "providerRef"=${ref} WHERE id=${id} AND "providerRef" IS NULL`;
    } catch {
      pending++;
    }
  }
  return { examined: rows.length, pending };
}

// Backstop missed webhook deliveries. Lease keys only throttle polling; actual financial changes
// still require authenticated reads and the same period/receipt checks as webhook processing.
export async function reconcileMerchant(db:PrismaClient,provider:Gateway,env:Environment,send=fetch){
  const mid=merchant(provider,env);
  if(!mid)return {examined:0,pending:0};
  const slot=Math.floor(Date.now()/3600000);
  const candidates=await db.$queryRaw<RecordRow[]>`SELECT a.* FROM "BillingAgreement" a WHERE a.provider=${provider} AND a."merchantId"=${mid}
    AND (a."agreementRef" IS NOT NULL OR a."checkoutId" IS NOT NULL)
    AND NOT EXISTS(SELECT FROM "BillingWebhook" b WHERE b.provider=${provider} AND b."merchantId"=${mid} AND b."eventId"='poll/'||a.id||'/'||${slot}::text)
    ORDER BY (SELECT max(b."processedAt") FROM "BillingWebhook" b WHERE b.provider=${provider} AND b."merchantId"=${mid} AND starts_with(b."eventId",'poll/'||a.id||'/')) NULLS FIRST,a."createdAt" LIMIT 3`;
  let pending=0;
  for(const a of candidates){
    const lease=await db.$executeRaw`INSERT INTO "BillingWebhook"(provider,"merchantId","eventId") VALUES(${provider},${mid},${"poll/"+a.id+"/"+slot}) ON CONFLICT DO NOTHING`;
    if(!lease)continue;
    try{
      const client=await gatewayClient(provider,env,send);
      await db.$transaction(async tx=>{
        const [current]=await tx.$queryRaw<RecordRow[]>`SELECT * FROM "BillingAgreement" WHERE id=${a.id} AND provider=${provider} AND "merchantId"=${mid} FOR UPDATE`;
        if(!current.agreementRef && provider==="stripe" && current.checkoutId){
          if(!/^cs_live_[a-zA-Z0-9]+$/.test(current.checkoutId))throw Error("Unbound session");
          const r=await client<{id:string;client_reference_id:string;livemode:boolean;customer:string;status:string;subscription:string}>("checkout/sessions/"+current.checkoutId);
          if(!r.livemode || r.id!==current.checkoutId || r.client_reference_id!==current.id)throw Error("Unbound checkout");
          if(r.status==="expired"){await tx.$executeRaw`UPDATE "BillingAgreement" SET state='EXPIRED' WHERE id=${a.id} AND state='PENDING'`;return;}
          if(r.status==="open")return;
          if(r.status!=="complete" || !/^sub_[a-zA-Z0-9]+$/.test(r.subscription) || !/^cus_[a-zA-Z0-9]+$/.test(r.customer))throw Error("Unbound subscription");
          current.agreementRef=r.subscription;current.providerCustomerId=r.customer;
          await tx.$executeRaw`UPDATE "BillingAgreement" SET "agreementRef"=${r.subscription},"providerCustomerId"=${r.customer} WHERE id=${a.id}`;
        }
        const state=await agreementStatus(client,current);
        await tx.$executeRaw`UPDATE "BillingAgreement" SET state=${state} WHERE id=${a.id}`;
        if(provider==="stripe"){
          const page=await client<{has_more:boolean;data:{id:string}[]}>("invoices?subscription="+encodeURIComponent(current.agreementRef!)+"&limit=5");
          for(const invoice of page.data)await recordPayment(tx,current,await stripePayment(client,current,invoice.id));
          // Older invoices remain reconcilable by signed events and the merchant's event redelivery.
        }else{
          const charges=await tx.$queryRaw<{providerRef:string}[]>`SELECT "providerRef" FROM "BillingCharge" WHERE "agreementId"=${a.id} AND "providerRef" IS NOT NULL ORDER BY "periodStart" DESC LIMIT 5`;
          for(const charge of charges)await recordPayment(tx,current,await vippsPayment(client,current,charge.providerRef));
        }
      },{timeout:35000});
    }catch{pending++;}
  }
  return {examined:candidates.length,pending};
}
