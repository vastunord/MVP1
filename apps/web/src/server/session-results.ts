import { createHmac, timingSafeEqual } from "node:crypto";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { guestIdentity, reserveDelivery, tokenHash } from "./guest-studio.ts";
import { RenderError } from "./mnml.ts";
import { paidRenderPolicy } from "../lib/render-output-policy.ts";

type Reader = Pick<PrismaClient, "$queryRaw">;
type Scope = {
  workspaceId: string;
  userId: string | null;
  sessionHash: string;
};
const action = "studio.session.delivery";
const missing = () => new RenderError(404, "No eligible watermarked result");
export const isSessionReceipt = (token: unknown): token is string =>
  typeof token === "string" && /^s_[\w-]{43}$/.test(token);

// Recheck current project, account and current delivery version on every download.
// The master has no customer-facing Asset ID or receipt entry.
async function watermarkedResults(
  db: Reader,
  scope: Pick<Scope, "workspaceId" | "userId">,
  ids: string[],
  includePaid = false,
) {
  return db.$queryRaw<
    { jobId: string; tool: string; key: string; sha256: string | null; byteSize: bigint; width:number|null; height:number|null; createdAt:Date; expiresAt:Date|null; index: number }[]
  >`
    SELECT j.id AS "jobId",j."toolId" AS tool,a."privateObjectKey" AS key,a.sha256,a."byteSize",a.width,a.height,a."createdAt",
      ready."occurredAt"+interval '30 days' AS "expiresAt",(requested.ordinal-1)::int AS index
    FROM jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb) WITH ORDINALITY AS requested(id,ordinal)
    JOIN "RenderJob" j ON j.id=requested.id
    JOIN "Asset" a ON a.id=j."outputAssetId" AND a."workspaceId"=j."workspaceId" AND a."projectId"=j."projectId"
    LEFT JOIN "AuditEvent" ready ON ready.id='studio-private-ready:'||a.id
    LEFT JOIN "AssetVersion" v ON v."workspaceId"=a."workspaceId" AND v."assetId"=a.id AND v.version=2
      AND v."privateObjectKey"=a."privateObjectKey" AND v."byteSize"=a."byteSize"
    JOIN "Project" p ON p.id=j."projectId" AND p."workspaceId"=j."workspaceId" AND p."archivedAt" IS NULL AND p."deletedAt" IS NULL
    JOIN "Workspace" w ON w.id=p."workspaceId" AND w."personalOwnerId" IS NOT DISTINCT FROM a."ownerId"
    WHERE j."workspaceId"=${scope.workspaceId} AND j.state='SUCCEEDED' AND (ready.id IS NULL OR
        ready."occurredAt" > (clock_timestamp() AT TIME ZONE 'UTC')-interval '30 days')
      AND a."ownerId" IS NOT DISTINCT FROM ${scope.userId}::text AND a.state='VALIDATED' AND a."mimeType"='image/webp'
      AND a."privateObjectKey"='private/'||a."workspaceId"||'/'||a.id||'.webp'
      AND (v.id IS NOT NULL OR (${includePaid} AND a."ownerId" IS NOT NULL AND a.sha256 IS NOT NULL
        AND j."submissionSettings"->>'outputPolicy'=${paidRenderPolicy}
        AND EXISTS (SELECT FROM "PaidRenderReservation" paid WHERE paid."jobId"=j.id)))
      AND (a."ownerId" IS NULL OR EXISTS(SELECT FROM "User" u WHERE u.id=a."ownerId" AND u."deletionRequestedAt" IS NULL))
    ORDER BY requested.ordinal`;
}
export async function watermarkedResult(
  db: Reader,
  scope: Pick<Scope, "workspaceId" | "userId">,
  jobId: string,
) {
  return (await watermarkedResults(db, scope, [jobId]))[0];
}

export async function recoverGuestResults(db: Reader, emailHash: string, jobId?: string) {
  return db.$queryRaw<{id:string;workspaceId:string;sessionHash:string;expiresAt:Date}[]>`
    SELECT DISTINCT ON (j."submissionSettings"->>'batch') j.id,j."workspaceId",g."sessionHash",
      ready."occurredAt"+interval '30 days' AS "expiresAt"
    FROM "GuestStudioAttempt" g JOIN "RenderJob" j ON j.id=g."jobId" AND j.state='SUCCEEDED'
    JOIN "Asset" a ON a.id=j."outputAssetId" AND a."workspaceId"=j."workspaceId" AND a."projectId"=j."projectId"
      AND a."ownerId" IS NULL AND a.state='VALIDATED'
    JOIN "AuditEvent" ready ON ready.id='studio-private-ready:'||a.id
    JOIN "Project" p ON p.id=j."projectId" AND p."workspaceId"=j."workspaceId" AND p."archivedAt" IS NULL AND p."deletedAt" IS NULL
    WHERE g."emailHash"=${emailHash} AND j."submissionSettings" ? 'manifestDigest'
      AND (${jobId ?? null}::text IS NULL OR j.id=${jobId ?? null})
      AND ready."occurredAt">(clock_timestamp() AT TIME ZONE 'UTC')-interval '30 days'
    ORDER BY j."submissionSettings"->>'batch',ready."occurredAt" DESC LIMIT 150`;
}

const rotationAction = "studio.collection.rotated";
async function collectionVersion(db: Pick<PrismaClient,"auditEvent">, workspaceId:string,jobId:string) {
  return db.auditEvent.count({where:{workspaceId,targetId:jobId,action:rotationAction}});
}

export async function rotateCollection(tx: Prisma.TransactionClient,scope:Scope,jobId:string,verifiedEmailHash:string) {
  if (!(await watermarkedResults(tx,scope,[jobId],true)).length) throw missing();
  if (!scope.userId && !await tx.guestStudioAttempt.count({where:{jobId,sessionHash:scope.sessionHash,emailHash:verifiedEmailHash}})) throw missing();
  const anchor = await tx.renderJob.findUniqueOrThrow({where:{id:jobId},select:{submissionSettings:true}});
  const marker = anchor.submissionSettings as {batch?: string; manifestDigest?: string} | null;
  const target = !scope.userId && marker?.manifestDigest && marker.batch ? marker.batch : jobId;
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"studio-links:"+target},0))`;
  await tx.auditEvent.create({data:{workspaceId:scope.workspaceId,actorId:scope.userId,action:rotationAction,
    targetType:"renderJob",targetId:target}});
}

export const viewerCookie = "__Host-vn-gallery-view";
export function viewerSession(token:unknown,secret:string) {
  if (!isSessionReceipt(token) || secret.length<32) throw missing();
  const grant = tokenHash(token);
  return grant + "." + createHmac("sha256",secret).update("studio.viewer:"+grant).digest("hex");
}
export function viewerGrant(cookie:unknown,secret:string,expectedCollection?:unknown) {
  if (typeof cookie!=="string" || !/^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(cookie) || secret.length<32) throw missing();
  const [grant,mac]=cookie.split(".");
  const expected=createHmac("sha256",secret).update("studio.viewer:"+grant).digest();
  if (!timingSafeEqual(expected,Buffer.from(mac,"hex"))) throw missing();
  const collection = "session-mail-"+grant;
  if (expectedCollection !== undefined && collection !== expectedCollection) throw missing();
  return collection;
}

// Snapshot the finishes explicitly associated with this browser session. A re-opened
// render from an older member session is available individually, never as a whole account export.
export async function reserveSessionResults(
  tx: Prisma.TransactionClient,
  scope: Scope,
  jobId: string,
  email: string,
  copy: boolean,
  secret: string,
  language: string,
) {
  const emailHash = guestIdentity("email", email, secret);
  if (!(await watermarkedResults(tx, scope, [jobId], true)).length) throw missing();
  const anchor = await tx.renderJob.findUniqueOrThrow({where:{id:jobId},select:{submissionSettings:true,projectId:true}});
  const marker = anchor.submissionSettings as {batch?: string; manifestDigest?: string} | null;
  const isBatch = Boolean(!scope.userId && marker?.batch && marker.manifestDigest);
  if (isBatch && !await tx.guestStudioAttempt.count({where:{jobId,sessionHash:scope.sessionHash,emailHash}})) throw missing();
  if (!scope.userId && !isBatch)
    await reserveDelivery(
      tx,
      scope.sessionHash,
      jobId,
      emailHash,
      secret,
      copy,
    );
  const target = isBatch ? marker!.batch! : jobId;
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"studio-links:"+target},0))`;
  const version = await collectionVersion(tx,scope.workspaceId,target);
  const token =
    "s_" +
    createHmac("sha256", secret)
      .update(JSON.stringify([action, scope.sessionHash, target, emailHash,...(version ? [version] : [])]))
      .digest("base64url");
  const key = "session-mail-" + tokenHash(token);
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${key},0))`;
  const prior = await tx.auditEvent.findUnique({ where: { id: key } });
  if (prior) {
    const meta = prior.metadata as { copy: boolean; language: string; batch?: boolean };
    if (prior.occurredAt.getTime() + (meta.batch ? 30 : 1)*86400000 <= Date.now())
      throw new RenderError(410, "Link expired");
    if (meta.copy !== copy)
      throw new RenderError(409, "Recipients already selected");
    return {
      token,
      key,
      language: meta.language,
      days: meta.batch ? 30 : 1,
      sent: Boolean(
        await tx.auditEvent.findUnique({
          where: { id: key + "-sent" },
          select: { id: true },
        }),
      ),
    };
  }
  const candidates = isBatch
    ? await tx.renderJob.findMany({where:{projectId:anchor.projectId,workspaceId:scope.workspaceId,
        AND:[{submissionSettings:{path:["batch"],equals:marker!.batch!}},
          {submissionSettings:{path:["manifestDigest"],equals:marker!.manifestDigest!}}],
        guestAttempt:{sessionHash:scope.sessionHash,emailHash}},orderBy:{createdAt:"asc"},select:{id:true}})
    : scope.userId
    ? await tx.$queryRaw<
        { id: string }[]
      >`SELECT j.id FROM "AuditEvent" e JOIN "RenderJob" j ON j.id=e."targetId"
      WHERE e."workspaceId"=${scope.workspaceId} AND e."actorId"=${scope.userId} AND e.action='render.processing.authorized'
      AND e.metadata->>'sessionScope'=${scope.sessionHash} AND j.state='SUCCEEDED' ORDER BY j."createdAt",j.id`
    : await tx.$queryRaw<
        { id: string }[]
      >`SELECT j.id FROM "GuestStudioAttempt" g JOIN "RenderJob" j ON j.id=g."jobId"
      WHERE g."sessionHash"=${scope.sessionHash} AND j."workspaceId"=${scope.workspaceId} AND j.state='SUCCEEDED' ORDER BY j."createdAt",j.id`;
  const chosen = candidates.some((row) => row.id === jobId)
    ? candidates.map((row) => row.id)
    : [jobId];
  const ids = isBatch ? chosen : (await watermarkedResults(tx, scope, chosen, true)).map(row => row.jobId);
  if (!ids.includes(jobId)) throw missing();
  await tx.auditEvent.create({
    data: {
      id: key,
      action,
      workspaceId: scope.workspaceId,
      actorId: scope.userId,
      targetType: "renderJob",
      targetId: target,
      metadata: { ids, copy, language,version, ...(isBatch ? {batch:true} : {}) },
    },
  });
  return { token, key, language, days:isBatch ? 30 : 1, sent: false };
}

export async function readSessionResult(
  db: Pick<PrismaClient, "auditEvent" | "$queryRaw">,
  token: unknown,
  index?: unknown,
) {
  if (!isSessionReceipt(token)) throw missing();
  return readCollectionGrant(db,"session-mail-"+tokenHash(token),index);
}

export async function readCollectionGrant(db:Pick<PrismaClient,"auditEvent"|"$queryRaw">,grantId:string,index?:unknown) {
  const grant = await db.auditEvent.findFirst({
    where: {
      id: grantId,
      action,
      occurredAt: { gt: new Date(Date.now() - 30*86400000) },
    },
  });
  if (!grant || (!(grant.metadata as {batch?:boolean})?.batch && grant.occurredAt.getTime() <= Date.now()-86400000)) throw missing();
  if (await collectionVersion(db,grant.workspaceId,grant.targetId) !== ((grant.metadata as {version?:number}).version ?? 0)) throw missing();
  const ids = (grant.metadata as { ids: string[] }).ids;
  const scope = { workspaceId: grant.workspaceId, userId: grant.actorId };
  if (index !== undefined) {
    if (
      typeof index !== "number" ||
      !Number.isSafeInteger(index) ||
      index < 0 ||
      index >= ids.length
    )
      throw missing();
    const [item] = await watermarkedResults(db, scope, [ids[index]], true);
    if (!item) throw missing();
    return { key: item.key, sha256:item.sha256, byteSize:Number(item.byteSize) };
  }
  const items = (await watermarkedResults(db, scope, ids, true)).map(
    ({index,tool,width,height,createdAt,expiresAt}) => ({index,tool,width,height,createdAt,expiresAt}),
  );
  return { items, collection: grantId };
}
