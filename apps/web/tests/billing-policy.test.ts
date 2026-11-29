import test from "node:test";
import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import {
  billingOrigin,
  chargeState,
  checkoutReady,
  merchant,
  nextMonthlyBoundary,
  signedEvent,
  validPlan,
} from "../src/server/billing-policy.ts";
import {
  createCheckout,
  gatewayClient,
  stripePayment,
  agreementStatus,
  stopAgreement,
  scheduleVippsCharge,
  verifiedMerchantCheckout,
  resumeCheckout,
} from "../src/server/billing-providers.ts";

const plan = {
  rollover: "none" as const, expires:"period_end" as const,
  code: "example",
  title: "Fixture",
  priceOre: 100,
  monthlyUnits: 1,
  currency: "NOK" as const,
  interval: "month" as const,
  taxInclusive: true as const,
  termsVersion: "fixture",
  termsNb: "Eksempel",
  termsEn: "Fixture",
  stripePriceId: "price_fixture",
};

test("a Stripe invoice requires a matching captured charge; refund and dispute evidence withdraw eligibility", async () => {
  let charge:string|null=null, disputed=false, refunded=0;
  const invoice = {id:"in_fixture",customer:"cus_fixture",livemode:true,subscription:"sub_fixture",amount_paid:100,total:100,currency:"nok",status:"paid",attempt_count:1,
    lines:{has_more:false,data:[{price:{id:"price_fixture"},quantity:1,period:{start:1000,end:2000},proration:false}]}};
  const a = {id:"agreement",providerCustomerId:"cus_fixture",provider:"stripe" as const,merchantId:"acct_fixture",planSnapshot:plan,agreementRef:"sub_fixture",checkoutId:"cs_live_fixture",createdAt:new Date(0)};
  const read = async <T>(path:string):Promise<T> => (path==="invoices/in_fixture" ? {...invoice,charge} :
    {id:"ch_fixture",customer:"cus_fixture",livemode:true,paid:true,disputed,amount_captured:100,amount_refunded:refunded,currency:"nok",invoice:"in_fixture"}) as T;
  assert.equal((await stripePayment(read,a,"in_fixture")).state,"PENDING");
  charge="ch_fixture";assert.equal((await stripePayment(read,a,"in_fixture")).state,"PAID");
  disputed=true;assert.equal((await stripePayment(read,a,"in_fixture")).state,"FAILED");
  disputed=false;refunded=100;assert.equal((await stripePayment(read,a,"in_fixture")).state,"REFUNDED");
  await assert.rejects(stripePayment(read,{...a,agreementRef:"sub_other"},"in_fixture"));
  await assert.rejects(stripePayment(read,{...a,providerCustomerId:"cus_other"},"in_fixture"));
});

test("Vipps schedules the concrete due date once per order identity and stops the matching agreement", async () => {
  const a={id:"a",provider:"vipps" as const,merchantId:"123456",planSnapshot:plan,agreementRef:"agr_fixture",checkoutId:null,createdAt:new Date(0)};
  let stopped=false;
  const client=async <T>(path:string,method="GET",fields?:Record<string,unknown>,key?:string):Promise<T>=>{
    if(method==="GET")return {id:"agr_fixture",externalId:"a",status:stopped?"STOPPED":"ACTIVE",pricing:{amount:100,currency:"NOK"}} as T;
    if(method==="PATCH"){assert.equal(fields?.status,"STOPPED");stopped=true;return {} as T;}
    assert.equal(path,"agreements/agr_fixture/charges");assert.equal(key,"order");
    assert.equal(fields?.externalId,"order");assert.equal(fields?.orderId,"order");assert.equal(fields?.due,"2027-01-31");
    assert.equal(fields?.amount,100);return {chargeId:"order"} as T;
  };
  assert.equal(await agreementStatus(client,a),"ACTIVE");
  assert.equal(await scheduleVippsCharge(client,a,"order",new Date("2027-01-31T00:00:00Z")),"order");
  await stopAgreement(client,a);assert.equal(await agreementStatus(client,a),"STOPPED");
});
const env = {
  VERCEL_PROJECT_ID: "prj_LyZA1xMnM4efg5U8SIAfGD4GIDc0",
  VERCEL_ENV: "production",
  APP_ENV: "production",
  STRIPE_SECRET_KEY: "sk_live_fixture",
  STRIPE_WEBHOOK_SECRET: "whsec_fixture",
  STRIPE_ACCOUNT_ID: "acct_fixture",
  BILLING_CHECKOUT_ENABLED: "true",
  BILLING_PAID_USAGE_ENABLED: "true",
  CRON_SECRET: "fixture",
};
test("a registered merchant webhook must cover the actual destination and events; a pending checkout is reused",async()=>{
  const a={id:"a",provider:"stripe" as const,merchantId:"acct_fixture",planSnapshot:plan,agreementRef:null,checkoutId:"cs_live_fixture",createdAt:new Date(0)};
  let checkoutUrl="https://checkout.stripe.com/c/fixture";
  let url=billingOrigin+"/api/billing/webhooks/stripe";
  let events=["*"];
  let version: string | null = "2024-06-20";
  let object = "webhook_endpoint";
  const client=async<T>(path:string,method="GET"):Promise<T>=>{
    assert.equal(method,"GET");
    if(path.includes("checkout/sessions"))return {id:"cs_live_fixture",livemode:true,client_reference_id:"a",status:"open",url:checkoutUrl} as T;
    if(path.includes("prices/"))return {id:"price_fixture",unit_amount:100,livemode:true,active:true,currency:"nok",recurring:{interval:"month",interval_count:1}} as T;
    return {data:[{object,api_version:version,url,enabled_events:events,livemode:true,status:"enabled"}]} as T;
  };
  assert.equal(await verifiedMerchantCheckout("stripe",client,plan),true);
  for (const incompatible of [null, "2025-03-31.basil"]) {
    version = incompatible;
    assert.equal(await verifiedMerchantCheckout("stripe",client,plan),false);
  }
  version = "2024-06-20";
  object = "v2.core.event_destination";
  assert.equal(await verifiedMerchantCheckout("stripe",client,plan),false);
  object = "webhook_endpoint";
  events=["invoice.paid"];assert.equal(await verifiedMerchantCheckout("stripe",client,plan),false);
  events=["*"];url="https://example.invalid/callback";assert.equal(await verifiedMerchantCheckout("stripe",client,plan),false);
  assert.equal(await resumeCheckout(a,client),checkoutUrl);
  checkoutUrl="https://example.invalid/checkout";await assert.rejects(resumeCheckout(a,client));
});
test("a live-only catalogue needs an exact merchant, explicit checkout and paid-usage gates", () => {
  assert.ok(validPlan(plan));
  assert.equal(validPlan({ ...plan, priceOre: -1 }), false);
  assert.equal(validPlan({ ...plan, termsNb: null }), false);
  assert.equal(merchant("stripe", { ...env, VERCEL_ENV: "preview" }), null);
  assert.equal(
    merchant("stripe", { ...env, STRIPE_SECRET_KEY: "sk_test_fixture" }),
    null,
  );
  assert.equal(
    merchant("stripe", { ...env, VERCEL_PROJECT_ID: "other" }),
    null,
  );
  assert.equal(checkoutReady("stripe", env, plan), true);
  assert.equal(
    checkoutReady(
      "stripe",
      { ...env, BILLING_PAID_USAGE_ENABLED: "false" },
      plan,
    ),
    false,
  );
  assert.equal(checkoutReady("vipps", env, plan), false);
});
test("Stripe and Vipps signatures reject tampering, stale timestamps and incorrect origin", () => {
  const now = 1730000000000,
    date = new Date(now).toUTCString(),
    body = '{"type":"fixture"}',
    key = "fixture";
  const path = "/api/billing/webhooks/vipps";
  const hash = createHash("sha256").update(body).digest("base64");
  const sig = createHmac("sha256", key)
    .update(
      "POST\n" +
        path +
        "\n" +
        date +
        ";" +
        new URL(billingOrigin).host +
        ";" +
        hash,
    )
    .digest("base64");
  const req = new Request(billingOrigin + path, {
    method: "POST",
    headers: {
      "x-ms-date": date,
      "x-ms-content-sha256": hash,
      authorization:
        "HMAC-SHA256 SignedHeaders=x-ms-date;host;x-ms-content-sha256&Signature=" +
        sig,
    },
  });
  assert.ok(signedEvent("vipps", req, body, key, now));
  assert.equal(signedEvent("vipps", req, body + " ", key, now), false);
  assert.equal(signedEvent("vipps", req, body, key, now + 400000), false);
  const s = createHmac("sha256", key)
    .update(now / 1000 + "." + body)
    .digest("hex");
  const r = new Request(billingOrigin + "/api/billing/webhooks/stripe", {
    method: "POST",
    headers: { "stripe-signature": "t=" + now / 1000 + ",v1=" + s },
  });
  assert.ok(signedEvent("stripe", r, body, key, now));
  assert.equal(signedEvent("stripe", r, body + " ", key, now), false);
  assert.equal(
    signedEvent(
      "stripe",
      new Request("https://example.invalid", {
        method: "POST",
        headers: r.headers,
      }),
      body,
      key,
      now,
    ),
    false,
  );
});
test("currency accounting and monthly boundaries preserve refunds and the original anniversary", () => {
  assert.equal(chargeState(100, 0, 0, false), "PENDING");
  assert.equal(chargeState(100, 0, 0, true), "FAILED");
  assert.equal(chargeState(100, 100, 0, false), "PAID");
  assert.equal(chargeState(100, 100, 15, false), "PARTIAL_REFUND");
  assert.equal(chargeState(100, 100, 100, false), "REFUNDED");
  assert.throws(() => chargeState(100, 80, 100, false));
  assert.throws(() => chargeState(100, 100.5, 0, false));
  const feb = nextMonthlyBoundary(new Date("2028-01-31T00:00:00Z"));
  assert.equal(feb.toISOString(), "2028-02-29T00:00:00.000Z");
  assert.equal(nextMonthlyBoundary(feb, 31).getUTCDate(), 31);
});
test("checkout validates merchant and approved price before issuing a hosted redirect", async () => {
  const sent: string[] = [];
  const provider: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    sent.push(url.pathname);
    assert.equal(url.origin, "https://api.stripe.com");
    if (url.pathname === "/v1/account")
      return Response.json({ id: "acct_fixture", charges_enabled: true });
    if (url.pathname.includes("/prices/"))
      return Response.json({
        active: true,
        livemode: true,
        unit_amount: 100,
        currency: "nok",
        recurring: { interval: "month", interval_count: 1 },
      });
    assert.equal(new Headers(init?.headers).get("Idempotency-Key"), "fixture");
    const fields = new URLSearchParams(String(init?.body));
    assert.equal(fields.get("billing_address_collection"), "required");
    assert.equal(fields.get("customer_email"), null, "hosted Checkout collects the buyer's email instead of substituting merchant contact details");
    return Response.json({
      id: "cs_live_fixture",
      livemode: true,
      url: "https://checkout.stripe.com/c/fixture",
    });
  };
  const a = {
    id: "fixture",
    provider: "stripe" as const,
    merchantId: "acct_fixture",
    planSnapshot: plan,
    agreementRef: null,
    checkoutId: null,
    createdAt: new Date(0),
  };
  const client = await gatewayClient("stripe", env, provider);
  assert.equal(
    (await createCheckout(a, client)).url,
    "https://checkout.stripe.com/c/fixture",
  );
  await assert.rejects(
    createCheckout({ ...a, planSnapshot: { ...plan, priceOre: 99 } }, client),
  );
  assert.equal(sent.filter((s) => s.includes("/sessions")).length, 1);
  await assert.rejects(
    gatewayClient("stripe", env, async () =>
      Response.json({ id: "acct_other", charges_enabled: true }),
    ),
  );
});
