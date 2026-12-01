import { createHmac } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { authBaseUrl, isTrustedMutationOrigin } from "./auth-readiness";
import { requestBody } from "./request-auth";

export function intakeReply(status: string, code: number) {
  return Response.json({ status }, { status: code, headers: { "Cache-Control": "private, no-store" } });
}
export async function intakeBody(request: Request) {
  if (!isTrustedMutationOrigin(request.headers.get("origin"), authBaseUrl())) return intakeReply("forbidden", 403);
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return intakeReply("invalid", 415);
  try { return await requestBody(request); } catch { return intakeReply("invalid", 400); }
}

export class IntakeLimited extends Error {}
export async function intakeQuota(tx: Prisma.TransactionClient, request: Request, purpose: "contact" | "privacy" | "guest-upload" | "guest-delivery") {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) throw Error("Service unavailable");
  const now = Date.now(), hour = Math.floor(now / 3600000);
  const network = process.env.VERCEL === "1" ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "shared" : "local";
  const prefix = "vn:intake:" + purpose + ":" + hour + ":";
  const clientKey = prefix + createHmac("sha256", secret).update(prefix + network).digest("hex");
  // The shared auth limiter owns other key namespaces. Only expire a bounded
  // batch of old intake rows, leaving authentication and newsletter state alone.
  await tx.$executeRaw`DELETE FROM "RateLimit" WHERE "id" IN (
    SELECT "id" FROM "RateLimit" WHERE "key" LIKE 'vn:intake:%' AND "lastRequest" < ${BigInt(hour * 3600000)}
    ORDER BY "id" LIMIT 64 FOR UPDATE SKIP LOCKED)`;
  for (const [key, limit] of [[prefix + "global", purpose === "privacy" ? 6000 : 100], [clientKey, purpose === "privacy" ? 60 : 5]] as const) {
    const changed = await tx.$executeRaw`INSERT INTO "RateLimit" ("id","key","count","lastRequest")
      VALUES (${key},${key},1,${BigInt(now)}) ON CONFLICT ("key") DO UPDATE
      SET "count"="RateLimit"."count"+1,"lastRequest"=EXCLUDED."lastRequest" WHERE "RateLimit"."count"<${limit}`;
    if (!changed) throw new IntakeLimited();
  }
}
