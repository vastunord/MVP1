import {Prisma} from "@/generated/prisma/client";
import {pranaActivityPrefix} from "./prana-activity";
import {customerReference,guestIdentity,validDeliveryEmail,renderIncreaseGranted} from "./guest-studio";
import {pranaSupportDisplayPrefix,pranaSupportPrefix,renderIncreasePolicy} from "@/lib/support";
import type {ReportFilter,ReportResult,ReportRow} from "@/lib/report-explorer";
import {readRenderReport} from "./render-report";

// The account, grants and data origin are verified by adminContext first.
export async function readReport(tx:Prisma.TransactionClient,f:ReportFilter,exporting=false):Promise<ReportResult>{
  if(f.tab==="activity")return readRenderReport(tx,f,exporting);
  const enquiries=Prisma.sql`SELECT id::text,name,email,CASE WHEN "resolvedAt" IS NULL THEN 'open' ELSE 'resolved' END AS status,
    locale,topic||' · '||CASE WHEN starts_with(message,${pranaSupportPrefix})
      THEN ${pranaSupportDisplayPrefix}||substr(message,${pranaSupportPrefix.length+1}::int)
      ELSE message END AS detail,"createdAt" AS at FROM "SupportRequest"`;
  const views={
    enquiries:Prisma.sql`${enquiries} WHERE "policyVersion" IS DISTINCT FROM ${renderIncreasePolicy}`,
    allowance:Prisma.sql`SELECT s.id::text,s.name,s.email,CASE WHEN g.id IS NOT NULL THEN 'approved'
      WHEN s."resolvedAt" IS NULL THEN 'open' ELSE 'resolved' END AS status,s.locale,s.message AS detail,
      s."createdAt" AS at FROM "SupportRequest" s LEFT JOIN "AuditEvent" g ON g.id='studio-allowance:'||s.id::text
      AND g.action=${renderIncreaseGranted} WHERE s."policyVersion"=${renderIncreasePolicy}`,
    prana:Prisma.sql`SELECT shared.*,NULL::int AS turns FROM (${enquiries} WHERE starts_with(message,${pranaSupportPrefix})) shared
      UNION ALL SELECT substr(id,${pranaActivityPrefix.length+1}::int,24), 'Prāṇa', '', 'recorded',
      identifier, '', "updatedAt" AT TIME ZONE 'UTC',value::int
      FROM "Verification" WHERE starts_with(id,${pranaActivityPrefix}) AND "expiresAt">now()`,
    newsletter:Prisma.sql`SELECT id::text,email AS name,email,CASE WHEN "unsubscribedAt" IS NOT NULL THEN 'withdrawn'
      WHEN "confirmedAt" IS NOT NULL THEN 'confirmed' ELSE 'pending' END AS status,locale,"consentVersion" AS detail,
      "requestedAt" AT TIME ZONE 'UTC' AS at FROM "NewsletterSubscriber"`,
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
  const secret=process.env.BETTER_AUTH_SECRET ?? "";
  if (secret.length>=32) for (const row of result.rows) {
    if (row.email && validDeliveryEmail(row.email)) row.customerId=customerReference(guestIdentity("email",row.email,secret));
  }
  return {...result,kind:"general",page:exporting?1:f.page,pages:Math.max(1,Math.ceil(result.filtered/limit))};
}
