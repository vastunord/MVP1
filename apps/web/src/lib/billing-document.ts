/** Pure views of billing-provider records. This module never issues or numbers invoices. */
export type BillingDocument = {
  mode: "preview" | "test" | "live";
  locale: "en" | "nb-NO";
  status:
    | "draft"
    | "open"
    | "partially_paid"
    | "paid"
    | "partially_refunded"
    | "refunded"
    | "void";
  currency: string;
  seller: {
    legalName?: string;
    registrationNumber?: string;
    addressLines?: readonly string[];
    countryCode?: string;
    supportEmail?: string;
    taxNumber?: string;
    vatRegistered?: boolean;
    legalFooter?: string;
  };
  buyer: {
    name?: string;
    addressLines?: readonly string[];
    email?: string;
    taxNumber?: string;
  };
  /** Assigned by the billing/accounting system, never generated here. */
  invoiceNumber?: string;
  receiptNumber?: string;
  issuedAt?: string;
  dueAt?: string;
  paidAt?: string;
  refundedAt?: string;
  servicePeriod?: BillingServicePeriod;
  /** All amounts are integer minor currency units; item amounts exclude tax. */
  items: readonly {
    description: string;
    quantity: number;
    unitAmount: number;
    amount: number;
    servicePeriod?: BillingServicePeriod;
  }[];
  taxes: readonly {
    label: string;
    amount: number;
    rateBasisPoints?: number;
    taxableAmount?: number;
  }[];
  totals: {
    subtotal: number;
    discount: number;
    tax: number;
    total: number;
    paid: number;
    refunded: number;
    due: number;
  };
  /** A provider label and optional last four digits only. Never pass a full account/card number. */
  paymentMethod?: { label: string; last4?: string };
  /** Supply authoritative, owner-authorized hosted links; none are synthesized. */
  links?: {
    receipt?: string;
    invoice?: string;
    payment?: string;
    account?: string;
  };
};
export type BillingServicePeriod = { start: string; end: string };
export type BillingNotification = {
  subject: string;
  html: string;
  text: string;
};

const origin = "https://vastunord-web.vercel.app";
const tealLogo = origin + "/brand/vastunord-payment-logo-teal.png";
const ivoryLogo = origin + "/brand/vastunord-payment-logo-ivory.png";
const palette = {
  teal: "#013c55",
  ivory: "#f7f2ec",
  ink: "#173b49",
  muted: "#526670",
  line: "#dbe2e2",
};
const statuses = [
  "draft",
  "open",
  "partially_paid",
  "paid",
  "partially_refunded",
  "refunded",
  "void",
];
const controls = /[\u0000-\u001f\u007f]/u;

function fail(message: string): never {
  throw new Error("Invalid billing document: " + message);
}
function checkedText(value: unknown, name: string, max = 200): void {
  if (value === undefined) return;
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > max ||
    controls.test(value)
  )
    fail(name);
}
function requiredText(value: unknown, name: string, max = 200): void {
  if (value === undefined) fail(name + " required");
  checkedText(value, name, max);
}
function moneyValue(value: unknown, name: string): asserts value is number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    fail(name);
}
function dateValue(value: unknown, name: string): number {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z)?$/.test(value)
  )
    fail(name);
  const time = Date.parse(value);
  if (
    !Number.isFinite(time) ||
    new Date(time).toISOString().slice(0, 10) !== value.slice(0, 10)
  )
    fail(name);
  return time;
}
function periodValue(period: BillingServicePeriod | undefined): void {
  if (
    period &&
    dateValue(period.end, "service period end") <
      dateValue(period.start, "service period start")
  )
    fail("service period order");
}
function checkedAddress(
  value: readonly string[] | undefined,
  name: string,
): void {
  if (value === undefined) return;
  if (!Array.isArray(value) || value.length < 1 || value.length > 6) fail(name);
  value.forEach((line) => requiredText(line, name));
}
function checkedEmail(value: string | undefined): void {
  if (value === undefined) return;
  checkedText(value, "email", 254);
  if (!/^[^\s@<>"']+@[^\s@<>"']+\.[A-Za-z]{2,}$/.test(value)) fail("email");
}

/** A narrow provider/origin allowlist; exact hosts, HTTPS and no userinfo/fragment. */
export function approvedBillingUrl(
  value: string,
  kind: keyof NonNullable<BillingDocument["links"]>,
): string {
  if (typeof value !== "string" || value.length > 4096 || controls.test(value))
    fail("document URL");
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return fail("document URL");
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    url.hash
  )
    fail("document URL");
  const own =
    url.origin === origin &&
    (url.pathname === "/app/billing" ||
      /^\/api\/billing\/(?:documents|receipts|invoices)(?:\/|$)/.test(
        url.pathname,
      ));
  const stripeReceipt =
    (url.hostname === "pay.stripe.com" && /^\/receipts\//.test(url.pathname)) ||
    (url.hostname === "receipt.stripe.com" && url.pathname.length > 1);
  const stripeInvoice =
    (url.hostname === "invoice.stripe.com" && /^\/i\//.test(url.pathname)) ||
    (url.hostname === "pay.stripe.com" && /^\/invoice\//.test(url.pathname));
  const stripePayment =
    stripeInvoice ||
    (url.hostname === "checkout.stripe.com" &&
      /^\/c\/pay\//.test(url.pathname));
  if (!(
    own ||
    (kind === "receipt"
      ? stripeReceipt
      : kind === "invoice"
        ? stripeInvoice
        : kind === "payment"
          ? stripePayment
          : false)
  ))
    fail("document URL host/path");
  return url.href;
}

export function validateBillingDocument(
  doc: BillingDocument,
  kind?: "receipt" | "invoice",
): void {
  if (
    !doc ||
    !["preview", "test", "live"].includes(doc.mode) ||
    !["en", "nb-NO"].includes(doc.locale) ||
    !statuses.includes(doc.status)
  )
    fail("mode, locale or status");
  if (
    !/^[A-Z]{3}$/.test(doc.currency) ||
    !Intl.supportedValuesOf("currency").includes(doc.currency)
  )
    fail("currency");
  if (!doc.seller || !doc.buyer || !doc.totals) fail("parties or totals");
  for (const [name, value] of Object.entries(doc.seller)) {
    if (name !== "addressLines" && name !== "vatRegistered")
      checkedText(value, "seller " + name, name === "legalFooter" ? 600 : 254);
  }
  for (const [name, value] of Object.entries(doc.buyer))
    if (name !== "addressLines") checkedText(value, "buyer " + name, 254);
  checkedAddress(doc.seller.addressLines, "seller address");
  checkedAddress(doc.buyer.addressLines, "buyer address");
  checkedEmail(doc.seller.supportEmail);
  checkedEmail(doc.buyer.email);
  if (
    doc.seller.vatRegistered !== undefined &&
    typeof doc.seller.vatRegistered !== "boolean"
  )
    fail("seller VAT status");
  if (
    doc.seller.vatRegistered === false &&
    (doc.seller.taxNumber ||
      /\b(?:MVA|VAT)\b/i.test(doc.seller.registrationNumber ?? ""))
  )
    fail("unregistered seller must not display a VAT registration");
  if (doc.seller.countryCode && !/^[A-Z]{2}$/.test(doc.seller.countryCode))
    fail("country code");
  checkedText(doc.invoiceNumber, "invoice number", 100);
  checkedText(doc.receiptNumber, "receipt number", 100);
  for (const [name, value] of [
    ["issuedAt", doc.issuedAt],
    ["dueAt", doc.dueAt],
    ["paidAt", doc.paidAt],
    ["refundedAt", doc.refundedAt],
  ] as const)
    if (value !== undefined) dateValue(value, name);
  periodValue(doc.servicePeriod);
  if (
    !Array.isArray(doc.items) ||
    doc.items.length < 1 ||
    doc.items.length > 100
  )
    fail("items");
  let subtotal = 0;
  for (const item of doc.items) {
    requiredText(item.description, "item description", 500);
    if (!Number.isSafeInteger(item.quantity) || item.quantity <= 0)
      fail("item quantity must be a positive integer");
    moneyValue(item.unitAmount, "unit amount");
    moneyValue(item.amount, "item amount");
    if (
      !Number.isSafeInteger(item.quantity * item.unitAmount) ||
      item.quantity * item.unitAmount !== item.amount
    )
      fail("item amount reconciliation");
    subtotal += item.amount;
    if (!Number.isSafeInteger(subtotal)) fail("subtotal overflow");
    periodValue(item.servicePeriod);
  }
  if (!Array.isArray(doc.taxes) || doc.taxes.length > 20) fail("taxes");
  let tax = 0;
  for (const item of doc.taxes) {
    requiredText(item.label, "tax label", 160);
    moneyValue(item.amount, "tax amount");
    if (item.rateBasisPoints !== undefined) {
      moneyValue(item.rateBasisPoints, "tax rate");
      if (item.rateBasisPoints > 100_000) fail("tax rate");
      moneyValue(item.taxableAmount, "taxable amount");
      const product = item.taxableAmount * item.rateBasisPoints;
      if (
        !Number.isSafeInteger(product) ||
        Math.round(product / 10_000) !== item.amount
      )
        fail("tax reconciliation");
    } else if (item.taxableAmount !== undefined)
      moneyValue(item.taxableAmount, "taxable amount");
    tax += item.amount;
    if (!Number.isSafeInteger(tax)) fail("tax overflow");
  }
  const total = doc.totals;
  if (
    doc.seller.vatRegistered === false &&
    (tax > 0 || doc.taxes.some((item) => (item.rateBasisPoints ?? 0) > 0))
  )
    fail("VAT cannot be charged by the unregistered seller");
  for (const field of [
    "subtotal",
    "discount",
    "tax",
    "total",
    "paid",
    "refunded",
    "due",
  ] as const)
    moneyValue(total[field], field);
  if (
    total.subtotal !== subtotal ||
    total.tax !== tax ||
    total.discount > subtotal ||
    !Number.isSafeInteger(subtotal - total.discount + tax) ||
    total.total !== subtotal - total.discount + tax ||
    total.paid > total.total ||
    total.refunded > total.paid ||
    total.due !== (doc.status === "void" ? 0 : total.total - total.paid)
  )
    fail("totals reconciliation");
  if (total.paid > 0 && !doc.paidAt) fail("paid date required");
  if (
    total.refunded > 0 &&
    (!doc.refundedAt ||
      !doc.paidAt ||
      dateValue(doc.refundedAt, "refundedAt") < dateValue(doc.paidAt, "paidAt"))
  )
    fail("refund date required/order");
  if (
    (doc.status === "paid" &&
      (total.paid !== total.total ||
        total.paid === 0 ||
        total.refunded !== 0)) ||
    (doc.status === "partially_paid" &&
      !(total.paid > 0 && total.paid < total.total && total.refunded === 0)) ||
    (doc.status === "partially_refunded" &&
      !(total.refunded > 0 && total.refunded < total.paid)) ||
    (doc.status === "refunded" &&
      !(total.refunded > 0 && total.refunded === total.paid)) ||
    (["draft", "open", "void"].includes(doc.status) &&
      (total.paid !== 0 || total.refunded !== 0)) ||
    (doc.status === "open" && total.due === 0)
  )
    fail("payment status does not match amounts");
  if (
    kind === "receipt" &&
    (total.paid <= 0 ||
      !doc.paidAt ||
      ["draft", "open", "void"].includes(doc.status))
  )
    fail("receipt requires recorded payment and date");
  if (doc.paymentMethod) {
    requiredText(doc.paymentMethod.label, "payment method", 50);
    if (
      doc.paymentMethod.label.replace(/\D/g, "").length > 4 ||
      (doc.paymentMethod.last4 !== undefined &&
        !/^\d{4}$/.test(doc.paymentMethod.last4))
    )
      fail("masked payment method required");
  }
  for (const [key, value] of Object.entries(doc.links ?? {})) {
    if (!["receipt", "invoice", "payment", "account"].includes(key))
      fail("link kind");
    if (value !== undefined)
      approvedBillingUrl(
        value,
        key as keyof NonNullable<BillingDocument["links"]>,
      );
  }
  if (doc.mode !== "preview") {
    requiredText(doc.seller.legalName, "seller legal name");
    requiredText(doc.seller.registrationNumber, "seller registration number");
    requiredText(doc.seller.countryCode, "seller country");
    requiredText(doc.seller.supportEmail, "seller support email");
    if (typeof doc.seller.vatRegistered !== "boolean")
      fail("confirmed seller VAT status required");
    if (!doc.seller.addressLines?.length || !doc.buyer.addressLines?.length)
      fail("seller and buyer address required");
    requiredText(doc.buyer.name, "buyer name");
    requiredText(doc.invoiceNumber, "system-assigned invoice number");
    if (!doc.issuedAt || doc.status === "draft") fail("issued record required");
    if (total.due > 0 && !doc.dueAt) fail("due date required");
    if (total.tax > 0)
      requiredText(
        doc.seller.taxNumber,
        "seller tax registration required for taxed live document",
      );
  }
}

function esc(value: string | number): string {
  return String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ]!,
  );
}
function t(doc: BillingDocument, en: string, nb: string): string {
  return doc.locale === "en" ? en : nb;
}
function amount(doc: BillingDocument, value: number): string {
  const format = new Intl.NumberFormat(doc.locale, {
    style: "currency",
    currency: doc.currency,
    currencyDisplay: "code",
  });
  const digits = format.resolvedOptions().maximumFractionDigits;
  if (digits === undefined || !Number.isSafeInteger(digits) || digits < 0)
    fail("unsupported currency precision");
  return format.format(value / 10 ** digits);
}
function date(doc: BillingDocument, value: string | undefined): string {
  return value
    ? new Intl.DateTimeFormat(doc.locale, {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Europe/Oslo",
      }).format(new Date(value))
    : t(doc, "Not issued", "Ikke utstedt");
}
function period(
  doc: BillingDocument,
  value: BillingServicePeriod | undefined,
): string {
  return value ? date(doc, value.start) + " - " + date(doc, value.end) : "";
}
function status(doc: BillingDocument): string {
  const labels = {
    draft: ["Draft", "Utkast"],
    open: ["Payment due", "Til betaling"],
    partially_paid: ["Partially paid", "Delvis betalt"],
    paid: ["Paid", "Betalt"],
    partially_refunded: ["Partially refunded", "Delvis refundert"],
    refunded: ["Refunded", "Refundert"],
    void: ["Voided", "Annullert"],
  };
  return labels[doc.status][doc.locale === "en" ? 0 : 1];
}
function modeLabel(doc: BillingDocument): string {
  return doc.mode === "preview"
    ? t(doc, "PREVIEW - NOT ISSUED", "FORHÅNDSVISNING - IKKE UTSTEDT")
    : doc.mode === "test"
      ? t(
          doc,
          "TEST MODE - NO REAL PAYMENT",
          "TESTMODUS - INGEN REELL BETALING",
        )
      : "";
}
function modeNotice(doc: BillingDocument): string {
  return doc.mode === "preview"
    ? t(
        doc,
        "For layout review only. Not an issued accounting document.",
        "Kun for gjennomgang av utforming. Ikke et utstedt regnskapsdokument.",
      )
    : doc.mode === "test"
      ? t(
          doc,
          "Test record only. No real payment. Not valid as a tax receipt.",
          "Kun testdata. Ingen reell betaling. Ikke gyldig som avgiftskvittering.",
        )
      : "";
}
function headline(doc: BillingDocument): string {
  if (doc.status === "draft") return t(doc, "Draft invoice", "Fakturautkast");
  return doc.totals.refunded > 0
    ? amount(doc, doc.totals.refunded) + " " + t(doc, "refunded", "refundert")
    : doc.totals.due > 0
      ? amount(doc, doc.totals.due) + " " + t(doc, "due", "til betaling")
      : doc.status === "void"
        ? t(doc, "Invoice voided", "Faktura annullert")
        : amount(doc, doc.totals.paid) + " " + t(doc, "paid", "betalt");
}
function vatNote(doc: BillingDocument): string {
  return doc.seller.vatRegistered === false
    ? t(
        doc,
        "Not registered for VAT. No VAT charged.",
        "Ikke registrert i Merverdiavgiftsregisteret. Merverdiavgift er ikke belastet.",
      )
    : "";
}
function eventDate(doc: BillingDocument): string | undefined {
  return doc.totals.refunded > 0
    ? doc.refundedAt
    : doc.totals.paid > 0
      ? doc.paidAt
      : doc.totals.due > 0
        ? doc.dueAt
        : doc.issuedAt;
}
function rows(doc: BillingDocument): [string, string, boolean?][] {
  return [
    [t(doc, "Subtotal", "Delsum"), amount(doc, doc.totals.subtotal)],
    ...(doc.totals.discount > 0
      ? [
          [
            t(doc, "Discount", "Rabatt"),
            "-" + amount(doc, doc.totals.discount),
          ] as [string, string],
        ]
      : []),
    [
      t(doc, "Total excluding tax", "Sum ekskl. avgifter"),
      amount(doc, doc.totals.subtotal - doc.totals.discount),
    ],
    ...doc.taxes.map(
      (item) =>
        [
          item.label +
            (item.rateBasisPoints === undefined
              ? ""
              : " (" +
                new Intl.NumberFormat(doc.locale, {
                  maximumFractionDigits: 2,
                }).format(item.rateBasisPoints / 100) +
                "%)"),
          amount(doc, item.amount),
        ] as [string, string],
    ),
    [t(doc, "Total", "Totalt"), amount(doc, doc.totals.total), true],
    [t(doc, "Amount paid", "Betalt beløp"), amount(doc, doc.totals.paid)],
    ...(doc.totals.refunded > 0
      ? ([
          [
            t(doc, "Refunded", "Refundert"),
            "-" + amount(doc, doc.totals.refunded),
          ],
          [
            t(doc, "Net amount paid", "Netto betalt"),
            amount(doc, doc.totals.paid - doc.totals.refunded),
            true,
          ],
        ] as [string, string, boolean?][])
      : []),
    [
      t(doc, "Amount due", "Gjenstående beløp"),
      amount(doc, doc.totals.due),
      true,
    ],
  ];
}
function metadata(
  doc: BillingDocument,
  kind: "receipt" | "invoice",
): [string, string][] {
  return [
    [
      t(doc, "Invoice number", "Fakturanummer"),
      doc.invoiceNumber ?? t(doc, "Not issued", "Ikke utstedt"),
    ],
    ...(kind === "receipt" && doc.receiptNumber
      ? [
          [
            t(doc, "Receipt number", "Kvitteringsnummer"),
            doc.receiptNumber,
          ] as [string, string],
        ]
      : []),
    [t(doc, "Issued", "Utstedt"), date(doc, doc.issuedAt)],
    ...(doc.dueAt && doc.totals.due > 0
      ? [
          [t(doc, "Due date", "Forfallsdato"), date(doc, doc.dueAt)] as [
            string,
            string,
          ],
        ]
      : []),
    ...(doc.paidAt && doc.totals.paid > 0
      ? [
          [t(doc, "Payment date", "Betalingsdato"), date(doc, doc.paidAt)] as [
            string,
            string,
          ],
        ]
      : []),
    ...(doc.refundedAt && doc.totals.refunded > 0
      ? [
          [
            t(doc, "Refund date", "Refusjonsdato"),
            date(doc, doc.refundedAt),
          ] as [string, string],
        ]
      : []),
  ];
}
function method(doc: BillingDocument): string {
  return doc.paymentMethod
    ? doc.paymentMethod.label +
        (doc.paymentMethod.last4 ? " ···· " + doc.paymentMethod.last4 : "")
    : "";
}
function actions(doc: BillingDocument): [string, string][] {
  return [
    ...(doc.links?.receipt && doc.totals.paid > 0
      ? [
          [
            t(doc, "Download receipt", "Last ned kvittering"),
            doc.links.receipt,
          ] as [string, string],
        ]
      : []),
    ...(doc.links?.invoice
      ? [
          [
            t(doc, "Download invoice", "Last ned faktura"),
            doc.links.invoice,
          ] as [string, string],
        ]
      : []),
    ...(doc.links?.payment &&
    doc.totals.due > 0 &&
    ["open", "partially_paid"].includes(doc.status)
      ? [
          [t(doc, "Pay online", "Betal på nett"), doc.links.payment] as [
            string,
            string,
          ],
        ]
      : []),
    ...(doc.links?.account
      ? [
          [
            t(doc, "Manage billing", "Administrer fakturering"),
            doc.links.account,
          ] as [string, string],
        ]
      : []),
  ];
}
function party(doc: BillingDocument, seller: boolean): string {
  const value = seller ? doc.seller : doc.buyer;
  const name = seller ? doc.seller.legalName : doc.buyer.name;
  const email = seller ? doc.seller.supportEmail : doc.buyer.email;
  return (
    `<strong>${esc(name ?? t(doc, "Details pending", "Opplysninger mangler"))}</strong>` +
    (value.addressLines?.map((line) => `<br>${esc(line)}`).join("") ??
      `<br><span style="color:${palette.muted}">${esc(t(doc, "Address pending", "Adresse mangler"))}</span>`) +
    (email ? `<br>${esc(email)}` : "") +
    (seller && doc.seller.registrationNumber
      ? `<br>${esc(t(doc, "Registration no.", "Organisasjonsnr."))} ${esc(doc.seller.registrationNumber)}`
      : "") +
    (value.taxNumber
      ? `<br>${esc(t(doc, "Tax registration", "Avgiftsregistrering"))}: ${esc(value.taxNumber)}`
      : "") +
    (seller && vatNote(doc)
      ? `<br><span style="font-size:11px">${esc(vatNote(doc))}</span>`
      : "")
  );
}

export function renderBillingDocument(
  doc: BillingDocument,
  kind: "receipt" | "invoice",
): string {
  if (kind !== "receipt" && kind !== "invoice") fail("document kind");
  validateBillingDocument(doc, kind);
  const title =
    kind === "receipt"
      ? t(doc, "Receipt", "Kvittering")
      : t(doc, "Invoice", "Faktura");
  const banner = modeLabel(doc);
  return `<!doctype html><html lang="${doc.locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(title)} · Vastu Nord</title><style>
  @page{size:A4;margin:18mm}*{box-sizing:border-box}body{margin:0;color:${palette.ink};background:#e9eeec;font:13px/1.55 Arial,Helvetica,sans-serif}.document{max-width:210mm;min-height:297mm;margin:24px auto;padding:18mm;background:#fff;box-shadow:0 10px 40px #013c5512}header{display:flex;justify-content:space-between;align-items:flex-start;gap:28px;border-bottom:2px solid ${palette.teal};padding-bottom:26px}h1{font-size:32px;line-height:1.1;margin:0 0 7px;font-weight:600;letter-spacing:-1px}h2{font-size:13px;margin:0 0 9px;color:${palette.muted}}.brand{width:190px;height:auto;margin-top:7px}.eyebrow{font-size:10px;letter-spacing:1.6px;text-transform:uppercase;color:${palette.muted};margin:0 0 10px}.banner{font-weight:bold;text-align:center;background:${palette.ivory};color:${palette.teal};border:1px solid #bfafa0;letter-spacing:.6px;padding:10px;margin:0 0 22px}.metadata{margin-top:20px;width:auto}.metadata th{text-align:left;font-weight:400;color:${palette.muted};padding:2px 20px 2px 0}.metadata td{padding:2px 0}.parties{width:100%;table-layout:fixed;margin:27px 0 24px}.parties td{vertical-align:top;padding-right:30px;overflow-wrap:anywhere}.summary{background:${palette.ivory};border-radius:10px;padding:20px 24px;margin:0 0 26px;break-inside:avoid}.summary strong{font-size:24px;letter-spacing:-.5px;display:block;line-height:1.3}.summary p{margin:6px 0 0}.badge{font-size:10px;letter-spacing:.8px;text-transform:uppercase;display:inline-block;border:1px solid #96adac;border-radius:20px;padding:3px 9px;margin-bottom:8px}.items{width:100%;border-collapse:collapse;table-layout:fixed}.items th{text-align:left;color:${palette.muted};font-weight:400;font-size:11px;border-bottom:1px solid ${palette.teal};padding:9px 0}.items td{vertical-align:top;padding:13px 0;border-bottom:1px solid ${palette.line};overflow-wrap:anywhere}.items th:first-child{width:48%}.items th:nth-child(2){width:10%}.items th:nth-child(3){width:21%}.items th:nth-child(4){width:21%}.items .number{text-align:right;white-space:nowrap;padding-left:12px}.item-period{display:block;font-size:11px;color:${palette.muted};margin-top:3px}.totals{width:53%;margin:22px 0 0 auto;border-collapse:collapse;break-inside:avoid}.totals td{padding:6px 0;border-bottom:1px solid ${palette.line};vertical-align:top}.totals td:last-child{text-align:right;padding-left:14px;white-space:nowrap}.totals .strong td{font-weight:bold;color:${palette.teal}}.links{margin:28px 0 0;display:flex;flex-wrap:wrap;gap:12px 20px}.links a{color:${palette.teal};font-weight:bold;text-underline-offset:3px}.footer{margin-top:34px;padding-top:16px;border-top:1px solid ${palette.line};font-size:11px;color:${palette.muted};break-inside:avoid}.footer p{margin:4px 0}.legal-note{font-style:normal}thead{display:table-header-group}tr{break-inside:avoid}a{color:${palette.teal}}@media(max-width:640px){.document{padding:24px 18px;margin:0;min-height:0}header{gap:15px}.brand{width:145px}h1{font-size:28px}.totals{width:100%}.items{font-size:11px}.items .number{white-space:normal;padding-left:8px}.parties td{padding-right:14px}.summary strong{font-size:21px}}@media print{body{background:white;font-size:10pt}.document{max-width:none;min-height:0;margin:0;padding:0;box-shadow:none}.links{display:none}.summary,.banner{-webkit-print-color-adjust:exact;print-color-adjust:exact}.brand{width:46mm}h1{font-size:25pt}}
  @media screen and (max-width:480px){
    header{display:grid;grid-template-columns:minmax(0,1fr);gap:18px}
    .brand{grid-row:1;width:180px;max-width:100%;margin:0}
    .parties,.parties tbody,.parties tr,.parties td{display:block;width:100%}
    .parties td{padding:0 0 22px}
    .parties td:last-child{padding-bottom:0}
    .items,.items thead,.items tbody{display:block;width:100%}
    .items{font-size:13px}
    .items tr{display:grid;grid-template-columns:minmax(40px,.6fr) minmax(84px,1fr) minmax(84px,1fr);row-gap:4px}
    .items th:nth-child(n){width:auto;font-size:12px}
    .items tr>:first-child{grid-column:1/-1;text-align:left;border-bottom:0;padding-left:0}
    .items thead tr>:first-child{padding-bottom:0}
    .items tbody tr{padding:13px 0;border-bottom:1px solid ${palette.line}}
    .items tbody td{border:0;padding:4px 0;min-width:0}
    .items .number{white-space:nowrap;overflow-wrap:normal;word-break:normal;padding-left:6px}
    .items tr>:nth-child(2){text-align:left;padding-left:0}
    .item-period{font-size:12px}
  }
  </style></head><body><main class="document">${banner ? `<div class="banner">${esc(banner)}</div>` : ""}
  <header><div><p class="eyebrow">Vastu Nord · Studio</p><h1>${esc(title)}</h1></div><img class="brand" src="${tealLogo}" alt="VastuNord"></header>
  <table class="metadata" aria-label="${esc(t(doc, "Document details", "Dokumentopplysninger"))}"><tbody>${metadata(
    doc,
    kind,
  )
    .map(
      ([label, value]) =>
        `<tr><th scope="row">${esc(label)}</th><td>${esc(value)}</td></tr>`,
    )
    .join("")}</tbody></table>
  <table role="presentation" class="parties"><tr><td><h2>${esc(t(doc, "From", "Fra"))}</h2>${party(doc, true)}</td><td><h2>${esc(t(doc, "Bill to", "Faktureres til"))}</h2>${party(doc, false)}</td></tr></table>
  <section class="summary"><span class="badge">${esc(status(doc))}</span><strong>${esc(headline(doc))}</strong>${doc.servicePeriod ? `<p>${esc(t(doc, "Service period", "Tjenesteperiode"))}: ${esc(period(doc, doc.servicePeriod))}</p>` : ""}${method(doc) && doc.totals.paid > 0 ? `<p>${esc(t(doc, "Payment method", "Betalingsmåte"))}: ${esc(method(doc))}</p>` : ""}</section>
  <table class="items"><thead><tr><th scope="col">${esc(t(doc, "Description", "Beskrivelse"))}</th><th scope="col" class="number">${esc(t(doc, "Qty", "Antall"))}</th><th scope="col" class="number">${esc(t(doc, "Unit price", "Enhetspris"))}</th><th scope="col" class="number">${esc(t(doc, "Amount", "Beløp"))}</th></tr></thead><tbody>${doc.items.map((item) => `<tr><td>${esc(item.description)}${item.servicePeriod ? `<span class="item-period">${esc(period(doc, item.servicePeriod))}</span>` : ""}</td><td class="number">${item.quantity}</td><td class="number">${esc(amount(doc, item.unitAmount))}</td><td class="number">${esc(amount(doc, item.amount))}</td></tr>`).join("")}</tbody></table>
  <table class="totals" aria-label="${esc(t(doc, "Totals", "Summer"))}"><tbody>${rows(
    doc,
  )
    .map(
      ([label, value, strong]) =>
        `<tr${strong ? ' class="strong"' : ""}><td>${esc(label)}</td><td>${esc(value)}</td></tr>`,
    )
    .join("")}</tbody></table>
  ${
    actions(doc).length
      ? `<nav class="links" aria-label="${esc(t(doc, "Billing actions", "Faktureringsvalg"))}">${actions(
          doc,
        )
          .map(
            ([label, url]) =>
              `<a href="${esc(url)}" rel="noopener noreferrer">${esc(label)}</a>`,
          )
          .join("")}</nav>`
      : ""
  }
  <footer class="footer">${doc.seller.legalFooter ? `<p class="legal-note">${esc(doc.seller.legalFooter)}</p>` : ""}${doc.seller.supportEmail ? `<p>${esc(t(doc, "Questions about this document?", "Spørsmål om dette dokumentet?"))} ${esc(doc.seller.supportEmail)}</p>` : ""}${banner ? `<p><strong>${esc(banner)}</strong> · ${esc(modeNotice(doc))}</p>` : ""}</footer>
  </main></body></html>`;
}

export function renderBillingNotification(
  doc: BillingDocument,
): BillingNotification {
  validateBillingDocument(doc);
  const kind = doc.totals.paid > 0 ? "receipt" : "invoice";
  if (kind === "receipt") validateBillingDocument(doc, kind);
  const label =
    kind === "receipt"
      ? t(doc, "Receipt from Vastu Nord", "Kvittering fra Vastu Nord")
      : t(doc, "Invoice from Vastu Nord", "Faktura fra Vastu Nord");
  const prefix =
    doc.mode === "preview"
      ? "[PREVIEW] "
      : doc.mode === "test"
        ? "[TEST] "
        : "";
  const subject =
    prefix + label + (doc.invoiceNumber ? " · " + doc.invoiceNumber : "");
  const banner = modeLabel(doc);
  const copy = `${headline(doc)}${eventDate(doc) ? " · " + date(doc, eventDate(doc)) : ""}`;
  const actionRows = actions(doc);
  const text = [
    "Vastu Nord",
    banner,
    label,
    headline(doc),
    status(doc),
    ...metadata(doc, kind).map(([name, value]) => `${name}: ${value}`),
    doc.servicePeriod
      ? `${t(doc, "Service period", "Tjenesteperiode")}: ${period(doc, doc.servicePeriod)}`
      : "",
    ...doc.items.map(
      (item) =>
        `${item.description} · ${item.quantity} × ${amount(doc, item.unitAmount)} · ${amount(doc, item.amount)}${item.servicePeriod ? " · " + period(doc, item.servicePeriod) : ""}`,
    ),
    ...rows(doc).map(([name, value]) => `${name}: ${value}`),
    method(doc)
      ? `${t(doc, "Payment method", "Betalingsmåte")}: ${method(doc)}`
      : "",
    ...actionRows.map(([name, value]) => `${name}: ${value}`),
    doc.seller.legalName,
    ...(doc.seller.addressLines ?? []),
    doc.seller.registrationNumber,
    doc.seller.taxNumber,
    vatNote(doc),
    doc.seller.legalFooter,
    doc.seller.supportEmail,
    modeNotice(doc),
  ]
    .filter(Boolean)
    .join("\n");
  const cell = `padding:8px 0;border-bottom:1px solid ${palette.line};font-size:13px;line-height:1.6;`;
  const previewActions = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:22px;table-layout:fixed;"><tr>${[t(doc, "Download receipt", "Last ned kvittering"), t(doc, "Download invoice", "Last ned faktura")].map((name) => `<td width="50%" style="padding:7px 10px 7px 0;font-size:12px;line-height:1.6;"><span aria-disabled="true" style="display:inline-block;color:${palette.muted};border-bottom:1px dotted ${palette.muted};">${esc(name)}</span></td>`).join("")}</tr></table><p style="margin:8px 0 0;font-size:11px;color:${palette.muted};line-height:1.6;">${esc(t(doc, "Preview actions only. Downloads require an actual billing document.", "Kun forhåndsvisning av valg. Nedlasting krever et faktisk faktureringsdokument."))}</p>`;
  const html = `<!doctype html><html lang="${doc.locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head><body style="margin:0;padding:0;background:${palette.teal};color:${palette.ink};font-family:Arial,Helvetica,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${esc(prefix + copy)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:${palette.teal};"><tr><td align="center" style="padding:36px 16px;">
  <table role="presentation" width="560" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:560px;"><tr><td style="padding:0 8px 24px;"><img src="${ivoryLogo}" alt="VastuNord" width="200" height="19" style="display:block;width:200px;height:auto;border:0;color:${palette.ivory};font-size:22px;"></td></tr>
  ${banner ? `<tr><td style="padding:0 0 16px;"><p style="margin:0;padding:12px 16px;background:${palette.ivory};border-radius:8px;text-align:center;color:${palette.teal};font-size:12px;font-weight:bold;letter-spacing:.5px;">${esc(banner)}</p></td></tr>` : ""}
  <tr><td style="background:${palette.ivory};border-radius:12px;padding:28px 30px;">
  <p style="margin:0 0 10px;font-size:13px;color:${palette.muted};">${esc(label)}</p><h1 style="margin:0 0 10px;font-size:32px;line-height:1.25;font-weight:600;letter-spacing:-.7px;color:${palette.teal};">${esc(headline(doc))}</h1>
  <p style="margin:0;font-size:13px;line-height:1.7;">${esc(status(doc))}${eventDate(doc) ? " · " + esc(date(doc, eventDate(doc))) : ""}${method(doc) && doc.totals.paid > 0 ? `<br>${esc(method(doc))}` : ""}</p></td></tr>
  <tr><td height="16" style="height:16px;font-size:1px;line-height:1px;">&nbsp;</td></tr>
  <tr><td style="background:#ffffff;border-radius:12px;padding:28px 30px;">
  <h2 style="font-size:15px;line-height:1.5;margin:0 0 20px;color:${palette.teal};">${esc(kind === "receipt" && doc.receiptNumber ? t(doc, "Receipt", "Kvittering") + " #" + doc.receiptNumber : t(doc, "Invoice", "Faktura") + " · " + (doc.invoiceNumber ?? t(doc, "Not issued", "Ikke utstedt")))}</h2>
  ${doc.servicePeriod ? `<p style="font-size:12px;color:${palette.muted};line-height:1.6;margin:0 0 15px;">${esc(period(doc, doc.servicePeriod))}</p>` : ""}
  <table width="100%" cellspacing="0" cellpadding="0" border="0" aria-label="${esc(t(doc, "Items and totals", "Poster og summer"))}" style="border-collapse:collapse;table-layout:fixed;">
  <tbody>${doc.items.map((item) => `<tr><td style="${cell}width:70%;padding:0 14px 18px 0;overflow-wrap:anywhere;">${esc(item.description)}<br><span style="font-size:11px;color:${palette.muted};">${esc(t(doc, "Qty", "Antall"))} ${item.quantity} · ${esc(amount(doc, item.unitAmount))}${item.servicePeriod ? `<br>${esc(period(doc, item.servicePeriod))}` : ""}</span></td><td align="right" style="${cell}width:30%;padding:0 0 18px;vertical-align:top;">${esc(amount(doc, item.amount))}</td></tr>`).join("")}
  ${rows(doc)
    .map(
      ([name, value, strong]) =>
        `<tr><th scope="row" align="left" style="${cell}font-weight:${strong ? "bold" : "normal"};padding-right:12px;">${esc(name)}</th><td align="right" style="${cell}font-weight:${strong ? "bold" : "normal"};">${esc(value)}</td></tr>`,
    )
    .join("")}</tbody></table>
  ${
    actionRows.length
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:22px;table-layout:fixed;">${actionRows
          .map((_, index) =>
            index % 2
              ? ""
              : `<tr>${actionRows
                  .slice(index, index + 2)
                  .map(
                    ([name, url]) =>
                      `<td width="50%" style="padding:7px 10px 7px 0;font-size:12px;line-height:1.6;"><a href="${esc(url)}" style="color:${palette.teal};font-weight:bold;text-decoration:underline;">${esc(name)}</a></td>`,
                  )
                  .join("")}</tr>`,
          )
          .join("")}</table>`
      : doc.mode === "preview"
        ? previewActions
        : ""
  }
  </td></tr><tr><td align="center" style="padding:22px 20px 0;color:${palette.ivory};font-size:11px;line-height:1.8;">
  ${esc(doc.seller.legalName ?? "Vastu Nord")}${doc.seller.addressLines?.map((line) => `<br>${esc(line)}`).join("") ?? ""}${doc.seller.registrationNumber ? `<br>${esc(t(doc, "Registration no.", "Organisasjonsnr."))} ${esc(doc.seller.registrationNumber)}` : ""}${vatNote(doc) ? `<br>${esc(vatNote(doc))}` : ""}${doc.seller.legalFooter ? `<br>${esc(doc.seller.legalFooter)}` : ""}${doc.seller.supportEmail ? `<br>${esc(t(doc, "Questions?", "Spørsmål?"))} <a href="mailto:${encodeURIComponent(doc.seller.supportEmail)}" style="color:${palette.ivory};">${esc(doc.seller.supportEmail)}</a>` : ""}${banner ? `<br>${esc(modeNotice(doc))}` : ""}
  </td></tr></table></td></tr></table></body></html>`;
  return { subject, html, text };
}
