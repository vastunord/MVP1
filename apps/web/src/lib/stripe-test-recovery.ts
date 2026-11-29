import type { StripeTestPrice, StripeTestResult } from "../server/stripe-test-checkout";

type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;
export type StripeTestAttempt = {
  version: 1;
  scope: string;
  intent: StripeTestPrice | null;
  sessionId: string | null;
};
const sessionPattern = /^cs_test_[a-zA-Z0-9]{1,150}$/;

export class StripeTestRecoveryError extends Error {
  constructor(code: "test_storage_unavailable" | "test_reconciliation_required") { super(code); }
}
function key(scope: string) {
  if (!/^[A-Za-z0-9_-]{30,100}$/.test(scope)) throw new StripeTestRecoveryError("test_reconciliation_required");
  return "vn-stripe-test-attempt:" + scope;
}
function validIntent(value: unknown): value is StripeTestPrice {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<StripeTestPrice>;
  return typeof v.id === "string" && /^price_[a-zA-Z0-9]{1,100}$/.test(v.id) &&
    typeof v.title === "string" && v.title.length > 0 && v.title.length <= 250 &&
    Number.isSafeInteger(v.amount) && Number(v.amount) > 0 && v.currency === "NOK" && v.interval === "month" &&
    typeof v.fingerprint === "string" && /^[a-f0-9]{64}$/.test(v.fingerprint) &&
    typeof v.checkoutToken === "string" && v.checkoutToken.length > 0 && v.checkoutToken.length <= 2000 &&
    Number.isSafeInteger(v.expiresAt);
}
export function loadStripeTestAttempt(storage: Storage, scope: string): StripeTestAttempt | null {
  let raw: string | null;
  try { raw = storage.getItem(key(scope)); }
  catch { throw new StripeTestRecoveryError("test_storage_unavailable"); }
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw) as StripeTestAttempt;
    if (!value || value.version !== 1 || value.scope !== scope ||
        (value.intent !== null && !validIntent(value.intent)) ||
        (value.sessionId !== null && (typeof value.sessionId !== "string" || !sessionPattern.test(value.sessionId))) ||
        (!value.intent && !value.sessionId)) throw new Error();
    return value;
  } catch { throw new StripeTestRecoveryError("test_reconciliation_required"); }
}
function persist(storage: Storage, attempt: StripeTestAttempt): StripeTestAttempt {
  const name = key(attempt.scope), raw = JSON.stringify(attempt);
  try {
    storage.setItem(name, raw);
    if (storage.getItem(name) !== raw) throw new Error();
  } catch { throw new StripeTestRecoveryError("test_storage_unavailable"); }
  return attempt;
}

// One outstanding attempt per account, independent of the current catalogue/price choice.
// Even an existing record is written and read back before submitting a retry.
export function prepareStripeTestAttempt(storage: Storage, scope: string, intent: StripeTestPrice): StripeTestAttempt {
  const existing = loadStripeTestAttempt(storage, scope);
  if (existing) return persist(storage, existing);
  if (!validIntent(intent)) throw new StripeTestRecoveryError("test_reconciliation_required");
  return persist(storage, { version: 1, scope, intent, sessionId: null });
}
export function attachStripeTestSession(storage: Storage, scope: string, sessionId: string): StripeTestAttempt {
  const attempt = loadStripeTestAttempt(storage, scope);
  if (!attempt || !sessionPattern.test(sessionId) || (attempt.sessionId && attempt.sessionId !== sessionId)) {
    throw new StripeTestRecoveryError("test_reconciliation_required");
  }
  return persist(storage, { ...attempt, sessionId });
}

// Call only with the authenticated endpoint's response, never with a return URL alone.
export function recordStripeTestObservation(storage: Storage, scope: string, result: StripeTestResult): StripeTestAttempt {
  if (result.mode !== "test" || result.productionCredits !== 0 || !sessionPattern.test(result.sessionId)) {
    throw new StripeTestRecoveryError("test_reconciliation_required");
  }
  const attempt = loadStripeTestAttempt(storage, scope);
  if ((attempt?.sessionId && attempt.sessionId !== result.sessionId) || (attempt?.intent && !attempt.sessionId)) {
    // An arbitrary same-account return URL cannot resolve a different lost POST.
    // Recover that POST with its retained idempotent intent first.
    throw new StripeTestRecoveryError("test_reconciliation_required");
  }
  return persist(storage, { version: 1, scope, intent: attempt?.intent ?? null, sessionId: result.sessionId });
}
export function stripeTestTerminal(result: StripeTestResult | null) {
  return Boolean(result && ["confirmed", "refunded", "expired"].includes(result.state));
}
export function clearTerminalStripeTestAttempt(storage: Storage, scope: string, result: StripeTestResult) {
  const attempt = loadStripeTestAttempt(storage, scope);
  if (!attempt || result.mode !== "test" || result.productionCredits !== 0 ||
      result.sessionId !== attempt.sessionId || !stripeTestTerminal(result)) {
    throw new StripeTestRecoveryError("test_reconciliation_required");
  }
  try {
    storage.removeItem(key(scope));
    if (storage.getItem(key(scope)) !== null) throw new Error();
  } catch { throw new StripeTestRecoveryError("test_storage_unavailable"); }
}
