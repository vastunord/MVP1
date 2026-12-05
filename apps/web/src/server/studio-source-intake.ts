import { createHash, randomUUID } from "node:crypto";
import sharp from "sharp";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { MAX_IMAGE_BYTES, IMAGE_TYPES } from "../lib/image-upload-policy.ts";
import { maxRenderInputs } from "../lib/render-entitlement.ts";
import { RenderError } from "./mnml.ts";
import { draftProjectPrefix,draftRecordPrefix,guestSession,guestToken,validGuestToken,tokenHash } from "./guest-studio.ts";

type Selection = {digest:string;size:number;type:string;basis:"owned"};
export const draftLifetimeSeconds = 31 * 86400;
export const draftCookie = "__Host-vn-studio-draft";
const draftResumePrefix = draftRecordPrefix+"resume:";
type DraftReader=Pick<PrismaClient,"$queryRaw"|"verification"|"auditEvent">;

async function draftBelongsTo(db:DraftReader, workspaceId:string, hash:string, principal:string) {
  return Boolean(await db.auditEvent.count({where:{id:"studio-draft:"+hash,workspaceId,
    action:"studio.draft.created",metadata:{path:["principal"],equals:principal}}}));
}

export async function resolveStudioDraft(db:DraftReader, token:unknown, principal:string) {
  if (!validGuestToken(token)) return null;
  const tokenKey=tokenHash(token);
  const alias=await db.verification.findFirst({where:{id:draftResumePrefix+tokenKey,identifier:principal,expiresAt:{gt:new Date()}},
    select:{value:true}});
  const sessionHash=alias?.value ?? tokenKey;
  const scope=await guestSession(db,sessionHash);
  return scope && await draftBelongsTo(db,scope.workspaceId,sessionHash,principal) ? {...scope,sessionHash} : null;
}
export function intakeSelection(value:unknown): Selection[] {
  if (!Array.isArray(value) || value.length<1 || value.length>maxRenderInputs) throw new RenderError(400,"Choose one to three images");
  return value.map(item => {
    if (!item || item.basis!=="owned" || !/^[a-f0-9]{64}$/.test(item.digest) ||
      !Number.isSafeInteger(item.size) || item.size<1 || item.size>MAX_IMAGE_BYTES || !IMAGE_TYPES.some(t=>t===item.type))
      throw new RenderError(400,"Private upload permission is required for every selected image");
    return {digest:item.digest,size:item.size,type:item.type,basis:"owned"};
  });
}
export async function prepareSourceBatch(tx:Prisma.TransactionClient,emailHash:string,selection:Selection[],previous?:string,
  rework?:{workspaceId:string;projectId:string}) {
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(73612019::bigint)`;
  const [usage]=await tx.$queryRaw<{total:number;owner:number}[]>`
    SELECT count(*)::int AS total,count(*) FILTER(WHERE metadata->>'principal'=${emailHash})::int AS owner
    FROM "AuditEvent" WHERE action='studio.source.requested'
    AND "occurredAt">=(clock_timestamp() AT TIME ZONE 'UTC')-interval '24 hours'`;
  if (usage.total+selection.length>500 || usage.owner+selection.length>15) throw new RenderError(429,"Private upload capacity reached");
  let scope=await resolveStudioDraft(tx,previous,emailHash);
  if (rework && (scope?.workspaceId!==rework.workspaceId || scope.projectId!==rework.projectId)) scope=null;
  const token=scope && previous ? previous : guestToken();
  const sessionHash=tokenHash(token);
  const expiresAt=new Date(Date.now()+draftLifetimeSeconds*1000);
  if (!scope) {
    const drafts = await tx.auditEvent.count({where:{action:"studio.draft.created",
      occurredAt:{gte:new Date(Date.now()-86400000)},metadata:{path:["principal"],equals:emailHash}}});
    if (drafts>=10) throw new RenderError(429,"Private draft capacity reached");
    if (rework) {
      const existing=await tx.guestStudioSession.findUnique({where:{projectId:rework.projectId}});
      if (!existing || existing.workspaceId!==rework.workspaceId ||
        !await draftBelongsTo(tx,existing.workspaceId,existing.keyHash,emailHash))
        throw new RenderError(403,"The saved project is unavailable");
      // Keep the durable session referenced by past jobs and issue a separate browser token.
      await tx.verification.create({data:{id:draftResumePrefix+sessionHash,identifier:emailHash,value:existing.keyHash,expiresAt}});
      scope={workspaceId:existing.workspaceId,projectId:existing.projectId,sessionHash:existing.keyHash};
    } else {
      const workspace=await tx.workspace.create({data:{name:"Private Studio"}});
      const project=await tx.project.create({data:{workspaceId:workspace.id,name:"Private design exploration"}});
      scope={workspaceId:workspace.id,projectId:project.id,sessionHash};
      await tx.guestStudioSession.create({data:{keyHash:sessionHash,workspaceId:scope.workspaceId,projectId:scope.projectId,expiresAt}});
    }
    await tx.auditEvent.create({data:{id:"studio-draft:"+sessionHash,workspaceId:scope.workspaceId,action:"studio.draft.created",
      targetType:"project",targetId:scope.projectId,metadata:{principal:emailHash}}});
  }
  if (rework) {
    const id=draftProjectPrefix+scope.sessionHash;
    await tx.verification.upsert({where:{id},create:{id,identifier:emailHash,value:"renewed",expiresAt},update:{expiresAt}});
    await tx.verification.updateMany({where:{id:draftResumePrefix+sessionHash,identifier:emailHash,expiresAt:{lt:expiresAt}},data:{expiresAt}});
  }
  const ids:string[]=[];
  for (const item of selection) {
    const id=randomUUID();
    await tx.auditEvent.create({data:{id:"studio-upload:"+id,workspaceId:scope.workspaceId,action:"studio.source.requested",targetType:"asset",
      targetId:id,metadata:{...item,principal:emailHash,sessionHash,projectId:scope.projectId,policy:"private-intake-v1"}}});
    ids.push(id);
  }
  return {token,ids};
}

export async function receiveSource(db:PrismaClient,sessionHash:string,emailHash:string,id:string,
  photo:{bytes:Buffer;size:number;contentType:string},store:(key:string,data:Buffer)=>Promise<void>) {
  const receivedHash=createHash("sha256").update(photo.bytes).digest("hex");
  return db.$transaction(async tx=>{
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"studio-upload:"+id},0))`;
    const intent=await tx.auditEvent.findUnique({where:{id:"studio-upload:"+id}});
    const meta=intent?.metadata as (Selection & {principal:string;sessionHash:string;projectId:string;policy:string})|null;
    if (!intent || !meta || intent.occurredAt.getTime()+600000<=Date.now() || meta.principal!==emailHash ||
      meta.sessionHash!==sessionHash || meta.policy!=="private-intake-v1" || meta.basis!=="owned" ||
      meta.digest!==receivedHash || meta.size!==photo.size || meta.type!==photo.contentType) throw new RenderError(403,"Invalid upload capability");
    const prior=await tx.asset.findUnique({where:{id}});
    if (prior) {
      if(prior.state!=="VALIDATED" || prior.workspaceId!==intent.workspaceId) throw new RenderError(409,"Revision unavailable");
      return {id};
    }
    const {data,info}=await sharp(photo.bytes,{limitInputPixels:16000000,failOn:"error"}).rotate().webp({quality:92}).toBuffer({resolveWithObject:true});
    const key="private/"+intent.workspaceId+"/"+id+".webp";
    const digest=createHash("sha256").update(data).digest("hex");
    await store(key,data);
    await tx.asset.create({data:{id,workspaceId:intent.workspaceId,projectId:meta.projectId,privateObjectKey:key,
      state:"VALIDATED",mimeType:"image/webp",byteSize:data.length,sha256:digest,width:info.width,height:info.height,
      versions:{create:{version:1,privateObjectKey:key,mimeType:"image/webp",byteSize:data.length,sha256:digest}}}});
    await tx.auditEvent.create({data:{id:"studio-declaration:"+id,workspaceId:intent.workspaceId,action:"studio.source.declared",
      targetType:"asset",targetId:id,metadata:{basis:"SELF_DECLARED",principal:emailHash,policy:meta.policy,
        receivedHash,workingHash:digest,scope:["private-storage","technical-validation"],purpose:"private-design-exploration"}}});
    return {id};
  },{timeout:20000});
}

// A durable intent exists before storage writes, including interrupted writes. This
// cleanup preserves open jobs and the comparison window of completed results.
export async function expireStagedSource(db:PrismaClient,remove:(key:string)=>Promise<void>) {
  return db.$transaction(async tx=>{
    const [item]=await tx.$queryRaw<{id:string;workspace:string}[]>`SELECT i."targetId" AS id,i."workspaceId" AS workspace
      FROM "AuditEvent" i WHERE i.action='studio.source.requested' AND i.id='studio-upload:'||i."targetId"
      AND i."occurredAt"<=(clock_timestamp() AT TIME ZONE 'UTC')-interval '24 hours'
      AND NOT EXISTS(SELECT FROM "AuditEvent" done WHERE done.id='studio-source-purged:'||i."targetId")
      AND NOT EXISTS(SELECT FROM "RenderJob" j
        WHERE j."projectId"=i.metadata->>'projectId' AND (
          j."sourceAssetId"=i."targetId" OR (j."submissionSettings"->'referenceIds') ? i."targetId")
        AND (j.state IN ('QUEUED','RUNNING') OR j."updatedAt">(clock_timestamp() AT TIME ZONE 'UTC')-interval '30 days'))
      AND NOT EXISTS(SELECT FROM "Asset" a WHERE a.id=i."targetId" AND a."retentionUntil">NOW())
      ORDER BY i."occurredAt" LIMIT 1`;
    if (!item) return false;
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"studio-upload:"+item.id},0))`;
    if (await tx.auditEvent.findUnique({where:{id:"studio-source-purged:"+item.id}})) return false;
    await tx.$queryRaw`SELECT id FROM "Asset" WHERE id=${item.id} FOR UPDATE`;
    const [linked]=await tx.$queryRaw<{exists:boolean}[]>`
      SELECT EXISTS(SELECT FROM "RenderJob" j WHERE
        (j."sourceAssetId"=${item.id} OR (j."submissionSettings"->'referenceIds') ? ${item.id})
        AND (j.state IN ('QUEUED','RUNNING') OR j."updatedAt">(clock_timestamp() AT TIME ZONE 'UTC')-interval '30 days')
        UNION ALL SELECT FROM "Asset" a WHERE a.id=${item.id} AND a."retentionUntil">NOW())`;
    if (linked.exists) return false;
    await remove("private/"+item.workspace+"/"+item.id+".webp");
    await tx.asset.updateMany({where:{id:item.id,workspaceId:item.workspace},data:{state:"DELETED"}});
    await tx.auditEvent.create({data:{id:"studio-source-purged:"+item.id,workspaceId:item.workspace,
      action:"studio.source.storage-purged",targetType:"asset",targetId:item.id}});
    return true;
  },{timeout:15000});
}
