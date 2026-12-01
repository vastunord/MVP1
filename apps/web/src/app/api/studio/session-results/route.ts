import { verifiedExportBytes } from "@/server/export-bytes";
import { get } from "@vercel/blob";
import { type NextRequest } from "next/server";
import { authBaseUrl, isTrustedMutationOrigin } from "@/server/auth-readiness";
import { createDatabase } from "@/server/db";
import {
  guestCookie,
  guestSession,
  tokenHash,
  validDeliveryEmail,
  validGuestToken,
} from "@/server/guest-studio";
import { intakeQuota, IntakeLimited } from "@/server/intake";
import { notificationInbox } from "@/server/mail-identity";
import { RenderError } from "@/server/mnml";
import {
  isProductionDatabase,
  productionStore,
} from "@/server/production-target";
import { apiError, requestBody, requestContext } from "@/server/request-auth";
import { sendTransactionalEmail } from "@/server/resend-delivery";
import {
  readSessionResult,
  reserveSessionResults,
} from "@/server/session-results";
import type { PrismaClient } from "@/generated/prisma/client";

const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
};
const reply = (data: unknown, status = 200) =>
  Response.json(data, { status, headers });
export async function POST(request: NextRequest) {
  const origin = authBaseUrl();
  if (
    process.env.VERCEL_ENV !== "production" ||
    process.env.APP_ENV !== "production" ||
    !isProductionDatabase(process.env.DATABASE_URL) ||
    process.env.BLOB_STORE_ID !== productionStore
  )
    return reply({ error: "Unavailable" }, 503);
  if (!isTrustedMutationOrigin(request.headers.get("origin"), origin))
    return reply({ error: "Invalid origin" }, 403);
  let db: PrismaClient | undefined;
  try {
    const input = await requestBody(request);
    if (input.action === "list" || input.action === "download") {
      db = createDatabase();
      if (input.action === "download" && typeof input.index !== "number")
        return reply({ error: "Invalid selection" }, 400);
      const result = await readSessionResult(
        db,
        input.token,
        input.action === "download" ? input.index : undefined,
      );
      if ("items" in result) return reply({ items: result.items });
      const blob = await get(result.key, {
        access: "private",
        useCache: false,
      });
      if (!blob || blob.statusCode !== 200)
        return reply({ error: "Unavailable" }, 404);
      if (blob.blob.contentType !== "image/webp" || blob.blob.size !== result.byteSize) {
        await blob.stream.cancel();
        return reply({ error: "Unavailable" },404);
      }
      const body = result.sha256 ? await verifiedExportBytes(blob.stream,result.byteSize,result.sha256) : blob.stream;
      return new Response(body, {
        headers: {
          ...headers,
          "Content-Type": "image/webp",
          "Content-Length": String(result.byteSize),
          "Content-Disposition":
            'attachment; filename="Vastu-Nord-Studio.webp"',
        },
      });
    }
    if (
      input.action !== "send" ||
      input.consent !== true ||
      typeof input.id !== "string" ||
      !/^[\w-]{1,100}$/.test(input.id)
    )
      return reply({ error: "Invalid selection" }, 400);
    const secret = process.env.BETTER_AUTH_SECRET;
    if (!secret || secret.length < 32)
      return reply({ error: "Unavailable" }, 503);
    let scope: {
        workspaceId: string;
        userId: string | null;
        sessionHash: string;
      },
      email: string;
    if (input.guest === true) {
      const token = request.cookies.get(guestCookie)?.value;
      if (!validGuestToken(token))
        return reply({ error: "Guest session required" }, 401);
      if (
        typeof input.email !== "string" ||
        !validDeliveryEmail(input.email.trim())
      )
        return reply({ error: "Invalid email" }, 400);
      db = createDatabase();
      const sessionHash = tokenHash(token),
        session = await guestSession(db, sessionHash);
      if (!session) return reply({ error: "Guest session expired" }, 401);
      scope = { userId: null, workspaceId: session.workspaceId, sessionHash };
      email = input.email.trim().toLowerCase();
    } else {
      const ctx = await requestContext(request, true);
      if ("response" in ctx) return ctx.response;
      db = ctx.db;
      if (!ctx.sessionScope)
        return reply({ error: "Verified session required" }, 401);
      const user = await db.user.findFirst({
        where: {
          id: ctx.userId,
          emailVerified: true,
          deletionRequestedAt: null,
        },
        select: { email: true },
      });
      if (!user) return reply({ error: "Verified address required" }, 403);
      scope = {
        userId: ctx.userId,
        workspaceId: (await ctx.projects.getWorkspace(ctx.userId)).id,
        sessionHash: ctx.sessionScope,
      };
      email = user.email;
    }
    const copy = input.supportCopy === true,
      cc = copy ? notificationInbox(process.env) : null;
    if (copy && !cc) return reply({ error: "Support copy unavailable" }, 503);
    const id = input.id;
    const reservation = await db.$transaction(async (tx) => {
      await intakeQuota(tx, request, "guest-delivery");
      return reserveSessionResults(
        tx,
        scope,
        id,
        email,
        copy,
        secret,
        input.language === "en" ? "en" : "nb",
      );
    });
    if (!reservation.sent) {
      const en = reservation.language === "en";
      const link = origin + "/guest-result#" + reservation.token;
      await sendTransactionalEmail(
        email,
        en ? "Your Studio session images" : "Bildene fra Studio-økten din",
        (en
          ? "Download the watermarked images selected from your Studio session. Anyone with the link can download them for 24 hours."
          : "Last ned de vannmerkede bildene fra Studio-økten din. Alle med lenken kan laste ned bildene i 24 timer.") +
          "\n\n" +
          link,
        reservation.key,
        cc || undefined,
      );
      await db.$transaction(async (tx) => {
        await tx.auditEvent.createMany({
          data: [
            {
              id: reservation.key + "-sent",
              action: "studio.session.delivery.sent",
              actorId: scope.userId,
              workspaceId: scope.workspaceId,
              targetId: id,
              targetType: "renderJob",
            },
          ],
          skipDuplicates: true,
        });
        if (!scope.userId)
          await tx.$executeRaw`UPDATE "GuestStudioAttempt" SET "deliveredAt"=coalesce("deliveredAt",now()) WHERE "jobId"=${id} AND "sessionHash"=${scope.sessionHash}`;
      });
    }
    return reply({ sent: true });
  } catch (error) {
    if (error instanceof RenderError)
      return reply({ error: error.message }, error.status);
    if (error instanceof IntakeLimited)
      return reply({ error: "Try again later" }, 429);
    return apiError(error);
  } finally {
    await db?.$disconnect();
  }
}
