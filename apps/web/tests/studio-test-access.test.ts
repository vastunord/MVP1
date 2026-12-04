import { test } from "node:test";
import assert from "node:assert/strict";
import { controlledRenderingAllowanceReady } from "../src/lib/studio-test-access.ts";
import { mnmlPublicAccountStatus, verifyTestRenderQuote } from "../src/server/mnml-test-quote.ts";
import type { PrismaClient } from "../src/generated/prisma/client.ts";

test("only Production with the switch and a positive database allowance can submit", async () => {
  let calls = 0;
  let eligible = false;
  const db = {$queryRaw:async () => { calls++; return [{ready:eligible}]; }} as unknown as PrismaClient;
  const env={APP_ENV:"production", VERCEL_ENV:"production", MNML_TEST_CAMPAIGN_ID:"candidate", MNML_SUBMISSION_ENABLED:"true"};
  assert.equal(await controlledRenderingAllowanceReady(db,"tester",{...env,MNML_SUBMISSION_ENABLED:"false"}),false);
  assert.equal(await controlledRenderingAllowanceReady(db,"tester",{...env,VERCEL_ENV:"preview"}),false);
  assert.equal(calls,0);
  assert.equal(await controlledRenderingAllowanceReady(db,"outsider",env),false);
  eligible=true;
  assert.equal(await controlledRenderingAllowanceReady(db,"tester",env),true);
  const unavailable = {$queryRaw:async () => { throw new Error("Fixture database failure"); }} as unknown as PrismaClient;
  assert.equal(await controlledRenderingAllowanceReady(unavailable,"tester",env),false);
});

test("catalogue preflight requires exact model, single-image price and sufficient prepaid funds", async () => {
  const model = {id:"v4.5-fast", available:true, prices:{render_usd:0.099}};
  function provider(engine:typeof model, balance:number): typeof fetch {
    return async (url, init) => {
      assert.equal(init?.redirect,"error");
      assert.equal(new Headers(init?.headers).get("authorization"),"Bearer fixture");
      assert.ok(String(url).startsWith("https://api.mnml.ai/v2/"));
      return Response.json({data:String(url).endsWith("/engines") ? {engines:[engine]} : {balance_usd:balance}});
    };
  }
  assert.equal(await verifyTestRenderQuote("fixture",provider(model,0.099)),99000);
  await assert.rejects(verifyTestRenderQuote("fixture",provider(model,1),1), /reference selection/);
  const oneReference = { ...model, capabilities: { max_references: 1 } };
  assert.equal(await verifyTestRenderQuote("fixture",provider(oneReference,1),1),99000);
  await assert.rejects(verifyTestRenderQuote("fixture",provider(oneReference,1),2), /reference selection/);
  await assert.rejects(verifyTestRenderQuote("fixture",provider(model,0.098)));
  await assert.rejects(verifyTestRenderQuote("fixture",provider({...model,prices:{render_usd:0.099001}},1)));
  await assert.rejects(verifyTestRenderQuote("fixture",provider({...model,id:"v4.6"},1)));
  await assert.rejects(verifyTestRenderQuote("fixture",provider({...model,available:false},1)));
});

test("public account evidence uses the enforced key limit and paid-wallet status", async () => {
  const read = (account: object): typeof fetch => async (url, init) => {
    assert.equal(url, "https://api.mnml.ai/v2/account");
    assert.equal(init?.method ?? "GET", "GET");
    return Response.json({data:account});
  };
  assert.deepEqual(await mnmlPublicAccountStatus("fixture", read({tier:"paid",balance_usd:.495,limits:{daily_usd:10}}),5),
    {paidApiWallet:true,enforcedDailyLimitMicrousd:10000000,enoughBalance:true});
  assert.deepEqual(await mnmlPublicAccountStatus("fixture", read({tier:"free",balance_usd:1,key:{daily_limit_usd:10},limits:{daily_usd:null}})),
    {paidApiWallet:false,enforcedDailyLimitMicrousd:null,enoughBalance:true});
});

test("public quotes require paid API funds and an effective limit of at most 101 approved stills", async () => {
  function provider(tier: string, daily: number|null): typeof fetch {
    return async url => Response.json({data:String(url).endsWith("/engines")
      ? {engines:[{id:"v4.5-fast",available:true,prices:{render_usd:.099},capabilities:{max_references:2}}]}
      : {tier,balance_usd:1,limits:{daily_usd:daily}}});
  }
  assert.equal(await verifyTestRenderQuote("fixture",provider("paid",10.0089),2,5,true),99000);
  for (const [tier,limit] of [["free",10],["paid",null],["paid",10.098],["paid",.098]] as const) {
    await assert.rejects(verifyTestRenderQuote("fixture",provider(tier,limit),2,1,true), /paid API status or enforced daily limit/);
  }
});
