import {
  billingOrigin,
  chargeState,
  merchant,
  type Environment,
  type Gateway,
  type Plan,
} from "./billing-policy.ts";
import { providerBillingDocuments, type ProviderBillingDocuments } from "../lib/provider-billing-documents.ts";

const stripeApiVersion = "2024-06-20";

type Client = <T>(
  path: string,
  method?: string,
  fields?: Record<string, unknown>,
  key?: string,
) => Promise<T>;
export type Agreement = {
  providerCustomerId?: string | null;
  id: string;
  provider: Gateway;
  merchantId: string;
  planSnapshot: Plan;
  agreementRef: string | null;
  checkoutId: string | null;
  createdAt: Date;
};
export type Payment = {
  receiptUrl?: string;
  documents?: ProviderBillingDocuments;
  ref: string;
  amount: number;
  captured: number;
  refunded: number;
  state: string;
  start?: Date;
  end?: Date;
};
function segment(id: string) {
  if (!/^[a-zA-Z0-9_-]{1,150}$/.test(id))
    throw Error("Invalid provider identifier");
  return id;
}
async function providerResponse<T>(
  url: string,
  init: RequestInit,
  send: typeof fetch,
): Promise<T> {
  const r = await send(url, {
    ...init,
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw Error("Payment provider unavailable");
  const body = await r.text();
  return (body ? JSON.parse(body) : {}) as T;
}
export async function gatewayClient(
  provider: Gateway,
  env: Environment,
  send = fetch,
): Promise<Client> {
  const identity = merchant(provider, env);
  if (!identity) throw Error("Production merchant configuration unavailable");
  if (provider === "stripe") {
    const headers = {
      Authorization: "Bearer " + env.STRIPE_SECRET_KEY,
      "Stripe-Version": stripeApiVersion,
    };
    const account = await providerResponse<{
      id: string;
      charges_enabled: boolean;
    }>("https://api.stripe.com/v1/account", { headers }, send);
    if (account.id !== identity || !account.charges_enabled)
      throw Error("Unexpected or inactive merchant");
    return (path, method = "GET", fields, key) =>
      providerResponse(
        "https://api.stripe.com/v1/" + path,
        {
          method,
          headers: {
            ...headers,
            "Content-Type": "application/x-www-form-urlencoded",
            ...(key ? { "Idempotency-Key": key } : {}),
          },
          body: fields
            ? new URLSearchParams(
                Object.entries(fields).map(([k, v]) => [k, String(v)]),
              )
            : undefined,
        },
        send,
      );
  }
  const headers = {
    "Merchant-Serial-Number": identity,
    "Ocp-Apim-Subscription-Key": env.VIPPS_SUBSCRIPTION_KEY!,
    "Vipps-System-Name": "vastunord",
    "Vipps-System-Version": "8.1",
    "Content-Type": "application/json",
  };
  const token = await providerResponse<{ access_token: string }>(
    "https://api.vipps.no/accesstoken/get",
    {
      method: "POST",
      headers: {
        ...headers,
        client_id: env.VIPPS_CLIENT_ID!,
        client_secret: env.VIPPS_CLIENT_SECRET!,
      },
    },
    send,
  );
  if (!token.access_token) throw Error("Merchant authorization unavailable");
  return (path, method = "GET", fields, key) =>
    providerResponse(
      path==="registered-webhooks" && method==="GET" ? "https://api.vipps.no/webhooks/v1/webhooks" : "https://api.vipps.no/recurring/v3/" + path,
      {
        method,
        headers: {
          ...headers,
          Authorization: "Bearer " + token.access_token,
          ...(key ? { "Idempotency-Key": key } : {}),
        },
        body: fields ? JSON.stringify(fields) : undefined,
      },
      send,
    );
}

export async function verifiedMerchantCheckout(provider:Gateway,client:Client,plan:Plan){
  const destination=billingOrigin+"/api/billing/webhooks/"+provider;
  if(provider==="vipps"){
    // A listing is read-only and proves the actual sales unit has the Recurring product.
    await client("agreements?pageNumber=1&pageSize=1");
    const {webhooks}=await client<{webhooks:{url:string;events:string[]}[]}>("registered-webhooks");
    const required=["agreement-activated","agreement-rejected","agreement-stopped","agreement-expired","charge-captured","charge-refunded","charge-canceled","charge-failed"];
    return webhooks.some(h=>h.url===destination && required.every(r=>h.events.includes("recurring."+r+".v1")));
  }
  if(!plan.stripePriceId)return false;
  const price=await client<{id:string;unit_amount:number;livemode:boolean;active:boolean;currency:string;recurring?:{interval:string;interval_count:number}}>("prices/"+segment(plan.stripePriceId));
  if(price.id!==plan.stripePriceId || !price.active || !price.livemode || price.unit_amount!==plan.priceOre || price.currency!=="nok" || price.recurring?.interval!=="month" || price.recurring.interval_count!==1)return false;
  const {data}=await client<{data:{
    object: string; api_version: string | null; url: string;
    status: string; livemode: boolean; enabled_events: string[];
  }[]}>("webhook_endpoints?limit=100");
  const required=["checkout.session.completed","checkout.session.expired","invoice.paid","invoice.payment_failed","invoice.voided","charge.refunded","charge.dispute.created","charge.dispute.closed","customer.subscription.updated","customer.subscription.deleted"];
  return data.some(endpoint =>
    endpoint.object === "webhook_endpoint" && endpoint.api_version === stripeApiVersion &&
    endpoint.url === destination && endpoint.status === "enabled" && endpoint.livemode &&
    (endpoint.enabled_events.includes("*") || required.every(event => endpoint.enabled_events.includes(event)))
  );
}
function hostedUrl(value: string, provider: Gateway) {
  const url = new URL(value);
  const trusted =
    provider === "stripe"
      ? url.hostname === "checkout.stripe.com"
      : [
          "api.vipps.no",
          "checkout.vipps.no",
          "landing.vipps.no",
          "pay.vipps.no",
        ].includes(url.hostname);
  if (
    url.protocol !== "https:" ||
    !trusted ||
    url.username ||
    url.password ||
    url.port
  )
    throw Error("Unexpected checkout destination");
  return url.href;
}
export async function createCheckout(agreement: Agreement, client: Client) {
  const p = agreement.planSnapshot;
  const returnTo = billingOrigin + "/app/billing";
  if (agreement.provider === "vipps") {
    const r = await client<{
      agreementId: string;
      vippsConfirmationUrl: string;
      chargeId: string;
    }>(
      "agreements",
      "POST",
      {
        interval: { unit: "MONTH", count: 1 },
        pricing: { type: "LEGACY", currency: "NOK", amount: p.priceOre },
        productName: p.title,
        productDescription: p.title,
        externalId: agreement.id,
        merchantAgreementUrl: returnTo,
        merchantRedirectUrl: returnTo,
        initialCharge: {
          transactionType: "DIRECT_CAPTURE",
          amount: p.priceOre,
          description: p.title,
        },
      },
      agreement.id,
    );
    return {
      url: hostedUrl(r.vippsConfirmationUrl, "vipps"),
      agreementRef: segment(r.agreementId),
      checkoutId: null,
      chargeRef: segment(r.chargeId),
    };
  }
  if (!p.stripePriceId) throw Error("Price unavailable");
  const price = await client<{
    active: boolean;
    livemode: boolean;
    unit_amount: number;
    currency: string;
    recurring: { interval: string; interval_count: number };
  }>("prices/" + segment(p.stripePriceId));
  if (
    !price.active ||
    !price.livemode ||
    price.unit_amount !== p.priceOre ||
    price.currency !== "nok" ||
    price.recurring?.interval !== "month" ||
    price.recurring.interval_count !== 1
  )
    throw Error("Approved price mismatch");
  const r = await client<{ id: string; livemode: boolean; url: string }>(
    "checkout/sessions",
    "POST",
    {
      mode: "subscription",
      billing_address_collection: "required",
      success_url: returnTo,
      cancel_url: returnTo,
      client_reference_id: agreement.id,
      "line_items[0][price]": p.stripePriceId,
      "line_items[0][quantity]": "1",
      "subscription_data[metadata][agreement]": agreement.id,
    },
    agreement.id,
  );
  if (!r.livemode) throw Error("Live checkout required");
  return {
    url: hostedUrl(r.url, "stripe"),
    agreementRef: null,
    checkoutId: segment(r.id),
    chargeRef: null,
  };
}

export async function vippsPayment(
  client: Client,
  a: Agreement,
  ref: string,
): Promise<Payment> {
  const r = await client<{
    id: string;
    agreementId: string;
    currency: string;
    status: string;
    amount: number;
    summary?: { captured: number; refunded: number };
  }>("agreements/" + segment(a.agreementRef!) + "/charges/" + segment(ref));
  if (
    r.id !== ref ||
    r.agreementId !== a.agreementRef ||
    r.currency !== "NOK" ||
    r.amount !== a.planSnapshot.priceOre ||
    !r.summary
  )
    throw Error("Unexpected Vipps charge");
  const captured = r.summary.captured,
    refunded = r.summary.refunded;
  return {
    ref,
    amount: r.amount,
    captured,
    refunded,
    state: chargeState(
      r.amount,
      captured,
      refunded,
      ["FAILED", "CANCELLED"].includes(r.status),
    ),
  };
}

type StripeInvoice = {
  customer: string;
  hosted_invoice_url?: string;
  invoice_pdf?: string;
  id: string;
  livemode: boolean;
  subscription: string;
  amount_paid: number;
  total: number;
  currency: string;
  status: string;
  charge: string | null;
  attempt_count: number;
  lines: {
    has_more: boolean;
    data: {
      price?: { id: string };
      quantity: number;
      period: { start: number; end: number };
      proration: boolean;
    }[];
  };
};
export async function stripePayment(
  client: Client,
  a: Agreement,
  ref: string,
): Promise<Payment> {
  const inv = await client<StripeInvoice>("invoices/" + segment(ref));
  const lines = inv.lines?.data,
    line = lines?.[0];
  if (
    !inv.livemode ||
    !a.providerCustomerId || inv.customer !== a.providerCustomerId ||
    inv.id !== ref ||
    inv.subscription !== a.agreementRef ||
    inv.currency !== "nok" ||
    inv.total !== a.planSnapshot.priceOre ||
    inv.lines.has_more ||
    lines?.length !== 1 ||
    line?.quantity !== 1 ||
    line.proration ||
    line.price?.id !== a.planSnapshot.stripePriceId
  )
    throw Error("Unmatched invoice");
  let captured = 0,
    refunded = 0,
    disputed = false;
  let chargeReceipt: unknown;
  if (inv.charge) {
    const ch = await client<{
      id: string;
      livemode: boolean;
      paid: boolean;
      disputed: boolean;
      customer: string;
      amount_captured: number;
      amount_refunded: number;
      currency: string;
      invoice: string;
      receipt_url?: string;
    }>("charges/" + segment(inv.charge));
    if (
      !ch.livemode ||
      ch.id !== inv.charge ||
      ch.customer !== a.providerCustomerId ||
      ch.invoice !== ref ||
      ch.currency !== "nok"
    )
      throw Error("Charge needs reconciliation");
    disputed = ch.disputed;
    if (ch.paid) {
      captured = ch.amount_captured;
      refunded = ch.amount_refunded;
      chargeReceipt = ch.receipt_url;
    }
  }
  if (captured && (inv.status !== "paid" || inv.amount_paid !== captured))
    throw Error("Payment needs reconciliation");
  if (
    !Number.isSafeInteger(line.period.start) ||
    !Number.isSafeInteger(line.period.end) ||
    line.period.start >= line.period.end
  )
    throw Error("Invalid invoice period");
  const state = chargeState(
    inv.total,
    captured,
    refunded,
    ["uncollectible", "void"].includes(inv.status) ||
      (inv.status === "open" && inv.attempt_count > 0),
  );
  const documents = providerBillingDocuments({
    invoice: inv.hosted_invoice_url,
    invoicePdf: inv.invoice_pdf,
    receipt: captured === inv.total && inv.status === "paid" && !disputed ? chargeReceipt : undefined,
  });
  return {
    ref,
    amount: inv.total,
    receiptUrl: inv.hosted_invoice_url && /^https:\/\/invoice\.stripe\.com\/[^\s]+$/.test(inv.hosted_invoice_url) ? inv.hosted_invoice_url : undefined,
    ...(Object.keys(documents).length ? { documents } : {}),
    captured,
    refunded,
    state: disputed && state === "PAID" ? "FAILED" : state,
    start: new Date(line.period.start * 1000),
    end: new Date(line.period.end * 1000),
  };
}

export async function stopAgreement(client: Client, a: Agreement) {
  const ref = segment(a.agreementRef!);
  if (a.provider === "vipps")
    await client(
      "agreements/" + ref,
      "PATCH",
      { status: "STOPPED" },
      a.id + "stop",
    );
  else await client("subscriptions/" + ref, "DELETE");
}
export async function scheduleVippsCharge(
  client: Client,
  a: Agreement,
  id: string,
  due: Date,
) {
  const r = await client<{ chargeId: string }>(
    "agreements/" + segment(a.agreementRef!) + "/charges",
    "POST",
    {
      amount: a.planSnapshot.priceOre,
      description: a.planSnapshot.title,
      due: due.toISOString().slice(0, 10),
      retryDays: 2,
      transactionType: "DIRECT_CAPTURE",
      externalId: id,
      orderId: id,
    },
    id,
  );
  return segment(r.chargeId);
}
export async function agreementStatus(
  client: Client,
  a: Agreement,
): Promise<string> {
  const ref = segment(a.agreementRef!);
  if (a.provider === "vipps") {
    const r = await client<{
      id: string;
      status: string;
      externalId: string;
      pricing: { amount: number; currency: string };
    }>("agreements/" + ref);
    if (
      r.id !== ref ||
      r.externalId !== a.id ||
      r.pricing?.amount !== a.planSnapshot.priceOre ||
      r.pricing.currency !== "NOK" ||
      !["ACTIVE", "PENDING", "STOPPED", "EXPIRED"].includes(r.status)
    )
      throw Error("Unexpected agreement");
    return r.status;
  }
  const r = await client<{
    id: string;
    livemode: boolean;
    metadata: { agreement: string };
    customer: string;
    status: string;
  }>("subscriptions/" + ref);
  if (!r.livemode || r.id !== ref || r.metadata?.agreement !== a.id || !a.providerCustomerId || r.customer!==a.providerCustomerId)
    throw Error("Unexpected subscription");
  if (r.status === "active") return "ACTIVE";
  if (["canceled", "incomplete_expired"].includes(r.status)) return "STOPPED";
  return ["past_due", "unpaid", "paused"].includes(r.status)
    ? "PAST_DUE"
    : "PENDING";
}

export async function resumeCheckout(a:Agreement,client:Client){
  if(a.provider==="vipps" && a.agreementRef){
    const r=await client<{externalId:string;id:string;status:string;vippsConfirmationUrl:string}>("agreements/"+segment(a.agreementRef));
    if(r.id!==a.agreementRef || r.externalId!==a.id || r.status!=="PENDING")throw Error("Agreement needs reconciliation");
    return hostedUrl(r.vippsConfirmationUrl,"vipps");
  }
  if(a.provider==="stripe" && a.checkoutId){
    const r=await client<{id:string;livemode:boolean;client_reference_id:string;status:string;url:string}>("checkout/sessions/"+segment(a.checkoutId));
    if(!r.livemode || r.id!==a.checkoutId || r.client_reference_id!==a.id || r.status!=="open")throw Error("Checkout needs reconciliation");
    return hostedUrl(r.url,"stripe");
  }
  return null;
}

export async function billingPortal(a:Agreement,client:Client){
  if(a.provider!=="stripe" || !a.providerCustomerId || !a.agreementRef)throw Error("Portal unavailable");
  await agreementStatus(client,a);
  const r=await client<{url:string}>("billing_portal/sessions","POST",{customer:a.providerCustomerId,return_url:billingOrigin+"/app/billing"});
  const url=new URL(r.url);
  if(url.origin!=="https://billing.stripe.com" || url.username || url.password)throw Error("Unexpected portal");
  return url.href;
}
