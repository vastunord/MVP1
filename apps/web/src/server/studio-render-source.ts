import type { PrismaClient } from "@/generated/prisma/client";
import { RenderError } from "./mnml.ts";
import { renderBriefPrefix, snapshotHash } from "./studio-render-consent.ts";
import { projectHistoryExcerpt } from "../lib/studio-project-brief.ts";

type Reader = Pick<PrismaClient,"$queryRaw">;
export type SourceRevision = {
  id: string;
  digest: string;
  version: string;
  basis: "SELF_DECLARED" | "DERIVED_RENDER";
  parentRenderId?: string;
  parentVersion?: string;
};

export async function renderSourceRevisions(db:Reader, scope:{workspaceId:string;projectId:string}, ids:string[], principal:string) {
  if (!ids.length) return [];
  const rows=await db.$queryRaw<{id:string;digest:string;version:string;parent:string|null}[]>`
    SELECT a.id,a.sha256 AS digest,v.id AS version,parent.id AS parent
    FROM "Asset" a
    LEFT JOIN "AuditEvent" d ON d.id='studio-declaration:'||a.id AND d."workspaceId"=a."workspaceId"
    LEFT JOIN "RenderJob" parent ON parent."outputAssetId"=a.id AND parent."workspaceId"=a."workspaceId"
      AND parent."projectId"=a."projectId" AND parent.state='SUCCEEDED'
      AND parent."submissionSettings" ? 'manifestDigest'
    JOIN "AssetVersion" v ON v."assetId"=a.id AND v."workspaceId"=a."workspaceId"
      AND v.sha256=a.sha256 AND v."privateObjectKey"=a."privateObjectKey"
    WHERE a.id IN (SELECT jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb))
      AND a."workspaceId"=${scope.workspaceId} AND a."projectId"=${scope.projectId}
      AND a."ownerId" IS NULL AND a.state='VALIDATED' AND a.origin='USER' AND a.sha256 IS NOT NULL
      AND (
        (v.version=1 AND d.action='studio.source.declared' AND d.metadata->>'principal'=${principal}
          AND d.metadata->>'workingHash'=a.sha256 AND d.metadata->>'basis'='SELF_DECLARED')
        OR
        (v.version=2 AND parent.id IS NOT NULL
          AND EXISTS (SELECT FROM "GuestStudioAttempt" g WHERE g."jobId"=parent.id AND g."emailHash"=${principal})
          AND EXISTS (SELECT FROM "AuditEvent" ready WHERE ready.id='studio-private-ready:'||a.id
            AND ready."occurredAt" > (clock_timestamp() AT TIME ZONE 'UTC')-interval '30 days'))
      ) ORDER BY a.id FOR SHARE OF a`;
  if (rows.length !== ids.length) throw new RenderError(403,"Image rights or source revision unavailable");
  const revisions=ids.map(id => {
    const {digest,version,parent}=rows.find(row=>row.id===id)!;
    const revision:SourceRevision={id,digest,version,basis:parent ? "DERIVED_RENDER" : "SELF_DECLARED",
      ...(parent ? {parentRenderId:parent,parentVersion:version} : {})};
    return revision;
  });
  if (revisions.slice(1).some(source=>source.basis==="DERIVED_RENDER"))
    throw new RenderError(400,"Only the primary image can be a previous render");
  return revisions;
}

async function ownedReworkBrief(db:Reader, id:string, principal:string) {
  const [parent]=await db.$queryRaw<{id:string;asset:string;workspaceId:string;projectId:string;
    prompt:string|null;requirements:string|null;previous:string|null;ratio:string;original:string|null;references:unknown;anchor:string|null}[]>`
    SELECT j.id,a.id AS asset,j."workspaceId",j."projectId",
      CASE WHEN event.metadata#>>'{manifest,briefRecord}'='v1' THEN private.value::jsonb->>'prompt'
        ELSE event.metadata#>>'{manifest,prompt}' END AS prompt,
      private.value::jsonb->>'requirements' AS requirements,
      event.metadata#>>'{manifest,lineage,parentRenderId}' AS previous,
      event.metadata->'manifest'->>'ratio' AS ratio,j."sourceAssetId" AS original,
      j."submissionSettings"->'referenceIds' AS "references",event.metadata->'children'->>0 AS anchor
    FROM "RenderJob" j
    JOIN "GuestStudioAttempt" g ON g."jobId"=j.id AND g."emailHash"=${principal}
    JOIN "Asset" a ON a.id=j."outputAssetId" AND a."workspaceId"=j."workspaceId" AND a."projectId"=j."projectId"
      AND a.state='VALIDATED' AND a."ownerId" IS NULL AND a.sha256 IS NOT NULL
    JOIN "AuditEvent" ready ON ready.id='studio-private-ready:'||a.id
      AND ready."occurredAt" > (clock_timestamp() AT TIME ZONE 'UTC')-interval '30 days'
    JOIN "Project" p ON p.id=j."projectId" AND p."workspaceId"=j."workspaceId"
      AND p."archivedAt" IS NULL AND p."deletedAt" IS NULL
    JOIN "AuditEvent" event ON event."workspaceId"=j."workspaceId" AND event."targetId"=j."projectId"
      AND event.action='studio.render.batch.admitted' AND event.metadata->>'digest'=j."submissionSettings"->>'manifestDigest'
      AND (event.metadata->'children') ? j.id
    LEFT JOIN "Verification" private ON private.id=${renderBriefPrefix}||(event.metadata#>>'{manifest,requestId}')
      AND private."expiresAt">NOW() AND event.metadata#>>'{manifest,briefRecord}'='v1'
    WHERE j.id=${id} AND j.state='SUCCEEDED'`;
  if (!parent || !parent.ratio) throw new RenderError(404,"This render is no longer available to rework");
  return parent;
}

export async function ownedProjectHistory(db:Reader, id:string, principal:string) {
  const parent=await ownedReworkBrief(db,id,principal);
  const entries=parent.prompt ? [{id:parent.id,brief:projectHistoryExcerpt(parent.prompt)}] : [];
  if (parent.previous && parent.previous!==parent.id) {
    const earlier=await ownedReworkBrief(db,parent.previous,principal).catch(error=>{
      if (error instanceof RenderError && error.status===404) return null;
      throw error;
    });
    if (earlier?.prompt && earlier.workspaceId===parent.workspaceId && earlier.projectId===parent.projectId)
      entries.unshift({id:earlier.id,brief:projectHistoryExcerpt(earlier.prompt)});
  }
  return {requirements:parent.requirements ?? "", entries, revision:snapshotHash(entries)};
}

export async function ownedRework(db:Reader, id:string, principal:string) {
  const parent=await ownedReworkBrief(db,id,principal);
  const [revision]=await renderSourceRevisions(db,parent,[parent.asset],principal);
  const possible=[parent.original,...(Array.isArray(parent.references) ? parent.references : [])]
    .filter((asset):asset is string=>typeof asset==="string");
  const accessible=await Promise.all(possible.map(async asset=>{
    try { await renderSourceRevisions(db,parent,[asset],principal);return asset; }
    catch(error) { if (error instanceof RenderError && error.status===403) return null; throw error; }
  }));
  return {...parent,revision,original:parent.original && accessible.includes(parent.original) ? parent.original : null,
    references:accessible.filter((asset):asset is string=>Boolean(asset && asset!==parent.original)),
    unavailable:accessible.filter(asset=>!asset).length};
}

export async function reworkLineage(db:Reader, scope:{workspaceId:string;projectId:string}, principal:string,
    source:SourceRevision[], parentId?:string) {
  if (!parentId) {
    if (source.some(item=>item.basis==="DERIVED_RENDER")) throw new RenderError(403,"Start from an authorized rework draft");
    return null;
  }
  const parent=await ownedRework(db,parentId,principal);
  if (parent.workspaceId!==scope.workspaceId || parent.projectId!==scope.projectId ||
    source.some(item=>item.basis==="DERIVED_RENDER" && ![parent.asset,parent.original].includes(item.id)))
    throw new RenderError(403,"Rework source is unavailable in this draft");
  return {parentRenderId:parent.id,parentAssetId:parent.asset,parentVersion:parent.revision.version,parentHash:parent.revision.digest};
}
