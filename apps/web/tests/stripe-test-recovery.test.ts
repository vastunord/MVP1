import assert from "node:assert/strict";
import { test } from "node:test";
import { attachStripeTestSession, clearTerminalStripeTestAttempt, loadStripeTestAttempt, prepareStripeTestAttempt, recordStripeTestObservation } from "../src/lib/stripe-test-recovery.ts";
import type { StripeTestPrice, StripeTestResult } from "../src/server/stripe-test-checkout.ts";

const scope = "account_opaque_reference_12345678901234567890";
const price: StripeTestPrice = { id: "price_monthly", title: "Existing test offer", amount: 5000, currency: "NOK", interval: "month", fingerprint: "a".repeat(64), checkoutToken: "original.signedtoken", expiresAt: 1900000000000 };
function storage() {
  const values = new Map<string, string>();
  return { values, getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); }, removeItem: (key: string) => { values.delete(key); } };
}
function outcome(state: StripeTestResult["state"], sessionId = "cs_test_original"): StripeTestResult {
  return { mode: "test", sessionId, state, amount: 5000, currency: "NOK", productionCredits: 0 };
}

test("an unresolved attempt survives reload, offer changes and another selected price", () => {
  const store = storage();
  const original = prepareStripeTestAttempt(store, scope, price);
  const repriced = { ...price, amount: 9000, fingerprint: "b".repeat(64), checkoutToken: "repriced.token" };
  assert.deepEqual(loadStripeTestAttempt(store, scope), original);
  assert.deepEqual(prepareStripeTestAttempt(store, scope, repriced), original);
  assert.deepEqual(prepareStripeTestAttempt(store, scope, { ...repriced, id: "price_other" }), original);
  assert.equal(loadStripeTestAttempt(store, scope)?.intent?.checkoutToken, "original.signedtoken");
});

test("failed or unverifiable persistence stops preparation before any submission", () => {
  for (const store of [
    { getItem: () => null, setItem: () => { throw Error("blocked"); }, removeItem: () => {} },
    { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    { getItem: () => { throw Error("blocked"); }, setItem: () => {}, removeItem: () => {} },
  ]) {
    let submissions = 0;
    assert.throws(() => { prepareStripeTestAttempt(store, scope, price); submissions++; }, /test_storage_unavailable/);
    assert.equal(submissions, 0);
  }
  const existing = storage(); prepareStripeTestAttempt(existing, scope, price);
  existing.setItem = () => { throw Error("storage disabled after initial attempt"); };
  assert.throws(() => prepareStripeTestAttempt(existing, scope, price), /test_storage_unavailable/);
});

test("malformed retained state requires reconciliation instead of being silently overwritten", () => {
  const store = storage(); prepareStripeTestAttempt(store, scope, price);
  const name = [...store.values.keys()][0];
  store.values.set(name, "invalid-json");
  assert.throws(() => prepareStripeTestAttempt(store, scope, price), /test_reconciliation_required/);
  assert.equal(store.values.get(name), "invalid-json");
});

test("known checkout references cannot be replaced and foreign account storage is isolated", () => {
  const store = storage(); prepareStripeTestAttempt(store, scope, price);
  attachStripeTestSession(store, scope, "cs_test_original");
  assert.throws(() => attachStripeTestSession(store, scope, "cs_test_another"), /test_reconciliation_required/);
  assert.throws(() => recordStripeTestObservation(store, scope, outcome("confirmed", "cs_test_another")), /test_reconciliation_required/);
  assert.equal(loadStripeTestAttempt(store, "other_account_reference_12345678901234567890"), null);
  assert.equal(loadStripeTestAttempt(store, scope)?.sessionId, "cs_test_original");
});

test("only the same authoritative terminal result allows an explicit new attempt", () => {
  const store = storage(); prepareStripeTestAttempt(store, scope, price);
  assert.throws(() => clearTerminalStripeTestAttempt(store, scope, outcome("confirmed")), /test_reconciliation_required/, "a lost response without its verified session cannot be cleared");
  assert.throws(() => recordStripeTestObservation(store, scope, outcome("confirmed")), /test_reconciliation_required/, "a return URL for another same-account session cannot resolve a lost POST");
  attachStripeTestSession(store, scope, "cs_test_original");
  for (const state of ["open", "pending"] as const) assert.throws(() => clearTerminalStripeTestAttempt(store, scope, outcome(state)), /test_reconciliation_required/);
  assert.throws(() => clearTerminalStripeTestAttempt(store, scope, outcome("expired", "cs_test_other")), /test_reconciliation_required/);
  for (const state of ["expired", "refunded", "confirmed"] as const) {
    clearTerminalStripeTestAttempt(store, scope, outcome(state));
    assert.equal(loadStripeTestAttempt(store, scope), null);
    const next = { ...price, checkoutToken: "fresh." + state };
    assert.equal(prepareStripeTestAttempt(store, scope, next).intent?.checkoutToken, next.checkoutToken);
    attachStripeTestSession(store, scope, "cs_test_original");
  }
});

test("a verified returning session can be retained without inventing a missing intent", () => {
  const store = storage();
  const result = recordStripeTestObservation(store, scope, outcome("pending"));
  assert.equal(result.intent, null);
  assert.equal(prepareStripeTestAttempt(store, scope, price).intent, null, "a different browser cannot start again while the verified session remains pending");
  assert.throws(() => clearTerminalStripeTestAttempt(store, scope, outcome("pending")), /test_reconciliation_required/);
});
