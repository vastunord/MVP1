import assert from "node:assert/strict";
import { test } from "node:test";
import {
  approvedBillingUrl,
  renderBillingDocument,
  renderBillingNotification,
  validateBillingDocument,
  type BillingDocument,
} from "../src/lib/billing-document.ts";
import { billingDocumentPreview } from "./fixtures/billing-document-preview.ts";

function fixture(changes: Partial<BillingDocument> = {}): BillingDocument {
  return { ...structuredClone(billingDocumentPreview), ...changes };
}

test("preview uses the official brand and confirmed issuer while clearly separating synthetic billing data", () => {
  const doc = fixture();
  const mail = renderBillingNotification(doc);
  const receipt = renderBillingDocument(doc, "receipt");
  assert.match(mail.subject, /^\[PREVIEW\]/);
  assert.match(mail.html, /vastunord-payment-logo-ivory\.png/);
  assert.match(receipt, /vastunord-payment-logo-teal\.png/);
  for (const value of [mail.html, mail.text, receipt]) {
    assert.match(value, /Shenoy Gruppen/);
    assert.match(value, /936 191 371/);
    assert.match(value, /Rundtom 99/);
    assert.match(value, /1385 Asker/);
    assert.match(value, /Not registered for VAT/);
    assert.match(value, /PREVIEW/);
    assert.doesNotMatch(value, /Vercel Inc|2372-6336|NNP99BIA|2990|25%/);
  }
  assert.match(receipt, /@page\{size:A4/);
  assert.equal(
    doc.invoiceNumber,
    "PREVIEW-NOT-ISSUED",
    "rendering does not issue a new number",
  );
  const again = renderBillingNotification(doc);
  assert.deepEqual(mail, again, "fixed inputs render deterministically");
});

test("live and test modes fail closed without required issuer, customer or issued-record fields", () => {
  const complete = fixture({ mode: "live" });
  assert.doesNotThrow(() => validateBillingDocument(complete));
  for (const mode of ["live", "test"] as const) {
    for (const property of [
      "legalName",
      "registrationNumber",
      "addressLines",
      "countryCode",
      "supportEmail",
      "vatRegistered",
    ] as const) {
      const doc = fixture({ mode });
      delete doc.seller[property];
      assert.throws(
        () => renderBillingNotification(doc),
        /Invalid billing document/,
      );
    }
    for (const property of ["invoiceNumber", "issuedAt"] as const) {
      const doc = fixture({ mode });
      delete doc[property];
      assert.throws(() => renderBillingDocument(doc, "invoice"), /required/);
    }
    assert.throws(
      () => renderBillingDocument(fixture({ mode, buyer: {} }), "invoice"),
      /address required/,
    );
  }
  const preview = fixture({ seller: {}, buyer: {} });
  assert.match(
    renderBillingDocument(preview, "invoice"),
    /PREVIEW - NOT ISSUED/,
  );
});

test("unregistered issuer cannot charge VAT, add a VAT number or silently imply a tax rate", () => {
  for (const mode of ["preview", "test", "live"] as const) {
    const doc = fixture({
      mode,
      taxes: [
        {
          label: "VAT",
          amount: 1200,
          rateBasisPoints: 1000,
          taxableAmount: 12000,
        },
      ],
      totals: {
        subtotal: 12000,
        discount: 0,
        tax: 1200,
        total: 13200,
        paid: 13200,
        refunded: 0,
        due: 0,
      },
    });
    assert.throws(() => validateBillingDocument(doc), /unregistered seller/);
  }
  const incorrectNumber = fixture();
  incorrectNumber.seller.taxNumber = "TEST VAT NUMBER";
  assert.throws(
    () => validateBillingDocument(incorrectNumber),
    /VAT registration/,
  );
  const withoutRate = renderBillingDocument(fixture(), "receipt");
  assert.doesNotMatch(withoutRate, /\d+%\)/);
});

test("line items, tax, discounts, paid, refund and due values must reconcile in integer minor units", () => {
  for (const changes of [
    {
      items: [
        {
          description: "Sample",
          quantity: 2,
          unitAmount: 12000,
          amount: 12000,
        },
      ],
    },
    {
      items: [
        {
          description: "Sample",
          quantity: 1.5,
          unitAmount: 8000,
          amount: 12000,
        },
      ],
    },
    { totals: { ...billingDocumentPreview.totals, subtotal: 12001 } },
    { totals: { ...billingDocumentPreview.totals, discount: 12001 } },
    { totals: { ...billingDocumentPreview.totals, refunded: 12001 } },
    { totals: { ...billingDocumentPreview.totals, due: 1 } },
    { totals: { ...billingDocumentPreview.totals, total: Number.NaN } },
    {
      totals: {
        ...billingDocumentPreview.totals,
        paid: Number.POSITIVE_INFINITY,
      },
    },
  ])
    assert.throws(
      () => validateBillingDocument(fixture(changes)),
      /Invalid billing document/,
    );
  const tax = fixture();
  tax.seller.vatRegistered = true;
  tax.seller.taxNumber = "TEST-REGISTRATION";
  tax.taxes = [
    {
      label: "Supplied test tax",
      taxableAmount: 12000,
      rateBasisPoints: 1000,
      amount: 1201,
    },
  ];
  assert.throws(() => validateBillingDocument(tax), /tax reconciliation/);
});

test("receipt requires actual supplied payment evidence; a paid invoice has no pay-online action", () => {
  const open = fixture({
    status: "open",
    paidAt: undefined,
    dueAt: "2026-12-05",
    receiptNumber: undefined,
    totals: { ...billingDocumentPreview.totals, paid: 0, due: 12000 },
    links: {
      payment: "https://invoice.stripe.com/i/test_example",
      invoice: "https://pay.stripe.com/invoice/test_example/pdf",
    },
  });
  assert.match(renderBillingDocument(open, "invoice"), /Pay online/);
  assert.throws(
    () => renderBillingDocument(open, "receipt"),
    /requires recorded payment/,
  );
  assert.throws(
    () => renderBillingDocument(fixture({ paidAt: undefined }), "receipt"),
    /paid date required/,
  );
  assert.throws(
    () => validateBillingDocument(fixture({ status: "open" })),
    /status does not match/,
  );
  const paid = fixture({ links: open.links });
  for (const value of [
    renderBillingDocument(paid, "invoice"),
    renderBillingNotification(paid).html,
  ]) {
    assert.doesNotMatch(value, />Pay online</);
    assert.match(value, /Amount due/);
    assert.match(value, /Paid/);
  }
  const noNumber = fixture({ receiptNumber: undefined });
  assert.doesNotMatch(
    renderBillingDocument(noNumber, "receipt"),
    /Receipt number/,
  );
});

test("refunded receipts retain gross paid, refund and net values and use the refund date for notification", () => {
  const doc = fixture({
    status: "partially_refunded",
    refundedAt: "2026-12-03T12:00:00Z",
    totals: { ...billingDocumentPreview.totals, refunded: 3000 },
  });
  const receipt = renderBillingDocument(doc, "receipt");
  assert.match(receipt, /Amount paid/);
  assert.match(receipt, /Refunded/);
  assert.match(receipt, /Net amount paid/);
  assert.match(receipt, /Refund date/);
  assert.match(renderBillingNotification(doc).html, /December 3, 2026/);
  assert.throws(
    () => validateBillingDocument({ ...doc, refundedAt: undefined }),
    /refund date/,
  );
  assert.throws(
    () => validateBillingDocument({ ...doc, refundedAt: "2026-11-28" }),
    /refund date/,
  );
  assert.throws(
    () => validateBillingDocument({ ...doc, status: "refunded" }),
    /status/,
  );
  assert.doesNotThrow(() =>
    validateBillingDocument({
      ...doc,
      status: "refunded",
      totals: { ...doc.totals, refunded: 12000 },
    }),
  );
});

test("test records are visibly marked without claiming that completed sandbox activity is merely a layout preview", () => {
  const doc = fixture({
    mode: "test",
    invoiceNumber: "TEST-PROVIDER-REFERENCE",
  });
  const mail = renderBillingNotification(doc);
  const receipt = renderBillingDocument(doc, "receipt");
  assert.match(mail.subject, /^\[TEST\]/);
  for (const content of [mail.html, mail.text, receipt]) {
    assert.match(content, /TEST MODE - NO REAL PAYMENT/);
    assert.match(content, /Not valid as a tax receipt/);
    assert.doesNotMatch(content, /For layout review only/);
  }
});

test("untrusted descriptions and identity strings are escaped in HTML and header controls are rejected", () => {
  const doc = fixture();
  doc.buyer.name = '<img src=x onerror="alert(1)">';
  doc.items = [
    { ...doc.items[0], description: "<script>alert('x')</script> & service" },
  ];
  doc.seller.legalFooter = '<a href="javascript:alert(1)">Not markup</a>';
  for (const html of [
    renderBillingDocument(doc, "invoice"),
    renderBillingNotification(doc).html,
  ]) {
    assert.doesNotMatch(html, /<script>|<img src=x|<a href="javascript:/);
    assert.match(html, /&lt;script&gt;/);
  }
  assert.throws(
    () =>
      renderBillingNotification(
        fixture({ invoiceNumber: "INV\r\nBcc: attacker@example.invalid" }),
      ),
    /invoice number/,
  );
  assert.throws(
    () =>
      validateBillingDocument(
        fixture({ paymentMethod: { label: "Card 4242 4242 4242 4242" } }),
      ),
    /masked/,
  );
  assert.throws(
    () =>
      validateBillingDocument(
        fixture({ paymentMethod: { label: "Card", last4: "42424242" } }),
      ),
    /masked/,
  );
});

test("download/payment URLs are limited to exact HTTPS provider or account-document locations", () => {
  assert.equal(
    approvedBillingUrl(
      "https://pay.stripe.com/receipts/test_receipt",
      "receipt",
    ),
    "https://pay.stripe.com/receipts/test_receipt",
  );
  const legacyReceipt = "https://receipt.stripe.com/actualProviderReference";
  assert.equal(approvedBillingUrl(legacyReceipt, "receipt"), legacyReceipt);
  assert.match(
    renderBillingNotification(fixture({ links: { receipt: legacyReceipt } })).html,
    /https:\/\/receipt\.stripe\.com\/actualProviderReference/,
  );
  assert.ok(
    approvedBillingUrl(
      "https://vastunord-web.vercel.app/api/billing/documents/invoice",
      "invoice",
    ),
  );
  for (const url of [
    "javascript:alert(1)",
    "data:text/html,<script>x</script>",
    "http://pay.stripe.com/receipts/test",
    "https://pay.stripe.com.attacker.invalid/receipts/test",
    "https://receipt.stripe.com.attacker.invalid/test",
    "https://pay.stripe.com@attacker.invalid/receipts/test",
    "https://user:pass@pay.stripe.com/receipts/test",
    "https://pay.stripe.com:444/receipts/test",
    "https://pay.stripe.com/receipts/test#unexpected",
    "https://vastunord-web.vercel.app/login?returnTo=https://attacker.invalid",
    "https://invoice.stripe.com/i/test",
  ])
    assert.throws(() => approvedBillingUrl(url, "receipt"), /document URL/);
});

test("supplied dates are validated and displayed in Europe/Oslo, with no invented receipt number", () => {
  const doc = fixture({
    locale: "nb-NO",
    paidAt: "2026-11-29T23:30:00Z",
    receiptNumber: undefined,
  });
  assert.match(renderBillingDocument(doc, "receipt"), /30\. november 2026/);
  assert.doesNotMatch(
    renderBillingDocument(doc, "receipt"),
    /Kvitteringsnummer/,
  );
  for (const paidAt of ["2026-02-30", "tomorrow", "", "2026-11-29T12:00:00"]) {
    assert.throws(() => validateBillingDocument(fixture({ paidAt })), /paidAt/);
  }
});
