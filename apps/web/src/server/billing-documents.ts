import { merchant, type Environment } from "./billing-policy.ts";
import { gatewayClient, stripePayment, type Agreement } from "./billing-providers.ts";

export type OwnedBillingDocumentCharge = Agreement & {
  userId: string; chargeId: string; providerRef: string | null; chargeAmount: number; chargeCurrency: string;
};
export type BillingDocumentStore = { ownedCharge(userId: string, chargeId: string): Promise<OwnedBillingDocumentCharge | null> };
export class BillingDocumentError extends Error {
  status: number;
  constructor(message: string, status = 503) { super(message); this.status = status; }
}

export async function verifiedBillingDocuments(userId: string, chargeId: string, store: BillingDocumentStore, env: Environment, send: typeof fetch = fetch) {
  if (!userId || !/^[a-zA-Z0-9_-]{1,150}$/.test(chargeId)) throw new BillingDocumentError("Documents unavailable", 404);
  const charge = await store.ownedCharge(userId, chargeId);
  // Check again after the ownership-scoped store lookup, before contacting a provider.
  if (!charge || charge.userId !== userId || charge.chargeId !== chargeId) throw new BillingDocumentError("Documents unavailable", 404);
  if (charge.provider !== "stripe") return { mode: "live" as const, available: false, documents: {} };
  if (charge.merchantId !== merchant("stripe", env) || !charge.providerRef || !/^in_[a-zA-Z0-9]+$/.test(charge.providerRef) ||
      charge.chargeCurrency !== "NOK" || !Number.isSafeInteger(charge.chargeAmount) || charge.chargeAmount <= 0) {
    throw new BillingDocumentError("Documents unavailable");
  }
  const proof = await stripePayment(await gatewayClient("stripe", env, send), charge, charge.providerRef);
  if (proof.ref !== charge.providerRef || proof.amount !== charge.chargeAmount) throw new BillingDocumentError("Documents unavailable");
  const documents = proof.documents || {};
  return { mode: "live" as const, available: Object.keys(documents).length > 0, state: proof.state, documents };
}
