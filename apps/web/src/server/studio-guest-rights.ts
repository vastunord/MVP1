import type { Prisma } from "@/generated/prisma/client";
import { RenderError } from "./mnml.ts";

export const guestRightsAction = "studio.guest.rights";

export async function recordGuestRights(tx:Prisma.TransactionClient, input:{
  assetId:string;
  decision:"restrict"|"withdraw-processing"|"request-publication"|"withdraw-publication";
  principal?:string;
  operator?:string;
  caseId?:string;
}) {
  const [asset]=await tx.$queryRaw<{workspaceId:string;state:string;version:string;generated:boolean}[]>`
    SELECT a."workspaceId",a.state::text,v.id AS version,EXISTS (SELECT FROM "RenderJob" j WHERE j."outputAssetId"=a.id AND j."workspaceId"=a."workspaceId") AS generated
    FROM "Asset" a JOIN "AssetVersion" v ON v."assetId"=a.id AND v."workspaceId"=a."workspaceId"
      AND v."privateObjectKey"=a."privateObjectKey" AND (v.sha256=a.sha256 OR (v.version=2 AND v.sha256 IS NULL))
    JOIN "AuditEvent" d ON d."workspaceId"=a."workspaceId" AND d.action='studio.draft.created'
      AND d."targetId"=a."projectId"
    WHERE a.id=${input.assetId} AND a."ownerId" IS NULL AND a.state<>'DELETED'
      AND (${input.operator ?? null}::text IS NOT NULL OR d.metadata->>'principal'=${input.principal ?? null})
    FOR UPDATE OF a`;
  if (!asset) throw new RenderError(404,"Private image unavailable");
  if (input.decision==="restrict" && (!input.operator || !input.caseId ||
      !await tx.supportRequest.count({where:{id:input.caseId}})))
    throw new RenderError(404,"Support case unavailable");
  const publication=input.decision==="request-publication" || input.decision==="withdraw-publication";
  if (publication && (!asset.generated || asset.state!=="VALIDATED"))
    throw new RenderError(409,"This image is unavailable for publication review");
  if (!publication && asset.state!=="QUARANTINED") {
    await tx.$executeRaw`
      WITH RECURSIVE affected(id) AS (
        SELECT ${input.assetId}::text
        UNION
        SELECT j."outputAssetId" FROM affected prior JOIN "RenderJob" j ON j."workspaceId"=${asset.workspaceId}
          AND (j."sourceAssetId"=prior.id OR (j."submissionSettings"->'referenceIds') ? prior.id
            OR j."submissionSettings"->>'parentAssetId'=prior.id)
        WHERE j."outputAssetId" IS NOT NULL
      ) UPDATE "Asset" a SET state='QUARANTINED'
        WHERE a.id IN (SELECT id FROM affected) AND a."workspaceId"=${asset.workspaceId}
          AND (a.state='VALIDATED' OR a.id=${input.assetId})`;
  }
  const prior=await tx.auditEvent.findFirst({where:{workspaceId:asset.workspaceId,targetId:input.assetId,action:guestRightsAction},
    orderBy:[{occurredAt:"desc"},{id:"desc"}],select:{metadata:true}});
  const last=prior?.metadata as {decision?:string;caseId?:string}|null;
  if (last?.decision===input.decision && last.caseId===input.caseId) return;
  await tx.auditEvent.create({data:{workspaceId:asset.workspaceId,actorId:input.operator,
    action:guestRightsAction,targetType:"asset",targetId:input.assetId,
    metadata:{decision:input.decision,version:asset.version,policy:"guest-private-rights-v1",
      ...(publication ? {channel:"VASTUNORD_WEBSITE",editorialReviewRequired:true} : {}),
      ...(input.caseId ? {caseId:input.caseId} : {})}}});
}
