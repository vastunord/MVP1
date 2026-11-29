import type { BillingDocument } from "../../src/lib/billing-document.ts";
import { billingMerchant } from "../../src/lib/billing-merchant.ts";

/** Confirmed issuer identity; every customer, price and reference below is a layout sample. */
export const billingDocumentPreview: BillingDocument = {
  mode: "preview",
  locale: "en",
  status: "paid",
  currency: "NOK",
  seller: billingMerchant,
  buyer: {
    name: "Example customer - layout only",
    addressLines: ["Customer billing address", "Shown here after checkout"],
  },
  invoiceNumber: "PREVIEW-NOT-ISSUED",
  receiptNumber: "PREVIEW-RECEIPT",
  issuedAt: "2026-11-29T12:00:00Z",
  paidAt: "2026-11-29T12:00:00Z",
  servicePeriod: { start: "2026-11-29", end: "2026-12-28" },
  items: [
    {
      description: "Studio service - illustrative layout item",
      quantity: 1,
      unitAmount: 12000,
      amount: 12000,
    },
  ],
  taxes: [],
  totals: {
    subtotal: 12000,
    discount: 0,
    tax: 0,
    total: 12000,
    paid: 12000,
    refunded: 0,
    due: 0,
  },
};
