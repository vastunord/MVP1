import type { PrismaClient } from "@/generated/prisma/client";
import { correctedRenderKey, galleryWatermarkPolicy, isRenderMasterKey, renderMasterKey } from "../lib/render-output-policy.ts";

export const privateReadyId = (assetId:string) => "studio-private-ready:" + assetId;
export async function resultExpiry(db: Pick<PrismaClient,"auditEvent">, assetId:string) {
  const ready = await db.auditEvent.findUnique({
    where:{id:privateReadyId(assetId)}, select:{occurredAt:true},
  });
  return ready ? new Date(ready.occurredAt.getTime()+30*86400000) : null;
}

// A failed deletion retains the original ready event and the pending asset. A hold
// defers physical removal only. Private reads have their own immediate expiry check.
export async function expirePrivateResult(db: PrismaClient, remove:(key:string)=>Promise<void>) {
  return db.$transaction(async tx => {
    const [row] = await tx.$queryRaw<{id:string;workspace:string;key:string;master:string|null;oldGallery:boolean}[]>`
      SELECT a.id,a."workspaceId" AS workspace,a."privateObjectKey" AS key,
        v."privateObjectKey" AS master,EXISTS(SELECT FROM "RenderJob" j WHERE j."outputAssetId"=a.id
          AND j."workspaceId"=a."workspaceId" AND j."submissionSettings"->>'outputPolicy'=${galleryWatermarkPolicy}
          AND v."privateObjectKey"='private/'||a."workspaceId"||'/'||a.id||'-master.webp') AS "oldGallery"
      FROM "AuditEvent" e JOIN "Asset" a ON a.id=e."targetId" AND a."workspaceId"=e."workspaceId"
      LEFT JOIN "AssetVersion" v ON v."assetId"=a.id AND v."workspaceId"=a."workspaceId" AND v.version=1
      WHERE e.id='studio-private-ready:'||a.id AND e.action='studio.result.private-ready'
        AND (a.state='QUARANTINED' OR e."occurredAt" <= (clock_timestamp() AT TIME ZONE 'UTC')-interval '30 days')
        AND (a."retentionUntil" IS NULL OR a."retentionUntil"<=(clock_timestamp() AT TIME ZONE 'UTC'))
        AND a."privateObjectKey"='private/'||a."workspaceId"||'/'||a.id||'.webp'
        AND NOT EXISTS (SELECT FROM "AuditEvent" done WHERE done.id='studio-private-purged:'||a.id)
      ORDER BY e."occurredAt",a.id LIMIT 1 FOR UPDATE OF a SKIP LOCKED`;
    if (!row) return false;
    if (row.master && isRenderMasterKey(row.master,row.workspace,row.id)) await remove(row.master);
    // A failed correction may have written its deterministic key before persisting v3.
    if (row.oldGallery) await remove(correctedRenderKey(row.workspace,row.id));
    await remove(row.key);
    await tx.asset.update({where:{id:row.id},data:{state:"DELETED"}});
    await tx.auditEvent.create({data:{id:"studio-private-purged:"+row.id,workspaceId:row.workspace,
      action:"studio.result.storage-purged",targetType:"asset",targetId:row.id}});
    return true;
  },{timeout:20000});
}

// An interrupted export may have a retained master but no customer Asset row yet.
export async function expireUnfinishedRender(db:PrismaClient,remove:(key:string)=>Promise<void>) {
  return db.$transaction(async tx=>{
    const [row]=await tx.$queryRaw<{id:string;workspaceId:string;jobId:string}[]>`
      SELECT e."targetId" AS id,e."workspaceId",j.id AS "jobId"
      FROM "AuditEvent" e JOIN "RenderJob" j ON j."outputAssetId"=e."targetId"
        AND j."workspaceId"=e."workspaceId" AND j.id=e.metadata->>'jobId'
      WHERE e.action='render.master.prepared' AND e.id='studio-render-master-intent:'||e."targetId"
        AND e."occurredAt"<=(clock_timestamp() AT TIME ZONE 'UTC')-interval '30 days'
        AND NOT EXISTS(SELECT FROM "Asset" a WHERE a.id=e."targetId")
        AND NOT EXISTS(SELECT FROM "AuditEvent" gone WHERE gone.id='studio-private-purged:'||e."targetId")
      ORDER BY e."occurredAt",e.id LIMIT 1`;
    if (!row) return false;
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext(${row.jobId})::bigint)`;
    const id="studio-private-purged:"+row.id;
    if (await tx.asset.count({where:{id:row.id}}) || await tx.auditEvent.count({where:{id}})) return false;
    await remove(renderMasterKey(row.workspaceId,row.id));
    await remove(`private/${row.workspaceId}/${row.id}.webp`);
    await tx.renderJob.updateMany({where:{id:row.jobId,state:"RUNNING"},data:{state:"FAILED"}});
    await tx.auditEvent.create({data:{id,workspaceId:row.workspaceId,targetType:"asset",targetId:row.id,
      action:"studio.result.storage-purged",metadata:{jobId:row.jobId,reason:"unfinished-export-expired"}}});
    return true;
  },{timeout:20000});
}
