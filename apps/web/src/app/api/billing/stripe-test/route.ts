import { requestBody, requestContext } from "@/server/request-auth";
import { StripeTestError, createStripeTestCheckout, readStripeTestCheckout, stripeTestCatalogue, stripeTestUserAllowed } from "@/server/stripe-test-checkout";

export const runtime = "nodejs";
export const maxDuration = 60;
const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const reply = (value: unknown, status = 200) => Response.json(value, { status, headers: privateHeaders });

async function handle(request: Request, write: boolean) {
  const ctx = await requestContext(request, write);
  if (ctx.response) {
    for (const [key, value] of Object.entries(privateHeaders)) ctx.response.headers.set(key, value);
    return ctx.response;
  }
  try {
    const user = await ctx.db.user.findUnique({ where: { id: ctx.userId }, select: { id: true, email: true, emailVerified: true } });
    if (!stripeTestUserAllowed(user)) return reply({ error: "test_unavailable" }, 404);
    if (!write) {
      const session = new URL(request.url).searchParams.get("session");
      return reply(session ? await readStripeTestCheckout(ctx.userId, session, process.env) : await stripeTestCatalogue(ctx.userId, process.env));
    }
    const input = await requestBody(request);
    if (Object.keys(input).some(key => !["checkoutToken", "accepted"].includes(key))) return reply({ error: "invalid_test_request" }, 400);
    // This uses only the existing rate-limit table, never financial/credit records.
    const rateKey = "stripe-test-start:" + ctx.userId;
    const now = BigInt(Date.now()), windowStart = now - 600000n;
    const allowed = await ctx.db.$queryRaw<{ id: string }[]>`
      INSERT INTO "RateLimit" (id,key,count,"lastRequest") VALUES (${rateKey},${rateKey},1,${now})
      ON CONFLICT (key) DO UPDATE SET count=CASE WHEN "RateLimit"."lastRequest"<${windowStart} THEN 1 ELSE "RateLimit".count+1 END,
        "lastRequest"=CASE WHEN "RateLimit"."lastRequest"<${windowStart} THEN ${now} ELSE "RateLimit"."lastRequest" END
      WHERE "RateLimit"."lastRequest"<${windowStart} OR "RateLimit".count<10 RETURNING id`;
    if (!allowed.length) return reply({ error: "test_rate_limited" }, 429);
    return reply(await createStripeTestCheckout(ctx.userId, { checkoutToken: input.checkoutToken, accepted: input.accepted }, process.env));
  } catch (error) {
    return reply({ error: error instanceof StripeTestError ? error.code : "test_service_unavailable" }, error instanceof StripeTestError ? error.status : 503);
  } finally { await ctx.db.$disconnect(); }
}
export const GET = (request: Request) => handle(request, false);
export const POST = (request: Request) => handle(request, true);
