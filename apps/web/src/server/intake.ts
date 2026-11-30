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

export async function intakeQuota(tx: Prisma.TransactionClient, request: Request, purpose: "contact" | "privacy") {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) throw Error("Service unavailable");
  const now = Date.now(), hour = Math.floor(now / 3600000), expiry = new Date((hour + 1) * 3600000);
  const network = process.env.VERCEL === "1" ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "shared" : "local";
  const prefix = purpose + ":" + hour + ":";
  const clientKey = prefix + createHmac("sha256", secret).update(prefix + network).digest("hex");
  await tx.newsletterRateBucket.deleteMany({ where: { expiresAt: { lte: new Date(now) } } });
  for (const [key, limit] of [[clientKey, purpose === "contact" ? 5 : 60], [prefix + "global", purpose === "contact" ? 100 : 6000]] as const) {
    const changed = await tx.$executeRaw`INSERT INTO "NewsletterRateBucket" ("key","count","expiresAt")
      VALUES (${key},1,${expiry}) ON CONFLICT ("key") DO UPDATE SET "count"="NewsletterRateBucket"."count"+1
      WHERE "NewsletterRateBucket"."count"<${limit}`;
    if (!changed) return false;
  }
  return true;
}
