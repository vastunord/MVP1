import { verifiedExportBytes } from "@/server/export-bytes";
import { get } from "@vercel/blob";
import { type NextRequest, NextResponse } from "next/server";
import { createDatabase } from "@/server/db";
import { intakeQuota, IntakeLimited } from "@/server/intake";
import { authBaseUrl, isTrustedMutationOrigin } from "@/server/auth-readiness";
import { requestBody } from "@/server/request-auth";
import { jobIdPattern, mnmlConfig, RenderError } from "@/server/mnml";
import { isProductionDatabase, productionStore } from "@/server/production-target";
import { syncJob } from "@/server/studio-jobs";
import { guestCookie, guestIdentity, guestSession, guestToken, reserveDelivery, tokenHash, validGuestToken } from "@/server/guest-studio";
import { sendTransactionalEmail } from "@/server/resend-delivery";
import { notificationInbox } from "@/server/mail-identity";
import type { PrismaClient } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const headers = {"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers});
async function handle(request:NextRequest,write:boolean) {
  if (process.env.VERCEL_ENV!=="production" || process.env.APP_ENV!=="production" ||
    !isProductionDatabase(process.env.DATABASE_URL) || process.env.BLOB_STORE_ID!==productionStore) return json({error:"Unavailable"},503);
  if (write && !isTrustedMutationOrigin(request.headers.get("origin"),authBaseUrl())) return json({error:"Invalid origin"},403);
  const op=request.nextUrl.searchParams.get("action") || "";
  if (write && !["","upload","deliver","receipt"].includes(op)) return json({error:"Invalid operation"},400);
  if (write && op==="upload") return json({error:"Guest uploads unavailable"},503);
  const supplied=request.cookies.get(guestCookie)?.value;
  const secret=process.env.BETTER_AUTH_SECRET || "";
  let db:PrismaClient|undefined;
  try {
    db=createDatabase();
    if (write && op==="receipt") {
      const {token}=await requestBody(request);
      if(!validGuestToken(token)) return json({error:"Unavailable"},404);
      const [asset]=await db.$queryRaw<{privateObjectKey:string;sha256:string|null;byteSize:bigint}[]>`SELECT a."privateObjectKey",a.sha256,a."byteSize" FROM "GuestStudioAttempt" g
        JOIN "RenderJob" j ON j.id=g."jobId" AND j.state='SUCCEEDED'
        JOIN "Asset" a ON a.id=j."outputAssetId" AND a."ownerId" IS NULL AND a."workspaceId"=j."workspaceId"
        AND a."projectId"=j."projectId" AND a.state='VALIDATED' AND a."mimeType"='image/webp'
        AND a."privateObjectKey"='private/'||a."workspaceId"||'/'||a.id||'.webp'
        JOIN "AssetVersion" v ON v."assetId"=a.id AND v."workspaceId"=a."workspaceId" AND v.version=2 AND v."privateObjectKey"=a."privateObjectKey"
        JOIN "Project" p ON p.id=j."projectId" AND p."workspaceId"=j."workspaceId" AND p."deletedAt" IS NULL AND p."archivedAt" IS NULL
        WHERE g."receiptHash"=${tokenHash(token)} AND g."receiptExpiresAt">now()`;
      if (!asset) return json({error:"Expired or unavailable"},404);
      return await image(asset.privateObjectKey,"image/webp",true,asset.sha256,Number(asset.byteSize));
    }
    const token=validGuestToken(supplied)?supplied:guestToken(), sessionHash=tokenHash(token);
    const scope=validGuestToken(supplied)?await guestSession(db,sessionHash):undefined;
    if (!write && op==="asset") {
      if (!scope) return json({error:"Unavailable"},404);
      const id=request.nextUrl.searchParams.get("id") || "";
      const asset=await db.asset.findFirst({where:{id,...scope,ownerId:null,state:"VALIDATED",origin:"USER"}});
      if (!asset) return json({error:"Unavailable"},404);
      return await image(asset.privateObjectKey,asset.mimeType,request.nextUrl.searchParams.get("attachment")==="1",asset.sha256,Number(asset.byteSize));
    }
    if (!write && op==="session") return json({projectId:scope?.projectId});
    if (!write) {
      if(!scope) return json([],200);
      const tool=request.nextUrl.searchParams.get("toolId"), id=request.nextUrl.searchParams.get("id");
      if(!tool || tool.length>100 || (id&&!jobIdPattern.test(id))) return json({error:"Invalid selection"},400);
      const jobs=await db.renderJob.findMany({where:{...scope,toolId:tool,...(id?{id}:{})},take:12,orderBy:{createdAt:"desc"},
        select:{id:true,toolId:true,createdAt:true,state:true,sourceAssetId:true,outputAssetId:true,providerJobId:true,submissionSettings:true}});
      return json(jobs.map(({providerJobId,...j})=>({...j,media:"image",outputAssetId:j.state==="SUCCEEDED"?j.outputAssetId:null,waitingForSubmission:j.state==="QUEUED"&&!providerJobId})));
    }
    const ipHash=guestIdentity("ip",request.headers.get("x-vercel-forwarded-for")?.split(",")[0] || "",secret);
    if (!scope) return json({error:"Guest session expired"},401);
    if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json") return json({error:"Invalid request type"},415);
    const data=await requestBody(request);
    const actor={workspaceId:scope.workspaceId,userId:"",guest:{sessionHash,ipHash}};
    if (op==="deliver") {
      if(typeof data.id!=="string" || !jobIdPattern.test(data.id) || typeof data.email!=="string" || data.consent!==true) return json({error:"Invalid delivery request"},400);
      const email=data.email.trim().toLowerCase(), emailHash=guestIdentity("email",email,secret);
      const supportCopy=data.supportCopy===true;
      const cc=supportCopy ? notificationInbox(process.env) : null;
      if (supportCopy && !cc) return json({error:"Support copy unavailable"},503);
      const jobId=data.id;
      const reservation=await db.$transaction(async tx=>{
        await intakeQuota(tx,request,"guest-delivery");
        return reserveDelivery(tx,sessionHash,jobId,emailHash,secret,supportCopy);
      });
      if(!reservation.delivered) {
        const link="https://vastunord-web.vercel.app/guest-result#"+reservation.token;
        const en=data.language==="en";
        await sendTransactionalEmail(email,en?"Your private Studio image":"Ditt private Studio-bilde",
          (en?"Open your private result within 24 hours. Keep this link private.":"Åpne det private resultatet innen 24 timer. Hold lenken privat.")+"\n\n"+link,
          "guest-result-"+jobId,cc || undefined);
        await db.$executeRaw`UPDATE "GuestStudioAttempt" SET "deliveredAt"=coalesce("deliveredAt",now()) WHERE "jobId"=${jobId} AND "sessionHash"=${sessionHash}`;
      }
      return json({sent:true});
    }
    const provider=mnmlConfig();
    if(!provider) return json({error:"Rendering unavailable"},503);
    if (data.action==="status") {
      if(typeof data.id!=="string" || !jobIdPattern.test(data.id)) return json({error:"Invalid job"},400);
      return json(await syncJob(db,provider.key,actor,scope.projectId,data.id));
    }
    return json({error:"New rendering unavailable"},503);
  } catch(error) {
    if(error instanceof RenderError)return json({error:error.message},error.status);
    if(error instanceof IntakeLimited)return json({error:"Please try again later"},429);
    return json({error:"Guest Studio unavailable"},503);
  } finally {await db?.$disconnect();}
}
async function image(key:string,mime:string,download:boolean,sha256:string|null,byteSize:number) {
  const blob=await get(key,{access:"private",useCache:false});
  if (!blob || blob.statusCode!==200) return json({error:"Unavailable"},404);
  if (blob.blob.contentType!==mime || blob.blob.size!==byteSize) {
    await blob.stream.cancel();
    return json({error:"Unavailable"},404);
  }
  const body = sha256 ? await verifiedExportBytes(blob.stream,byteSize,sha256) : blob.stream;
  return new Response(body,{headers:{...headers,"Content-Type":mime,"Content-Length":String(byteSize),
    ...(download?{"Content-Disposition":'attachment; filename="Vastu-Nord-Studio.webp"'}:{})}});
}
export const GET=(request:NextRequest)=>handle(request,false);
export const POST=(request:NextRequest)=>handle(request,true);
