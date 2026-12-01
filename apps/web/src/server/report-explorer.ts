import {Prisma} from "@/generated/prisma/client";
import {pranaSupportPrefix} from "@/lib/support";
import type {ReportFilter,ReportResult,ReportRow} from "@/lib/report-explorer";

// The account, grants and data origin are verified by adminContext first.
// Only safe columns for the selected report enter the response or CSV.
export async function readReport(tx:Prisma.TransactionClient,f:ReportFilter,exporting=false):Promise<ReportResult>{
  const enquiries=Prisma.sql`SELECT id::text,name,email,CASE WHEN "resolvedAt" IS NULL THEN 'open' ELSE 'resolved' END AS status,
    locale,topic||' · '||message AS detail,"createdAt" AS at FROM "SupportRequest"`;
  const views={
    enquiries,prana:Prisma.sql`${enquiries} WHERE starts_with(message,${pranaSupportPrefix})`,
    newsletter:Prisma.sql`SELECT id::text,email AS name,email,CASE WHEN "unsubscribedAt" IS NOT NULL THEN 'withdrawn'
      WHEN "confirmedAt" IS NOT NULL THEN 'confirmed' ELSE 'pending' END AS status,locale,"consentVersion" AS detail,
      "requestedAt" AT TIME ZONE 'UTC' AS at FROM "NewsletterSubscriber"`,
    activity:Prisma.sql`SELECT j.id,j."toolId" AS name,'' AS email,j.state::text AS status,'' AS locale,
      CASE WHEN g."jobId" IS NULL THEN 'account' ELSE 'guest' END AS detail,j."updatedAt" AT TIME ZONE 'UTC' AS at
      FROM "RenderJob" j LEFT JOIN "GuestStudioAttempt" g ON g."jobId"=j.id`,
    transactions:Prisma.sql`SELECT c.id,a.provider AS name,'' AS email,c.state AS status,'' AS locale,
      CASE WHEN c.currency='NOK' THEN 'NOK '||to_char(c.amount::numeric/100,'FM9999999990.00') ELSE c.currency||' ('||c.amount::text||' minor units)' END
      ||' · '||to_char(c."periodStart" AT TIME ZONE 'Europe/Oslo','YYYY-MM-DD')||' – '||
      to_char(c."periodEnd" AT TIME ZONE 'Europe/Oslo','YYYY-MM-DD') AS detail,c."periodStart" AS at
      FROM "BillingCharge" c JOIN "BillingAgreement" a ON a.id=c."agreementId"`,
  };
  const limit=exporting?250:20;
  const direction=f.ascending?Prisma.sql`ASC`:Prisma.sql`DESC`;
  const [result]=await tx.$queryRaw<{total:number;filtered:number;weekly:number;rows:ReportRow[]}[]>`
    WITH records AS (${views[f.tab]}), filtered AS (
      SELECT * FROM records WHERE (${f.state}='' OR status=${f.state})
        AND (${f.search}='' OR strpos(lower(concat_ws(' ',id,name,email,detail)),lower(${f.search}))>0)
        AND (nullif(${f.from},'') IS NULL OR at>=(nullif(${f.from},'')::timestamp AT TIME ZONE 'Europe/Oslo'))
        AND (nullif(${f.to},'') IS NULL OR at<((nullif(${f.to},'')::date+1)::timestamp AT TIME ZONE 'Europe/Oslo'))
    ), slice AS (SELECT * FROM filtered ORDER BY at ${direction},id ${direction}
      LIMIT ${limit}::int OFFSET ${exporting?0:(f.page-1)*limit}::int)
    SELECT (SELECT count(*)::int FROM records) AS total,(SELECT count(*)::int FROM filtered) AS filtered,
      (SELECT count(*)::int FROM records WHERE at>=now()-interval '7 days') AS weekly,
      coalesce((SELECT json_agg(slice ORDER BY at ${direction},id ${direction}) FROM slice),'[]'::json) AS rows`;
  return {...result,page:exporting?1:f.page,pages:Math.max(1,Math.ceil(result.filtered/limit))};
}
