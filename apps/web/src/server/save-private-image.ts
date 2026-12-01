import { apiError, requestContext } from "@/server/request-auth";
import {
  createPrivateMedia,
} from "@/server/media";
import { createPrismaMediaRepository } from "@/server/prisma-media-repository";
import { createVercelPrivateDriver } from "@/server/vercel-private-media";
import { readServerConfig } from "@/server/config";
import { readStudioPhoto } from "./studio-photo";
export async function savePrivateImage(request: Request, target: { projectId: string } | { purpose: "profile" }) {
  const ctx = await requestContext(request, true);
  if ("response" in ctx) return ctx.response;
  try {
    if (!readServerConfig().uploadsEnabled)
      return Response.json(
        { error: "Private media is unavailable" },
        { status: 503 },
      );
    if ("projectId" in target) await ctx.projects.get(ctx.userId, target.projectId);
    const photo = await readStudioPhoto(request);
    if (photo instanceof Response) return photo;
    const {bytes,contentType,size} = photo;
    const media = createPrivateMedia(
      createPrismaMediaRepository(ctx.db),
      createVercelPrivateDriver(process.env.BLOB_READ_WRITE_TOKEN),
    );
    const profile = "purpose" in target;
    const space = profile ? await ctx.projects.createWorkspace(ctx.userId, "Studio") : await ctx.projects.getWorkspace(ctx.userId);
    const result = await media.upload(
      { userId: ctx.userId, workspaceId: space.id },
      { ...(profile ? { projectId: null, purpose: "profile" as const } : target), contentType, byteSize: size, filename: "image" },
      bytes,
    );
    return Response.json(result, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return apiError(error);
  } finally {
    await ctx.db.$disconnect();
  }
}
