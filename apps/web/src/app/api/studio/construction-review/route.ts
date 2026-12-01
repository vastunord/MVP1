import { type NextRequest } from "next/server";
import { isReceiptId } from "@/lib/support";
import { authBaseUrl, isTrustedMutationOrigin } from "@/server/auth-readiness";
import { authorizeConstructionReview } from "@/server/construction-copy";
import { createDatabase } from "@/server/db";
import {
  guestCookie,
  guestSession,
  tokenHash,
  validGuestToken,
} from "@/server/guest-studio";
import { RenderError } from "@/server/mnml";
import {
  isProductionDatabase,
  productionStore,
} from "@/server/production-target";
import { apiError, requestBody, requestContext } from "@/server/request-auth";

const reply = (status: number) =>
  Response.json(
    { authorized: status === 200 },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
export async function POST(request: NextRequest) {
  if (
    process.env.APP_ENV !== "production" ||
    process.env.VERCEL_ENV !== "production" ||
    !isProductionDatabase(process.env.DATABASE_URL) ||
    process.env.BLOB_STORE_ID !== productionStore
  )
    return reply(503);
  if (!isTrustedMutationOrigin(request.headers.get("origin"), authBaseUrl()))
    return reply(403);
  try {
    const { action, consent, jobId, contactId } = await requestBody(request);
    if (
      action !== "authorize" ||
      consent !== true ||
      typeof jobId !== "string" ||
      !/^[\w-]{1,100}$/.test(jobId) ||
      !isReceiptId(contactId)
    )
      return reply(400);
    const cookie = request.cookies.get(guestCookie)?.value;
    if (validGuestToken(cookie)) {
      const db = createDatabase();
      try {
        const guest = await guestSession(db, tokenHash(cookie));
        if (
          guest &&
          (await db.renderJob.count({ where: { ...guest, id: jobId } }))
        ) {
          await db.$transaction((tx) =>
            authorizeConstructionReview(
              tx,
              { workspaceId: guest.workspaceId, userId: null },
              contactId,
              jobId,
            ),
          );
          return reply(200);
        }
      } finally {
        await db.$disconnect();
      }
    }
    const ctx = await requestContext(request, true);
    if (ctx.response) return ctx.response;
    try {
      const workspace = await ctx.projects.getWorkspace(ctx.userId);
      await ctx.db.$transaction((tx) =>
        authorizeConstructionReview(
          tx,
          { workspaceId: workspace.id, userId: ctx.userId },
          contactId,
          jobId,
        ),
      );
      return reply(200);
    } finally {
      await ctx.db.$disconnect();
    }
  } catch (error) {
    return error instanceof RenderError ? reply(error.status) : apiError(error);
  }
}
