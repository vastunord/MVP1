import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";
import {
  billingOverview,
  processBillingEvent,
  reconcileMerchant,
  scheduleRenewals,
} from "../src/server/billing-store.ts";
import { reserveSubscriptionUsage } from "../src/server/billing-usage.ts";
import { claimRetailSupply, reserveRetailSupply, renderFunding,settleRetailSupply } from "../src/server/retail-render-budget.ts";
import { productionPool, productionStore } from "../src/server/production-target.ts";

const require = createRequire(import.meta.url);
const prismaDev = createRequire(
  createRequire(require.resolve("prisma/package.json")).resolve("@prisma/dev"),
);
const { PGlite } = prismaDev("@electric-sql/pglite");

// Execute the application's actual bound SQL against local PostgreSQL, without a TCP socket.
function adapter(pg) {
  const query = (parts, ...args) =>
    pg.query(
      parts.reduce((sql, part, i) => sql + (i ? "$" + i : "") + part, ""),
      args,
    );
  return {
    $queryRaw: async (...a) => (await query(...a)).rows,
    $executeRaw: async (...a) => (await query(...a)).affectedRows,
    $transaction: (fn) => pg.transaction((tx) => fn(adapter(tx))),
  };
}
const env = {
  VERCEL_PROJECT_ID: "prj_LyZA1xMnM4efg5U8SIAfGD4GIDc0",
  VERCEL_ENV: "production",
  APP_ENV: "production",
  VIPPS_ENVIRONMENT: "production",
  VIPPS_MERCHANT_SERIAL_NUMBER: "123456",
  VIPPS_CLIENT_ID: "fixture",
  VIPPS_CLIENT_SECRET: "fixture",
  VIPPS_SUBSCRIPTION_KEY: "fixture",
  VIPPS_WEBHOOK_SECRET: "fixture",
};
const plan = {
  code: "fixture",
  title: "Fixture",
  priceOre: 100,
  monthlyUnits: 1,
  currency: "NOK",
  interval: "month",
  termsVersion: "fixture",
  taxInclusive: true,
  termsNb: "Fixture",
  termsEn: "Fixture",
};

test("owned paid period, idempotent webhook, decline, later capture, rollback, usage exhaustion and refund", async () => {
  const pg = await PGlite.create(),
    db = adapter(pg);
  try {
    const dir = new URL("../prisma/migrations/", import.meta.url);
    for (const file of (await readdir(dir, { withFileTypes: true }))
      .filter((e) => e.isDirectory())
      .sort((a, b) => a.name.localeCompare(b.name))) {
      await pg.exec(
        await readFile(new URL(file.name + "/migration.sql", dir), "utf8"),
      );
    }
    await pg.exec(`INSERT INTO "User"(id,email) VALUES ('a','a@example.invalid'),('b','b@example.invalid');
      INSERT INTO "Workspace"(id,name,"personalOwnerId") VALUES ('wa','fixture','a');
      INSERT INTO "Project"(id,name,"workspaceId") VALUES ('p','fixture','wa');
      INSERT INTO "RenderJob"(id,"workspaceId","projectId","toolId","updatedAt") VALUES ('j1','wa','p','room',now()),('j2','wa','p','room',now());
      CREATE ROLE vastunord_prod_runtime LOGIN; CREATE TABLE _prisma_migrations(id text);`);
    await pg.exec(
      await readFile(
        new URL("../scripts/production-runtime-grants.sql", import.meta.url),
        "utf8",
      ),
    );
    await pg.exec(
      await readFile(
        new URL("../scripts/production-billing-grants.sql", import.meta.url),
        "utf8",
      ),
    );
    await pg.exec("SET ROLE vastunord_prod_runtime");
    await pg.exec('RESET ROLE');
    await pg.exec(await readFile(new URL("../scripts/production-retail-grants.sql",import.meta.url),"utf8"));
    await pg.exec(`INSERT INTO "RetailSupplierBudget"(id,active,"startsAt","endsAt","maxAttempts","maxMicrousd","maxUnitMicrousd")
      VALUES('fixture-retail',true,now()-interval '1 day',now()+interval '2 months',1,99000,99000)`);
    await pg.exec("SET ROLE vastunord_prod_runtime");
    await pg.query(
      `INSERT INTO "BillingAgreement"(id,"userId",provider,"merchantId","planSnapshot","agreementRef") VALUES('agreement','a','vipps','123456',$1,'agr_fixture')`,
      [JSON.stringify(plan)],
    );
    await pg.exec(`INSERT INTO "BillingCharge"(id,"agreementId","providerRef",amount,currency,"periodStart","periodEnd","includedUnits")
      VALUES ('period','agreement','chr_fixture',100,'NOK',now()-interval '1 day',now()+interval '29 days',1)`);
    const event = (n) =>
      JSON.stringify({
        agreementId: "agr_fixture",
        chargeId: "chr_fixture",
        msn: "123456",
        eventType: "recurring.charge-charged.v1",
        occurred: n,
      });
    let caught = 0,
      refunded = 0,
      calls = 0,
      fail = false;
    const provider = async (input) => {
      calls++;
      if (fail) throw Error("fixture upstream offline");
      const url = new URL(input);
      assert.equal(url.origin, "https://api.vipps.no");
      if (url.pathname === "/accesstoken/get")
        return Response.json({ access_token: "fixture" });
      if (url.pathname.endsWith("/agr_fixture"))
        return Response.json({
          id: "agr_fixture",
          externalId: "agreement",
          status: "ACTIVE",
          pricing: { amount: 100, currency: "NOK" },
        });
      assert.ok(url.pathname.endsWith("/charges/chr_fixture"));
      return Response.json({
        id: "chr_fixture",
        agreementId: "agr_fixture",
        currency: "NOK",
        amount: 100,
        status: caught ? "CHARGED" : "FAILED",
        summary: { captured: caught, refunded },
      });
    };
    await processBillingEvent(db, "vipps", event(1), env, provider);
    assert.equal(
      (await billingOverview(db, "a", {})).charges[0].state,
      "FAILED",
    );
    await assert.rejects(
      db.$transaction((t) =>
        reserveSubscriptionUsage(t, "a", "j1", "v4.5-fast"),
      ),
      /allowance unavailable/,
    );
    const previous = calls;
    await processBillingEvent(db, "vipps", event(1), env, provider);
    assert.equal(calls, previous);
    fail = true;
    await assert.rejects(
      processBillingEvent(db, "vipps", event(2), env, provider),
    );
    fail = false;
    caught = 100;
    await processBillingEvent(db, "vipps", event(2), env, provider);
    const retailEnv={...env,BILLING_PAID_USAGE_ENABLED:"true",MEDIA_UPLOADS_ENABLED:"true",VERCEL:"1",MNML_RENDERING_ENABLED:"true",MNML_SUBMISSION_ENABLED:"true",
      MNML_RETAIL_BUDGET_ID:"fixture-retail",MNMLAPI:"fixture",BLOB_STORE_ID:productionStore,
      DATABASE_URL:"postgresql://vastunord_prod_runtime:fixture@"+productionPool+"/neondb?sslmode=require"};
    assert.deepEqual(await renderFunding(db,"a",retailEnv),{source:"retail",id:"fixture-retail"});
    assert.equal(await renderFunding(db,"b",retailEnv),null);
    const supply=t=>reserveRetailSupply(t,"fixture-retail","j1","v4.5-fast","renders",1,99000);
    await db.$transaction(supply);await db.$transaction(supply);
    await assert.rejects(db.$transaction(t=>reserveRetailSupply(t,"fixture-retail","j2","v4.5-fast","renders",1,99000)),/exhausted/);
    assert.equal((await db.$transaction(t=>claimRetailSupply(t,"fixture-retail","j1"))).count,1);
    assert.equal((await db.$transaction(t=>claimRetailSupply(t,"fixture-retail","j1"))).count,0);
    assert.equal((await pg.query('SELECT state FROM "RetailSupplierAttempt"')).rows[0].state,"UNCERTAIN");
    await db.$transaction(t=>settleRetailSupply(t,"j1",99000,0));
    assert.equal((await pg.query('SELECT "settledMicrousd" FROM "RetailSupplierAttempt"')).rows[0].settledMicrousd,99000);
    await db.$transaction(t=>settleRetailSupply(t,"j1",99000,99000));
    await assert.rejects(db.$transaction(t=>reserveRetailSupply(t,"fixture-retail","j2","v4.5-fast","renders",1,99000)),/exhausted/);
    assert.equal((await pg.query('SELECT count(*)::int AS n FROM "TestRenderAttempt"')).rows[0].n,0);
    await assert.rejects(pg.exec('UPDATE "RetailSupplierBudget" SET "maxAttempts"=99'),/permission denied/);
    assert.equal((await billingOverview(db, "a", {})).charges[0].state, "PAID");
    await assert.rejects(
      db.$transaction((t) =>
        reserveSubscriptionUsage(t, "b", "j1", "v4.5-fast"),
      ),
      /Render unavailable/,
    );
    await db.$transaction((t) =>
      reserveSubscriptionUsage(t, "a", "j1", "v4.5-fast"),
    );
    await db.$transaction((t) =>
      reserveSubscriptionUsage(t, "a", "j1", "v4.5-fast"),
    );
    await assert.rejects(
      db.$transaction((t) =>
        reserveSubscriptionUsage(t, "a", "j2", "v4.5-fast"),
      ),
      /exhausted/,
    );
    assert.equal((await billingOverview(db, "a", {})).charges[0].held, 1);
    await pg.exec(`UPDATE "RenderJob" SET state='SUCCEEDED' WHERE id='j1'`);
    assert.equal((await billingOverview(db, "a", {})).charges[0].used, 1);
    assert.equal((await billingOverview(db, "b", {})).charges.length, 0);
    refunded = 100;
    await processBillingEvent(db, "vipps", event(3), env, provider);
    refunded = 0;
    await processBillingEvent(db, "vipps", event(4), env, provider);
    assert.equal(
      (await billingOverview(db, "a", {})).charges[0].state,
      "REFUNDED",
    );
    assert.equal(
      (await billingOverview(db, "a", {})).charges[0].current,
      false,
    );
    await assert.rejects(
      db.$transaction((t) =>
        reserveSubscriptionUsage(t, "a", "j2", "v4.5-fast"),
      ),
      /allowance unavailable/,
    );
    await assert.rejects(
      pg.exec('DELETE FROM "BillingCharge"'),
      /permission denied/,
    );
    await assert.rejects(
      pg.exec('UPDATE "BillingAgreement" SET "userId"=\'b\''),
      /permission denied/,
    );
    assert.deepEqual(await reconcileMerchant(db,"vipps",env,provider),{examined:1,pending:0});
    assert.deepEqual(await reconcileMerchant(db,"vipps",env,provider),{examined:0,pending:0});
    // A missed scheduler run uses one future period. An ambiguous charge creation is looked up by
    // its original order ID. No second provider submission, including after an operator rerun.
    await pg.exec(`RESET ROLE; UPDATE "BillingCharge" SET "periodStart"=now()-interval '3 months',"periodEnd"=now()-interval '2 months';
      UPDATE "RetailSupplierBudget" SET "maxAttempts"=2,"maxMicrousd"=198000; SET ROLE vastunord_prod_runtime`);
    let order,submissions=0;
    const renewEnv={...retailEnv,BILLING_RENEWALS_ENABLED:"true"};
    const ambiguousProvider=async(input,options)=>{
      const u=new URL(input);
      if(u.pathname.endsWith("/charges") && options.method==="POST"){
        submissions++;const data=JSON.parse(options.body);order=data.orderId;
        assert.ok(data.due>new Date().toISOString().slice(0,10));
        throw Error("Uncertain provider submission");
      }
      if(order && u.pathname.endsWith("/charges/"+order))return Response.json({id:order,agreementId:"agr_fixture",currency:"NOK",amount:100,summary:{captured:0,refunded:0},status:"PENDING"});
      return provider(input,options);
    };
    assert.equal((await scheduleRenewals(db,renewEnv,ambiguousProvider)).pending,1);
    assert.equal((await scheduleRenewals(db,renewEnv,ambiguousProvider)).pending,0);
    assert.equal((await scheduleRenewals(db,renewEnv,ambiguousProvider)).examined,0);
    assert.equal(submissions,1);
  } finally {
    await pg.close();
  }
});
