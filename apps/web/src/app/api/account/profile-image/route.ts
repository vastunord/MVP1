import { savePrivateImage } from "@/server/save-private-image";
import { apiError, requestContext } from "@/server/request-auth";
import { createVercelPrivateDriver } from "@/server/vercel-private-media";
import { readServerConfig } from "@/server/config";
import { discardProfileImage } from "@/server/profile-media";

export async function POST(request: Request) {
  return savePrivateImage(request, { purpose: "profile" });
}

export async function DELETE(request: Request) {
  const ctx = await requestContext(request, true);
  if ("response" in ctx) return ctx.response;
  try {
    if (!readServerConfig().uploadsEnabled) return new Response(null, {status: 503});
    const assetId = new URL(request.url).searchParams.get("id") ?? "";
    if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(assetId)) return new Response(null, {status: 400});
    const driver = createVercelPrivateDriver(process.env.BLOB_READ_WRITE_TOKEN);
    await discardProfileImage(ctx.db, ctx.userId, assetId, key => driver.remove(key));
    return new Response(null, {status: 204, headers: {"Cache-Control": "private, no-store"}});
  } catch (error) { return apiError(error); }
  finally { await ctx.db.$disconnect(); }
}
