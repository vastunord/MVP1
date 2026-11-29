import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { billingOrigin, type Environment } from "./billing-policy.ts";
import { providerBillingDocuments, type ProviderBillingDocuments } from "../lib/provider-billing-documents.ts";

// This module never imports the live billing store or any rendering allowance.
const purpose = "vastunord-stripe-test-v1";
const apiVersion = "2024-06-20";
const intentLifetime = 23 * 60 * 60 * 1000; // Less than Stripe's idempotency retention.
const priceIdPattern = /^price_[a-zA-Z0-9]{1,100}$/;
const sessionIdPattern = /^cs_test_[a-zA-Z0-9]{1,150}$/;
type Http = typeof fetch;
type Configuration = { key: string; signingKey: string; priceId?: string };
type ObjectRecord = Record<string, unknown>;

export class StripeTestError extends Error {
  code: string;
  status: number;
  constructor(code: string, status = 503) { super(code); this.code = code; this.status = status; }
}

export function stripeTestUserAllowed(user: { id: string; email: string; emailVerified: boolean } | null) {
  return Boolean(user?.id && user.emailVerified && user.email.trim().toLowerCase() === "contact@vastu.no");
}

export function stripeTestConfiguration(env: Environment): Configuration {
  const key = env.Stripe_Secret_Key?.trim();
  const publishable = env.Stripe_Publishable_Key?.trim();
  const priceId = env.Stripe_Test_Price_Id?.trim() || undefined;
  if (env.APP_ENV !== "production" || env.VERCEL_ENV !== "production" ||
      env.VERCEL_PROJECT_ID !== "prj_LyZA1xMnM4efg5U8SIAfGD4GIDc0" ||
      !key || !/^(sk|rk)_test_[A-Za-z0-9]+$/.test(key) ||
      (publishable && !/^pk_test_[A-Za-z0-9]+$/.test(publishable)) ||
      !env.BETTER_AUTH_SECRET || env.BETTER_AUTH_SECRET.length < 32 ||
      (priceId && !priceIdPattern.test(priceId))) {
    throw new StripeTestError("test_configuration_unavailable");
  }
  return { key, signingKey: env.BETTER_AUTH_SECRET, priceId };
}

function record(value: unknown): ObjectRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new StripeTestError("test_provider_mismatch");
  return value as ObjectRecord;
}
function digest(value: string) { return createHash("sha256").update(value).digest("hex"); }
function signature(value: string, key: string) { return createHmac("sha256", key).update(purpose + ":" + value).digest("base64url"); }
function ownerReference(userId: string, config: Configuration) { return signature("owner:" + userId, config.signingKey); }
function same(left: string, right: string) {
  const a = Buffer.from(left), b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}
function providerId(value: unknown, prefix: string): string {
  if (typeof value !== "string" || !new RegExp("^" + prefix + "_[a-zA-Z0-9]{1,150}$").test(value)) throw new StripeTestError("test_provider_mismatch");
  return value;
}
async function stripe(config: Configuration, path: string, http: Http, fields?: Record<string, string>, idempotencyKey?: string): Promise<ObjectRecord> {
  let response: Response;
  try {
    response = await http("https://api.stripe.com/v1/" + path, {
      method: fields ? "POST" : "GET", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
      headers: { Authorization: "Bearer " + config.key, "Stripe-Version": apiVersion,
        ...(fields ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}) },
      ...(fields ? { body: new URLSearchParams(fields) } : {}),
    });
    if (!response.ok) throw new Error();
    return record(await response.json());
  } catch { throw new StripeTestError("test_provider_unavailable"); }
}

export type StripeTestPrice = {
  id: string; title: string; amount: number; currency: "NOK"; interval: "month";
  fingerprint: string; checkoutToken: string; expiresAt: number;
};
type Quote = Omit<StripeTestPrice, "checkoutToken" | "expiresAt">;
type Intent = { owner: string; priceId: string; fingerprint: string; nonce: string; issuedAt: number };

function quote(value: ObjectRecord): Quote {
  const product = record(value.product), recurring = record(value.recurring);
  if (!priceIdPattern.test(String(value.id)) || value.livemode !== false || value.active !== true ||
      value.currency !== "nok" || value.billing_scheme !== "per_unit" || value.transform_quantity ||
      !Number.isSafeInteger(value.unit_amount) || Number(value.unit_amount) <= 0 || Number(value.unit_amount) > 2147483647 ||
      recurring.interval !== "month" || recurring.interval_count !== 1 ||
      (recurring.usage_type !== undefined && recurring.usage_type !== "licensed") ||
      product.livemode !== false || product.active !== true || typeof product.name !== "string" ||
      !product.name.trim() || product.name.length > 250) throw new StripeTestError("test_price_unavailable", 409);
  const snapshot = { id: String(value.id), title: product.name, amount: Number(value.unit_amount), currency: "NOK" as const, interval: "month" as const };
  return { ...snapshot, fingerprint: digest(JSON.stringify(snapshot)) };
}
async function fetchQuote(id: string, config: Configuration, http: Http) {
  if (!priceIdPattern.test(id) || (config.priceId && config.priceId !== id)) throw new StripeTestError("test_price_unavailable", 409);
  const found = quote(await stripe(config, "prices/" + id + "?expand[]=product", http));
  if (found.id !== id) throw new StripeTestError("test_provider_mismatch");
  return found;
}
function signedIntent(intent: Intent, key: string) {
  const encoded = Buffer.from(JSON.stringify(intent)).toString("base64url");
  return encoded + "." + signature(encoded, key);
}
function readIntent(token: unknown, owner: string, key: string, now: number): Intent {
  if (typeof token !== "string" || token.length > 2000) throw new StripeTestError("test_offer_changed", 409);
  const parts = token.split(".");
  if (parts.length !== 2 || !same(signature(parts[0], key), parts[1])) throw new StripeTestError("test_offer_changed", 409);
  let value: ObjectRecord;
  try { value = record(JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"))); }
  catch { throw new StripeTestError("test_offer_changed", 409); }
  if (value.owner !== owner || !priceIdPattern.test(String(value.priceId)) ||
      typeof value.fingerprint !== "string" || !/^[a-f0-9]{64}$/.test(value.fingerprint) ||
      typeof value.nonce !== "string" || !/^[a-f0-9-]{36}$/.test(value.nonce) ||
      !Number.isSafeInteger(value.issuedAt) || Number(value.issuedAt) > now || now - Number(value.issuedAt) >= intentLifetime) {
    throw new StripeTestError("test_offer_changed", 409);
  }
  return value as Intent;
}

async function testPrices(config: Configuration, http: Http) {
  if (config.priceId) return [await fetchQuote(config.priceId, config, http)];
  const prices: Quote[] = [];
  const visited = new Set<string>();
  let cursor = "";
  do {
    const query = "prices?active=true&type=recurring&currency=nok&limit=100&expand[]=data.product";
    const result = await stripe(config, query + (cursor ? "&starting_after=" + cursor : ""), http);
    if (!Array.isArray(result.data) || typeof result.has_more !== "boolean")
      throw new StripeTestError("test_provider_mismatch");
    for (const value of result.data) {
      try { prices.push(quote(record(value))); } catch { /* Nonmatching prices are unavailable. */ }
    }
    if (!result.has_more) break;
    cursor = String(record(result.data.at(-1)).id);
    if (!priceIdPattern.test(cursor) || visited.has(cursor)) throw new StripeTestError("test_provider_mismatch");
    visited.add(cursor);
  } while (cursor);
  return prices;
}

async function testAccount(config: Configuration, env: Environment, http: Http) {
  const account = await stripe(config, "account", http);
  const id = providerId(account.id, "acct");
  const profile = account.business_profile as ObjectRecord | undefined;
  const company = account.company as ObjectRecord | undefined;
  const names = [profile?.name, company?.name].map(name => String(name ?? "").toLowerCase().replace(/\s/g, ""));
  const pinned = env.Stripe_Test_Account_Id?.trim();
  const expectedMerchant = pinned ? id === pinned : names.includes("vastunord") || names.includes("shenoygruppen");
  return { accountId:id, expectedMerchant };
}

// Operator-only verification. Never create checkout sessions or signed intents here.
export async function inspectStripeTestMerchant(env: Environment, http: Http = fetch) {
  const config = stripeTestConfiguration(env);
  const merchant = await testAccount(config, env, http);
  if (!merchant.expectedMerchant) return { ...merchant, testPrices: null };
  const prices = await testPrices(config, http);
  return { ...merchant, testPrices: prices.map(p => ({amountOre:p.amount, currency:p.currency})) };
}

export async function stripeTestCatalogue(userId: string, env: Environment, http: Http = fetch, now = Date.now()) {
  const config = stripeTestConfiguration(env), owner = ownerReference(userId, config);
  if (!(await testAccount(config, env, http)).expectedMerchant) throw new StripeTestError("test_provider_mismatch");
  const prices = await testPrices(config, http);
  return {
    mode: "test" as const, scope: owner, productionCredits: 0,
    prices: prices.map(price => ({ ...price, expiresAt: now + intentLifetime,
      checkoutToken: signedIntent({ owner, priceId: price.id, fingerprint: price.fingerprint, nonce: randomUUID(), issuedAt: now }, config.signingKey),
    })),
  };
}

export async function createStripeTestCheckout(userId: string, input: { checkoutToken?: unknown; accepted?: unknown }, env: Environment, http: Http = fetch, now = Date.now()) {
  const config = stripeTestConfiguration(env), owner = ownerReference(userId, config);
  if (input.accepted !== true) throw new StripeTestError("test_consent_required", 400);
  const intent = readIntent(input.checkoutToken, owner, config.signingKey, now);
  if (!(await testAccount(config, env, http)).expectedMerchant) throw new StripeTestError("test_provider_mismatch");
  const price = await fetchQuote(intent.priceId, config, http);
  if (price.fingerprint !== intent.fingerprint) throw new StripeTestError("test_offer_changed", 409);
  const metadata = { purpose, owner, price: price.id, amount: String(price.amount), currency: "nok" };
  const fields: Record<string, string> = {
    mode: "subscription", "payment_method_types[0]": "card",
    billing_address_collection: "required",
    success_url: billingOrigin + "/app/billing?stripe_test_session={CHECKOUT_SESSION_ID}",
    cancel_url: billingOrigin + "/app/billing?stripe_test_cancelled=1",
    client_reference_id: owner, "line_items[0][price]": price.id, "line_items[0][quantity]": "1",
  };
  for (const [name, value] of Object.entries(metadata)) {
    fields[`metadata[${name}]`] = value;
    fields[`subscription_data[metadata][${name}]`] = value;
  }
  const result = await stripe(config, "checkout/sessions", http, fields, purpose + ":" + digest(String(input.checkoutToken)));
  const returnedMetadata = record(result.metadata);
  if (result.livemode !== false || result.mode !== "subscription" || !sessionIdPattern.test(String(result.id)) ||
      result.client_reference_id !== owner || result.amount_total !== price.amount || result.currency !== "nok" ||
      returnedMetadata.purpose !== purpose || returnedMetadata.owner !== owner || returnedMetadata.price !== price.id) throw new StripeTestError("test_provider_mismatch");
  let url: URL;
  try { url = new URL(String(result.url)); } catch { throw new StripeTestError("test_provider_mismatch"); }
  if (url.origin !== "https://checkout.stripe.com" || url.username || url.password) throw new StripeTestError("test_provider_mismatch");
  return { mode: "test" as const, sessionId: String(result.id), url: url.href, productionCredits: 0 };
}

export type StripeTestResult = {
  mode: "test"; sessionId: string; state: "open" | "pending" | "expired" | "confirmed" | "refunded";
  amount: number; currency: "NOK"; productionCredits: 0;
  documents?: ProviderBillingDocuments;
};
export async function readStripeTestCheckout(userId: string, sessionId: string, env: Environment, http: Http = fetch): Promise<StripeTestResult> {
  const config = stripeTestConfiguration(env), owner = ownerReference(userId, config);
  if (!sessionIdPattern.test(sessionId)) throw new StripeTestError("test_session_unavailable", 404);
  const session = await stripe(config, "checkout/sessions/" + sessionId, http);
  const metadata = record(session.metadata);
  if (session.id !== sessionId || session.livemode !== false || session.mode !== "subscription" ||
      session.client_reference_id !== owner || metadata.owner !== owner || metadata.purpose !== purpose) {
    throw new StripeTestError("test_session_unavailable", 404);
  }
  const amount = Number(metadata.amount), selectedPrice = String(metadata.price);
  if (!Number.isSafeInteger(amount) || amount <= 0 || !priceIdPattern.test(selectedPrice) || metadata.currency !== "nok" ||
      session.currency !== "nok" || session.amount_total !== amount) throw new StripeTestError("test_provider_mismatch");
  const result = (state: StripeTestResult["state"], documents?: ProviderBillingDocuments): StripeTestResult => ({
    mode: "test", sessionId, state, amount, currency: "NOK", productionCredits: 0,
    ...(documents && Object.keys(documents).length ? { documents } : {}),
  });
  if (session.status === "open") return result("open");
  if (session.status === "expired") return result("expired");
  if (session.status !== "complete" || session.payment_status !== "paid") return result("pending");

  const subscriptionId = providerId(session.subscription, "sub"), customerId = providerId(session.customer, "cus");
  const subscription = await stripe(config, "subscriptions/" + subscriptionId, http);
  const subscriptionMetadata = record(subscription.metadata);
  if (subscription.id !== subscriptionId || subscription.livemode !== false || subscription.customer !== customerId ||
      subscriptionMetadata.owner !== owner || subscriptionMetadata.purpose !== purpose ||
      subscriptionMetadata.price !== selectedPrice || subscriptionMetadata.amount !== String(amount)) throw new StripeTestError("test_provider_mismatch");
  // A later subscription invoice cannot prove the payment for this Checkout Session.
  if (!session.invoice) return result("pending");
  const invoiceId = providerId(session.invoice, "in");
  const invoice = await stripe(config, "invoices/" + invoiceId, http), lines = record(invoice.lines);
  const line = Array.isArray(lines.data) && lines.data.length === 1 ? record(lines.data[0]) : null;
  if (invoice.id !== invoiceId || invoice.livemode !== false || invoice.customer !== customerId || invoice.subscription !== subscriptionId ||
      invoice.currency !== "nok" || invoice.total !== amount || lines.has_more !== false || !line || line.quantity !== 1 ||
      line.proration !== false || record(line.price).id !== selectedPrice) throw new StripeTestError("test_provider_mismatch");
  if (invoice.status !== "paid" || invoice.amount_paid !== amount || !invoice.charge) return result("pending");
  const chargeId = providerId(invoice.charge, "ch"), charge = await stripe(config, "charges/" + chargeId, http);
  if (charge.id !== chargeId || charge.livemode !== false || charge.customer !== customerId || charge.invoice !== invoiceId ||
      charge.currency !== "nok" || !Number.isSafeInteger(charge.amount_captured) || !Number.isSafeInteger(charge.amount_refunded) ||
      Number(charge.amount_refunded) < 0 || Number(charge.amount_refunded) > Number(charge.amount_captured)) throw new StripeTestError("test_provider_mismatch");
  if (Number(charge.amount_refunded) > 0) return result("refunded");
  if (charge.paid !== true || charge.amount_captured !== amount || charge.disputed !== false) return result("pending");
  return result("confirmed", providerBillingDocuments({ invoice: invoice.hosted_invoice_url, invoicePdf: invoice.invoice_pdf, receipt: charge.receipt_url }));
}
