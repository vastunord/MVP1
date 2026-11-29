export type ProviderBillingDocuments = { invoice?: string; invoicePdf?: string; receipt?: string };
const origins = new Set(["https://invoice.stripe.com", "https://pay.stripe.com", "https://receipt.stripe.com"]);

// Only links returned by an authenticated provider lookup may be passed here.
// This validates destinations; it never derives a document URL from an identifier.
export function stripeDocumentUrl(value: unknown): string | undefined {
  if (typeof value !== "string" || !value || value.length > 8192 || /[\s\u0000-\u001f\u007f]/.test(value)) return undefined;
  try {
    const url = new URL(value);
    if (!origins.has(url.origin) || url.username || url.password || url.port || url.hash) return undefined;
    return url.href;
  } catch { return undefined; }
}
export function providerBillingDocuments(value: { invoice?: unknown; invoicePdf?: unknown; receipt?: unknown }): ProviderBillingDocuments {
  const invoice = stripeDocumentUrl(value.invoice), invoicePdf = stripeDocumentUrl(value.invoicePdf), receipt = stripeDocumentUrl(value.receipt);
  return { ...(invoice ? { invoice } : {}), ...(invoicePdf ? { invoicePdf } : {}), ...(receipt ? { receipt } : {}) };
}
