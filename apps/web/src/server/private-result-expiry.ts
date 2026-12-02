import type { PrismaClient } from "@/generated/prisma/client";
import { renderMasterKey } from "../lib/render-output-policy.ts";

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
    const [row] = await tx.$queryRaw<{id:string;workspace:string;key:string;hasMaster:boolean}[]>`
      SELECT a.id,a."workspaceId" AS workspace,a."privateObjectKey" AS key,
        EXISTS (SELECT FROM "AssetVersion" v WHERE v."assetId"=a.id
          AND v."privateObjectKey"='private/'||a."workspaceId"||'/'||a.id||'-master.webp') AS "hasMaster"
      FROM "AuditEvent" e JOIN "Asset" a ON a.id=e."targetId" AND a."workspaceId"=e."workspaceId"
      WHERE e.id='studio-private-ready:'||a.id AND e.action='studio.result.private-ready'
        AND (a.state='QUARANTINED' OR e."occurredAt" <= (clock_timestamp() AT TIME ZONE 'UTC')-interval '30 days')
        AND (a."retentionUntil" IS NULL OR a."retentionUntil"<=(clock_timestamp() AT TIME ZONE 'UTC'))
        AND a."privateObjectKey"='private/'||a."workspaceId"||'/'||a.id||'.webp'
        AND NOT EXISTS (SELECT FROM "AuditEvent" done WHERE done.id='studio-private-purged:'||a.id)
      ORDER BY e."occurredAt",a.id LIMIT 1 FOR UPDATE OF a SKIP LOCKED`;
    if (!row) return false;
    if (row.hasMaster) await remove(renderMasterKey(row.workspace,row.id));
    await remove(row.key);
    await tx.asset.update({where:{id:row.id},data:{state:"DELETED"}});
    await tx.auditEvent.create({data:{id:"studio-private-purged:"+row.id,workspaceId:row.workspace,
      action:"studio.result.storage-purged",targetType:"asset",targetId:row.id}});
    return true;
  },{timeout:20000});
}
