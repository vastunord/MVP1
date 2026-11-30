import { apiError, requestBody, requestContext } from "@/server/request-auth";
import { identityFields } from "@/server/personal-account";
import { accountChanges } from "@/lib/account-preferences";
import { commitProfileImages, lockProfile } from "@/server/profile-media";

export async function GET(request: Request) {
  const ctx = await requestContext(request);
  if ("response" in ctx) return ctx.response;
  try {
    const row = await ctx.db.user.findUnique({
      where: { id: ctx.userId },
      select: identityFields,
    });
    return Response.json(row, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return apiError(error);
  } finally {
    await ctx.db.$disconnect();
  }
}

export async function PATCH(request: Request) {
  const ctx = await requestContext(request, true);
  if ("response" in ctx) return ctx.response;
  try {
    const data = accountChanges(await requestBody(request));
    if (!data)
      return Response.json(
        { error: "Invalid account preferences" },
        { status: 400 },
      );
    const ids = [
      ...new Set(
        [data.profilePhotoId, data.profileCoverId].filter((id): id is string =>
          Boolean(id),
        ),
      ),
    ];
    const row = await ctx.db.$transaction(async (tx) => {
      if (ids.length) await lockProfile(tx, ctx.userId);
      if (
        ids.length &&
        (await tx.asset.count({
          where: {
            id: { in: ids },
            ownerId: ctx.userId,
            workspace: { personalOwnerId: ctx.userId },
            state: "VALIDATED",
            mimeType: { in: ["image/jpeg", "image/png", "image/webp"] },
          },
        })) !== ids.length
      )
        return null;
      if (ids.length) await commitProfileImages(tx, ctx.userId, ids);
      return tx.user.update({
        where: { id: ctx.userId, deletionRequestedAt: null },
        data,
        select: identityFields,
      });
    });
    if (!row)
      return Response.json(
        { error: "Private image unavailable" },
        { status: 404 },
      );
    const response = Response.json(row, {
      headers: { "Cache-Control": "private, no-store" },
    });
    for (const [name, value] of [
      ["vn-locale", data.preferredLocale],
      ["vn-theme", data.preferredTheme],
    ]) {
      if (value)
        response.headers.append(
          "Set-Cookie",
          name +
            "=" +
            value +
            "; Path=/; Max-Age=31536000; SameSite=Lax" +
            (new URL(request.url).protocol === "https:" ? "; Secure" : ""),
        );
    }
    return response;
  } catch (error) {
    return apiError(error);
  } finally {
    await ctx.db.$disconnect();
  }
}
