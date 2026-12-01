import { resultExpiry } from "@/server/private-result-expiry";
import { requestContext, apiError } from "@/server/request-auth";
import { createPrivateMedia } from "@/server/media";
import { createPrismaMediaRepository } from "@/server/prisma-media-repository";
import { createVercelPrivateDriver } from "@/server/vercel-private-media";
import { readServerConfig } from "@/server/config";
import { get } from "@vercel/blob";
import { downloadFailure, privateAttachment } from "@/server/private-attachment";
type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const ctx = await requestContext(request);
  if ("response" in ctx && ctx.response) return downloadFailure(request, ctx.response);
  try {
    const config = readServerConfig();
    if (!config.uploadsEnabled)
      return downloadFailure(request, Response.json(
        { error: "Private media is unavailable" },
        { status: 503 },
      ));
    const space = await ctx.projects.getWorkspace(ctx.userId);
    const actor = {userId: ctx.userId, workspaceId: space.id};
    const {id} = await context.params;
    if (new URL(request.url).searchParams.get("attachment") === "1") {
      const asset = await ctx.db.asset.findFirst({
        where: {id, ownerId: actor.userId, workspaceId: actor.workspaceId, origin: "USER", state: "VALIDATED"},
        select: {id:true, ownerId:true, workspaceId:true, origin:true, state:true, mimeType:true,
          byteSize:true, sha256:true, privateObjectKey:true, createdAt:true, project:{select:{name:true}}},
      });
      return await privateAttachment(actor, asset && {...asset, objectKey:asset.privateObjectKey,
        privateExpiresAt:await resultExpiry(ctx.db,id), projectName:asset.project?.name ?? null, byteSize:Number(asset.byteSize)}, async key => {
        const object = await get(key, {access:"private", useCache:false, abortSignal:request.signal});
        return object?.statusCode === 200 ? object : null;
      });
    }
    const service = createPrivateMedia(
      createPrismaMediaRepository(ctx.db),
      createVercelPrivateDriver(process.env.BLOB_READ_WRITE_TOKEN),
    );
    const url = await service.authorizeDownload(
      actor, id,
    );
    return new Response(null, {
      status: 302,
      headers: { Location: url, "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return downloadFailure(request, apiError(error));
  } finally {
    await ctx.db.$disconnect();
  }
}
