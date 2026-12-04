import {Prisma} from "../generated/prisma/client.ts";
import type {ReportFilter,ReportResult,RenderReportRow} from "@/lib/report-explorer";
import {renderContactPrefix,resultDeliveryPrefix} from "./studio-auto-delivery.ts";
import {customerReference,guestIdentity,validDeliveryEmail} from "./guest-studio.ts";
import {renderBriefPrefix} from "./studio-render-consent.ts";

const batchAnchor=Prisma.sql`j."submissionSettings"->>'batch'`;
const status=Prisma.sql`CASE WHEN j.state='QUEUED' AND supply.state='UNCERTAIN' THEN 'UNCERTAIN' ELSE j.state::text END`;
const mailStatus=Prisma.sql`coalesce(mail.data->>'status',CASE WHEN guest."deliveredAt" IS NOT NULL THEN 'accepted' END)`;
const publicationState=Prisma.sql`CASE publication.metadata->>'decision'
  WHEN 'withdraw-publication' THEN 'withdrawn'
  ELSE CASE WHEN gallery.state='PUBLISHED' THEN 'published' WHEN gallery.state='WITHDRAWN' THEN 'withdrawn'
    WHEN publication.metadata->>'decision'='request-publication' THEN 'requested' END END`;
const expiry=Prisma.sql`ready."occurredAt"+interval '30 days'`;
const utcNow=Prisma.sql`now() AT TIME ZONE 'UTC'`;

const contactJoins=Prisma.sql`LEFT JOIN "Workspace" w ON w.id=j."workspaceId"
LEFT JOIN "User" u ON u.id=w."personalOwnerId" AND u."emailVerified" AND u."deletionRequestedAt" IS NULL
LEFT JOIN "Verification" contact ON contact.id=${renderContactPrefix}||(${batchAnchor})
  AND contact."expiresAt">(${utcNow})`;
const supplierJoin=Prisma.sql`LEFT JOIN "RetailSupplierAttempt" supply ON supply."jobId"=j.id`;
const mailJoins=Prisma.sql`LEFT JOIN "GuestStudioAttempt" guest ON guest."jobId"=j.id
LEFT JOIN LATERAL (
  SELECT value::jsonb AS data FROM "Verification" m WHERE m.id=${resultDeliveryPrefix}||(${batchAnchor})
    AND m."expiresAt">(${utcNow}) AND m.value::jsonb->'outputIds' ? j.id
) mail ON TRUE`;
const assetJoin=Prisma.sql`LEFT JOIN "Asset" a ON a.id=j."outputAssetId" AND a."workspaceId"=j."workspaceId" AND a."projectId"=j."projectId"`;
const retentionJoin=Prisma.sql`LEFT JOIN "AuditEvent" ready ON ready.id='studio-private-ready:'||a.id AND ready."workspaceId"=a."workspaceId"
  AND ready.action='studio.result.private-ready'`;
const fileJoins=Prisma.sql`LEFT JOIN "AssetVersion" master ON master."assetId"=a.id AND master.version=1 AND master."workspaceId"=a."workspaceId"
  AND master."privateObjectKey" IN ('private/render-masters/'||a."workspaceId"||'/'||a.id||'.webp','private/'||a."workspaceId"||'/'||a.id||'-master.webp')
LEFT JOIN LATERAL (
  SELECT v.id,v.version FROM "AssetVersion" v WHERE v."assetId"=a.id AND v."workspaceId"=a."workspaceId"
    AND ((v.version=2 AND v."privateObjectKey"=a."privateObjectKey") OR
      (v.version=3 AND v.sha256 IS NOT NULL AND v."privateObjectKey"='private/'||a."workspaceId"||'/'||a.id||'-marked-v3.webp'))
  ORDER BY v.version DESC LIMIT 1
) marked ON TRUE`;
const publicationJoins=Prisma.sql`LEFT JOIN LATERAL (
  SELECT item.state FROM "GalleryItem" item JOIN "AssetVersion" gv ON gv.id=item."assetVersionId"
  WHERE gv."assetId"=a.id AND gv."workspaceId"=a."workspaceId" AND item."workspaceId"=a."workspaceId"
  ORDER BY item."publishedAt" DESC NULLS LAST,item.id DESC LIMIT 1
) gallery ON TRUE
LEFT JOIN LATERAL (
  SELECT e.metadata FROM "AuditEvent" e WHERE e."workspaceId"=a."workspaceId" AND e."targetId"=a.id
    AND e.action='studio.guest.rights' AND e.metadata->>'decision' IN ('request-publication','withdraw-publication')
  ORDER BY e."occurredAt" DESC,e.id DESC LIMIT 1
) publication ON TRUE`;

const maskedNetwork = /^(?:[0-9]{1,3}\.){3}0\/24$|^[a-f0-9:]+…$/i;

function searchFilter(search:string) {
  if(!search) return Prisma.empty;
  if(/^vn-[a-f0-9]{24}$/i.test(search)) {
    const prefix=search.slice(3).toLowerCase();
    return Prisma.sql`AND (EXISTS (SELECT FROM "GuestStudioAttempt" lookup
      WHERE lookup."jobId"=j.id AND starts_with(lookup."emailHash",${prefix})) OR EXISTS (
      SELECT FROM "AuditEvent" member WHERE member."targetId"=j.id AND member."workspaceId"=j."workspaceId"
      AND member.action='render.free.reserved' AND starts_with(member.metadata->>'mailboxHash',${prefix})))`;
  }
  if(maskedNetwork.test(search)) return Prisma.sql`AND lower(contact.value::jsonb->>'network')=${search.toLowerCase()}`;
  if(search.includes("@"))return Prisma.sql`AND lower(coalesce(contact.value::jsonb->>'email',u.email))=${search.toLowerCase()}`;
  const id=/^[a-f0-9-]{36}$/i.test(search)?search.toLowerCase():search;
  return Prisma.sql`AND j.id=${id}`;
}
function fileStatus(v:"master"|"marked") {
  const exists= v==="master"?Prisma.sql`page."masterVersionId" IS NOT NULL OR masterReady.id IS NOT NULL`:Prisma.sql`page."exportVersionId" IS NOT NULL`;
  return Prisma.sql`CASE WHEN page."assetState"='DELETED' OR purged.id IS NOT NULL THEN 'removed'
    WHEN page."assetState"='QUARANTINED' THEN 'restricted'
    WHEN page."expiresAt"<=(${utcNow}) THEN 'expired' WHEN ${exists} THEN 'ready'
    WHEN retry.metadata IS NOT NULL THEN 'retry pending' WHEN page.status IN ('QUEUED','RUNNING') THEN 'pending'
    ELSE 'unavailable' END`;
}

export async function readRenderReport(
  tx:Prisma.TransactionClient, filter:ReportFilter, exporting:boolean,
):Promise<Extract<ReportResult,{kind:"renders"}>> {
  const f=filter;
  const limit=exporting?250:20, offset=exporting?0:(f.page-1)*limit;
  const direction=f.ascending?Prisma.sql`ASC`:Prisma.sql`DESC`;
  // Exact Render ID lookup uses the job primary key. Load detail joins only
  // after pagination, with filter-specific joins for the filtered count.
  const [result]=await tx.$queryRaw<{total:number;filtered:number;weekly:number;rows:RenderReportRow[]}[]>`
    WITH filtered AS (
      SELECT j.id,j."createdAt" FROM "RenderJob" j
      ${f.search.includes("@")||maskedNetwork.test(f.search)?contactJoins:Prisma.empty}
      ${f.state?supplierJoin:Prisma.empty}
      ${f.delivery?mailJoins:Prisma.empty}
      ${f.files||f.expiry||f.publication?assetJoin:Prisma.empty}
      ${f.expiry?retentionJoin:Prisma.empty}
      ${f.files?fileJoins:Prisma.empty}
      ${f.publication?publicationJoins:Prisma.empty}
      WHERE TRUE
        ${searchFilter(f.search)}
        ${f.state?Prisma.sql`AND ${status}=${f.state}`:Prisma.empty}
        ${f.from?Prisma.sql`AND j."createdAt">=((${f.from}::timestamp AT TIME ZONE 'Europe/Oslo') AT TIME ZONE 'UTC')`:Prisma.empty}
        ${f.to?Prisma.sql`AND j."createdAt"<(((${f.to}::date+1)::timestamp AT TIME ZONE 'Europe/Oslo') AT TIME ZONE 'UTC')`:Prisma.empty}
        ${f.batch?Prisma.sql`AND (${batchAnchor}=${f.batch} OR EXISTS (
          SELECT FROM "AuditEvent" match WHERE match.id='studio-batch:'||${f.batch}
            AND match.action='studio.render.batch.admitted' AND match."workspaceId"=j."workspaceId"
            AND match.metadata->>'digest'=j."submissionSettings"->>'manifestDigest' AND match.metadata->'children' ? j.id))`:Prisma.empty}
        ${f.parent?Prisma.sql`AND j."submissionSettings"->>'parentRenderId'=${f.parent}`:Prisma.empty}
        ${f.delivery?Prisma.sql`AND ((${f.delivery}='failed' AND (${mailStatus} IN ('retry','failed')
              OR mail.data->>'providerStatus' IN ('bounced','failed','complained','suppressed')))
          OR (${f.delivery}='accepted' AND ${mailStatus}='accepted')
          OR (${f.delivery}='pending' AND (${mailStatus}='sending' OR (${mailStatus} IS NULL AND guest."jobId" IS NOT NULL AND j.state='SUCCEEDED'))))`:Prisma.empty}
        ${f.files?Prisma.sql`AND j.state='SUCCEEDED' AND a.state IS DISTINCT FROM 'DELETED'
          AND ((${f.files}='missing-master' AND master.id IS NULL) OR (${f.files}='missing-export' AND marked.id IS NULL))`:Prisma.empty}
        ${f.expiry?Prisma.sql`AND ((${f.expiry}='available' AND a.state='VALIDATED' AND ${expiry}>(${utcNow}))
          OR (${f.expiry}='expired' AND ${expiry}<= (${utcNow})))`:Prisma.empty}
        ${f.publication?Prisma.sql`AND (${publicationState}=${f.publication}
          OR (${f.publication}='restricted' AND a.state='QUARANTINED'))`:Prisma.empty}
    ), selected AS (
      SELECT id FROM filtered ORDER BY "createdAt" ${direction},id ${direction} LIMIT ${limit}::int OFFSET ${offset}::int
    ), page AS (
      SELECT j.id,j."createdAt",j."workspaceId",${status} AS status,${batchAnchor} AS "batchAnchor",
        nullif(coalesce(contact.value::jsonb->>'email',u.email),'') AS email,contact.value::jsonb AS context,
        supply."budgetId",supply.state AS "supplierState",supply."reservedMicrousd",supply."settledMicrousd",
        a.id AS "assetId",a.state::text AS "assetState",a.width,a.height,a."retentionUntil",
        ${expiry} AS "expiresAt",master.id AS "masterVersionId",marked.id AS "exportVersionId",marked.version AS "exportVersion",
        ${mailStatus} AS "deliveryStatus",mail.data AS delivery,guest."deliveredAt",
        ${publicationState} AS publication
      FROM selected JOIN "RenderJob" j ON j.id=selected.id
      ${contactJoins} ${supplierJoin} ${mailJoins} ${assetJoin} ${retentionJoin} ${fileJoins} ${publicationJoins}
    ), details AS (
      SELECT j.id AS "renderId",page.status,page."createdAt" AT TIME ZONE 'UTC' AS "createdAt",
        page."batchAnchor",page.email,manifest.data->>'requestId' AS "requestId",
        coalesce(j."submissionSettings"->>'parentRenderId',manifest.data#>>'{source,0,parentRenderId}') AS "parentRenderId",
        coalesce(j."submissionSettings"->>'parentAssetId',manifest.data#>>'{lineage,parentAssetId}') AS "parentAssetId",
        coalesce(j."submissionSettings"->>'parentVersion',manifest.data#>>'{lineage,parentVersion}') AS "parentVersionId",
        coalesce(j."submissionSettings"->>'parentHash',manifest.data#>>'{lineage,parentHash}') AS "parentSha256",
        coalesce(manifest.data->>'mode',CASE WHEN manifest.data->>'supplierScope'='mnml-api-terms-20261023-private-synthetic-evaluation' THEN 'controlled'
          WHEN manifest.data->>'supplierScope' LIKE 'reviewed-%' THEN 'public' END) AS scope,
        sent."occurredAt" AT TIME ZONE 'UTC' AS "dispatchedAt",
        prepared."occurredAt" AT TIME ZONE 'UTC' AS "providerCompletedAt",
        exported."occurredAt" AT TIME ZONE 'UTC' AS "exportReadyAt",
        coalesce(page."expiresAt",prepared."occurredAt"+interval '30 days') AT TIME ZONE 'UTC' AS "expiresAt",
        extract(epoch FROM (firstExport."occurredAt"-j."createdAt"))::int AS "durationSeconds",
        CASE WHEN page."supplierState"='UNCERTAIN' OR test.state='UNCERTAIN' THEN 'supplier outcome uncertain'
          WHEN page.status IN ('FAILED','CANCELLED') THEN lower(page.status)
          WHEN retry.metadata IS NOT NULL AND page."exportVersionId" IS NULL THEN retry.metadata->>'stage' END AS failure,
        CASE WHEN jsonb_typeof(manifest.data->'source')='array' OR j."sourceAssetId" IS NOT NULL OR jsonb_typeof(j."submissionSettings"->'referenceIds')='array'
          THEN json_array_length(sources.data) END AS "sourceCount",
        CASE WHEN access."canInspectBrief" THEN CASE WHEN manifest.data->>'briefRecord'='v1' THEN brief.value::jsonb->>'prompt'
          ELSE coalesce(manifest.data->>'prompt',j."submissionSettings"#>>'{requested,prompt}') END END AS "originalPrompt",
        CASE WHEN access."canInspectBrief" THEN CASE WHEN manifest.data->>'briefRecord'='v1' THEN brief.value::jsonb->>'refinedPrompt'
          ELSE manifest.data->>'refinedPrompt' END END AS "refinedPrompt",
        CASE WHEN access."canInspectBrief" THEN CASE WHEN manifest.data->>'briefRecord'='v1' THEN brief.value::jsonb->>'effectivePrompt'
          ELSE j."submissionSettings"#>>'{resolved,fields,prompt}' END END AS "effectivePrompt",
        manifest.data->>'promptVersion' AS "promptVersion",j."toolId" AS tool,
        CASE coalesce(manifest.data->>'model',j."submissionSettings"#>>'{requested,engine}') WHEN 'fast' THEN 'Prajñā Lite'
          ELSE coalesce(manifest.data->>'model',j."submissionSettings"#>>'{requested,engine}') END AS model,
        j."submissionSettings"->>'providerModelId' AS "providerModel",j."submissionSettings"->>'provider' AS provider,
        j."submissionSettings"->>'operation' AS operation,
        coalesce(manifest.data->>'ratio',j."submissionSettings"#>>'{resolved,fields,aspect_ratio}') AS ratio,
        coalesce(j."submissionSettings"#>>'{requested,values,resolution}',CASE WHEN manifest.data IS NOT NULL THEN 'Native resolution' END) AS resolution,
        manifest.ordinal::int AS "outputIndex",
        j."providerJobId",CASE WHEN manifest.data IS NOT NULL THEN 1
          WHEN jsonb_typeof(j."submissionSettings"#>'{resolved,fields,count}')='number' THEN (j."submissionSettings"#>>'{resolved,fields,count}')::int END AS units,
        CASE WHEN page."supplierState" IS NOT NULL OR test.id IS NOT NULL THEN j.id END AS "reservationReference",
        coalesce(page."supplierState",test.state) AS "reservationState",
        coalesce(page."reservedMicrousd",test."reservedMicrousd") AS "reservedMicroUsd",
        coalesce(page."settledMicrousd",test."settledMicrousd") AS "settledMicroUsd",
        CASE WHEN coalesce(page."supplierState",test.state) IN ('SETTLED','REFUNDED') AND coalesce(page."settledMicrousd",test."settledMicrousd") IS NOT NULL
          THEN greatest(0,coalesce(page."reservedMicrousd",test."reservedMicrousd")-coalesce(page."settledMicrousd",test."settledMicrousd")) END AS "releasedMicroUsd",
        j."chargedUsd"::text AS "providerChargedUsd",j."refundedUsd"::text AS "providerRefundedUsd",
        CASE WHEN page."supplierState" IS NOT NULL OR test.id IS NOT NULL OR j."chargedUsd" IS NOT NULL THEN 'USD' END AS currency,
        page."assetId" AS "outputAssetId",page."masterVersionId",${fileStatus("master")} AS "masterStatus",
        coalesce(master."mimeType",masterReady.metadata->>'mimeType') AS "masterMime",
        coalesce((masterReady.metadata->>'width')::int,(exported.metadata#>>'{master,width}')::int) AS "masterWidth",
        coalesce((masterReady.metadata->>'height')::int,(exported.metadata#>>'{master,height}')::int) AS "masterHeight",
        coalesce(master."byteSize"::text,masterReady.metadata->>'byteSize') AS "masterBytes",
        coalesce(master.sha256,masterReady.metadata->>'sha256',exported.metadata#>>'{master,sha256}') AS "masterSha256",
        masterReady."occurredAt" AT TIME ZONE 'UTC' AS "masterReadyAt",
        coalesce(masterReady.metadata->>'transform',exported.metadata#>>'{master,transform}') AS "masterTransform",
        coalesce(masterReady.metadata->>'providerSha256',exported.metadata#>>'{master,providerSha256}') AS "providerSha256",
        page."exportVersionId",${fileStatus("marked")} AS "exportStatus",marked."mimeType" AS "exportMime",
        CASE WHEN marked.id IS NOT NULL THEN page.width END AS "exportWidth",
        CASE WHEN marked.id IS NOT NULL THEN page.height END AS "exportHeight",
        marked."byteSize"::text AS "exportBytes",coalesce(marked.sha256,exported.metadata->>'sha256') AS "exportSha256",
        coalesce(exported.metadata->>'transform',CASE WHEN marked.id IS NOT NULL THEN j."submissionSettings"->>'outputPolicy' END) AS watermark,
        exported.metadata#>>'{qr,verified}' AS "qrVerified",exported.metadata#>>'{qr,url}' AS "qrDestination",
        manifest.data#>>'{consent,receiptId}' AS "consentReceipt",manifest.data#>>'{consent,version}' AS "consentVersion",
        manifest.data#>>'{consent,textHash}' AS "consentHash",manifest.data#>>'{consent,locale}' AS "consentLocale",
        manifest.data#>>'{consent,acceptedAt}' AS "consentAt",manifest.data#>>'{consent,briefRevision}' AS "briefRevision",
        manifest.data#>>'{consent,sourceRevision}' AS "sourceRevision",manifest.data#>>'{consent,lineageRevision}' AS "lineageRevision",
        coalesce(manifest.data#>>'{consent,scope}',manifest.data->>'supplierScope') AS "processingScope",
        coalesce(restriction.metadata->>'decision',CASE WHEN page."assetState"='QUARANTINED' THEN 'restricted' END) AS restriction,
        restriction.metadata->>'caseId' AS "caseId",page.publication AS "publicationState",
        galleryConsent.state::text AS "galleryConsentState",review.state::text AS "reviewState",
        purged."occurredAt" AT TIME ZONE 'UTC' AS "removedAt",revoked."occurredAt" AT TIME ZONE 'UTC' AS "linkRevokedAt",
        page."retentionUntil" AT TIME ZONE 'UTC' AS "retentionHoldUntil",
        page.delivery->>'deliveryId' AS "deliveryId",page."deliveryStatus",page.delivery->>'providerMessageId' AS "providerMessageId",
        page.delivery->>'providerStatus' AS "deliveryProviderStatus",(page.delivery->>'attemptCount')::int AS "deliveryAttempts",
        coalesce(page.delivery->>'acceptedAt',to_json(page."deliveredAt")#>>'{}') AS "deliveryAcceptedAt",
        page.delivery->>'firstAttemptAt' AS "deliveryFirstAttemptAt",page.delivery->>'lastAttemptAt' AS "deliveryLastAttemptAt",
        page.delivery->>'nextRetryAt' AS "deliveryRetryAt",page.delivery->>'providerCheckedAt' AS "deliveryProviderCheckedAt",
        page.delivery->>'error' AS "deliveryError",nullif(page.context->>'browser','') AS browser,nullif(page.context->>'device','') AS device,
        CASE WHEN page.context->>'network' ~ '^[0-9]{1,3}([.][0-9]{1,3}){2}[.]0/24$|^[a-fA-F0-9:]+…$' THEN page.context->>'network' END AS network,
        CASE WHEN guestIdentity."emailHash" ~ '^[a-f0-9]{64}$' THEN 'VN-'||left(guestIdentity."emailHash",24) END AS "customerId",
        network.customers AS "networkCustomers",construction.contact AS "constructionContactId",
        sources.data AS sources
      FROM page
      JOIN "RenderJob" j ON j.id=page.id
      CROSS JOIN LATERAL (SELECT j."createdAt">(${utcNow})-interval '30 days' AND page."assetState" IS DISTINCT FROM 'DELETED' AS "canInspectBrief") access
      LEFT JOIN "GuestStudioAttempt" guestIdentity ON guestIdentity."jobId"=j.id
      LEFT JOIN LATERAL (
        SELECT count(DISTINCT peer."emailHash")::int AS customers FROM "GuestStudioAttempt" peer
        JOIN "RenderJob" job ON job.id=peer."jobId" WHERE peer."ipHash"=guestIdentity."ipHash"
          AND job."createdAt">=(now() AT TIME ZONE 'UTC')-interval '24 hours'
      ) network ON nullif(page.context->>'network','') IS NOT NULL
      LEFT JOIN LATERAL (
        SELECT s.id::text AS contact FROM "AuditEvent" e JOIN "SupportRequest" s ON s.id::text=e.metadata->>'contactId'
          AND s.topic='watermark' AND s."resolvedAt" IS NULL
        WHERE e.action='studio.construction.review.authorized' AND e."targetType"='renderJob'
          AND e."targetId"=j.id AND e."workspaceId"=j."workspaceId"
        ORDER BY e."occurredAt" DESC LIMIT 1
      ) construction ON page."assetState"='VALIDATED'
      LEFT JOIN "TestRenderAttempt" test ON test.id=j.id
      LEFT JOIN "AssetVersion" master ON master.id=page."masterVersionId"
      LEFT JOIN "AssetVersion" marked ON marked.id=page."exportVersionId"
      LEFT JOIN "AuditEvent" sent ON sent.id='studio-provider-accepted:'||j.id AND sent."workspaceId"=j."workspaceId"
        AND sent.action='studio.provider.accepted'
      LEFT JOIN "AuditEvent" prepared ON prepared.id='studio-render-master-intent:'||j."outputAssetId"
        AND prepared."workspaceId"=j."workspaceId" AND prepared.action='render.master.prepared'
      LEFT JOIN "AuditEvent" masterReady ON masterReady.id='studio-render-master-ready:'||j."outputAssetId"
        AND masterReady."workspaceId"=j."workspaceId" AND masterReady.action='render.master.created'
      LEFT JOIN "AuditEvent" purged ON purged.id='studio-private-purged:'||j."outputAssetId"
        AND purged."workspaceId"=j."workspaceId" AND purged.action='studio.result.storage-purged'
      LEFT JOIN LATERAL (
        SELECT e.metadata->'manifest' AS data,c.ordinal FROM "AuditEvent" e
        CROSS JOIN LATERAL jsonb_array_elements_text(CASE WHEN jsonb_typeof(e.metadata->'children')='array'
          THEN e.metadata->'children' END) WITH ORDINALITY c(id,ordinal)
        WHERE e.action='studio.render.batch.admitted' AND e."workspaceId"=j."workspaceId"
          AND e.metadata->>'digest'=j."submissionSettings"->>'manifestDigest' AND c.id=j.id
        ORDER BY e."occurredAt" DESC,e.id DESC LIMIT 1
      ) manifest ON TRUE
      LEFT JOIN "Verification" brief ON brief.id=${renderBriefPrefix}||(manifest.data->>'requestId')
        AND manifest.data->>'briefRecord'='v1' AND brief."expiresAt">(${utcNow})
      LEFT JOIN LATERAL (
        SELECT e.metadata,e."occurredAt" FROM "AuditEvent" e
        WHERE e.action='render.export.created' AND e."workspaceId"=j."workspaceId" AND e."targetId"=page."assetId"
          AND e.metadata->>'version'=page."exportVersion"::text
        ORDER BY e."occurredAt" DESC,e.id DESC LIMIT 1
      ) exported ON TRUE
      LEFT JOIN LATERAL (
        SELECT min(e."occurredAt") AS "occurredAt" FROM "AuditEvent" e
        WHERE e.action='render.export.created' AND e."workspaceId"=j."workspaceId" AND e."targetId"=page."assetId"
      ) firstExport ON TRUE
      LEFT JOIN LATERAL (
        SELECT e.metadata FROM "AuditEvent" e WHERE e.action='render.export.retry-pending'
          AND e."workspaceId"=j."workspaceId" AND e."targetId"=j."outputAssetId"
        ORDER BY e."occurredAt" DESC,e.id DESC LIMIT 1
      ) retry ON TRUE
      LEFT JOIN LATERAL (
        SELECT e.metadata FROM "AuditEvent" e WHERE e.action='studio.guest.rights' AND e."workspaceId"=j."workspaceId"
          AND e."targetId"=page."assetId" AND e.metadata->>'decision' IN ('restrict','withdraw-processing')
        ORDER BY e."occurredAt" DESC,e.id DESC LIMIT 1
      ) restriction ON TRUE
      LEFT JOIN LATERAL (
        SELECT e."occurredAt" FROM "AuditEvent" e WHERE e."workspaceId"=j."workspaceId"
          AND ((e.action='studio.collection.rotated' AND e."targetId"=coalesce(page."batchAnchor",j.id))
            OR (e.action='studio.guest.rights' AND e."targetId"=page."assetId" AND e.metadata->>'decision'='withdraw-processing'))
        ORDER BY e."occurredAt" DESC,e.id DESC LIMIT 1
      ) revoked ON TRUE
      LEFT JOIN LATERAL (
        SELECT grantRow.state FROM "ConsentGrant" grantRow JOIN "AssetVersion" v ON v.id=grantRow."assetVersionId"
        WHERE v."assetId"=page."assetId" AND v."workspaceId"=j."workspaceId"
          AND grantRow."workspaceId"=j."workspaceId" AND grantRow.channel='GALLERY'
        ORDER BY grantRow."grantedAt" DESC,grantRow.id DESC LIMIT 1
      ) galleryConsent ON TRUE
      LEFT JOIN LATERAL (
        SELECT reviewRow.state FROM "EditorialReview" reviewRow JOIN "AssetVersion" v ON v.id=reviewRow."assetVersionId"
        WHERE v."assetId"=page."assetId" AND v."workspaceId"=j."workspaceId"
          AND reviewRow."workspaceId"=j."workspaceId" AND reviewRow.channel='GALLERY'
        ORDER BY reviewRow."reviewedAt" DESC NULLS LAST,reviewRow.id DESC LIMIT 1
      ) review ON TRUE
      CROSS JOIN LATERAL (
        SELECT coalesce(json_agg(json_build_object(
          'assetId',s.asset->>'id','versionId',coalesce(s.asset->>'parentVersion',s.asset->>'versionId',s.asset->>'version',sv.id),
          'sha256',coalesce(s.asset->>'digest',sv.sha256),
          'role',coalesce(s.asset->>'role',CASE WHEN s.ordinal=1 THEN 'primary' ELSE 'reference' END),
          'rights',coalesce(s.asset->>'basis',d.metadata->>'basis')
        ) ORDER BY s.ordinal),'[]'::json) AS data
        FROM jsonb_array_elements(coalesce(CASE WHEN jsonb_typeof(manifest.data->'source')='array' THEN manifest.data->'source' END,
          (CASE WHEN j."sourceAssetId" IS NULL THEN '[]'::jsonb ELSE jsonb_build_array(jsonb_build_object('id',j."sourceAssetId")) END) ||
          coalesce((SELECT jsonb_agg(jsonb_build_object('id',ref.id))
            FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(j."submissionSettings"->'referenceIds')='array'
              THEN j."submissionSettings"->'referenceIds' END) ref(id)),'[]'::jsonb)
        )) WITH ORDINALITY s(asset,ordinal)
        LEFT JOIN "AuditEvent" d ON d.id='studio-declaration:'||(s.asset->>'id') AND d."workspaceId"=j."workspaceId"
          AND d.action='studio.source.declared'
        LEFT JOIN "AssetVersion" sv ON sv."assetId"=s.asset->>'id' AND sv."workspaceId"=j."workspaceId"
          AND sv.version=1 AND d.metadata->>'workingHash'=sv.sha256
        WHERE jsonb_typeof(s.asset->'id')='string'
      ) sources
    )
    SELECT (SELECT count(*)::int FROM "RenderJob") AS total,
      (SELECT count(*)::int FROM filtered) AS filtered,
      (SELECT count(*)::int FROM "RenderJob" WHERE "createdAt">=(${utcNow})-interval '7 days') AS weekly,
      coalesce((SELECT json_agg(details ORDER BY "createdAt" ${direction},"renderId" ${direction}) FROM details),'[]'::json) AS rows`;
  const secret=process.env.BETTER_AUTH_SECRET ?? "";
  if (secret.length>=32) for (const row of result.rows) {
    if (!row.customerId && row.email && validDeliveryEmail(row.email))
      row.customerId=customerReference(guestIdentity("email",row.email,secret));
  }
  return {...result,kind:"renders",page:exporting?1:f.page,pages:Math.max(1,Math.ceil(result.filtered/limit))};
}
