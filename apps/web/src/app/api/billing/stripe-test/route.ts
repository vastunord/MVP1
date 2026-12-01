import { requestContext } from "@/server/request-auth";
import { StripeTestError, readStripeTestCheckout, stripeTestCatalogue, stripeTestUserAllowed } from "@/server/stripe-test-checkout";

export const runtime = "nodejs";
export const maxDuration = 60;
const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const reply = (value: unknown, status = 200) => Response.json(value, { status, headers: privateHeaders });

export async function GET(request: Request) {
  const ctx = await requestContext(request);
  if (ctx.response) {
    for (const [key, value] of Object.entries(privateHeaders)) ctx.response.headers.set(key, value);
    return ctx.response;
  }
  try {
    const user = await ctx.db.user.findUnique({ where: { id: ctx.userId }, select: { id: true, email: true, emailVerified: true } });
    if (!stripeTestUserAllowed(user)) return reply({ error: "test_unavailable" }, 404);
      const session = new URL(request.url).searchParams.get("session");
      return reply(session ? await readStripeTestCheckout(ctx.userId, session, process.env) : await stripeTestCatalogue(ctx.userId, process.env));
  } catch (error) {
    return reply({ error: error instanceof StripeTestError ? error.code : "test_service_unavailable" }, error instanceof StripeTestError ? error.status : 503);
  } finally { await ctx.db.$disconnect(); }
}
export function POST() { return reply({ error: "New checkout is closed" }, 410); }
