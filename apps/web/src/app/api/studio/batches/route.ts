import { disposableRenderEmail, renderNetwork, studioNetworkKey } from "@/server/studio-abuse";
import { get } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";
import { authBaseUrl, isTrustedMutationOrigin } from "@/server/auth-readiness";
import { createDatabase } from "@/server/db";
import { verifiedExportBytes } from "@/server/export-bytes";
import { guestRenderAllowance, guestIdentity, guestSession, studioMailbox, tokenHash, validDeliveryEmail, validGuestToken } from "@/server/guest-studio";
import { jobIdPattern, mnmlConfig, RenderError } from "@/server/mnml";
import { verifyTestRenderQuote } from "@/server/mnml-test-quote";
import { intakeQuota, IntakeLimited } from "@/server/intake";
import { resultExpiry } from "@/server/private-result-expiry";
import { isProductionDatabase, productionStore } from "@/server/production-target";
import { requestBody } from "@/server/request-auth";
import { guestActivation, isControlledTester } from "@/server/studio-activation";
import { advanceGuestBatch, admitGuestBatch, batchStatus, childContactId, guestBatchRequest, findOwnedGuestBatch, ownedGuestBatch, checkBatchReplay, verifiedProjectHistory } from "@/server/studio-batches";
import { CaptchaUsed, consumeEmailChallenge, emailChallenge, generationAction, generationCaptchaCookie, turnstileSettings, verifyEmailChallenge } from "@/server/studio-challenge";
import { mailboxCookie } from "@/server/studio-mailbox";
import { renderContact, renderContactPrefix, sendReadyGuestBatch } from "@/server/studio-auto-delivery";
import { askPrana, GroqLimitReached, obviousMisuse, pranaSettings } from "@/server/prana";
import { reserveConsultation } from "@/server/prana-quota";
import { visitorQuotaStore } from "@/server/prana-quota-blob";
import { draftCookie } from "@/server/studio-source-intake";
import { renderSourceRevisions, reworkLineage } from "@/server/studio-render-source";
import { newRenderConsent, verifyRenderConsent } from "@/server/studio-render-consent";
import { studioPreview } from "@/server/studio-view-bytes";
import { currentMarkedExport } from "@/server/render-version-storage";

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
    if (!write || action==="advance" || action==="deliver") {
      const id=request.nextUrl.searchParams.get("id");
      if (!id || !jobIdPattern.test(id)) return reply({error:"Invalid batch"},400);
      const batch=await ownedGuestBatch(db,actor,scope.projectId,principal,id);
      if (action==="asset" && !write) {
        const assetId=request.nextUrl.searchParams.get("asset");
        const source=batch.manifest.source.some(item=>item.id===assetId);
        const output=source ? null : (await batchStatus(db,batch)).find(job=>job.asset===assetId);
        if (!assetId || (!source && !output)) throw new RenderError(404,"Private image unavailable");
        const original=await db.asset.findFirst({where:{id:assetId,workspaceId:scope.workspaceId,projectId:scope.projectId,state:"VALIDATED",ownerId:null}});
        const expiry=output && await resultExpiry(db,assetId);
        if (!original?.sha256 || original.privateObjectKey!=="private/"+scope.workspaceId+"/"+assetId+".webp" ||
            (output && (!expiry || +expiry<=Date.now()))) throw new RenderError(404,"Private image unavailable");
        if (source) {
          const [revision]=await renderSourceRevisions(db,scope,[assetId],principal);
          if (!batch.manifest.source.some(item=>item.id===assetId && item.digest===revision.digest))
            throw new RenderError(404,"Private image unavailable");
        }
        const asset=await currentMarkedExport(db,original);
        if (!asset.sha256) throw new RenderError(404,"Private image unavailable");
        const blob=await get(asset.privateObjectKey,{access:"private",storeId:productionStore,useCache:false});
        if (!blob || blob.statusCode!==200) throw new RenderError(404,"Private image unavailable");
        if (blob.blob.size!==Number(asset.byteSize) || blob.blob.contentType!==asset.mimeType) {
          await blob.stream.cancel();
          throw new RenderError(503,"Private export integrity check failed");
        }
        const bytes=await verifiedExportBytes(blob.stream,Number(asset.byteSize),asset.sha256);
        const download=request.nextUrl.searchParams.has("download");
        const preview=request.nextUrl.searchParams.get("preview");
        const body=!download && preview ? new Uint8Array(await studioPreview(bytes,preview==="thumb" ? "thumb" : "preview")) : bytes;
        return new Response(body,{headers:{...headers,"Content-Type":asset.mimeType,"Content-Length":String(body.byteLength),
          ...(download ? {"Content-Disposition":'attachment; filename="VastuNord-'+(output?.id ?? assetId)+'.webp"'} : {})}});
      }
      if (action==="deliver" && write) {
        return reply({delivery:await sendReadyGuestBatch(db,batch,scope.workspaceId,await batchStatus(db,batch),secret).catch(()=>"failed")});
      }
      if (write && provider) {
        const allowed=Boolean(activation && (activation.mode==="public" ||
          isControlledTester(principal,secret)));
        const jobs=await advanceGuestBatch(db,{key:provider.key,fundingSource:"noncommercial",
          campaignId:activation?.budget ?? batch.budget,quoteMicrousd:batch.manifest.quote},actor,batch,allowed);
        const delivery=await sendReadyGuestBatch(db,batch,scope.workspaceId,jobs,secret).catch(()=>"failed");
        return reply({jobs,delivery});
      }
      return reply({jobs:await batchStatus(db,batch)});
    }
    if (!activation || !provider || (activation.mode==="controlled" &&
        !isControlledTester(principal,secret)))
      return reply({error:"Funded guest rendering unavailable"},503);
    if (request.headers.get("content-type")?.split(";")[0]!=="application/json") return reply({error:"Invalid request"},415);
    const {token,binding,email,language,consentReceipt,...fields}=await requestBody(request);
    const input=guestBatchRequest(fields);
    const address=typeof email==="string" ? email.trim().toLowerCase() : "";
    const locale=language==="nb-NO" ? "nb-NO" : "en";
    if (!validDeliveryEmail(address) || disposableRenderEmail(address) || guestIdentity("email",address,secret)!==principal)
      return reply({error:"Use the verified email address"},403);
    const prior=action==="admit" && await findOwnedGuestBatch(db,actor,scope.projectId,principal,input.id);
    if (prior) {
      checkBatchReplay(prior,input);
      return reply({id:input.id},202);
    }
    if (action!=="challenge" && action!=="admit") return reply({error:"Invalid operation"},400);
    if ((await guestRenderAllowance(db,principal)).remaining<input.count)
      return reply({error:"Free Studio limit reached"},429);
    const source=await renderSourceRevisions(db,scope,input.ids,principal);
    const lineage=await reworkLineage(db,scope,principal,source,input.parent);
    await verifiedProjectHistory(db,input,principal);
    const snapshot={principal,session:sessionHash,request:input,source,lineage,locale,scope:activation.scope} as const;
    if (action==="challenge") {
      const accepted=newRenderConsent(snapshot,secret);
      const challenge=emailChallenge(accepted,secret,undefined,Date.now(),generationAction);
      const response=reply({binding:challenge.binding,consentReceipt:accepted});
      response.cookies.set(generationCaptchaCookie,challenge.nonce,{httpOnly:true,secure:true,sameSite:"strict",path:"/",maxAge:300});
      return response;
    }
    const consent=verifyRenderConsent(snapshot,consentReceipt,secret);
    const [receipt,quote]=await Promise.all([
      verifyEmailChallenge(turnstileSettings(process.env)!,String(consentReceipt),secret,request.cookies.get(generationCaptchaCookie)?.value,
        binding,token,fetch,Date.now(),generationAction),
      verifyTestRenderQuote(provider.key,fetch,Math.max(0,input.ids.length-1),input.count,activation.mode==="public"),
    ]);
    if (!receipt) return reply({error:"Complete human verification for this batch"},403);
    const ip=request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "shared";
    actor.guest.ipHash=studioNetworkKey(renderNetwork(request),secret);
    const settings=pranaSettings(process.env);
    if (!settings) return reply({error:"Prāṇa is currently unavailable"},503);
    if (obviousMisuse(input.prompt) || (input.requirements && obviousMisuse(input.requirements)))
      return reply({error:"Describe a design change"},422);
    if (!await reserveConsultation(visitorQuotaStore(),ip,secret,Date.now(),principal))
      return reply({error:"Prāṇa allowance reached"},429);
    const refined=await askPrana({question:input.prompt,language:locale,key:settings.key,mode:"improve"});
    if (refined.kind!=="home" || !refined.answer.trim() || refined.answer.length>4000)
      return reply({error:"Describe a design change"},422);
    await admitGuestBatch(db,{key:provider.key,campaignId:activation.budget,fundingSource:"noncommercial",quoteMicrousd:quote},
      actor,scope.projectId,principal,input,async tx=>{
        await intakeQuota(tx,request,"guest-delivery");
        await consumeEmailChallenge(tx,receipt);
        const contactId=renderContactPrefix+childContactId(input.id);
        await tx.verification.create({data:{id:contactId,identifier:contactId,
          value:JSON.stringify(renderContact(address,locale,request)),expiresAt:new Date(Date.now()+30*86400000)}});
      },consent,refined.answer);
    return reply({id:input.id},202);
  } catch (error) {
    if (error instanceof RenderError) return reply({error:error.message},error.status);
    if (error instanceof GroqLimitReached) return reply({error:"Prāṇa is at capacity"},429);
    if (error instanceof CaptchaUsed || error instanceof IntakeLimited) return reply({error:"Verification used or rate limited"},429);
    return reply({error:"Private Studio unavailable"},503);
  } finally {
    await db.$disconnect();
  }
}
export const GET=(request:NextRequest)=>handle(request,false);
export const POST=(request:NextRequest)=>handle(request,true);
