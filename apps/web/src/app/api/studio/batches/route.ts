import { get } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";
import { authBaseUrl, isTrustedMutationOrigin } from "@/server/auth-readiness";
import { createDatabase } from "@/server/db";
import { verifiedExportBytes } from "@/server/export-bytes";
import { guestIdentity, guestSession, studioMailbox, tokenHash, validGuestToken } from "@/server/guest-studio";
import { jobIdPattern, mnmlConfig, RenderError } from "@/server/mnml";
import { verifyTestRenderQuote } from "@/server/mnml-test-quote";
import { intakeQuota, IntakeLimited } from "@/server/intake";
import { resultExpiry } from "@/server/private-result-expiry";
import { isProductionDatabase, productionStore } from "@/server/production-target";
import { requestBody } from "@/server/request-auth";
import { guestActivation } from "@/server/studio-activation";
import { advanceGuestBatch, admitGuestBatch, batchStatus, guestBatchRequest, findOwnedGuestBatch, ownedGuestBatch, checkBatchReplay } from "@/server/studio-batches";
import { CaptchaUsed, consumeEmailChallenge, emailChallenge, generationAction, generationCaptchaCookie, turnstileSettings, verifyEmailChallenge } from "@/server/studio-challenge";
import { mailboxCookie } from "@/server/studio-mailbox";
import { draftCookie } from "@/server/studio-source-intake";

export const maxDuration = 60;
const headers = {"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
const reply = (value: unknown, status=200) => NextResponse.json(value,{status,headers});

async function handle(request:NextRequest,write:boolean) {
  // Serving a previously admitted result does not depend on a new budget or a
  // current submission switch. The pinned runtime and verified owner still apply.
  const origin=authBaseUrl();
  if (origin !== "https://vastunord-web.vercel.app" || process.env.VERCEL_ENV !== "production" ||
      process.env.APP_ENV !== "production" || process.env.VERCEL_PROJECT_ID !== "prj_LyZA1xMnM4efg5U8SIAfGD4GIDc0" ||
      !isProductionDatabase(process.env.DATABASE_URL) || process.env.BLOB_STORE_ID !== productionStore)
    return reply({error:"Private Studio unavailable"},503);
  if (write && !isTrustedMutationOrigin(request.headers.get("origin"),origin)) return reply({error:"Invalid origin"},403);
  const draft=request.cookies.get(draftCookie)?.value;
  const mailboxToken=request.cookies.get(mailboxCookie)?.value;
  if (!validGuestToken(draft) || !validGuestToken(mailboxToken)) return reply({error:"Verified mailbox required"},401);
  const secret=process.env.BETTER_AUTH_SECRET ?? "";
  const db=createDatabase();
  try {
    const sessionHash=tokenHash(draft);
    const scope=await guestSession(db,sessionHash);
    const principal=await studioMailbox(db,mailboxToken);
    if (!scope || !principal || !await db.auditEvent.count({where:{id:"studio-draft:"+sessionHash,workspaceId:scope.workspaceId,
      action:"studio.draft.created",metadata:{path:["principal"],equals:principal}}})) return reply({error:"Verify the mailbox for this draft"},401);
    const actor={workspaceId:scope.workspaceId,userId:"",guest:{sessionHash,mailboxToken,ipHash:""}};
    const activation=guestActivation();
    const provider=mnmlConfig();
    const action=request.nextUrl.searchParams.get("action");
    if (!write || action==="advance") {
      const id=request.nextUrl.searchParams.get("id");
      if (!id || !jobIdPattern.test(id)) return reply({error:"Invalid batch"},400);
      const batch=await ownedGuestBatch(db,actor,scope.projectId,principal,id);
      if (action==="asset" && !write) {
        const assetId=request.nextUrl.searchParams.get("asset");
        const source=batch.manifest.source.some(item=>item.id===assetId);
        const output=source ? null : (await batchStatus(db,batch)).find(job=>job.asset===assetId);
        if (!assetId || (!source && !output)) throw new RenderError(404,"Private image unavailable");
        const asset=await db.asset.findFirst({where:{id:assetId,workspaceId:scope.workspaceId,projectId:scope.projectId,state:"VALIDATED",ownerId:null}});
        const expiry=output && await resultExpiry(db,assetId);
        if (!asset?.sha256 || (expiry && +expiry<=Date.now())) throw new RenderError(404,"Private image unavailable");
        const blob=await get(asset.privateObjectKey,{access:"private",storeId:productionStore,useCache:false});
        if (!blob || blob.statusCode!==200) throw new RenderError(404,"Private image unavailable");
        if (blob.blob.size!==Number(asset.byteSize) || blob.blob.contentType!==asset.mimeType) {
          await blob.stream.cancel();
          throw new RenderError(503,"Private export integrity check failed");
        }
        const bytes=await verifiedExportBytes(blob.stream,Number(asset.byteSize),asset.sha256);
        return new Response(bytes,{headers:{...headers,"Content-Type":asset.mimeType,"Content-Length":String(asset.byteSize),
          ...(request.nextUrl.searchParams.has("download") ? {"Content-Disposition":'attachment; filename="VastuNord.webp"'} : {})}});
      }
      if (write && provider) {
        const allowed=Boolean(activation && (activation.mode==="public" ||
          principal===guestIdentity("email",process.env.VN_STUDIO_TEST_EMAIL ?? "",secret)));
        return reply({jobs:await advanceGuestBatch(db,{key:provider.key,fundingSource:"noncommercial",
          campaignId:activation?.budget ?? batch.budget,quoteMicrousd:batch.manifest.quote},actor,batch,allowed)});
      }
      return reply({jobs:await batchStatus(db,batch)});
    }
    if (!activation || !provider || (activation.mode==="controlled" &&
        principal!==guestIdentity("email",process.env.VN_STUDIO_TEST_EMAIL ?? "",secret)))
      return reply({error:"Funded guest rendering unavailable"},503);
    if (request.headers.get("content-type")?.split(";")[0]!=="application/json") return reply({error:"Invalid request"},415);
    const {token,binding,...fields}=await requestBody(request);
    const input=guestBatchRequest(fields);
    const identity=JSON.stringify([sessionHash,principal,input]);
    if (action==="challenge") {
      const challenge=emailChallenge(identity,secret,undefined,Date.now(),generationAction);
      const response=reply({binding:challenge.binding});
      response.cookies.set(generationCaptchaCookie,challenge.nonce,{httpOnly:true,secure:true,sameSite:"strict",path:"/",maxAge:300});
      return response;
    }
    if (action!=="admit") return reply({error:"Invalid operation"},400);
    const prior=await findOwnedGuestBatch(db,actor,scope.projectId,principal,input.id);
    if (prior) {
      checkBatchReplay(prior,input);
      return reply({id:input.id},202);
    }
    const [receipt,quote]=await Promise.all([
      verifyEmailChallenge(turnstileSettings(process.env)!,identity,secret,request.cookies.get(generationCaptchaCookie)?.value,
        binding,token,fetch,Date.now(),generationAction),
      verifyTestRenderQuote(provider.key,fetch,Math.max(0,input.ids.length-1),input.count),
    ]);
    if (!receipt) return reply({error:"Complete human verification for this batch"},403);
    actor.guest.ipHash=guestIdentity("ip",request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ?? "",secret);
    await admitGuestBatch(db,{key:provider.key,campaignId:activation.budget,fundingSource:"noncommercial",quoteMicrousd:quote},
      actor,scope.projectId,principal,input,async tx=>{
        await intakeQuota(tx,request,"guest-delivery");
        await consumeEmailChallenge(tx,receipt);
      },activation.scope);
    return reply({id:input.id},202);
  } catch (error) {
    if (error instanceof RenderError) return reply({error:error.message},error.status);
    if (error instanceof CaptchaUsed || error instanceof IntakeLimited) return reply({error:"Verification used or rate limited"},429);
    return reply({error:"Private Studio unavailable"},503);
  } finally {
    await db.$disconnect();
  }
}
export const GET=(request:NextRequest)=>handle(request,false);
export const POST=(request:NextRequest)=>handle(request,true);
