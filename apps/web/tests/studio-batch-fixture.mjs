import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import sharp from "sharp";
import { reserveSessionResults, readSessionResult, readCollectionGrant, recoverGuestResults, rotateCollection, viewerSession } from "../src/server/session-results.ts";
import { advanceGuestBatch, admitGuestBatch, batchStatus, guestBatchRequest, ownedGuestBatch } from "../src/server/studio-batches.ts";
import { guestIdentity, guestRenderAllowance, guestSession, guestToken, tokenHash } from "../src/server/guest-studio.ts";
import { renderContact, renderContactPrefix, resultDeliveryPrefix, sendReadyGuestBatch, refreshResultDeliveryStatus, expireResultMailRecords } from "../src/server/studio-auto-delivery.ts";
import { applyResultManagement, readResultManagement, resultManagementSession } from "../src/server/studio-result-management.ts";
import { recordGuestRights } from "../src/server/studio-guest-rights.ts";
import { providerDailyFunding } from "../src/server/retail-render-budget.ts";
import { readStudioExposure } from "../src/server/studio-daily-cost.ts";
import { expirePrivateResult } from "../src/server/private-result-expiry.ts";
import { intakeSelection, prepareSourceBatch, receiveSource, resolveStudioDraft } from "../src/server/studio-source-intake.ts";
import { renderConsentVersion } from "../src/lib/render-processing-consent.ts";
import { newRenderConsent, renderBriefPrefix, verifyRenderConsent } from "../src/server/studio-render-consent.ts";
import { ownedProjectHistory, ownedRework, renderSourceRevisions, reworkLineage } from "../src/server/studio-render-source.ts";

export async function checkStudioBatches(db) {
  const secret="batch-test-identity-secret-not-production";
  const budget="noncommercial-batch-fixture";
  await db.$executeRaw`INSERT INTO "RetailSupplierBudget"(id,active,"startsAt","endsAt","maxAttempts","maxMicrousd","maxUnitMicrousd")
    VALUES(${budget},true,now()-interval '1 day',now()+interval '1 day',40,3960000,99000)`;
  const config={key:"fixture",campaignId:budget,quoteMicrousd:99000,fundingSource:"noncommercial"};
  const bytes=await sharp({create:{width:80,height:80,channels:3,background:"#b9b6a8"}}).png().toBuffer();
  const item={digest:createHash("sha256").update(bytes).digest("hex"),size:bytes.length,type:"image/png",basis:"owned"};
  assert.equal(intakeSelection([item,item,item]).length,3);
  assert.throws(()=>intakeSelection([item,item,item,item]),/three/);
  const stored=new Map();
  async function principal(number) {
    const email=guestIdentity("email",`batch-${number}@example.invalid`,secret);
    const mailboxToken=guestToken();
    await db.verification.create({data:{id:"vn:studio-mail:session:"+tokenHash(mailboxToken),
      identifier:"batch-"+number,value:email,expiresAt:new Date(Date.now()+3600000)}});
    const draft=await db.$transaction(tx=>prepareSourceBatch(tx,email,intakeSelection([item,item,item])));
    const sessionHash=tokenHash(draft.token);
    const scope=await guestSession(db,sessionHash);
    for (const id of draft.ids) await receiveSource(db,sessionHash,email,id,{bytes,size:bytes.length,contentType:"image/png"},async(key,value)=>stored.set(key,value));
    return {email,address:`batch-${number}@example.invalid`,ids:draft.ids,...scope,actor:{workspaceId:scope.workspaceId,userId:"",
      guest:{sessionHash,mailboxToken,ipHash:guestIdentity("ip","192.0.2.8",secret)}}};
  }
  function request(scope,count) {
    return guestBatchRequest({id:randomUUID(),ids:scope.ids,prompt:"Preserve the floorplan and add a warm oak finish.",
      ratio:"16:9",count,model:"fast",permission:"guest-owned-mnml-v1",declaration:renderConsentVersion});
  }
  async function permission(scope,input) {
    const source=await renderSourceRevisions(db,scope,input.ids,scope.email);
    const lineage=await reworkLineage(db,scope,scope.email,source,input.parent);
    const snapshot={source,lineage,request:input,principal:scope.email,session:scope.actor.guest.sessionHash,locale:"en",scope:"fixture"};
    return verifyRenderConsent(snapshot,newRenderConsent(snapshot,secret),secret);
  }
  let consumed=0;
  const submit=async(scope,input)=>admitGuestBatch(db,config,scope.actor,scope.projectId,scope.email,input,async tx=>{
    // Durable challenge consumption rolls back with any failed reservation.
    await tx.verification.create({data:{id:"batch-captcha:"+input.id,identifier:"batch-captcha",value:"used",expiresAt:new Date(Date.now()+3600000)}});
    consumed++;
  },await permission(scope,input));
  for (const [index,counts] of [[1,[5]],[2,[2,2,1]],[3,[1,1,1,1,1]],[4,[3]]]) {
    const scope=await principal(index);
    let used=0;
    for (const count of counts) {
      const input=request(scope,count);
      const previous=consumed;
      assert.equal(await submit(scope,input),input.id);
      assert.equal(await submit(scope,input),input.id);
      assert.equal(consumed,previous+1);
      await assert.rejects(submit(scope,{...input,prompt:"A changed manifest"}),/already bound/);
      const record=await ownedGuestBatch(db,scope.actor,scope.projectId,scope.email,input.id);
      assert.equal(record.children.length,count);
      assert.equal(new Set(record.children).size,count);
      assert.equal(record.manifest.source.length,3);
      assert((await batchStatus(db,record)).every(job=>job.state==="QUEUED"));
      const sibling=await db.renderJob.findMany({where:{id:{in:record.children}},select:{requestHash:true,providerJobId:true}});
      assert.equal(new Set(sibling.map(job=>job.requestHash)).size,count);
      assert(sibling.every(job=>!job.providerJobId));
      used+=count;
    }
    const rejected=request(scope,3);
    const before=await db.retailSupplierAttempt.count();
    await assert.rejects(submit(scope,rejected),/Free Studio limit/);
    assert.equal((await guestRenderAllowance(db,scope.email)).remaining,5-used);
    assert.equal(await db.retailSupplierAttempt.count(),before);
    assert.equal(await db.verification.count({where:{id:"batch-captcha:"+rejected.id}}),0);
    assert.equal(await db.auditEvent.count({where:{id:"studio-batch:"+rejected.id}}),0);
  }
  const a=await principal(5), b=await principal(6);
  const wrong=request(a,1);
  await assert.rejects(submit(b,wrong),/Image rights or source revision unavailable/);
  await db.asset.update({where:{id:a.ids[0]},data:{state:"DELETED"}});
  await assert.rejects(submit(a,wrong),/Image rights or source revision unavailable/);
  assert.throws(()=>guestBatchRequest({...wrong,model:"fast",permission:"guest-owned-mnml-v1",quote:1}),/Invalid render/);
  assert.throws(()=>guestBatchRequest({...wrong,model:"fast",permission:"guest-owned-mnml-v1",declaration:undefined}),/Invalid render/);
  const textOnly=await principal(8);
  const concept=request({...textOnly,ids:[]},1);
  const conceptConsent=await permission(textOnly,concept);
  await assert.rejects(admitGuestBatch(db,config,textOnly.actor,textOnly.projectId,textOnly.email,{...concept,prompt:"An older declaration"},
    async()=>assert.fail("Consumed stale consent"),conceptConsent),/Consent no longer matches/);
  await admitGuestBatch(db,config,textOnly.actor,textOnly.projectId,textOnly.email,concept,async()=>{},conceptConsent,"Refined brief for an oak study");
  const conceptBatch=await ownedGuestBatch(db,textOnly.actor,textOnly.projectId,textOnly.email,concept.id);
  const [conceptJob]=await db.renderJob.findMany({where:{id:{in:conceptBatch.children}},select:{sourceAssetId:true,submissionSettings:true}});
  assert.equal(conceptJob.sourceAssetId,null);
  assert.equal(conceptJob.submissionSettings.resolved.fields.mode,"text-to-render");
  assert.equal(conceptJob.submissionSettings.resolved.fields.prompt,undefined);
  assert.equal(conceptBatch.manifest.prompt,undefined);
  const conceptRecord=await db.verification.findUniqueOrThrow({where:{id:renderBriefPrefix+concept.id}});
  assert.match(JSON.parse(conceptRecord.value).effectivePrompt,/Refined brief for an oak study/);
  assert.equal((await batchStatus(db,conceptBatch))[0].refined,"Refined brief for an oak study");
  await db.verification.update({where:{id:conceptRecord.id},data:{expiresAt:new Date(0)}});
  assert.equal((await batchStatus(db,conceptBatch))[0].brief,undefined);
  await expireResultMailRecords(db);
  assert.equal(await db.verification.count({where:{id:conceptRecord.id}}),0);
  const delivery=await principal(7);
  const output=await sharp({create:{width:960,height:720,channels:3,background:"#696c51"}}).webp().toBuffer();
  const manifest={...request(delivery,2),requirements:"Preserve the original fireplace and specify local oak."};
  await submit(delivery,manifest);
  const batch=await ownedGuestBatch(db,delivery.actor,delivery.projectId,delivery.email,manifest.id);
  const ids=[];
  const io={
    async readSource(key){return "data:image/webp;base64,"+stored.get(key).toString("base64");},
    async submit(_key,brief,source,refs){
      assert.equal(brief.fields.count,1);assert.equal(brief.fields.aspect_ratio,"16:9");
      assert(source);assert.equal(refs.length,2);
      ids.push(brief.id);
      return {id:String(88000+ids.length),charged_usd:0.099};
    },
    async check(_key,id){return {id,status:"succeeded",charged_usd:0.099,
      outputs:[{media:"image",url:"https://api.mnml.ai/v2/files/"+id+"?sig=fixture&exp=1"}]};},
    async fetchFile(){return new Response(output,{headers:{"Content-Type":"image/webp"}});},
    async writeOutput(key,bytes){stored.set(key,bytes);},
  };
  const advance=()=>advanceGuestBatch(db,config,delivery.actor,batch,true,io,async()=>99000);
  await advance();
  await advance();
  const results=await advance();
  assert(results.every(result=>result.state==="SUCCEEDED"));
  assert.equal(ids.length,2);
  assert.equal(new Set(ids).size,2);
  await advance();
  assert.equal(ids.length,2);
  const contactId=renderContactPrefix+batch.children[0];
  const contact=renderContact(delivery.address,"en",new Request("https://example.invalid",{
    headers:{"x-vercel-forwarded-for":"192.0.2.81","user-agent":"Chrome/125"}}));
  assert.deepEqual(contact,{email:delivery.address,language:"en",network:"192.0.2.0/24",device:"Desktop",browser:"Chrome"});
  await db.verification.create({data:{id:contactId,identifier:contactId,value:JSON.stringify(contact),expiresAt:new Date(Date.now()+3600000)}});
  const deliveryId=resultDeliveryPrefix+batch.children[0];
  const recorded=async() => JSON.parse((await db.verification.findUniqueOrThrow({where:{id:deliveryId}})).value);
  let firstMail, sends=0;
  const providerMessageId="87a9dcbd-1176-453e-8fc1-35364d380206";
  const mailIO={
    async readMarked(marked) {
      const file=stored.get(marked.key);
      assert(file, "Only a stored and authorized marked file can be included");
      assert.equal(marked.sha256,createHash("sha256").update(file).digest("hex"));
      return file;
    },
    async send(to,mail,key) {
      sends++;
      assert.equal(to,delivery.address);
      assert.match(mail.text,/https:\/\/vastunord-web\.vercel\.app\/en\/guest-result\?book=1&lang=en#s_/);
      assert.match(key,/^session-mail-/);
      assert.match(mail.html,/src="cid:catalogue-overview@vastunord"/);
      assert.equal(mail.attachments.filter(file=>file.content_id).length,3);
      assert.equal(mail.attachments.filter(file=>file.content_type==="image/webp").length,0);
      for (const result of results) assert(mail.text.includes(result.id));
      if (sends===1) {
        firstMail={mail,key};
        throw new Error("Fixture response lost after provider received request");
      }
      assert.deepEqual({mail,key},firstMail,"Retry must reuse the exact payload and idempotency key");
      return {id:providerMessageId};
    },
  };
  const deliver=()=>sendReadyGuestBatch(db,batch,delivery.workspaceId,results,secret,mailIO);
  assert.equal(await deliver(),"retry");
  const failed=await recorded();
  assert.equal(failed.error,"transport-unavailable");
  assert.equal(failed.status,"retry");
  assert.equal(failed.attemptCount,1);
  assert.equal(await deliver(),"retry");
  assert.equal(sends,1,"Waiting for backoff must not mail twice");
  await db.verification.update({where:{id:deliveryId},data:{value:JSON.stringify({...failed,nextRetryAt:new Date(0).toISOString()})}});
  assert.equal(await deliver(),"sent");
  assert.equal(await deliver(),"sent");
  assert.equal(sends,2);
  const accepted=await recorded();
  assert.equal(accepted.status,"accepted");
  assert.equal(accepted.attemptCount,2);
  assert.equal(accepted.providerMessageId,providerMessageId);
  assert.equal(accepted.providerStatus,undefined,"Transport acceptance is not inbox delivery");
  assert.equal(await refreshResultDeliveryStatus(db,async id=>{
    assert.equal(id,providerMessageId);
    return "delivered";
  }),1);
  assert.equal((await recorded()).providerStatus,"delivered");
  const viewerToken=firstMail.mail.text.match(/#(s_[\w-]{43})/)[1];
  assert.throws(()=>resultManagementSession(viewerToken,secret),/unavailable/);
  await assert.rejects(readResultManagement(db,viewerSession(viewerToken,secret),secret),/unavailable/);
  for (const match of firstMail.mail.text.matchAll(/#(m_[\w-]{43})/g)) {
    const management=resultManagementSession(match[1],secret);
    const initial=await readResultManagement(db,management,secret);
    const selected=results.find(result=>result.id===initial.renderId);
    const sibling=results.find(result=>result.id!==initial.renderId);
    assert(initial.expiresAt>Date.now());
    await assert.rejects(db.$transaction(tx=>applyResultManagement(tx,management,secret,sibling.id,"withdraw-processing")),/unavailable/);
    assert.equal((await db.asset.findUniqueOrThrow({where:{id:selected.asset}})).state,"VALIDATED","Previewing a management link is read-only");
    await assert.rejects(db.$transaction(async tx=>{
      await applyResultManagement(tx,management,secret,selected.id,"withdraw-publication");
      assert.equal((await tx.asset.findUniqueOrThrow({where:{id:selected.asset}})).state,"VALIDATED");
      await applyResultManagement(tx,management,secret,selected.id,"withdraw-processing");
      assert.equal((await tx.asset.findUniqueOrThrow({where:{id:selected.asset}})).state,"QUARANTINED");
      assert.equal((await tx.asset.findUniqueOrThrow({where:{id:sibling.asset}})).state,"VALIDATED");
      await assert.rejects(readResultManagement(tx,management,secret),/unavailable/);
      throw Error("Fixture rollback after observing selected withdrawal");
    }),/Fixture rollback/);
  }
  assert.equal(ids.length,2,"Delivery, retry and management consume no additional generations");
  const scope={workspaceId:delivery.workspaceId,userId:null,sessionHash:delivery.actor.guest.sessionHash};
  const reserve=(id)=>db.$transaction(tx=>reserveSessionResults(tx,scope,id,delivery.address,false,secret,"en"));
  const grant=await reserve(results[0].id);
  assert.equal(grant.days,30);
  assert.equal((await reserve(results[1].id)).token,grant.token);
  await db.auditEvent.update({where:{id:grant.key},data:{occurredAt:new Date(Date.now()-2*86400000)}});
  const [recovered]=await recoverGuestResults(db,delivery.email);
  assert(recovered && batch.children.includes(recovered.id));
  assert.deepEqual(await recoverGuestResults(db,b.email,recovered.id),[]);
  const gallery=await readSessionResult(db,grant.token);
  assert.equal(gallery.items.length,2);
  for (const item of gallery.items) {
    assert.deepEqual([item.width,item.height],[960,720]);
    const downloaded=await readSessionResult(db,grant.token,item.index);
    assert.equal(downloaded.sha256,createHash("sha256").update(stored.get(downloaded.key)).digest("hex"));
  }
  const modernItem=gallery.items[0];
  assert.equal(modernItem.renderId,results[0].id);
  assert.equal(modernItem.brief,manifest.prompt);
  assert.equal(modernItem.hasInput,true);
  const comparison=await readCollectionGrant(db,grant.key,modernItem.index,"input");
  assert.equal(comparison.key,`private/${delivery.workspaceId}/${delivery.ids[0]}.webp`);
  const grantRecord=await db.auditEvent.findUnique({where:{id:grant.key}});
  await db.auditEvent.update({where:{id:grant.key},data:{metadata:{...grantRecord.metadata,permissions:1}}});
  assert.equal((await readSessionResult(db,grant.token)).items[0].brief,undefined);
  await assert.rejects(readCollectionGrant(db,grant.key,modernItem.index,"input"),/eligible/);
  await db.auditEvent.update({where:{id:grant.key},data:{metadata:grantRecord.metadata}});
  const beforeRework=await db.renderJob.count();
  const rework=await ownedRework(db,results[1].id,delivery.email);
  assert.equal(rework.prompt,manifest.prompt);
  assert.equal(rework.asset,results[1].asset);
  assert.deepEqual(rework.references,delivery.ids.slice(1));
  await assert.rejects(ownedRework(db,results[1].id,b.email),/no longer available/);
  await assert.rejects(ownedProjectHistory(db,results[1].id,b.email),/no longer available/);
  assert.equal(await db.renderJob.count(),beforeRework,"opening rework is a read");
  const history=await ownedProjectHistory(db,rework.id,delivery.email);
  assert.deepEqual(history.entries,[{id:rework.id,brief:manifest.prompt}]);
  assert.equal(history.requirements,manifest.requirements);
  assert.equal((await guestRenderAllowance(db,delivery.email)).remaining,3);
  await db.guestStudioSession.update({where:{keyHash:delivery.actor.guest.sessionHash},data:{expiresAt:new Date(0)}});
  assert.equal(await guestSession(db,delivery.actor.guest.sessionHash),undefined);
  const freshDraft=await db.$transaction(tx=>prepareSourceBatch(tx,delivery.email,[],undefined,rework));
  const resumed=await resolveStudioDraft(db,freshDraft.token,delivery.email);
  assert(resumed);
  assert.notEqual(tokenHash(freshDraft.token),delivery.actor.guest.sessionHash);
  assert.equal(resumed.projectId,delivery.projectId);
  assert.equal(resumed.sessionHash,delivery.actor.guest.sessionHash);
  assert.equal(await resolveStudioDraft(db,freshDraft.token,b.email),null);
  const lineageScope={...delivery,ids:[rework.asset,...rework.references],
    actor:{...delivery.actor,guest:{...delivery.actor.guest,sessionHash:resumed.sessionHash}}};
  const revised={...request(lineageScope,1),parent:rework.id,historyRevision:history.revision,
    requirements:history.requirements,prompt:"Replace the ceiling light with a linen pendant."};
  await assert.rejects(submit(lineageScope,{...revised,historyRevision:"0".repeat(64)}),/earlier changes are no longer available/i);
  await submit(lineageScope,revised);
  const revisionBatch=await ownedGuestBatch(db,lineageScope.actor,delivery.projectId,delivery.email,revised.id);
  assert.equal(revisionBatch.manifest.lineage.parentRenderId,rework.id);
  assert.equal(revisionBatch.manifest.source[0].basis,"DERIVED_RENDER");
  assert.equal(revisionBatch.manifest.source[0].version,rework.revision.version);
  assert.equal(await db.renderJob.count(),beforeRework+1);
  assert.equal(ids.length,2,"gallery reads require no new provider attempt");
  assert(!JSON.stringify(revisionBatch.manifest).includes(history.requirements));
  let revisionSubmissions=0;
  const revisionIO={...io,async submit(_key,brief,source){
    revisionSubmissions++;
    assert.equal(brief.sourceAssetId,rework.asset);
    assert.equal(source,"data:image/webp;base64,"+stored.get("private/"+delivery.workspaceId+"/"+rework.asset+".webp").toString("base64"));
    assert.match(brief.fields.prompt,/Replace the ceiling light with a linen pendant/);
    assert(brief.fields.prompt.includes(history.requirements));
    assert(brief.fields.prompt.includes(manifest.prompt));
    assert(!brief.fields.prompt.includes(delivery.address));
    return {id:"89001",charged_usd:0.099};
  }};
  const advanceRevision=()=>advanceGuestBatch(db,config,lineageScope.actor,revisionBatch,true,revisionIO,async()=>99000);
  await advanceRevision();
  const [finishedRevision]=await advanceRevision();
  assert.equal(revisionSubmissions,1);
  assert.equal(finishedRevision.state,"SUCCEEDED");
  assert.equal((await guestRenderAllowance(db,delivery.email)).remaining,2);
  const nextHistory=await ownedProjectHistory(db,finishedRevision.id,delivery.email);
  assert.deepEqual(nextHistory.entries,[...history.entries,{id:finishedRevision.id,brief:revised.prompt}]);
  assert.equal(nextHistory.requirements,manifest.requirements);
  const parentBriefId=renderBriefPrefix+manifest.id;
  const originalExpiry=(await db.verification.findUniqueOrThrow({where:{id:parentBriefId}})).expiresAt;
  const followUpScope={...delivery,ids:[finishedRevision.asset,...rework.references]};
  const followUp={...request(followUpScope,1),parent:finishedRevision.id,historyRevision:nextHistory.revision};
  await submit(followUpScope,followUp);
  const followUpBatch=await ownedGuestBatch(db,delivery.actor,delivery.projectId,delivery.email,followUp.id);
  await db.verification.update({where:{id:parentBriefId},data:{expiresAt:new Date(0)}});
  assert.deepEqual((await ownedProjectHistory(db,finishedRevision.id,delivery.email)).entries,nextHistory.entries.slice(1));
  const withoutBrief=await ownedRework(db,rework.id,delivery.email);
  assert.equal(withoutBrief.asset,rework.asset,"The output is reusable while it is retained even if its brief has expired");
  assert.equal(withoutBrief.prompt,null);
  assert.deepEqual((await ownedProjectHistory(db,rework.id,delivery.email)).entries,[]);
  await assert.rejects(advanceGuestBatch(db,config,delivery.actor,followUpBatch,true,revisionIO,async()=>99000),/earlier changes are no longer available/i);
  assert.equal(revisionSubmissions,1,"Expired history must not go to the provider");
  await db.verification.update({where:{id:parentBriefId},data:{expiresAt:originalExpiry}});
  const publicConfig={...config,campaignId:providerDailyFunding};
  const ordinary=await principal(9);
  const ordinaryInput=request(ordinary,1);
  const priorExposure=(await readStudioExposure(db)).exposure;
  const ordinaryConsent=await permission(ordinary,ordinaryInput);
  await admitGuestBatch(db,publicConfig,ordinary.actor,ordinary.projectId,ordinary.email,ordinaryInput,async()=>{},ordinaryConsent);
  const ordinaryBatch=await ownedGuestBatch(db,ordinary.actor,ordinary.projectId,ordinary.email,ordinaryInput.id);
  const publicAttempt=await db.retailSupplierAttempt.findUniqueOrThrow({where:{jobId:ordinaryBatch.children[0]}});
  assert.equal(publicAttempt.budgetId,null);
  assert.equal((await readStudioExposure(db)).exposure,priorExposure+BigInt(publicAttempt.reservedMicrousd));
  assert.equal((await guestRenderAllowance(db,ordinary.email)).remaining,4,"Admission immediately uses one of the five renders");
  const quotes=[];
  const advancePublic=()=>advanceGuestBatch(db,publicConfig,ordinary.actor,ordinaryBatch,true,io,async(...args)=>{
    quotes.push(args.slice(2));
    return 99000;
  });
  await advancePublic();
  const [publicResult]=await advancePublic();
  assert.equal(publicResult.state,"SUCCEEDED");
  assert.deepEqual(quotes,[[2,1,true]]);
  assert.equal((await db.retailSupplierAttempt.findUniqueOrThrow({where:{jobId:publicAttempt.jobId}})).settledMicrousd,99000);
  await db.auditEvent.update({where:{id:"studio-private-ready:"+results[0].asset},data:{occurredAt:new Date(Date.now()-31*86400000)}});
  assert.equal((await readSessionResult(db,grant.token)).items.length,1);
  await db.$transaction(tx=>rotateCollection(tx,scope,results[1].id,delivery.email));
  await assert.rejects(readSessionResult(db,grant.token),/eligible/);
  const repeated=await reserve(results[1].id);
  assert.notEqual(repeated.token,grant.token);
  const change=(assetId,decision,principal=delivery.email)=>db.$transaction(tx=>recordGuestRights(tx,{assetId,decision,principal}));
  await assert.rejects(change(results[1].asset,"request-publication",b.email),/Private image unavailable/);
  await change(results[1].asset,"request-publication");
  await change(results[1].asset,"withdraw-publication");
  assert.equal((await readSessionResult(db,repeated.token)).items.length,1);
  await change(delivery.ids[0],"withdraw-processing");
  assert.equal((await readSessionResult(db,repeated.token)).items.length,0);
  assert.deepEqual(await recoverGuestResults(db,delivery.email),[]);
  await assert.rejects(ownedRework(db,results[1].id,delivery.email),/no longer available/);
  await assert.rejects(expirePrivateResult(db,async()=>{throw Error("fixture blob failure");}),/blob failure/);
  assert.equal(await expirePrivateResult(db,async key=>stored.delete(key)),true);
  assert.equal(await expirePrivateResult(db,async key=>stored.delete(key)),true);
}
