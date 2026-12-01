import { get } from "@vercel/blob";
import { isReceiptId } from "@/lib/support";
import { auditedConstructionCopy } from "@/server/construction-copy";
import { adminContext } from "@/server/support-admin";
import { RenderError } from "@/server/mnml";
import {
  isProductionDatabase,
  productionStore,
} from "@/server/production-target";
import { apiError, requestBody } from "@/server/request-auth";

const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
};
const fail = (status: number) =>
  Response.json({ error: "Unavailable" }, { status, headers });
const ready = () =>
  process.env.APP_ENV === "production" &&
  process.env.VERCEL_ENV === "production" &&
  isProductionDatabase(process.env.DATABASE_URL) &&
  process.env.BLOB_STORE_ID === productionStore;
export async function GET(request: Request) {
  if (!ready()) return fail(503);
  const ctx = await adminContext(request);
  if (ctx.response) return ctx.response;
  try {
    const contactId = new URL(request.url).searchParams.get("contactId");
    if (!isReceiptId(contactId)) return fail(400);
    const jobs = await ctx.db.$queryRaw<
      { id: string }[]
    >`SELECT DISTINCT e."targetId" AS id FROM "SupportRequest" s JOIN "AuditEvent" e
      ON e.metadata->>'contactId'=s.id::text AND e.action='studio.construction.review.authorized' AND e."targetType"='renderJob'
      WHERE s.id=${contactId}::uuid AND s.topic='watermark' AND s."resolvedAt" IS NULL ORDER BY id`;
    return Response.json({ jobIds: jobs.map((job) => job.id) }, { headers });
  } catch (error) {
    return apiError(error);
  } finally {
    await ctx.db.$disconnect();
  }
}
export async function POST(request: Request) {
  if (!ready()) return fail(503);
  const ctx = await adminContext(request, true);
  if (ctx.response) return ctx.response;
  try {
    const { jobId, contactId } = await requestBody(request);
    if (
      typeof jobId !== "string" ||
      !/^[\w-]{1,100}$/.test(jobId) ||
      !isReceiptId(contactId)
    )
      return fail(400);
    const key = await ctx.db.$transaction((tx) =>
      auditedConstructionCopy(tx, ctx.userId, contactId, jobId),
    );
    const file = await get(key, { access: "private", useCache: false });
    if (!file || file.statusCode !== 200) return fail(404);
    return new Response(file.stream, {
      headers: {
        ...headers,
        "Content-Type": "image/webp",
        "Content-Disposition":
          'attachment; filename="Vastu-Nord-construction.webp"',
      },
    });
  } catch (error) {
    return error instanceof RenderError ? fail(error.status) : apiError(error);
  } finally {
    await ctx.db.$disconnect();
  }
}
