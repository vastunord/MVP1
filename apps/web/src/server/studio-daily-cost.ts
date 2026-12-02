import type { Prisma } from "@/generated/prisma/client";
import { RenderError } from "./mnml.ts";

export const studioDailyCapMicrousd = 10_000_000;

// Read one consistent statement snapshot for the protected dashboard and the cost guard.
export async function readStudioExposure(tx: Prisma.TransactionClient, dispatchJob?: string) {
  const [budget] = await tx.$queryRaw<{exposure:bigint;settled:bigint;held:bigint;earlier:bigint;overrun:boolean;sameDay:boolean}[]>`
    WITH day AS (SELECT ((clock_timestamp() AT TIME ZONE 'Europe/Oslo')::date::timestamp
      AT TIME ZONE 'Europe/Oslo') AT TIME ZONE 'UTC' AS start),
    holds AS (
      SELECT t.id,t.state,t."reservedMicrousd" AS reserved,t."settledMicrousd" AS settled,
        t."createdAt" AS created FROM "TestRenderAttempt" t
      UNION ALL
      SELECT r."jobId",r.state,r."reservedMicrousd",r."settledMicrousd",j."createdAt"
      FROM "RetailSupplierAttempt" r JOIN "RenderJob" j ON j.id=r."jobId"
    ), liability AS (
      SELECT h.*,j."chargedUsd"*1000000 AS gross,
        greatest(h.created,j."updatedAt") AS latest FROM holds h LEFT JOIN "RenderJob" j ON j.id=h.id
    ), amounts AS (
      SELECT liability.*,day.start,
        (state IN ('RESERVED','UNCERTAIN') OR settled IS NULL) AS open,
        CASE WHEN state IN ('RESERVED','UNCERTAIN') OR settled IS NULL THEN greatest(reserved,coalesce(gross,0))
          WHEN latest >= day.start THEN greatest(settled,coalesce(gross,0)) ELSE 0 END AS amount
      FROM liability CROSS JOIN day
    )
    SELECT coalesce(sum(amount),0)::bigint AS exposure,
      coalesce(sum(amount) FILTER (WHERE NOT open),0)::bigint AS settled,
      coalesce(sum(amount) FILTER (WHERE open),0)::bigint AS held,
      coalesce(sum(amount) FILTER (WHERE open AND created < start),0)::bigint AS earlier,
      coalesce(bool_or(gross>reserved),false) AS overrun,
      (${dispatchJob ?? null}::text IS NULL OR EXISTS(
        SELECT FROM holds,day WHERE holds.id=${dispatchJob ?? null} AND holds.created>=day.start)) AS "sameDay"
    FROM amounts`;
  return budget;
}

export async function lockStudioExposure(tx: Pick<Prisma.TransactionClient,"$queryRaw">) {
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(481720241::bigint)`;
}

export async function checkStudioExposure(tx: Prisma.TransactionClient, dispatchJob?: string) {
  await lockStudioExposure(tx);
  const budget = await readStudioExposure(tx,dispatchJob);
  if (budget.overrun) throw new RenderError(503,"Provider price exceeded the reserved maximum");
  if (budget.exposure > BigInt(studioDailyCapMicrousd)) throw new RenderError(429,"Daily rendering capacity reached");
  if (!budget.sameDay) throw new RenderError(409,"Rendering reservation requires a new Oslo-day review");
}
