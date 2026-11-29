import type { Prisma } from "@/generated/prisma/client";
import { RenderError } from "./mnml.ts";

// The independent provider-spend reservation remains mandatory for every dispatch.
// This optional second reservation accounts for a subscriber's already-paid period.
export async function reserveSubscriptionUsage(
  tx: Prisma.TransactionClient,
  userId: string,
  jobId: string,
  model: unknown,
) {
  if (model !== "v4.5-fast")
    throw new RenderError(403, "Model unavailable for this allowance");
  const [owned] = await tx.$queryRaw<
    { id: string }[]
  >`SELECT j.id FROM "RenderJob" j JOIN "Workspace" w ON w.id=j."workspaceId"
    WHERE j.id=${jobId} AND w."personalOwnerId"=${userId}`;
  if (!owned) throw new RenderError(404, "Render unavailable");
  const [saved] = await tx.$queryRaw<
    { chargeId: string }[]
  >`SELECT "chargeId" FROM "PaidRenderReservation" WHERE "jobId"=${jobId}`;
  const [period] = await tx.$queryRaw<
    { id: string; includedUnits: number }[]
  >`SELECT c.id,c."includedUnits" FROM "BillingCharge" c
    JOIN "BillingAgreement" a ON a.id=c."agreementId" WHERE a."userId"=${userId} AND c.state='PAID'
    AND c."capturedAmount"=c.amount AND c."refundedAmount"=0 AND c."periodStart"<=now() AND c."periodEnd">now()
    AND (${saved?.chargeId ?? null}::text IS NULL OR c.id=${saved?.chargeId ?? null}::text)
    ORDER BY c."periodEnd" LIMIT 1 FOR UPDATE OF c`;
  if (!period) throw new RenderError(403, "Paid render allowance unavailable");
  if (saved) return;
  const [usage] = await tx.$queryRaw<
    { count: number }[]
  >`SELECT count(*)::int AS count FROM "PaidRenderReservation" p
    JOIN "RenderJob" j ON j.id=p."jobId" WHERE p."chargeId"=${period.id} AND j.state IN ('QUEUED','RUNNING','SUCCEEDED')`;
  if (usage.count >= period.includedUnits)
    throw new RenderError(409, "Render allowance exhausted");
  await tx.$executeRaw`INSERT INTO "PaidRenderReservation"("jobId","chargeId",model) VALUES(${jobId},${period.id},${model})`;
}
