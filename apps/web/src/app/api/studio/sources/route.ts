import { put } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";
import { createDatabase } from "@/server/db";
import { isTrustedMutationOrigin,authBaseUrl } from "@/server/auth-readiness";
import { studioVerificationStatus } from "@/server/studio-challenge";
import { mailboxCookie } from "@/server/studio-mailbox";
import { tokenHash,validGuestToken,studioMailbox } from "@/server/guest-studio";
import { draftCookie,draftLifetimeSeconds,intakeSelection,prepareSourceBatch,receiveSource,resolveStudioDraft } from "@/server/studio-source-intake";
import { productionStore } from "@/server/production-target";
import { requestBody } from "@/server/request-auth";
import { readStudioPhoto } from "@/server/studio-photo";
import { jobIdPattern, RenderError } from "@/server/mnml";
import { ownedRework } from "@/server/studio-render-source";
import { maxRenderInputs } from "@/lib/render-entitlement";
import { renderConsentVersion } from "@/lib/render-processing-consent";
import { guestActivation, isControlledTester } from "@/server/studio-activation";

const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex"}});
export async function POST(request:NextRequest) {
  if (process.env.VN_STUDIO_PRIVATE_INTAKE !== "true" || process.env.BLOB_STORE_ID!==productionStore ||
    !Object.values(studioVerificationStatus(process.env)).every(Boolean)) return reply({error:"Private intake unavailable"},503);
  if (!isTrustedMutationOrigin(request.headers.get("origin"),authBaseUrl())) return reply({error:"Invalid origin"},403);
  const db=createDatabase();
  try {
    const principal=await studioMailbox(db,request.cookies.get(mailboxCookie)?.value);
    if (!principal) return reply({error:"Verify your mailbox"},401);
    if (guestActivation()?.mode!=="public" &&
      !isControlledTester(principal,process.env.BETTER_AUTH_SECRET ?? "")) return reply({error:"Private intake unavailable"},403);
    const id=request.nextUrl.searchParams.get("id");
    if (id===null) {
      if (request.headers.get("content-type")?.split(";")[0]!=="application/json") return reply({error:"Invalid request"},415);
      const input=await requestBody(request);
      if (input.declaration!=="private-intake-v1") return reply({error:"Confirm private storage and validation"},400);
      const selection=Array.isArray(input.files) && input.files.length===0 ? [] : intakeSelection(input.files);
      const reworkId=input.rework;
      if (reworkId!==undefined && (typeof reworkId!=="string" || !jobIdPattern.test(reworkId) || input.permission!==renderConsentVersion))
        throw new RenderError(400,"Confirm the current rework declaration");
      const batch=await db.$transaction(async tx=>{
        const rework=typeof reworkId==="string" ? await ownedRework(tx,reworkId,principal) : undefined;
        const prior=input.priorIds ?? [];
        if (!Array.isArray(prior) || (prior.length && !rework) || selection.length+prior.length>maxRenderInputs ||
          new Set(prior).size!==prior.length ||
          prior.some(asset=>!rework || ![rework.asset,rework.original,...rework.references].includes(asset)) ||
          (rework && prior.includes(rework.asset) && prior.includes(rework.original)))
          throw new RenderError(403,"Selected rework references are unavailable");
        return prepareSourceBatch(tx,principal,selection,request.cookies.get(draftCookie)?.value,rework);
      });
      const response=reply({ids:batch.ids},201);
      response.cookies.set(draftCookie,batch.token,{secure:true,httpOnly:true,sameSite:"strict",path:"/",maxAge:draftLifetimeSeconds});
      return response;
    }
    const cookie=request.cookies.get(draftCookie)?.value;
    if (!validGuestToken(cookie) || !/^[a-f0-9-]{36}$/.test(id) || !await resolveStudioDraft(db,cookie,principal)) return reply({error:"Invalid upload capability"},403);
    const photo=await readStudioPhoto(request);
    if (photo instanceof Response) return reply({error:"Invalid image"},photo.status);
    return reply(await receiveSource(db,tokenHash(cookie),principal,id,photo,async (key,bytes)=>{
      await put(key,bytes,{access:"private",storeId:productionStore,contentType:"image/webp",addRandomSuffix:false,allowOverwrite:true,
        abortSignal:AbortSignal.timeout(8000)});
    }),201);
  } catch (error) { return reply({error:error instanceof RenderError ? error.message : "Private intake unavailable"},error instanceof RenderError ? error.status : 503); }
  finally { await db.$disconnect(); }
}
