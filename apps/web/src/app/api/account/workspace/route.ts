import { apiError, requestContext } from "@/server/request-auth";
import { personalAllowance } from "@/server/personal-account";

export async function GET(request: Request) {
  const ctx = await requestContext(request);
  if ("response" in ctx) return ctx.response;
  try {
    const q = new URL(request.url).searchParams.get("q")?.trim();
    const headers = { "Cache-Control": "private, no-store" };
    if (q === undefined)
      return Response.json(await personalAllowance(ctx.db, ctx.userId), {
        headers,
      });
    if (q.length < 2 || q.length > 100)
      return Response.json(
        { error: "Invalid search" },
        { status: 400, headers },
      );
    const scope = {
      workspace: { personalOwnerId: ctx.userId },
      archivedAt: null,
      deletedAt: null,
    };
    const match = { contains: q, mode: "insensitive" as const };
    const [projects, jobs] = await Promise.all([
      ctx.db.project.findMany({
        where: { ...scope, name: match },
        select: { id: true, name: true },
        orderBy: { updatedAt: "desc" },
        take: 15,
      }),
      ctx.db.renderJob.findMany({
        where: {
          project: scope,
          OR: [{ toolId: match }, { project: { name: match } }],
        },
        select: {
          id: true,
          projectId: true,
          toolId: true,
          state: true,
          project: { select: { name: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 15,
      }),
    ]);
    return Response.json({ projects, jobs }, { headers });
  } catch (error) {
    return apiError(error);
  } finally {
    await ctx.db.$disconnect();
  }
}
