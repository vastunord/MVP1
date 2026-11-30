import { apiError, requestBody, requestContext } from "@/server/request-auth";
import { ownedImages, setImageFavorites } from "@/server/image-library";

function privateResponse(response: Response) {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function GET(request: Request) {
  const ctx = await requestContext(request);
  if (ctx.response) return privateResponse(ctx.response);
  try {
    const result = await ownedImages(
      ctx.db,
      ctx.userId,
      new URL(request.url).searchParams,
    );
    return privateResponse(Response.json(result));
  } catch (error) {
    return privateResponse(apiError(error));
  } finally {
    await ctx.db.$disconnect();
  }
}

export async function PATCH(request: Request) {
  const ctx = await requestContext(request, true);
  if (ctx.response) return privateResponse(ctx.response);
  try {
    const result = await setImageFavorites(
      ctx.db,
      ctx.userId,
      await requestBody(request),
    );
    return privateResponse(Response.json(result));
  } catch (error) {
    return privateResponse(apiError(error));
  } finally {
    await ctx.db.$disconnect();
  }
}
