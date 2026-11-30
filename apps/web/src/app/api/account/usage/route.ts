import { apiError, requestContext } from "@/server/request-auth";
import { jobUsage, usageHistory, personalAllowance } from "@/server/personal-account";

export async function GET(request: Request) {
  const ctx = await requestContext(request);
  if ("response" in ctx) return ctx.response;
  try {
    const query = new URL(request.url).searchParams,
      days = Number(query.get("days") ?? 30),
      page = Number(query.get("page") ?? 0);
    const jobId = query.get("jobId");
    if (jobId !== null) {
      if (!/^[a-zA-Z0-9_-]{1,100}$/.test(jobId)) return Response.json({error: "Invalid job reference"}, {status: 400});
      const row = await jobUsage(ctx.db, ctx.userId, jobId);
      return Response.json({row}, { headers: { "Cache-Control": "private, no-store" } });
    }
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
