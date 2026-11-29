import { requestContext, requestBody, apiError } from "@/server/request-auth";
import {
  beginCheckout,
  billingOverview,
  cancelBilling,
  openCustomerPortal,
} from "@/server/billing-store";

export async function GET(request: Request) {
  const ctx = await requestContext(request);
  if ("response" in ctx) return ctx.response;
  try {
    return Response.json(
      await billingOverview(ctx.db, ctx.userId, process.env),
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return apiError(error);
  } finally {
    await ctx.db.$disconnect();
  }
}
export async function POST(request: Request) {
  const ctx = await requestContext(request, true);
  if ("response" in ctx) return ctx.response;
  try {
    const input = await requestBody(request);
    if(input.action==="portal")return Response.json(await openCustomerPortal(ctx.db,ctx.userId,process.env));
    if (input.action === "cancel") {
      await cancelBilling(ctx.db, ctx.userId, process.env);
      return Response.json({ ok: true });
    }
    if (
      input.action !== "checkout" ||
      (input.provider !== "vipps" && input.provider !== "stripe")
    )
      return Response.json({ error: "Invalid choice" }, { status: 400 });
    return Response.json(
      await beginCheckout(
        ctx.db,
        ctx.userId,
        input.provider,
        input.consentKey,
        process.env,
      ),
    );
  } catch (error) {
    return apiError(error);
  } finally {
    await ctx.db.$disconnect();
  }
}
