import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import sharp from "sharp";
import { reserveSessionResults, readSessionResult, recoverGuestResults, rotateCollection } from "../src/server/session-results.ts";
import { advanceGuestBatch, admitGuestBatch, batchStatus, guestBatchRequest, ownedGuestBatch } from "../src/server/studio-batches.ts";
import { guestIdentity, guestDailyAllowance, guestSession, guestToken, tokenHash } from "../src/server/guest-studio.ts";
import { renderContact, renderContactPrefix, sendReadyGuestBatch } from "../src/server/studio-auto-delivery.ts";
import { recordGuestRights } from "../src/server/studio-guest-rights.ts";
import { expirePrivateResult } from "../src/server/private-result-expiry.ts";
import { intakeSelection, prepareSourceBatch, receiveSource } from "../src/server/studio-source-intake.ts";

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
      ratio:"16:9",count,model:"fast",permission:"guest-owned-mnml-v1"});
  }
  let consumed=0;
  const submit=(scope,input)=>admitGuestBatch(db,config,scope.actor,scope.projectId,scope.email,input,async tx=>{
    // Durable challenge consumption rolls back with any failed reservation.
    await tx.verification.create({data:{id:"batch-captcha:"+input.id,identifier:"batch-captcha",value:"used",expiresAt:new Date(Date.now()+3600000)}});
    consumed++;
  });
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
    await assert.rejects(submit(scope,rejected),/Daily Studio limit/);
    assert.equal((await guestDailyAllowance(db,scope.email)).remaining,5-used);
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
  const textOnly=await principal(8);
  const concept=request({...textOnly,ids:[]},1);
  await admitGuestBatch(db,config,textOnly.actor,textOnly.projectId,textOnly.email,concept,async()=>{},"fixture","Refined brief for an oak study");
  const conceptBatch=await ownedGuestBatch(db,textOnly.actor,textOnly.projectId,textOnly.email,concept.id);
  const [conceptJob]=await db.renderJob.findMany({where:{id:{in:conceptBatch.children}},select:{sourceAssetId:true,submissionSettings:true}});
  assert.equal(conceptJob.sourceAssetId,null);
  assert.equal(conceptJob.submissionSettings.resolved.fields.mode,"text-to-render");
  assert.match(conceptJob.submissionSettings.resolved.fields.prompt,/Refined brief for an oak study/);
  const delivery=await principal(7);
  const output=await sharp({create:{width:960,height:720,channels:3,background:"#696c51"}}).webp().toBuffer();
  const manifest=request(delivery,2);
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
  let sends=0;
  assert.equal(await sendReadyGuestBatch(db,batch,delivery.workspaceId,results,secret,async (to,_subject,body,key)=>{
    sends++;
    assert.equal(to,delivery.address);
    assert.match(body,/https:\/\/vastunord-web\.vercel\.app\/guest-result#s_/);
    assert.match(key,/^session-mail-/);
  }),"sent");
  assert.equal(await sendReadyGuestBatch(db,batch,delivery.workspaceId,results,secret,async()=>assert.fail("Duplicate mail")),"sent");
  assert.equal(sends,1);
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
  assert.equal(ids.length,2,"gallery reads require no new provider attempt");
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
  await assert.rejects(expirePrivateResult(db,async()=>{throw Error("fixture blob failure");}),/blob failure/);
  assert.equal(await expirePrivateResult(db,async key=>stored.delete(key)),true);
  assert.equal(await expirePrivateResult(db,async key=>stored.delete(key)),true);
}
