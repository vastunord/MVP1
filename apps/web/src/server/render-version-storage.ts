import { createHash } from "node:crypto";
import { get, put } from "@vercel/blob";
import sharp from "sharp";
import type { PrismaClient, RenderJob } from "@/generated/prisma/client";
import {
  correctedRenderKey, galleryExportTransform, galleryWatermarkPolicy,
  isRenderMasterKey, renderMasterIntentId, renderMasterKey, renderMasterReadyId, renderMasterTransform,
} from "../lib/render-output-policy.ts";
import { brandGalleryRender, verifiedRenderQr } from "./render-brand-export.ts";
import { readStoredExportBytes, verifiedExportBytes } from "./export-bytes.ts";

type ReadableVersion = { privateObjectKey: string; sha256: string | null; byteSize: bigint; mimeType: string };
type MarkedAsset = ReadableVersion & { id: string; workspaceId: string };
export const outputHash = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

export async function currentMarkedExport(db: Pick<PrismaClient, "assetVersion">, asset: MarkedAsset): Promise<ReadableVersion> {
  if (asset.mimeType !== "image/webp" || asset.privateObjectKey !== `private/${asset.workspaceId}/${asset.id}.webp`) return asset;
  const corrected = await db.assetVersion.findFirst({
    where: { assetId: asset.id, workspaceId: asset.workspaceId, version: 3, mimeType: "image/webp",
      privateObjectKey: correctedRenderKey(asset.workspaceId, asset.id), sha256: { not: null } },
    select: { privateObjectKey: true, sha256: true, byteSize: true, mimeType: true },
  });
  return corrected ?? asset;
}

export async function privateRenderObject(key: string) {
  const result = await get(key, {
    access: "private", useCache: false, token: process.env.BLOB_READ_WRITE_TOKEN,
    abortSignal: AbortSignal.timeout(10000),
  });
  return result?.statusCode === 200 ? result.stream : null;
}

export async function writePrivateRenderObject(key:string,data:Buffer,mime:string) {
  await put(key,data,{access:"private",token:process.env.BLOB_READ_WRITE_TOKEN,
    addRandomSuffix:false,allowOverwrite:true,contentType:mime,abortSignal:AbortSignal.timeout(10000)});
}

export async function readVerifiedMaster(
  key: string,
  size: number,
  sha256: string,
  read: typeof privateRenderObject = privateRenderObject,
) {
  const stream = await read(key);
  return stream ? Buffer.from(await verifiedExportBytes(stream, size, sha256)) : null;
}

type OutputOwner = Pick<RenderJob, "id" | "workspaceId"> & { outputAssetId: string };
type MasterMetadata = {
  jobId: string; version: 1; mimeType: "image/webp"; width: number; height: number;
  byteSize: number; sha256: string; transform: string; providerSha256: string;
};

export function masterMetadata(jobId:string, data:Buffer, width:number, height:number, provider:Buffer):MasterMetadata {
  return {jobId,version:1,mimeType:"image/webp",width,height,byteSize:data.length,sha256:outputHash(data),
    transform:renderMasterTransform,providerSha256:outputHash(provider)};
}

export async function readMasterIntent(db:Pick<PrismaClient,"auditEvent">, row:OutputOwner) {
  const intent = await db.auditEvent.findUnique({
    where:{id:renderMasterIntentId(row.outputAssetId)},
    select:{action:true,workspaceId:true,metadata:true},
  });
  if (!intent || intent.workspaceId!==row.workspaceId || intent.action!=="render.master.prepared") return null;
  const metadata = intent.metadata as MasterMetadata | null;
  if (!metadata || metadata.jobId!==row.id || metadata.version!==1 || metadata.mimeType!=="image/webp" ||
      !Number.isSafeInteger(metadata.byteSize) || !Number.isSafeInteger(metadata.width) ||
      !Number.isSafeInteger(metadata.height) || !/^[a-f0-9]{64}$/.test(metadata.sha256)) throw Error("Invalid stored master intent");
  return metadata;
}

export async function saveRenderMaster(db:PrismaClient,row:OutputOwner,metadata:MasterMetadata,write:()=>Promise<unknown>,repairMissing=false) {
  const fields={workspaceId:row.workspaceId,targetType:"asset",targetId:row.outputAssetId,metadata};
  await db.auditEvent.createMany({skipDuplicates:true,data:{
    ...fields,id:renderMasterIntentId(row.outputAssetId),action:"render.master.prepared",
  }});
  return db.$transaction(async tx=>{
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext(${row.id})::bigint)`;
    const job=await tx.renderJob.findUniqueOrThrow({where:{id:row.id},select:{state:true}});
    if (job.state!=="RUNNING") return;
    const intent=await readMasterIntent(tx,row);
    if (intent?.sha256!==metadata.sha256) throw Error("Provider output does not match the existing master");
    const id=renderMasterReadyId(row.outputAssetId);
    const recorded=await tx.auditEvent.count({where:{id}});
    if (!recorded || repairMissing) await write();
    if (!recorded)
      await tx.auditEvent.create({data:{...fields,id,action:"render.master.created"}});
  }, {timeout:15000});
}

export function storedRenderMaster(row:OutputOwner,metadata:MasterMetadata,read:typeof privateRenderObject) {
  return readVerifiedMaster(renderMasterKey(row.workspaceId,row.outputAssetId),metadata.byteSize,metadata.sha256,read);
}

export async function recordExportRetry(db:PrismaClient,row:OutputOwner,stage:"master"|"marked") {
  await db.auditEvent.createMany({skipDuplicates:true,data:{
    id:`studio-render-export-retry:${row.outputAssetId}:${stage}`,workspaceId:row.workspaceId,targetType:"asset",
    targetId:row.outputAssetId,action:"render.export.retry-pending",metadata:{jobId:row.id,stage},
  }});
}

type HistoricalExportStorage = {
  read: typeof privateRenderObject;
  write: (key: string, data: Buffer, mime: string) => Promise<unknown>;
};

// Version 2 remains intact for older releases and previously reviewed publication.
// Current private readers may resolve only the specifically versioned replacement.
export async function correctRetainedGalleryExport(db: PrismaClient, io: HistoricalExportStorage) {
  return db.$transaction(async tx => {
    const [row] = await tx.$queryRaw<Array<{
      assetId: string; workspaceId: string; jobId: string; transformed: boolean;
      width: number; height: number; key: string; size: bigint; sha256: string | null;
    }>>`
      SELECT a.id AS "assetId",a."workspaceId",j.id AS "jobId",j."sourceAssetId" IS NOT NULL AS transformed,
        a.width,a.height,m."privateObjectKey" AS key,m."byteSize" AS size,m.sha256
      FROM "AuditEvent" ready JOIN "Asset" a ON a.id=ready."targetId" AND a."workspaceId"=ready."workspaceId"
      JOIN "RenderJob" j ON j."outputAssetId"=a.id AND j."workspaceId"=a."workspaceId" AND j."projectId"=a."projectId"
      JOIN "Project" p ON p.id=j."projectId" AND p."workspaceId"=j."workspaceId" AND p."archivedAt" IS NULL AND p."deletedAt" IS NULL
      JOIN "AssetVersion" m ON m."assetId"=a.id AND m."workspaceId"=a."workspaceId" AND m.version=1 AND m."mimeType"='image/webp'
      JOIN "AssetVersion" v ON v."assetId"=a.id AND v."workspaceId"=a."workspaceId" AND v.version=2
        AND v."privateObjectKey"=a."privateObjectKey" AND v.sha256=a.sha256 AND v."byteSize"=a."byteSize"
      WHERE ready.id='studio-private-ready:'||a.id AND ready.action='studio.result.private-ready'
        AND ready."occurredAt">(clock_timestamp() AT TIME ZONE 'UTC')-interval '30 days'
        AND a.state='VALIDATED' AND a."mimeType"='image/webp' AND a.width>0 AND a.height>0
        AND (a."ownerId" IS NULL OR EXISTS (SELECT FROM "User" u WHERE u.id=a."ownerId" AND u."deletionRequestedAt" IS NULL))
        AND a."privateObjectKey"='private/'||a."workspaceId"||'/'||a.id||'.webp'
        AND m."privateObjectKey"='private/'||a."workspaceId"||'/'||a.id||'-master.webp'
        AND j.state='SUCCEEDED' AND j."submissionSettings"->>'outputPolicy'=${galleryWatermarkPolicy}
        AND NOT EXISTS (SELECT FROM "AssetVersion" fixed WHERE fixed."assetId"=a.id AND fixed.version=3)
        AND NOT EXISTS (SELECT FROM "AuditEvent" unavailable WHERE unavailable."targetId"=a.id
          AND unavailable."workspaceId"=a."workspaceId" AND unavailable.action='render.export.correction-unavailable'
          AND unavailable."occurredAt">(clock_timestamp() AT TIME ZONE 'UTC')-interval '1 day')
      ORDER BY ready."occurredAt",a.id LIMIT 1 FOR UPDATE OF a SKIP LOCKED`;
    if (!row) return "none";
    const fields = { workspaceId: row.workspaceId, targetType: "asset", targetId: row.assetId };
    const mimeType = "image/webp";
    const byteSize = Number(row.size);
    const key = correctedRenderKey(row.workspaceId, row.assetId);
    let master: Buffer;
    let data: Buffer;
    let qr:Awaited<ReturnType<typeof verifiedRenderQr>>;
    try {
      if (!isRenderMasterKey(row.key, row.workspaceId, row.assetId)) throw Error("Invalid render master");
      const stream = await io.read(row.key);
      if (!stream) throw Error("Master unavailable");
      master = Buffer.from(row.sha256
        ? await verifiedExportBytes(stream, byteSize, row.sha256)
        : await readStoredExportBytes(stream, byteSize));
      const metadata = await sharp(master, {limitInputPixels: 40_000_000}).metadata();
      if (metadata.format !== "webp" || metadata.width !== row.width || metadata.height !== row.height) throw Error("Invalid render master");
      data = await brandGalleryRender(master, row.width, row.height, row.assetId, row.transformed);
      qr = await verifiedRenderQr(data,row.width,row.height);
      if (!qr.verified) throw Error("Encoded render contact QR could not be verified");
      await io.write(key, data, mimeType);
    } catch {
      await tx.auditEvent.create({data: {...fields,action:"render.export.correction-unavailable",metadata:{jobId:row.jobId}}});
      return "unavailable";
    }
    const sha256 = outputHash(data);
    await tx.assetVersion.create({
      data: { assetId: row.assetId, workspaceId: row.workspaceId, version: 3,
        privateObjectKey: key, mimeType, sha256, byteSize: data.length },
    });
    await tx.auditEvent.create({data: {...fields,action:"render.export.created",
      metadata:{jobId:row.jobId,version:3,mimeType,width:row.width,height:row.height,byteSize:data.length,sha256,
        transform:galleryExportTransform,qr,
        master:{version:1,mimeType,width:row.width,height:row.height,byteSize,sha256:outputHash(master),transform:renderMasterTransform}}}});
    return "corrected";
  }, { timeout: 20000 });
}
