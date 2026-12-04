import type { Prisma } from "../generated/prisma/client.ts";
import type { ReportDashboardData } from "../lib/report-dashboard.ts";
import { renderIncreasePolicy } from "../lib/support.ts";
import { pranaActivityPrefix } from "./prana-activity.ts";

export async function readReportDashboard(tx: Prisma.TransactionClient, since?:Date):Promise<ReportDashboardData> {
  const [dashboard]=await tx.$queryRaw<(Omit<ReportDashboardData,"newSubscribers"> & {seen:Date})[]>`
    WITH clock AS (
      SELECT statement_timestamp() AS stamp, (statement_timestamp() AT TIME ZONE 'Europe/Oslo')::date AS today
    ), limits AS (
      SELECT stamp,today,((today-6)::timestamp AT TIME ZONE 'Europe/Oslo') AS week_start,
        greatest(stamp-interval '1 day',least(coalesce(${since ?? null}::timestamptz,stamp),stamp)) AS seen FROM clock
    ), days AS (
      SELECT today-i AS day FROM limits,generate_series(0,6) AS i
    ), enquiries AS (
      SELECT ("createdAt" AT TIME ZONE 'Europe/Oslo')::date AS day,count(*)::int AS entries,
        count(*) FILTER (WHERE "createdAt">l.seen)::int AS new
      FROM "SupportRequest",limits l WHERE "createdAt">=l.week_start AND "createdAt"<=l.stamp
        AND "policyVersion" IS DISTINCT FROM ${renderIncreasePolicy} GROUP BY 1
    ), renders AS (
      SELECT ("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Europe/Oslo')::date AS day,count(*)::int AS entries,
        count(*) FILTER (WHERE "createdAt" AT TIME ZONE 'UTC'>l.seen)::int AS new,
        count(*) FILTER (WHERE state='SUCCEEDED')::int AS completed,
        count(*) FILTER (WHERE state IN ('FAILED','CANCELLED'))::int AS stopped
      FROM "RenderJob",limits l WHERE "createdAt">=(l.week_start AT TIME ZONE 'UTC')
        AND "createdAt"<=(l.stamp AT TIME ZONE 'UTC') GROUP BY 1
    )
    SELECT stamp AS "asOf",seen,
      (SELECT count(*)::int FROM "SupportRequest" WHERE "resolvedAt" IS NULL
        AND "policyVersion" IS DISTINCT FROM ${renderIncreasePolicy}) AS "openEnquiries",
      (SELECT count(*)::int FROM "SupportRequest" WHERE "createdAt">seen AND "createdAt"<=stamp
        AND "policyVersion"=${renderIncreasePolicy}) AS "newAllowanceRequests",
      (SELECT count(*)::int FROM "Verification" WHERE starts_with(id,${pranaActivityPrefix})
        AND "expiresAt">stamp) AS "pranaConversations",
      (SELECT count(*)::int FROM "RenderJob" WHERE state IN ('QUEUED','RUNNING')) AS "activeRenders",
      coalesce((SELECT sum(new)::int FROM enquiries),0) AS "newEnquiries",
      coalesce((SELECT sum(new)::int FROM renders),0) AS "newRenders",
      coalesce((SELECT sum(completed)::int FROM renders),0) AS "completedRenders",
      coalesce((SELECT sum(stopped)::int FROM renders),0) AS "stoppedRenders",
      (SELECT json_agg(json_build_object('day',d.day,'enquiries',coalesce(e.entries,0),'renders',coalesce(r.entries,0)) ORDER BY d.day)
        FROM days d LEFT JOIN enquiries e ON e.day=d.day LEFT JOIN renders r ON r.day=d.day) AS days
    FROM limits`;
  const {seen,asOf,...counts}=dashboard;
  const newSubscribers=since && process.env.NEWSLETTER_ENABLED==="true" ? await tx.newsletterSubscriber.count({
    where:{confirmedAt:{gt:seen,lte:new Date(asOf)},unsubscribedAt:null},
  }) : 0;
  return {...counts,asOf:new Date(asOf).toISOString(),newSubscribers};
}
