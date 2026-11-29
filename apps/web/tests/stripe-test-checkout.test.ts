import assert from "node:assert/strict";
import { test } from "node:test";
import { merchant } from "../src/server/billing-policy.ts";
import { StripeTestError, createStripeTestCheckout, readStripeTestCheckout, stripeTestCatalogue, stripeTestConfiguration, stripeTestUserAllowed } from "../src/server/stripe-test-checkout.ts";

const env = {
  APP_ENV: "production", VERCEL_ENV: "production", VERCEL_PROJECT_ID: "prj_LyZA1xMnM4efg5U8SIAfGD4GIDc0",
  Stripe_Secret_Key: "sk_test_fixtureOnly", Stripe_Publishable_Key: "pk_test_fixtureOnly", BETTER_AUTH_SECRET: "fixture-only-signing-key-32-characters-long",
};
const now = Date.parse("2026-11-29T18:00:00Z");
const userId = "private-user-one";
const price = {
  id: "price_testMonthly", active: true, livemode: false, currency: "nok", unit_amount: 5000, billing_scheme: "per_unit",
  recurring: { interval: "month", interval_count: 1, usage_type: "licensed" },
  product: { id: "prod_test", name: "Existing sandbox monthly plan", active: true, livemode: false },
};
type Mutable = Record<string, unknown>;

function fixture() {
  const calls: { path: string; method: string; key: string | null; body: string | null }[] = [];
  const sessions = new Map<string, Mutable>();
  const creates = new Map<string, Mutable>();
  const objects = new Map<string, Mutable>();
  const catalogue: Mutable[] = [structuredClone(price)];
  let actualCreates = 0;
  let createTransform = (value: Mutable) => value;
  const http: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    assert.equal(url.origin, "https://api.stripe.com");
    const headers = new Headers(init?.headers);
    assert.equal(headers.get("authorization"), "Bearer " + env.Stripe_Secret_Key);
    assert.equal(headers.get("stripe-version"), "2024-06-20", "invoice/charge readback uses the pinned compatible API");
    assert.equal(init?.redirect, "error");
    assert.equal(init?.cache, "no-store");
    const path = url.pathname.slice("/v1/".length), method = init?.method || "GET";
    const key = headers.get("idempotency-key"), body = init?.body ? String(init.body) : null;
    calls.push({ path, method, key, body });
    if (path === "account") return Response.json({id:"acct_fixture", business_profile:{name:"Vastu Nord"}});
    if (path === "prices") return Response.json({ data: catalogue, has_more: false });
    if (path.startsWith("prices/")) {
      const found = catalogue.find(value => value.id === path.slice("prices/".length));
      return found ? Response.json(found) : Response.json({ error: "missing" }, { status: 404 });
    }
    if (path === "checkout/sessions" && method === "POST") {
      assert.ok(key);
      if (creates.has(key)) return Response.json(creates.get(key));
      actualCreates++;
      const fields = new URLSearchParams(body!);
      assert.equal(fields.get("mode"), "subscription");
      assert.equal(fields.get("billing_address_collection"), "required");
      assert.equal(fields.get("customer_email"), null, "hosted Checkout collects the tester's chosen billing email");
      assert.equal(fields.get("success_url"), "https://vastunord-web.vercel.app/app/billing?stripe_test_session={CHECKOUT_SESSION_ID}");
      assert.equal(fields.get("cancel_url"), "https://vastunord-web.vercel.app/app/billing?stripe_test_cancelled=1");
      assert.ok(!body!.includes(userId) && !body!.includes("contact@"), "Stripe references are opaque account bindings");
      const metadata: Mutable = {};
      for (const name of ["purpose", "owner", "price", "amount", "currency"]) {
        metadata[name] = fields.get(`metadata[${name}]`);
        assert.equal(fields.get(`subscription_data[metadata][${name}]`), metadata[name]);
      }
      const id = "cs_test_session" + actualCreates;
      const session = createTransform({
        id, livemode: false, mode: "subscription", status: "open", payment_status: "unpaid",
        client_reference_id: fields.get("client_reference_id"), metadata, currency: "nok", amount_total: 5000,
        url: "https://checkout.stripe.com/c/pay/" + id,
      });
      sessions.set(id, session);
      creates.set(key, structuredClone(session));
      return Response.json(session);
    }
    if (path.startsWith("checkout/sessions/")) return Response.json(sessions.get(path.slice("checkout/sessions/".length)) || {});
    if (objects.has(path)) return Response.json(objects.get(path));
    throw new Error("Unexpected fixture request " + path);
  };
  async function opened() {
    const offers = await stripeTestCatalogue(userId, env, http, now);
    const input = { accepted: true, checkoutToken: offers.prices[0].checkoutToken };
    const checkout = await createStripeTestCheckout(userId, input, env, http, now);
    return { offers, input, checkout };
  }
  function settle(sessionId: string) {
    const session = sessions.get(sessionId)!;
    Object.assign(session, { status: "complete", payment_status: "paid", customer: "cus_fixture", subscription: "sub_fixture", invoice: "in_fixture" });
    objects.set("subscriptions/sub_fixture", { id: "sub_fixture", livemode: false, customer: "cus_fixture", status: "active", latest_invoice: "in_fixture", metadata: structuredClone(session.metadata) });
    objects.set("invoices/in_fixture", {
      id: "in_fixture", livemode: false, customer: "cus_fixture", subscription: "sub_fixture", currency: "nok", total: 5000, amount_paid: 5000, status: "paid", charge: "ch_fixture",
      lines: { has_more: false, data: [{ price: { id: price.id }, quantity: 1, proration: false }] },
    });
    objects.set("charges/ch_fixture", { id: "ch_fixture", livemode: false, customer: "cus_fixture", invoice: "in_fixture", currency: "nok", paid: true, disputed: false, amount_captured: 5000, amount_refunded: 0 });
  }
  return { http, calls, catalogue, sessions, objects, opened, settle, get creates() { return actualCreates; }, transform: (fn: typeof createTransform) => { createTransform = fn; } };
}
const code = (expected: string) => (error: unknown) => error instanceof StripeTestError && error.code === expected;

test("sandbox access accepts only the verified owner and exact-case test configuration", async () => {
  assert.equal(stripeTestUserAllowed({ id: userId, email: "Contact@Vastu.no", emailVerified: true }), true);
  for (const user of [null, { id: userId, email: "contact@vastu.no", emailVerified: false }, { id: "other", email: "other@example.invalid", emailVerified: true }]) assert.equal(stripeTestUserAllowed(user), false);
  for (const invalid of [
    { ...env, Stripe_Secret_Key: "sk_live_fixture" }, { ...env, Stripe_Publishable_Key: "pk_live_fixture" },
    { ...env, Stripe_Secret_Key: "", STRIPE_SECRET_KEY: "sk_test_fixture" }, { ...env, VERCEL_PROJECT_ID: "other-project" },
    { ...env, VERCEL_ENV: "preview" }, { ...env, BETTER_AUTH_SECRET: "short" },
  ]) {
    let requests = 0;
    await assert.rejects(stripeTestCatalogue(userId, invalid, async () => { requests++; throw Error(); }, now), code("test_configuration_unavailable"));
    assert.equal(requests, 0);
  }
  assert.ok(stripeTestConfiguration({ ...env, Stripe_Publishable_Key: undefined }));
  assert.equal(merchant("stripe", env), null, "test keys cannot make the live merchant ready");
});

test("catalogue offers only actual eligible sandbox monthly NOK prices without creating any", async () => {
  const f = fixture();
  f.catalogue.push({ ...price, id: "price_live", livemode: true }, { ...price, id: "price_usd", currency: "usd" },
    { ...price, id: "price_year", recurring: { interval: "year", interval_count: 1 } },
    { ...price, id: "price_metered", recurring: { interval: "month", interval_count: 1, usage_type: "metered" } });
  const result = await stripeTestCatalogue(userId, env, f.http, now);
  assert.deepEqual(result.prices.map(value => value.id), [price.id]);
  assert.equal(result.prices[0].amount, price.unit_amount);
  assert.equal(result.productionCredits, 0);
  assert.equal(f.creates, 0);
  const selected = await stripeTestCatalogue(userId, { ...env, Stripe_Test_Price_Id: price.id }, f.http, now);
  assert.equal(selected.prices.length, 1);
  assert.equal(f.calls.at(-1)?.path, "prices/" + price.id);
});

test("catalogue reads a later page even when the first contains no eligible price", async () => {
  const cursors: (string | null)[] = [];
  const http: typeof fetch = async (input, init) => {
    assert.equal(init?.method, "GET");
    if (new URL(String(input)).pathname.endsWith("/account")) return Response.json({id:"acct_fixture",company:{name:"Shenoy Gruppen"}});
    const cursor = new URL(String(input)).searchParams.get("starting_after");
    cursors.push(cursor);
    return Response.json(cursor
      ? { data:[price], has_more:false }
      : { data:[{...price, id:"price_First", active:false}], has_more:true });
  };
  const result = await stripeTestCatalogue(userId, env, http, now);
  assert.deepEqual(result.prices.map(p => p.id), [price.id]);
  assert.deepEqual(cursors, [null, "price_First"]);
});

test("a sandbox merchant mismatch stops both listing and checkout before creating a session", async () => {
  const f = fixture();
  const catalogue = await stripeTestCatalogue(userId, env, f.http, now);
  const wrongAccount = {...env, Stripe_Test_Account_Id:"acct_other"};
  await assert.rejects(stripeTestCatalogue(userId, wrongAccount, f.http, now), code("test_provider_mismatch"));
  await assert.rejects(createStripeTestCheckout(userId, {
    accepted:true, checkoutToken:catalogue.prices[0].checkoutToken,
  }, wrongAccount, f.http, now), code("test_provider_mismatch"));
  assert.equal(f.creates, 0);
});

test("repeated and concurrent test checkout requests reuse one Stripe idempotency key", async () => {
  const f = fixture(), offers = await stripeTestCatalogue(userId, env, f.http, now);
  const input = { accepted: true, checkoutToken: offers.prices[0].checkoutToken };
  const outcomes = await Promise.all([createStripeTestCheckout(userId, input, env, f.http, now), createStripeTestCheckout(userId, input, env, f.http, now)]);
  assert.equal(f.creates, 1);
  assert.deepEqual(outcomes[0], outcomes[1]);
  const posts = f.calls.filter(call => call.method === "POST");
  assert.equal(posts[0].key, posts[1].key);
  assert.equal(posts[0].body, posts[1].body);
  assert.equal(outcomes[0].productionCredits, 0);
});

test("missing consent, tampered, expired, repriced and foreign-account intents cannot create checkout", async () => {
  const f = fixture(), offers = await stripeTestCatalogue(userId, env, f.http, now), token = offers.prices[0].checkoutToken;
  await assert.rejects(createStripeTestCheckout(userId, { checkoutToken: token, accepted: false }, env, f.http, now), code("test_consent_required"));
  await assert.rejects(createStripeTestCheckout("other-user", { checkoutToken: token, accepted: true }, env, f.http, now), code("test_offer_changed"));
  await assert.rejects(createStripeTestCheckout(userId, { checkoutToken: token + "x", accepted: true }, env, f.http, now), code("test_offer_changed"));
  await assert.rejects(createStripeTestCheckout(userId, { checkoutToken: token, accepted: true }, env, f.http, now + 23 * 60 * 60 * 1000), code("test_offer_changed"));
  f.catalogue[0].unit_amount = 9000;
  await assert.rejects(createStripeTestCheckout(userId, { checkoutToken: token, accepted: true }, env, f.http, now), code("test_offer_changed"));
  assert.equal(f.creates, 0);
});

test("a live session or unrelated hosted destination is never returned for test checkout", async () => {
  for (const transform of [
    (session: Mutable) => ({ ...session, livemode: true }),
    (session: Mutable) => ({ ...session, url: "https://attacker.invalid/checkout" }),
    (session: Mutable) => ({ ...session, client_reference_id: "other-owner" }),
  ]) {
    const f = fixture(); f.transform(transform);
    await assert.rejects(f.opened(), code("test_provider_mismatch"));
  }
});

test("a returned checkout reference or active subscription alone never proves payment", async () => {
  const f = fixture(), { checkout } = await f.opened();
  assert.equal((await readStripeTestCheckout(userId, checkout.sessionId, env, f.http)).state, "open");
  f.settle(checkout.sessionId);
  f.objects.get("invoices/in_fixture")!.amount_paid = 0;
  assert.equal((await readStripeTestCheckout(userId, checkout.sessionId, env, f.http)).state, "pending");
  f.objects.get("invoices/in_fixture")!.amount_paid = 5000;
  f.objects.get("charges/ch_fixture")!.amount_captured = 0;
  assert.equal((await readStripeTestCheckout(userId, checkout.sessionId, env, f.http)).state, "pending");
});

test("a later renewal invoice never replaces the checkout session's own invoice", async () => {
  const f = fixture(), { checkout } = await f.opened(); f.settle(checkout.sessionId);
  const session = f.sessions.get(checkout.sessionId)!;
  session.invoice = null;
  f.objects.get("subscriptions/sub_fixture")!.latest_invoice = "in_renewal";
  f.objects.set("invoices/in_renewal", { ...f.objects.get("invoices/in_fixture"), id: "in_renewal" });
  const before = f.calls.length;
  assert.equal((await readStripeTestCheckout(userId, checkout.sessionId, env, f.http)).state, "pending");
  assert.equal(f.calls.slice(before).some(call => call.path.startsWith("invoices/")), false);
  session.invoice = "in_fixture";
  f.objects.get("invoices/in_fixture")!.amount_paid = 0;
  assert.equal((await readStripeTestCheckout(userId, checkout.sessionId, env, f.http)).state, "pending");
  assert.equal(f.calls.some(call => call.path === "invoices/in_renewal"), false);
});

test("only matching owner, test invoice and captured charge confirm a test payment with zero real credits", async () => {
  const f = fixture(), { checkout } = await f.opened(); f.settle(checkout.sessionId);
  const result = await readStripeTestCheckout(userId, checkout.sessionId, env, f.http);
  assert.deepEqual(result, { mode: "test", sessionId: checkout.sessionId, state: "confirmed", amount: 5000, currency: "NOK", productionCredits: 0 });
  assert.ok(f.calls.some(call => call.path === "charges/ch_fixture"));
  f.objects.get("charges/ch_fixture")!.amount_refunded = 100;
  assert.equal((await readStripeTestCheckout(userId, checkout.sessionId, env, f.http)).state, "refunded");
});

test("sandbox document links appear only after the original invoice and captured charge are verified", async () => {
  const f = fixture(), { checkout } = await f.opened(); f.settle(checkout.sessionId);
  f.objects.get("invoices/in_fixture")!.hosted_invoice_url = "https://invoice.stripe.com/i/actualTestReference";
  f.objects.get("invoices/in_fixture")!.invoice_pdf = "https://pay.stripe.com/invoice/actualTestReference/pdf";
  f.objects.get("charges/ch_fixture")!.receipt_url = "https://pay.stripe.com/receipts/payment/actualTestReference";
  f.objects.get("charges/ch_fixture")!.amount_captured = 0;
  assert.equal((await readStripeTestCheckout(userId, checkout.sessionId, env, f.http)).documents, undefined);
  f.objects.get("charges/ch_fixture")!.amount_captured = 5000;
  const verified = await readStripeTestCheckout(userId, checkout.sessionId, env, f.http);
  assert.deepEqual(verified.documents, { invoice: "https://invoice.stripe.com/i/actualTestReference", invoicePdf: "https://pay.stripe.com/invoice/actualTestReference/pdf", receipt: "https://pay.stripe.com/receipts/payment/actualTestReference" });
  f.objects.get("charges/ch_fixture")!.receipt_url = "https://evil.invalid/receipt";
  assert.equal((await readStripeTestCheckout(userId, checkout.sessionId, env, f.http)).documents?.receipt, undefined);
  f.sessions.get(checkout.sessionId)!.invoice = null;
  assert.equal((await readStripeTestCheckout(userId, checkout.sessionId, env, f.http)).documents, undefined, "a later subscription invoice cannot provide the original checkout's documents");
});

test("cross-user checkout references are denied before reading customer invoice or charge data", async () => {
  const f = fixture(), { checkout } = await f.opened(); f.settle(checkout.sessionId);
  const before = f.calls.length;
  await assert.rejects(readStripeTestCheckout("other-user", checkout.sessionId, env, f.http), code("test_session_unavailable"));
  assert.deepEqual(f.calls.slice(before).map(call => call.path), ["checkout/sessions/" + checkout.sessionId]);
});

test("live-mode or mismatched downstream payment objects cannot confirm a sandbox payment", async () => {
  for (const path of ["subscriptions/sub_fixture", "invoices/in_fixture", "charges/ch_fixture"]) {
    const f = fixture(), { checkout } = await f.opened(); f.settle(checkout.sessionId);
    f.objects.get(path)!.livemode = true;
    await assert.rejects(readStripeTestCheckout(userId, checkout.sessionId, env, f.http), code("test_provider_mismatch"));
  }
  for (const [path, field, value] of [
    ["invoices/in_fixture", "customer", "cus_someoneElse"],
    ["invoices/in_fixture", "total", 1],
    ["charges/ch_fixture", "invoice", "in_other"],
    ["charges/ch_fixture", "currency", "usd"],
  ] as const) {
    const f = fixture(), { checkout } = await f.opened(); f.settle(checkout.sessionId);
    f.objects.get(path)![field] = value;
    await assert.rejects(readStripeTestCheckout(userId, checkout.sessionId, env, f.http), code("test_provider_mismatch"));
  }
});
