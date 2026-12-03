import type { Prisma } from "@/generated/prisma/client";
import { RenderError } from "./mnml.ts";
import { tokenHash } from "./guest-studio.ts";
import { watermarkedResult } from "./session-results.ts";

type Scope = { workspaceId: string; userId: string | null };
const denied = () => new RenderError(404, "Construction review unavailable");
const grantId = (contactId: string, jobId: string) =>
  "construction-" + tokenHash(contactId + "|" + jobId);
export async function authorizeConstructionReview(
  tx: Prisma.TransactionClient,
  scope: Scope,
  contactId: string,
  jobId: string,
) {
  const [ticket] = await tx.$queryRaw<
    { id: string }[]
  >`SELECT s.id::text FROM "SupportRequest" s WHERE s.id=${contactId}::uuid
    AND s.topic='watermark' AND s."resolvedAt" IS NULL AND (${scope.userId}::text IS NULL OR EXISTS (
    SELECT FROM "User" u WHERE u.id=${scope.userId} AND lower(u.email)=lower(s.email) AND u."emailVerified" AND u."deletionRequestedAt" IS NULL))`;
  if (!ticket || !(await watermarkedResult(tx, scope, jobId))) throw denied();
  await tx.auditEvent.createMany({
    skipDuplicates: true,
    data: [
      {
        id: grantId(contactId, jobId),
        workspaceId: scope.workspaceId,
        actorId: scope.userId,
        action: "studio.construction.review.authorized",
        targetType: "renderJob",
        targetId: jobId,
        metadata: { contactId, policy: "private-construction-review-v1" },
      },
    ],
  });
}

// Called only after the separate admin allowlist + current verified session check.
export async function auditedConstructionCopy(
  tx: Prisma.TransactionClient,
  operatorId: string,
  contactId: string,
  jobId: string,
) {
  const [master] = await tx.$queryRaw<
    { key: string; workspace: string; mimeType:string; byteSize:bigint; sha256:string|null }[]
  >`SELECT m."privateObjectKey" AS key,a."workspaceId" AS workspace,m."mimeType",m."byteSize",m.sha256
    FROM "AuditEvent" e JOIN "SupportRequest" s ON s.id=${contactId}::uuid AND s.topic='watermark' AND s."resolvedAt" IS NULL
    JOIN "RenderJob" j ON j.id=e."targetId" AND j.state='SUCCEEDED' AND j."workspaceId"=e."workspaceId"
    JOIN "Project" p ON p.id=j."projectId" AND p."workspaceId"=j."workspaceId" AND p."archivedAt" IS NULL AND p."deletedAt" IS NULL
    JOIN "Asset" a ON a.id=j."outputAssetId" AND a."projectId"=p.id AND a."workspaceId"=p."workspaceId" AND a.state='VALIDATED'
    JOIN "Workspace" w ON w.id=p."workspaceId" AND w."personalOwnerId" IS NOT DISTINCT FROM a."ownerId"
    JOIN "AssetVersion" m ON m."assetId"=a.id AND m."workspaceId"=a."workspaceId" AND m.version=1 AND m."mimeType"='image/webp'
    JOIN "AssetVersion" v ON v."assetId"=a.id AND v."workspaceId"=a."workspaceId" AND v.version=2 AND v."privateObjectKey"=a."privateObjectKey"
    WHERE NOT EXISTS (SELECT FROM "AuditEvent" ready WHERE ready.id='studio-private-ready:'||a.id
          AND ready."occurredAt" <= (clock_timestamp() AT TIME ZONE 'UTC')-interval '30 days') AND e.id=${grantId(contactId, jobId)} AND e.action='studio.construction.review.authorized'
      AND e."actorId" IS NOT DISTINCT FROM a."ownerId" AND j.id=${jobId}
      AND a."privateObjectKey"='private/'||a."workspaceId"||'/'||a.id||'.webp'
      AND m."privateObjectKey" IN ('private/'||a."workspaceId"||'/'||a.id||'-master.webp',
        'private/render-masters/'||a."workspaceId"||'/'||a.id||'.webp')
      AND (a."ownerId" IS NULL OR EXISTS(SELECT FROM "User" u WHERE u.id=a."ownerId" AND u."deletionRequestedAt" IS NULL))`;
  if (!master) throw denied();
  await tx.auditEvent.create({
    data: {
      action: "studio.construction.download.authorized",
      workspaceId: master.workspace,
      actorId: operatorId,
      targetType: "renderJob",
      targetId: jobId,
      metadata: { contactId },
    },
  });
  return master;
}
