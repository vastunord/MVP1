import { createHmac, timingSafeEqual } from "node:crypto";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { tokenHash } from "./guest-studio.ts";
import { RenderError } from "./mnml.ts";
import { recordGuestRights } from "./studio-guest-rights.ts";

export const managementCookie = "__Host-vn-result-management";
export const managementPrefix = "vn:studio-mail:management:";
type Reader = Pick<PrismaClient,"$queryRaw" | "verification">;
type OwnerScope = {workspaceId:string;sessionHash:string;principal:string};
type ManagementScope = OwnerScope & {renderId:string;assetId:string};
type Result = {assetId:string;expiresAt:Date};
const missing = () => new RenderError(404,"This private management link is unavailable");

async function currentImage(db: Reader,scope:OwnerScope,renderId:string,assetId?:string) {
  const [result] = await db.$queryRaw<Result[]>`
    SELECT a.id AS "assetId", ready."occurredAt" + interval '30 days' AS "expiresAt"
    FROM "RenderJob" j
    JOIN "GuestStudioAttempt" g ON g."jobId"=j.id AND g."emailHash"=${scope.principal} AND g."sessionHash"=${scope.sessionHash}
    JOIN "Asset" a ON a.id=j."outputAssetId" AND a."workspaceId"=j."workspaceId" AND a."projectId"=j."projectId"
    JOIN "Project" p ON p.id=j."projectId" AND p."workspaceId"=j."workspaceId"
    JOIN "AuditEvent" ready ON ready.id='studio-private-ready:'||a.id AND ready."workspaceId"=a."workspaceId"
      AND ready.action='studio.result.private-ready'
    WHERE j.id=${renderId} AND j."workspaceId"=${scope.workspaceId} AND j.state='SUCCEEDED'
      AND (${assetId ?? null}::text IS NULL OR a.id=${assetId ?? null})
      AND a."ownerId" IS NULL AND a.state='VALIDATED' AND p."deletedAt" IS NULL AND p."archivedAt" IS NULL
      AND ready."occurredAt" > (clock_timestamp() AT TIME ZONE 'UTC') - interval '30 days'`;
  if (!result) throw missing();
  return result;
}

export async function reserveResultManagement(tx:Prisma.TransactionClient,scope:OwnerScope,renderId:string,secret:string) {
  if (secret.length < 32) throw missing();
  const result = await currentImage(tx,scope,renderId);
  const token = "m_" + createHmac("sha256",secret)
    .update(JSON.stringify(["studio.result.manage:v1",scope.workspaceId,scope.principal,scope.sessionHash,renderId,result.assetId]))
    .digest("base64url");
  const id = managementPrefix + tokenHash(token);
  await tx.verification.createMany({skipDuplicates:true,data:[{
    id,identifier:managementPrefix+renderId,value:JSON.stringify({...scope,renderId,assetId:result.assetId} satisfies ManagementScope),
    expiresAt:result.expiresAt,
  }]});
  return {token,expiresAt:result.expiresAt};
}

function managementMac(secret:string,grant:string) {
  return createHmac("sha256",secret).update("studio.management.session:v1:"+grant).digest();
}

export function resultManagementSession(token:unknown,secret:string) {
  if (typeof token!=="string" || !/^m_[\w-]{43}$/.test(token) || secret.length<32) throw missing();
  const grant = tokenHash(token);
  return grant+"."+managementMac(secret,grant).toString("hex");
}

function managementGrant(session:unknown,secret:string) {
  if (typeof session!=="string" || !/^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(session) || secret.length<32) throw missing();
  const [grant,mac] = session.split(".");
  if (!timingSafeEqual(managementMac(secret,grant),Buffer.from(mac,"hex"))) throw missing();
  return managementPrefix+grant;
}

async function managementScope(db:Reader,id:string) {
  const grant = await db.verification.findFirst({where:{id,expiresAt:{gt:new Date()}}});
  if (!grant) throw missing();
  const scope = JSON.parse(grant.value) as ManagementScope & {revoked?: boolean};
  if (scope.revoked) throw missing();
  const result = await currentImage(db,scope,scope.renderId,scope.assetId);
  const expiresAt = new Date(Math.min(result.expiresAt.getTime(),grant.expiresAt.getTime()));
  return {scope,expiresAt};
}

export async function readResultManagement(db:Reader,session:unknown,secret:string) {
  const {scope,expiresAt} = await managementScope(db,managementGrant(session,secret));
  return {renderId:scope.renderId,expiresAt};
}

export type ManagementDecision = "withdraw-publication" | "withdraw-processing";

export async function applyResultManagement(tx:Prisma.TransactionClient,session:unknown,secret:string,renderId:string,decision:ManagementDecision) {
  const id = managementGrant(session,secret);
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${id},0))`;
  const {scope} = await managementScope(tx,id);
  if (scope.renderId!==renderId) throw missing();
  await recordGuestRights(tx,{assetId:scope.assetId,decision,principal:scope.principal});
  if (decision==="withdraw-processing") {
    // Keep a tombstone until expiry so a replay of mail preparation cannot recreate this grant.
    await tx.verification.update({where:{id},data:{value:JSON.stringify({...scope,revoked:true})}});
  }
}
