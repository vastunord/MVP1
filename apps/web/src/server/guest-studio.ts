import { createHash, createHmac, randomBytes } from "node:crypto";
import { isIP } from "node:net";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { RenderError } from "./mnml.ts";
import { dailyFreeRenderLimit } from "../lib/render-entitlement.ts";

type Reader = Pick<PrismaClient, "$queryRaw">;
export const guestCookie = "__Host-vn-guest";
export const guestToken = () => randomBytes(32).toString("base64url");
export const validGuestToken = (value: unknown): value is string => typeof value === "string" && /^[\w-]{43}$/.test(value);
export const tokenHash = (value: string) => createHash("sha256").update(value).digest("hex");
export function validDeliveryEmail(value:string) {
  const at=value.lastIndexOf("@"), local=value.slice(0,at), domain=value.slice(at+1);
  return at>0 && value.length<=254 && local.length<=64 && !local.includes("..") && !local.startsWith(".") && !local.endsWith(".")
    && /^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+$/i.test(local) && domain.includes(".")
    && domain.split(".").every(label=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label));
}
export function guestIdentity(kind: "ip" | "email", value: string, secret: string) {
  const normalized = value.trim().toLowerCase();
  if (secret.length < 32) throw new RenderError(503,"Guest service unavailable");
  if (kind === "ip" ? !isIP(normalized) : !validDeliveryEmail(normalized))
    throw new RenderError(400,"Invalid guest identity");
  const key = kind === "ip" && isIP(normalized) === 6
    ? new URL("http://["+normalized+"]/").hostname : normalized;
  return createHmac("sha256",secret).update("guest-studio:"+kind+":"+key).digest("hex");
}
export type GuestScope = {sessionHash:string;ipHash:string;mailboxToken?:string};
export async function guestSession(db: Reader, hash: string) {
  const [scope] = await db.$queryRaw<{projectId:string;workspaceId:string}[]>`SELECT s."projectId",s."workspaceId"
    FROM "GuestStudioSession" s JOIN "Project" p ON p.id=s."projectId" AND p."workspaceId"=s."workspaceId"
    JOIN "Workspace" w ON w.id=p."workspaceId" WHERE s."keyHash"=${hash} AND s."expiresAt">now()
    AND w."personalOwnerId" IS NULL AND p."deletedAt" IS NULL AND p."archivedAt" IS NULL`;
  return scope;
}
export async function guestScopeCheck(db:Reader, guest:GuestScope, workspace:string, project:string) {
  const session=await guestSession(db,guest.sessionHash);
  if (!session || session.workspaceId!==workspace || session.projectId!==project) throw new RenderError(404,"Guest session unavailable");
}
export async function studioMailbox(db: Pick<PrismaClient, "$queryRaw">, token: unknown) {
  if (!validGuestToken(token)) return null;
  const [row] = await db.$queryRaw<{value:string}[]>`SELECT value FROM "Verification"
    WHERE id=${"vn:studio-mail:session:" + tokenHash(token)} AND "expiresAt">NOW()`;
  return row?.value ?? null;
}

export async function guestDailyAllowance(db: Reader,emailHash: string) {
  const [usage] = await db.$queryRaw<{attempts:number;completed:number;held:number}[]>`
    WITH day AS (
      SELECT ((statement_timestamp() AT TIME ZONE 'Europe/Oslo')::date::timestamp
        AT TIME ZONE 'Europe/Oslo') AT TIME ZONE 'UTC' AS start
    ), attempts AS (
      SELECT "jobId" AS id FROM "GuestStudioAttempt" WHERE "emailHash"=${emailHash}
      UNION
      SELECT "targetId" FROM "AuditEvent", day WHERE action='render.free.reserved'
        AND "occurredAt">=day.start AND metadata->>'mailboxHash'=${emailHash}
    )
    SELECT count(*)::int AS attempts, count(*) FILTER (WHERE j.state='SUCCEEDED')::int AS completed,
      count(*) FILTER (WHERE j.state IN ('QUEUED','RUNNING'))::int AS held
    FROM attempts JOIN "RenderJob" j ON j.id=attempts.id CROSS JOIN day
    WHERE j."createdAt">=day.start OR (
      j."submissionSettings"->>'manifestDigest' IS NOT NULL AND (j.state IN ('QUEUED','RUNNING') OR EXISTS (
        SELECT FROM "AuditEvent" e WHERE e.id='studio-private-ready:'||j."outputAssetId" AND e."occurredAt">=day.start
      ))
    )`;
  return {...usage,remaining:Math.max(0,dailyFreeRenderLimit-usage.attempts)};
}

export async function reserveGuestAttempt(tx: Prisma.TransactionClient, guest:GuestScope, id:string) {
  const emailHash = await studioMailbox(tx,guest.mailboxToken);
  if (!emailHash) throw new RenderError(403,"Verified mailbox required");
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"guest-session:"+guest.sessionHash},0))`;
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"guest-email:"+emailHash},0))`;
  const [other] = await tx.$queryRaw<{found:boolean}[]>`SELECT EXISTS(SELECT FROM "GuestStudioAttempt"
    WHERE "sessionHash"=${guest.sessionHash} AND "emailHash" IS DISTINCT FROM ${emailHash}) AS found`;
  if (other.found) throw new RenderError(403,"A separate verified workspace is required");
  await checkFreeRenderAllowance(tx,emailHash);
  await tx.$executeRaw`INSERT INTO "GuestStudioAttempt" ("jobId","sessionHash","ipHash")
    VALUES(${id},${guest.sessionHash},${guest.ipHash})`;
  await tx.$executeRaw`UPDATE "GuestStudioAttempt" SET "emailHash"=${emailHash} WHERE "jobId"=${id}`;
}

async function checkFreeRenderAllowance(tx: Prisma.TransactionClient, emailHash: string) {
  if (!(await guestDailyAllowance(tx,emailHash)).remaining) throw new RenderError(429,"Daily Studio limit reached");
}

export async function reserveMemberFreeRender(tx: Prisma.TransactionClient, actor: { userId:string; workspaceId:string }, id: string, email: string, secret: string) {
  const emailHash = guestIdentity("email",email,secret);
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"guest-email:"+emailHash},0))`;
  await checkFreeRenderAllowance(tx,emailHash);
  await tx.auditEvent.create({data:{workspaceId:actor.workspaceId,actorId:actor.userId,
    action:"render.free.reserved",targetType:"renderJob",targetId:id,metadata:{mailboxHash:emailHash}}});
}

export async function confirmGuestDispatch(tx: Prisma.TransactionClient, guest:GuestScope, id:string) {
  const emailHash = await studioMailbox(tx,guest.mailboxToken);
  if (!emailHash || !await tx.guestStudioAttempt.count({where:{jobId:id,sessionHash:guest.sessionHash,emailHash}}))
    throw new RenderError(403,"Verified mailbox required");
}

async function checkGuestEmailCapacity(tx:Prisma.TransactionClient,emailHash:string,claimSession:string) {
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"guest-email:"+emailHash},0))`;
  const allowance = await guestDailyAllowance(tx,emailHash);
  const [unclaimed] = await tx.$queryRaw<{count:number}[]>`
    SELECT count(*)::int AS count FROM "GuestStudioAttempt" g JOIN "RenderJob" j ON j.id=g."jobId"
    WHERE g."sessionHash"=${claimSession} AND g."emailHash" IS NULL
    AND j."createdAt">=(((statement_timestamp() AT TIME ZONE 'Europe/Oslo')::date::timestamp
      AT TIME ZONE 'Europe/Oslo') AT TIME ZONE 'UTC')`;
  if (unclaimed.count > allowance.remaining) throw new RenderError(429,"Guest email limit reached");
}

export async function reserveDelivery(tx:Prisma.TransactionClient,sessionHash:string,id:string,emailHash:string,secret:string,supportCopy=false) {
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"guest-session:"+sessionHash},0))`;
  const [job]=await tx.$queryRaw<{emailHash:string|null;supportCopy:boolean|null;delivered:boolean;expired:boolean}[]>`
    SELECT g."emailHash",g."supportCopy",g."deliveredAt" IS NOT NULL AS delivered,coalesce(g."receiptExpiresAt"<=now(),false) AS expired
    FROM "GuestStudioAttempt" g JOIN "RenderJob" j ON j.id=g."jobId" AND j.state='SUCCEEDED'
    JOIN "Asset" a ON a.id=j."outputAssetId" AND a.state='VALIDATED' AND a."ownerId" IS NULL
    AND a."workspaceId"=j."workspaceId" AND a."projectId"=j."projectId"
    WHERE g."sessionHash"=${sessionHash} AND g."jobId"=${id}`;
  if (!job || job.expired) throw new RenderError(404,"Guest result unavailable");
  if (job.supportCopy !== null && job.supportCopy !== supportCopy) throw new RenderError(409,"Delivery recipients already selected");
  const [other]=await tx.$queryRaw<{emailHash:string}[]>`SELECT "emailHash" FROM "GuestStudioAttempt"
    WHERE "sessionHash"=${sessionHash} AND "emailHash" IS NOT NULL AND "emailHash"<>${emailHash} LIMIT 1`;
  if (other || (job.emailHash && job.emailHash!==emailHash)) throw new RenderError(409,"Result delivery address is already set");
  if (!job.emailHash) {
    await checkGuestEmailCapacity(tx,emailHash,sessionHash);
    await tx.$executeRaw`UPDATE "GuestStudioAttempt" SET "emailHash"=${emailHash} WHERE "sessionHash"=${sessionHash} AND "emailHash" IS NULL`;
  }
  const token=createHmac("sha256",secret).update("guest-result:"+id+":"+emailHash).digest("base64url");
  await tx.$executeRaw`UPDATE "GuestStudioAttempt" SET "emailHash"=${emailHash},"receiptHash"=${tokenHash(token)},"supportCopy"=${supportCopy},
    "receiptExpiresAt"=coalesce("receiptExpiresAt",now()+interval '24 hours') WHERE "jobId"=${id}`;
  return {token,delivered:job.delivered};
}
