import { createHmac, timingSafeEqual } from "node:crypto";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { guestIdentity, reserveDelivery, tokenHash } from "./guest-studio.ts";
import { RenderError } from "./mnml.ts";
import { paidRenderPolicy } from "../lib/render-output-policy.ts";
import { renderSourceRevisions } from "./studio-render-source.ts";
import { renderBriefPrefix } from "./studio-render-consent.ts";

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
    { jobId: string; tool: string; projectId:string; key: string; sha256: string | null; byteSize: bigint;
      width:number|null; height:number|null; createdAt:Date; expiresAt:Date|null; index: number }[]
  >`
    SELECT j.id AS "jobId",j."toolId" AS tool,j."projectId",
      coalesce(corrected."privateObjectKey",a."privateObjectKey") AS key,
      coalesce(corrected.sha256,a.sha256) AS sha256, coalesce(corrected."byteSize",a."byteSize") AS "byteSize",
      a.width,a.height,a."createdAt",
      ready."occurredAt"+interval '30 days' AS "expiresAt",(requested.ordinal-1)::int AS index
    FROM jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb) WITH ORDINALITY AS requested(id,ordinal)
    JOIN "RenderJob" j ON j.id=requested.id
    JOIN "Asset" a ON a.id=j."outputAssetId" AND a."workspaceId"=j."workspaceId" AND a."projectId"=j."projectId"
    LEFT JOIN "AuditEvent" ready ON ready.id='studio-private-ready:'||a.id
    LEFT JOIN "AssetVersion" v ON v."workspaceId"=a."workspaceId" AND v."assetId"=a.id AND v.version=2
      AND v."privateObjectKey"=a."privateObjectKey" AND v."byteSize"=a."byteSize"
    LEFT JOIN "AssetVersion" corrected ON corrected."assetId"=a.id AND corrected."workspaceId"=a."workspaceId"
      AND corrected.version=3 AND corrected."privateObjectKey"='private/'||a."workspaceId"||'/'||a.id||'-marked-v3.webp'
      AND corrected."mimeType"='image/webp' AND corrected.sha256 IS NOT NULL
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
      metadata: { ids, copy, language,version, ...(isBatch ? {batch:true,permissions:2} : {}) },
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

async function scopedPresentation(db:Reader,workspaceId:string,projectId:string,jobId:string) {
  const [presentation]=await db.$queryRaw<{brief:string|null;refined:string|null;ratio:string;source:string|null;digest:string|null;principal:string}[]>`
    SELECT CASE WHEN e.metadata#>>'{manifest,briefRecord}'='v1' THEN private.value::jsonb->>'prompt'
        ELSE e.metadata#>>'{manifest,prompt}' END AS brief,
      CASE WHEN e.metadata#>>'{manifest,briefRecord}'='v1' THEN private.value::jsonb->>'refinedPrompt'
        ELSE e.metadata#>>'{manifest,refinedPrompt}' END AS refined,
      e.metadata->'manifest'->>'ratio' AS ratio,
      j."sourceAssetId" AS source,e.metadata->'manifest'->'source'->0->>'digest' AS digest,g."emailHash" AS principal
    FROM "RenderJob" j JOIN "GuestStudioAttempt" g ON g."jobId"=j.id
    JOIN "AuditEvent" e ON e.action='studio.render.batch.admitted' AND e."workspaceId"=j."workspaceId"
      AND e."targetId"=j."projectId" AND e.metadata->>'digest'=j."submissionSettings"->>'manifestDigest'
      AND (e.metadata->'children') ? j.id AND e.metadata->'manifest'->>'principal'=g."emailHash"
    LEFT JOIN "Verification" private ON private.id=${renderBriefPrefix}||(e.metadata#>>'{manifest,requestId}')
      AND private."expiresAt">NOW() AND e.metadata#>>'{manifest,briefRecord}'='v1'
    WHERE j.id=${jobId} AND j."workspaceId"=${workspaceId} AND j."projectId"=${projectId}`;
  return presentation;
}

async function comparisonSource(db:Reader,scope:{workspaceId:string;projectId:string},presentation:Awaited<ReturnType<typeof scopedPresentation>>) {
  if (!presentation?.source || !presentation.digest) return undefined;
  try {
    const [revision]=await renderSourceRevisions(db,scope,[presentation.source],presentation.principal);
    if (revision.digest!==presentation.digest) return undefined;
  } catch(error) {
    if (error instanceof RenderError && error.status===403) return undefined;
    throw error;
  }
  const [source]=await db.$queryRaw<{key:string;sha256:string;byteSize:bigint}[]>`
    SELECT "privateObjectKey" AS key,sha256,"byteSize" FROM "Asset"
    WHERE id=${presentation.source} AND "workspaceId"=${scope.workspaceId} AND "projectId"=${scope.projectId}
      AND "privateObjectKey"='private/'||"workspaceId"||'/'||id||'.webp'
      AND state='VALIDATED' AND "mimeType"='image/webp' AND sha256=${presentation.digest}`;
  return source && {...source,byteSize:Number(source.byteSize)};
}

export async function readCollectionGrant(db:Pick<PrismaClient,"auditEvent"|"$queryRaw">,grantId:string,index?:unknown,kind:"output"|"input"="output") {
  const grant = await db.auditEvent.findFirst({
    where: {
      id: grantId,
      action,
      occurredAt: { gt: new Date(Date.now() - 30*86400000) },
    },
  });
  if (!grant || (!(grant.metadata as {batch?:boolean})?.batch && grant.occurredAt.getTime() <= Date.now()-86400000)) throw missing();
  if (await collectionVersion(db,grant.workspaceId,grant.targetId) !== ((grant.metadata as {version?:number}).version ?? 0)) throw missing();
  const {ids,permissions} = grant.metadata as { ids: string[]; permissions?:number };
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
    if (kind==="input") {
      if (permissions!==2) throw missing();
      const source=await comparisonSource(db,{workspaceId:scope.workspaceId,projectId:item.projectId},
        await scopedPresentation(db,scope.workspaceId,item.projectId,item.jobId));
      if (!source) throw missing();
      return source;
    }
    return { key: item.key, sha256:item.sha256, byteSize:Number(item.byteSize) };
  }
  const items = await Promise.all((await watermarkedResults(db, scope, ids, true)).map(
    async ({index,tool,width,height,createdAt,expiresAt,jobId,projectId}) => {
      const basic={index,tool,width,height,createdAt,expiresAt};
      if (permissions!==2) return basic;
      const presentation=await scopedPresentation(db,scope.workspaceId,projectId,jobId);
      if (!presentation) return basic;
      return {...basic,renderId:jobId,brief:presentation.brief,refined:presentation.refined,model:"Prajñā Lite",
        ratio:presentation.ratio,hasInput:Boolean(await comparisonSource(db,{workspaceId:scope.workspaceId,projectId},presentation)),
        canRework:Boolean(presentation.brief)};
    },
  ));
  return { items, collection: grantId };
}
