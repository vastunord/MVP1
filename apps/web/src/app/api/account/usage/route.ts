import { apiError, requestContext } from "@/server/request-auth";
import { usageHistory, personalAllowance } from "@/server/personal-account";

export async function GET(request: Request) {
  const ctx = await requestContext(request);
  if ("response" in ctx) return ctx.response;
  try {
    const query = new URL(request.url).searchParams,
      days = Number(query.get("days") ?? 30),
      page = Number(query.get("page") ?? 0);
    if (
      ![7, 30, 90].includes(days) ||
      !Number.isSafeInteger(page) ||
      page < 0 ||
      page > 10000
    )
      return Response.json(
        { error: "Invalid period or page" },
        { status: 400 },
      );
    const data = await ctx.db.$transaction(
      async (tx) => ({
        ...(await usageHistory(tx, ctx.userId, days, page)),
        allowance: await personalAllowance(tx, ctx.userId),
      }),
      { isolationLevel: "RepeatableRead" },
    );
    return Response.json(data, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return apiError(error);
  } finally {
    await ctx.db.$disconnect();
  }
}
