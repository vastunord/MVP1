import { apiError, requestContext } from "@/server/request-auth";

export async function GET(request: Request) {
  const ctx = await requestContext(request);
  if ("response" in ctx) return ctx.response;
  try {
    const account = await ctx.db.user.findUniqueOrThrow({
      where: { id: ctx.userId },
      select: {
        id: true, email: true, name: true, createdAt: true,
        bio: true, profilePhotoId:true,profileCoverId:true,updatesReadAt:true, preferredLocale: true, preferredTheme: true,
        showRenderUpdates: true, showCreditUpdates: true, guidanceDismissed: true,
        accounts: { select: { providerId: true, createdAt: true } },
        personalWorkspace: { select: { name: true, projects: { select: {
          id: true, name: true, description: true, createdAt: true, archivedAt: true, deletedAt: true,
          jobs: { select: { id: true, toolId: true, state: true, sourceAssetId: true, outputAssetId: true, createdAt: true } },
        } } } },
        assets: { select: { id: true, projectId: true, mimeType: true, width: true, height: true, createdAt: true, isFavorite: true } },
        consentGrants: { select: { assetVersionId: true, channel: true, state: true, grantedAt: true, revokedAt: true } },
      },
    });
    return Response.json(account, { headers: {
      "Content-Disposition": 'attachment; filename="vastunord-account.json"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    } });
  } catch (error) {
    return apiError(error);
  } finally {
    await ctx.db.$disconnect();
  }
}
