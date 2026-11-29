import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const billingOrigin = "https://vastunord-web.vercel.app";
export type Gateway = "vipps" | "stripe";
export type Environment = Record<string, string | undefined>;
export type Plan = {
  code: string;
  title: string;
  priceOre: number;
  monthlyUnits: number;
  currency: "NOK";
  interval: "month";
  termsVersion: string;
  taxInclusive: true;
  stripePriceId?: string;
  termsNb: string;
  termsEn: string;
  rollover: "none";
  expires: "period_end";
};

export function validPlan(input: unknown): input is Plan {
  if (!input || typeof input !== "object") return false;
  const p = input as Partial<Plan>;
  return (
    typeof p.code === "string" &&
    /^[a-z0-9_-]{1,40}$/.test(p.code) &&
    typeof p.title === "string" &&
    p.title.trim().length > 0 &&
    p.title.length <= 45 &&
    typeof p.priceOre === "number" &&
    Number.isSafeInteger(p.priceOre) &&
    p.priceOre > 0 &&
    p.priceOre <= 2147483647 &&
    typeof p.monthlyUnits === "number" &&
    Number.isSafeInteger(p.monthlyUnits) &&
    p.monthlyUnits > 0 &&
    p.monthlyUnits <= 2147483647 &&
    p.currency === "NOK" &&
    p.interval === "month" &&
    p.rollover === "none" && p.expires === "period_end" &&
    p.taxInclusive === true &&
    typeof p.termsVersion === "string" &&
    /^[\w.-]{1,60}$/.test(p.termsVersion) &&
    [p.termsNb, p.termsEn].every(
      (text) =>
        typeof text === "string" &&
        text.trim().length >= 1 &&
        text.length <= 3000,
    ) &&
    (!p.stripePriceId || /^price_[a-zA-Z0-9]+$/.test(p.stripePriceId))
  );
}

export function approvedPlan(env: Environment): Plan | null {
  try {
    const plan: unknown = JSON.parse(env.BILLING_APPROVED_PLAN || "null");
    return validPlan(plan) ? plan : null;
  } catch {
    return null;
  }
}

export function merchant(provider: Gateway, env: Environment) {
  if (
    env.VERCEL_ENV !== "production" ||
    env.APP_ENV !== "production" ||
    env.VERCEL_PROJECT_ID !== "prj_LyZA1xMnM4efg5U8SIAfGD4GIDc0"
  )
    return null;
  if (provider === "stripe") {
    return /^acct_[a-zA-Z0-9]+$/.test(env.STRIPE_ACCOUNT_ID || "") &&
      /^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY || "") &&
      env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_")
      ? env.STRIPE_ACCOUNT_ID!
      : null;
  }
  return env.VIPPS_ENVIRONMENT === "production" &&
    /^\d{4,12}$/.test(env.VIPPS_MERCHANT_SERIAL_NUMBER || "") &&
    env.VIPPS_CLIENT_ID &&
    env.VIPPS_CLIENT_SECRET &&
    env.VIPPS_SUBSCRIPTION_KEY &&
    env.VIPPS_WEBHOOK_SECRET
    ? env.VIPPS_MERCHANT_SERIAL_NUMBER!
    : null;
}

export function checkoutReady(
  provider: Gateway,
  env: Environment,
  plan: Plan | null,
) {
  return Boolean(
    plan &&
    merchant(provider, env) &&
    env.BILLING_CHECKOUT_ENABLED === "true" &&
    env.BILLING_PAID_USAGE_ENABLED === "true" &&
    env.CRON_SECRET &&
    (provider === "vipps"
      ? env.BILLING_RENEWALS_ENABLED === "true" && env.CRON_SECRET
      : plan.stripePriceId),
  );
}

export function sameBytes(left: string, right: string) {
  const a = Buffer.from(left),
    b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function signedEvent(
  provider: Gateway,
  req: Request,
  body: string,
  secret: string,
  now = Date.now(),
) {
  const url = new URL(req.url);
  if (!secret || req.method !== "POST" || url.origin !== billingOrigin)
    return false;
  if (provider === "stripe") {
    const pairs = (req.headers.get("stripe-signature") || "").split(",");
    const timestamp = pairs.find((p) => p.startsWith("t="))?.slice(2);
    if (
      !timestamp ||
      !/^\d+$/.test(timestamp) ||
      Math.abs(Number(timestamp) * 1000 - now) > 300000
    )
      return false;
    const expected = createHmac("sha256", secret)
      .update(timestamp + "." + body)
      .digest("hex");
    return pairs.some(
      (pair) => pair.startsWith("v1=") && sameBytes(pair.slice(3), expected),
    );
  }
  const date = req.headers.get("x-ms-date") || "";
  if (
    !Number.isFinite(Date.parse(date)) ||
    Math.abs(Date.parse(date) - now) > 300000
  )
    return false;
  const hash = createHash("sha256").update(body).digest("base64");
  if (!sameBytes(hash, req.headers.get("x-ms-content-sha256") || ""))
    return false;
  const message = [
    "POST",
    url.pathname + url.search,
    [date, url.host, hash].join(";"),
  ].join("\n");
  const signature = createHmac("sha256", secret)
    .update(message)
    .digest("base64");
  return sameBytes(
    req.headers.get("authorization") || "",
    "HMAC-SHA256 SignedHeaders=x-ms-date;host;x-ms-content-sha256&Signature=" +
      signature,
  );
}

export function chargeState(
  amount: number,
  captured: number,
  refunded: number,
  failed: boolean,
) {
  if (
    ![amount, captured, refunded].every(Number.isSafeInteger) ||
    amount <= 0 ||
    captured > amount ||
    captured < 0 ||
    refunded < 0 ||
    refunded > captured
  )
    throw Error("Invalid provider accounting");
  if (refunded === amount) return "REFUNDED";
  if (refunded > 0) return "PARTIAL_REFUND";
  if (captured === amount) return "PAID";
  return failed ? "FAILED" : "PENDING";
}

export function nextMonthlyBoundary(
  start: Date,
  anchorDay = start.getUTCDate(),
) {
  const next = new Date(start);
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + 1);
  const last = new Date(
    Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0),
  ).getUTCDate();
  next.setUTCDate(Math.min(last, anchorDay));
  return next;
}

// Never collect old missed periods in a burst. Preserve the minimum future charge lead time.
export function renewalStart(scheduled: Date, now: Date) {
  const soonest=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()+2));
  return scheduled>=soonest?scheduled:soonest;
}
