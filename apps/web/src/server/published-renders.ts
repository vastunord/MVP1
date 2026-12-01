import type { PrismaClient } from "@/generated/prisma/client";
import { sharingPolicy } from "../lib/publication-consent.ts";

type Reader=Pick<PrismaClient,"$queryRaw">;
type Row={id:string;captionNb:string|null;captionEn:string|null;key:string|null;mime:string;size:bigint};

// One predicate for listings and image reads. A review on an earlier grant,
// another destination or an old version must never unlock a later publication.
async function approved(db:Reader, id:string|null) {
  return db.$queryRaw<Row[]>`SELECT g.id,g."captionNb",g."captionEn",v."mimeType" AS mime,v."byteSize" AS size,
      CASE WHEN ${id}::text IS NOT NULL THEN v."privateObjectKey" END AS key
    FROM "GalleryItem" g JOIN "AssetVersion" v ON v.id=g."assetVersionId" AND v."workspaceId"=g."workspaceId"
    JOIN "Asset" a ON a.id=v."assetId" AND a."workspaceId"=v."workspaceId"
    JOIN "User" u ON u.id=a."ownerId" AND u."deletionRequestedAt" IS NULL
    JOIN "Project" p ON p.id=a."projectId" AND p."workspaceId"=a."workspaceId"
    WHERE (${id}::text IS NULL OR g.id=${id}) AND g.state='PUBLISHED' AND g."publishedAt"<=now()
      AND NOT EXISTS (SELECT FROM "AuditEvent" ready WHERE ready.id='studio-private-ready:'||a.id)
      AND a.state='VALIDATED' AND a.origin='USER' AND p."archivedAt" IS NULL AND p."deletedAt" IS NULL
      AND a.id ~ '^[A-Za-z0-9_-]{1,128}$' AND a."workspaceId" ~ '^[A-Za-z0-9_-]{1,128}$'
      AND v."mimeType" IN ('image/webp','image/jpeg','image/png') AND a."mimeType"=v."mimeType"
      AND a."privateObjectKey"=v."privateObjectKey" AND a."byteSize"=v."byteSize" AND v."byteSize" BETWEEN 1 AND 15000000
      AND a."privateObjectKey" IN ('private/'||a."workspaceId"||'/'||a.id||'.webp','private/'||a."workspaceId"||'/'||a.id||'.jpg','private/'||a."workspaceId"||'/'||a.id||'.jpeg','private/'||a."workspaceId"||'/'||a.id||'.png')
      AND EXISTS (SELECT FROM "RenderJob" j WHERE j."outputAssetId"=a.id AND j."sourceAssetId" IS NOT NULL AND j."sourceAssetId"<>a.id
        AND j."workspaceId"=a."workspaceId" AND j."projectId"=p.id AND j.state='SUCCEEDED' AND j."outputMedia"='image')
      AND EXISTS (SELECT FROM "ConsentGrant" c JOIN "EditorialReview" r ON r."assetVersionId"=c."assetVersionId"
        AND r."workspaceId"=c."workspaceId" AND r.channel=c.channel JOIN "User" reviewer ON reviewer.id=r."reviewerId"
        WHERE c."assetVersionId"=v.id AND c."workspaceId"=v."workspaceId" AND c."userId"=a."ownerId" AND c.channel='GALLERY'
          AND c.state='GRANTED' AND c."revokedAt" IS NULL AND c."policyVersion"=${sharingPolicy}
          AND r.state='APPROVED' AND r."reviewedAt">=c."grantedAt" AND r."reviewedAt"<=g."publishedAt"
          AND NOT EXISTS (SELECT FROM "EditorialReview" later WHERE later."assetVersionId"=v.id AND later.channel='GALLERY'
            AND later.state<>'APPROVED' AND (later."reviewedAt" IS NULL OR later."reviewedAt">=r."reviewedAt")))
    ORDER BY g."publishedAt" DESC,g.id LIMIT 50`;
}

export async function publishedCards(db:Reader,en:boolean) {
  return (await approved(db,null)).map(row=>({id:row.id,caption:((en?row.captionEn:row.captionNb) || "").trim()}));
}
export async function publishedObject(db:Reader,id:string) {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) return null;
  const [row]=await approved(db,id);
  return row?.key ? {key:row.key,mime:row.mime,size:Number(row.size)} : null;
}
