import assert from "node:assert/strict";
import { test } from "node:test";
import { providerBillingDocuments, stripeDocumentUrl } from "../src/lib/provider-billing-documents.ts";
import { BillingDocumentError, verifiedBillingDocuments, type OwnedBillingDocumentCharge } from "../src/server/billing-documents.ts";

const env = { APP_ENV: "production", VERCEL_ENV: "production", VERCEL_PROJECT_ID: "prj_LyZA1xMnM4efg5U8SIAfGD4GIDc0", STRIPE_ACCOUNT_ID: "acct_fixture", STRIPE_SECRET_KEY: "sk_live_fixtureOnly", STRIPE_WEBHOOK_SECRET: "whsec_fixture" };
const links = { invoice: "https://invoice.stripe.com/i/actualProviderReference", invoicePdf: "https://pay.stripe.com/invoice/actualProviderReference/pdf", receipt: "https://receipt.stripe.com/actualProviderReference" };
const row: OwnedBillingDocumentCharge = {
  id: "agreement_owned", userId: "owner", provider: "stripe", merchantId: "acct_fixture", agreementRef: "sub_original", checkoutId: "cs_live_original", providerCustomerId: "cus_owner", createdAt: new Date("2026-11-01"),
  chargeId: "charge_owned", providerRef: "in_original", chargeAmount: 5000, chargeCurrency: "NOK",
  planSnapshot: { code: "fixture", title: "Configured plan", priceOre: 5000, monthlyUnits: 1, currency: "NOK", interval: "month", termsVersion: "fixture", taxInclusive: true, termsNb: "Fixture terms", termsEn: "Fixture terms", rollover: "none", expires: "period_end", stripePriceId: "price_original" },
};
type Mutable = Record<string, unknown>;
function fixture() {
  const calls: string[] = [];
  const objects: Record<string, Mutable> = {
    account: { id: "acct_fixture", charges_enabled: true },
    "invoices/in_original": { id: "in_original", livemode: true, customer: "cus_owner", subscription: "sub_original", total: 5000, amount_paid: 5000, currency: "nok", status: "paid", charge: "ch_original", attempt_count: 1, hosted_invoice_url: links.invoice, invoice_pdf: links.invoicePdf,
      lines: { has_more: false, data: [{ price: { id: "price_original" }, quantity: 1, proration: false, period: { start: 1793491200, end: 1796083200 } }] } },
    "charges/ch_original": { id: "ch_original", livemode: true, customer: "cus_owner", invoice: "in_original", currency: "nok", paid: true, disputed: false, amount_captured: 5000, amount_refunded: 0, receipt_url: links.receipt },
  };
  const send: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    assert.equal(url.origin, "https://api.stripe.com");
    assert.equal(init?.method || "GET", "GET", "document lookup never creates or changes a provider object");
    assert.equal(new Headers(init?.headers).get("Stripe-Version"), "2024-06-20");
    const path = url.pathname.slice("/v1/".length);
    calls.push(path);
    assert.ok(objects[path]);
    return Response.json(objects[path]);
  };
  const owned = structuredClone(row);
  const store = { ownedCharge: async (userId: string, chargeId: string) => userId === owned.userId && chargeId === owned.chargeId ? owned : null };
  return { calls, objects, owned, store, send, read: () => verifiedBillingDocuments("owner", "charge_owned", store, env, send) };
}

test("document links accept only actual HTTPS destinations on the three exact Stripe origins", () => {
  assert.deepEqual(providerBillingDocuments(links), links);
  assert.equal(stripeDocumentUrl("https://pay.stripe.com/receipts/payment/actualReference?s=providerToken"), "https://pay.stripe.com/receipts/payment/actualReference?s=providerToken");
  for (const bad of [undefined, "", "javascript:alert(1)", "http://invoice.stripe.com/i/id", "//invoice.stripe.com/i/id", "/i/id", "https://invoice.stripe.com.evil.invalid/i/id", "https://invoice.stripe.com@evil.invalid/i/id", "https://user:pass@invoice.stripe.com/i/id", "https://invoice.stripe.com:444/i/id", "https://api.stripe.com/invoices/in_id", "https://invoice.stripe.com/i/id#fragment", " https://invoice.stripe.com/i/id", "https://invoice.stripe.com/i/\nid"]) assert.equal(stripeDocumentUrl(bad), undefined);
  assert.deepEqual(providerBillingDocuments({ invoice: "in_identifier", invoicePdf: null, receipt: "ch_identifier" }), {}, "URLs are never constructed from object IDs");
});

test("unknown or cross-user charge lookup is denied before contacting Stripe", async () => {
  const f = fixture();
  await assert.rejects(verifiedBillingDocuments("other", "charge_owned", f.store, env, f.send), (error: unknown) => error instanceof BillingDocumentError && error.status === 404);
  await assert.rejects(verifiedBillingDocuments("owner", "charge_missing", f.store, env, f.send), (error: unknown) => error instanceof BillingDocumentError && error.status === 404);
  await assert.rejects(verifiedBillingDocuments("other", "charge_owned", { ownedCharge: async () => row }, env, f.send), (error: unknown) => error instanceof BillingDocumentError && error.status === 404);
  assert.equal(f.calls.length, 0);
});

test("owned verified documents stay distinct and repeated lookup performs only reads", async () => {
  const f = fixture();
  const first = await f.read(), repeated = await f.read();
  assert.deepEqual(first, { mode: "live", available: true, state: "PAID", documents: links });
  assert.deepEqual(repeated, first);
  assert.deepEqual(f.calls, ["account", "invoices/in_original", "charges/ch_original", "account", "invoices/in_original", "charges/ch_original"]);
});

test("merchant, mode, customer, subscription, invoice and local amount mismatches withhold documents", async () => {
  for (const [object, field, value] of [
    ["account", "id", "acct_other"], ["invoices/in_original", "livemode", false],
    ["invoices/in_original", "customer", "cus_other"], ["invoices/in_original", "subscription", "sub_other"],
    ["charges/ch_original", "invoice", "in_other"], ["charges/ch_original", "livemode", false],
  ] as const) {
    const f = fixture(); f.objects[object][field] = value;
    await assert.rejects(f.read());
  }
  const f = fixture(); f.owned.chargeAmount = 4900;
  await assert.rejects(f.read());
  f.owned.chargeAmount = 5000; f.owned.merchantId = "acct_other";
  const before = f.calls.length;
  await assert.rejects(f.read());
  assert.equal(f.calls.length, before);
});

test("an unpaid invoice may be viewed without inventing a payment receipt", async () => {
  const f = fixture();
  Object.assign(f.objects["invoices/in_original"], { status: "open", charge: null, amount_paid: 0, attempt_count: 0 });
  const result = await f.read();
  assert.deepEqual(result.documents, { invoice: links.invoice, invoicePdf: links.invoicePdf });
  assert.equal(result.state, "PENDING");
});

test("malicious or missing provider URLs are omitted and Vipps does not fabricate documents", async () => {
  const f = fixture();
  f.objects["invoices/in_original"].hosted_invoice_url = "https://attacker.invalid/invoice";
  f.objects["invoices/in_original"].invoice_pdf = null;
  f.objects["charges/ch_original"].receipt_url = "javascript:alert(1)";
  assert.deepEqual((await f.read()).documents, {});
  f.owned.provider = "vipps";
  const before = f.calls.length;
  assert.deepEqual(await f.read(), { mode: "live", available: false, documents: {} });
  assert.equal(f.calls.length, before);
});
