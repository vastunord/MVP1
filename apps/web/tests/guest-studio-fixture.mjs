import { renderMasterKey } from "../src/lib/render-output-policy.ts";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { guestRenderAllowance, guestToken,validGuestToken,tokenHash,guestIdentity,guestSession,reserveDelivery,reserveMemberFreeRender } from "../src/server/guest-studio.ts";
import { approveRenderIncrease, requestRenderIncrease, retryRenderIncreaseNotifications } from "../src/server/studio-increase.ts";
import { disposableRenderEmail, renderNetwork } from "../src/server/studio-abuse.ts";
import { recordPranaActivity, pranaActivityPrefix } from "../src/server/prana-activity.ts";
import { confirmStudioCode, issueStudioCode } from "../src/server/studio-mailbox.ts";
import { startJob,syncJob,reconcileStudioOutput } from "../src/server/studio-jobs.ts";
import { parseRender } from "../src/server/mnml.ts";
import {readCollectionGrant, viewerGrant,viewerSession,rotateCollection,readSessionResult,reserveSessionResults,watermarkedResult} from "../src/server/session-results.ts";
import {authorizeConstructionReview,auditedConstructionCopy} from "../src/server/construction-copy.ts";

// Called from the isolated PostgreSQL fixture with synthetic provider and object storage.
export async function checkGuestStudio(db,input,io){
  const secret="disposable-fixture-identity-only-01";
  const network=guestIdentity("ip","192.0.2.1",secret), email=guestIdentity("email","TEST@example.invalid",secret);
  assert.equal(email,guestIdentity("email","test@example.invalid",secret));
  assert.equal(guestIdentity("ip","2001:db8::1",secret),guestIdentity("ip","2001:0db8:0000:0000::1",secret));
  assert.throws(()=>guestIdentity("ip","",secret));
  const budget="noncommercial-guest-test";
  await db.$executeRaw`INSERT INTO "RetailSupplierBudget"(id,active,"startsAt","endsAt","maxAttempts","maxMicrousd","maxUnitMicrousd")
    VALUES(${budget},true,now()-interval '1 day',now()+interval '1 day',12,1188000,99000)`;
  const funding={key:"fixture",campaignId:budget,quoteMicrousd:99000,fundingSource:"noncommercial"};
  async function mailbox(address) {
    const challenge = await db.$transaction(tx=>issueStudioCode(tx,address,network,secret));
    return db.$transaction(tx=>confirmStudioCode(tx,challenge.token,challenge.code,secret));
  }
  const firstMailbox = await mailbox("test@example.invalid");
  async function session(ipHash,mailboxToken=firstMailbox){
    const token=guestToken();assert(validGuestToken(token));
    const w=await db.workspace.create({data:{name:"Guest"}});
    const p=await db.project.create({data:{workspaceId:w.id,name:"Guest"}});
    const sessionHash=tokenHash(token);
    await db.$executeRaw`INSERT INTO "GuestStudioSession" ("keyHash","workspaceId","projectId","expiresAt")
      VALUES(${sessionHash},${w.id},${p.id},now()+interval '1 hour')`;
    const source=await db.asset.create({data:{workspaceId:w.id,projectId:p.id,ownerId:null,state:"VALIDATED",mimeType:"image/png",byteSize:64,privateObjectKey:"guest-test-"+p.id}});
    return {actor:{userId:"",workspaceId:w.id,guest:{sessionHash,ipHash,mailboxToken}},projectId:p.id,sourceAssetId:source.id};
  }
  const a=await session(network),b=await session(network);
  assert.deepEqual(await guestSession(db,a.actor.guest.sessionHash),{workspaceId:a.actor.workspaceId,projectId:a.projectId});
  const make=(s,i)=>parseRender({...input,id:randomUUID(),sourceAssetId:s.sourceAssetId,projectId:s.projectId,prompt:"Guest idea "+i});
  let n=0;
  const fake={...io,async readSource(){return "data:image/png;base64,AA==";},async submit(){return {id:String(90000+(++n)),status:"queued",charged_usd:0.099};},
    async check(_key,providerId){return {...await io.check(),id:providerId,outputs:[{media:"image",url:"https://api.mnml.ai/v2/files/"+providerId+"?sig=fixture&exp=1"}]};},async writeOutput(){}};
  const create=(s,brief)=>startJob(db,funding,s.actor,brief,fake);
  await assert.rejects(create(b,make(a,0)),/session unavailable/);
  const wrong=parseRender({...input,id:randomUUID(),sourceAssetId:"asseta",projectId:a.projectId,prompt:"Foreign private asset"});
  await assert.rejects(create(a,wrong),/Image unavailable/);
  await assert.rejects(create({...a,actor:{...a.actor,guest:{...a.actor.guest,mailboxToken:guestToken()}}},make(a,0)),/Verified mailbox required/);
  const history=[];
  for(let i=0;i<5;i++){
    const brief=make(a,i);history.push(brief);
    const j=await create(a,brief);
    assert.equal(j.state,"RUNNING");assert.equal((await create(a,brief)).state,"RUNNING");
    const saved=await syncJob(db,"fixture",a.actor,a.projectId,brief.id,fake);
    assert.equal(saved.state,"SUCCEEDED");
    const asset=await db.asset.findUnique({where:{id:saved.outputAssetId}});
    assert.equal(asset.ownerId,null);assert.equal(asset.workspaceId,a.actor.workspaceId);
    if(i===0){
      await assert.rejects(syncJob(db,"fixture",b.actor,a.projectId,brief.id,fake),/session unavailable/);
      continue; // Verified identity is recorded at admission, even before delivery.
    }
    const delivered=await db.$transaction(tx=>reserveDelivery(tx,a.actor.guest.sessionHash,brief.id,email,secret));
    if(i===1){
      const [earlier]=await db.$queryRaw`SELECT "emailHash" FROM "GuestStudioAttempt" WHERE "jobId"=${history[0].id}`;
      assert.equal(earlier.emailHash,email);
    }
    assert(validGuestToken(delivered.token));
    assert.deepEqual(await db.$transaction(tx=>reserveDelivery(tx,a.actor.guest.sessionHash,brief.id,email,secret)),delivered);
    await assert.rejects(db.$transaction(tx=>reserveDelivery(tx,a.actor.guest.sessionHash,brief.id,email,secret,true)),/recipients already selected/);
    await assert.rejects(db.$transaction(tx=>reserveDelivery(tx,b.actor.guest.sessionHash,brief.id,email,secret)),/unavailable/);
  }
  assert.equal(n,5);
  const guestScope={workspaceId:a.actor.workspaceId,userId:null,sessionHash:a.actor.guest.sessionHash};
  const grant=await db.$transaction(tx=>reserveSessionResults(tx,guestScope,history[4].id,"test@example.invalid",false,secret,"en"));
  for(const key of ["","too-short"]){
    await assert.rejects(db.$transaction(tx=>reserveSessionResults(tx,guestScope,history[4].id,"test@example.invalid",false,key,"en")),/service unavailable/);
  }
  for(const invalid of ["two..dots@example.invalid","someone@example.invalid,second@example.invalid","<someone@example.invalid>","x@domain..invalid"]){
    await assert.rejects(db.$transaction(tx=>reserveSessionResults(tx,guestScope,history[4].id,invalid,false,secret,"en")),/Invalid guest identity/);
  }
  assert.match(grant.token,/^s_/);
  const {items}=await readSessionResult(db,grant.token);
  assert.equal(items.length,5);
  const privateDelivery=(await readSessionResult(db,grant.token,0)).key;
  assert.match(privateDelivery,/\.webp$/);assert.doesNotMatch(privateDelivery,/master/);
  await assert.rejects(readSessionResult(db,grant.token,-1),/No eligible/);
  await assert.rejects(readSessionResult(db,grant.token+"x"),/No eligible/);
  await assert.rejects(db.$transaction(tx=>reserveSessionResults(tx,{...guestScope,workspaceId:b.actor.workspaceId},history[0].id,"test@example.invalid",false,secret,"en")),/No eligible/);
  const viewer=viewerSession(grant.token,secret);
  const grantId=viewerGrant(viewer,secret);
  assert.equal((await readSessionResult(db,grant.token)).collection,grantId);
  assert.equal(viewerGrant(viewer,secret,grantId),grantId);
  assert.throws(()=>viewerGrant(viewer,secret,"another-open-gallery"),/No eligible/);
  assert.throws(()=>viewerGrant(viewer,secret,null),/No eligible/);
  assert.equal((await readCollectionGrant(db,grantId)).items.length,5);
  assert.throws(()=>viewerGrant(viewer,"another-secret".repeat(4)),/No eligible/);
  await assert.rejects(db.$transaction(tx=>rotateCollection(tx,guestScope,history[4].id,"wrong-mailbox")),/No eligible/);
  await db.$transaction(tx=>rotateCollection(tx,guestScope,history[4].id,email));
  await assert.rejects(readCollectionGrant(db,grantId,0),/No eligible/);
  await assert.rejects(readSessionResult(db,grant.token),/No eligible/);
  const refreshed=await db.$transaction(tx=>reserveSessionResults(tx,guestScope,history[4].id,"test@example.invalid",false,secret,"en"));
  assert.notEqual(refreshed.token,grant.token);
  assert.equal((await readSessionResult(db,refreshed.token)).items.length,5);
  const members={workspaceId:"wa",userId:"a",sessionHash:"member-session-scope"};
  const member=await db.$transaction(tx=>reserveSessionResults(tx,members,input.id,"a@example.invalid",false,secret,"en"));
  assert((await readSessionResult(db,member.token)).items.length>=2,"current member session includes its other completed job");
  const reopened=await db.$transaction(tx=>reserveSessionResults(tx,{...members,sessionHash:"new-member-session"},input.id,"a@example.invalid",false,secret,"en"));
  assert.equal((await readSessionResult(db,reopened.token)).items.length,1,"reopening a different session includes only the selected historical result");
  assert.equal(await watermarkedResult(db,{workspaceId:"wb",userId:"b"},input.id),undefined);
  await assert.rejects(db.$transaction(tx=>reserveSessionResults(tx,members,history[0].id,"a@example.invalid",false,secret,"en")),/No eligible/);
  const ticket=await db.supportRequest.create({data:{id:randomUUID(),topic:"watermark",message:"Please review this room",email:"test@example.invalid",name:"Fixture",policyVersion:"test",locale:"en"}});
  await assert.rejects(db.$transaction(tx=>auditedConstructionCopy(tx,"b",ticket.id,history[0].id)),/review unavailable/);
  await db.$transaction(tx=>authorizeConstructionReview(tx,guestScope,ticket.id,history[0].id));
  const master=await db.$transaction(tx=>auditedConstructionCopy(tx,"b",ticket.id,history[0].id));
  assert.equal(master.key,renderMasterKey(a.actor.workspaceId,privateDelivery.split("/").at(-1).replace(/\.webp$/,"")));
  assert.match(master.sha256,/^[a-f0-9]{64}$/);
  assert.equal(await db.auditEvent.count({where:{actorId:"b",action:"studio.construction.download.authorized",targetId:history[0].id}}),1);
  await db.supportRequest.update({where:{id:ticket.id},data:{resolvedAt:new Date()}});
  await assert.rejects(db.$transaction(tx=>auditedConstructionCopy(tx,"b",ticket.id,history[0].id)),/review unavailable/);
  await db.project.update({where:{id:a.projectId},data:{archivedAt:new Date()}});
  await assert.rejects(readSessionResult(db,refreshed.token,0),/No eligible/);
  await db.project.update({where:{id:a.projectId},data:{archivedAt:null}});
  await db.auditEvent.update({where:{id:refreshed.key},data:{occurredAt:new Date(Date.now()-86401000)}});
  await assert.rejects(readSessionResult(db,grant.token),/No eligible/);
  await assert.rejects(readSessionResult(db,refreshed.token),/No eligible/);
  console.log("Session gallery freeze, viewer isolation, signed and guest delivery, expiry and consent-audited construction retrieval passed.");
  await assert.rejects(create(b,make(b,7)),/limit reached/);
  const moved = await session(guestIdentity("ip","198.51.100.20",secret));
  await assert.rejects(create(moved,make(moved,1)),/limit reached/);
  const differentNetwork=await session(network,await mailbox("other@example.invalid"));
  const newBrief=make(differentNetwork,1);
  await create(differentNetwork,newBrief);await syncJob(db,"fixture",differentNetwork.actor,differentNetwork.projectId,newBrief.id,fake);
  await assert.rejects(db.$transaction(tx=>reserveDelivery(tx,differentNetwork.actor.guest.sessionHash,newBrief.id,email,secret)),/address is already set/);
  const first=history[0].id;
  await db.$executeRaw`UPDATE "GuestStudioAttempt" SET "receiptExpiresAt"=now()-interval '1 second' WHERE "jobId"=${first}`;
  await assert.rejects(db.$transaction(tx=>reserveDelivery(tx,a.actor.guest.sessionHash,first,email,secret)),/unavailable/);
  await db.$executeRaw`UPDATE "GuestStudioSession" SET "expiresAt"=now()-interval '1 second' WHERE "keyHash"=${a.actor.guest.sessionHash}`;
  assert.equal(await guestSession(db,a.actor.guest.sessionHash),undefined);
  await assert.rejects(syncJob(db,"fixture",a.actor,a.projectId,first,fake),/session unavailable/);
  const later=make(differentNetwork,2);
  await create(differentNetwork,later);
  await db.$executeRaw`UPDATE "GuestStudioSession" SET "expiresAt"=now()-interval '1 second' WHERE "keyHash"=${differentNetwork.actor.guest.sessionHash}`;
  await db.$executeRaw`UPDATE "RenderJob" SET "updatedAt"='2000-01-01' WHERE id=${later.id}`;
  await assert.rejects(syncJob(db,"fixture",differentNetwork.actor,differentNetwork.projectId,later.id,fake),/session unavailable/);
  assert.deepEqual(await reconcileStudioOutput(db,"fixture",fake),{checked:1,completed:1});
  assert.equal((await db.renderJob.findUnique({where:{id:later.id}})).state,"SUCCEEDED");
  const sharedAllowance = await guestRenderAllowance(db,email);
  assert.equal(sharedAllowance.remaining,0);
  const memberJob = await db.renderJob.findUniqueOrThrow({where:{id:input.id}});
  await assert.rejects(db.$transaction(tx=>reserveMemberFreeRender(tx,members,memberJob.id,"test@example.invalid",secret)),/limit reached/);
  await db.$executeRaw`UPDATE "RenderJob" SET "createdAt"="createdAt"-interval '2 days' WHERE id=${first}`;
  assert.equal((await guestRenderAllowance(db,email)).remaining,0,"The base allowance does not renew with time");
  await assert.rejects(db.$transaction(tx=>reserveMemberFreeRender(tx,members,memberJob.id,"TEST@example.invalid",secret)),/limit reached/);
  await assert.rejects(create(b,make(b,"shared member limit")),/limit reached/);
  const requests=await db.$transaction(async tx=>{
    const a=await requestRenderIncrease(tx,"test@example.invalid",email,"en");
    const b=await requestRenderIncrease(tx,"test@example.invalid",email,"en");
    return [a,b];
  });
  assert(requests[0]?.id && requests[0].id===requests[1]?.id,"Duplicate requests reuse the open ticket");
  const recorded=[];
  const originalFetch=globalThis.fetch;
  const previousMail=Object.fromEntries(["AUTH_EMAIL_PROVIDER","AUTH_EMAIL_FROM","RESEND_API_KEY"].map(name=>[name,process.env[name]]));
  try {
    Object.assign(process.env,{AUTH_EMAIL_PROVIDER:"resend",AUTH_EMAIL_FROM:"fixture@example.invalid",RESEND_API_KEY:"fixture"});
    globalThis.fetch=async (url,options)=>{
      assert.equal(url,"https://api.resend.com/emails");
      const payload=JSON.parse(options.body);
      assert.deepEqual(payload.to,["contact@vastu.no"]);
      assert.match(payload.text,/test@example.invalid/);
      recorded.push(options.headers["Idempotency-Key"]);
      return Response.json({id:randomUUID()});
    };
    await retryRenderIncreaseNotifications(db,secret);
    await retryRenderIncreaseNotifications(db,secret);
    assert.deepEqual(recorded,["studio-allowance-"+requests[0].id]);
  } finally {
    globalThis.fetch=originalFetch;
    for (const [key,value] of Object.entries(previousMail)) {
      if (value===undefined) delete process.env[key];
      else process.env[key]=value;
    }
  }
  assert.equal(await db.$transaction(tx=>approveRenderIncrease(tx,requests[0].id,members,secret)),true);
  assert.equal(await db.$transaction(tx=>approveRenderIncrease(tx,requests[0].id,members,secret)),true);
  assert.equal((await guestRenderAllowance(db,email)).remaining,5,"Operator approval adds five once");
  assert.equal(await db.$transaction(tx=>requestRenderIncrease(tx,"test@example.invalid",email,"en")),null);
  assert.equal(disposableRenderEmail("user@relay.mailinator.com"),true);
  assert.equal(disposableRenderEmail("user@mailinator.com.example.invalid"),false);
  const fromIp=ip=>renderNetwork(new Request("https://example.invalid",{headers:{"x-vercel-forwarded-for":ip}}));
  assert.equal(fromIp("192.0.2.1"),"192.0.2.0/24");
  assert.equal(fromIp("::ffff:192.0.2.7"),"192.0.2.0/24");
  assert.equal(fromIp("2001:db8::1"),"2001:db8:0:0…");
  assert.equal(renderNetwork(new Request("https://example.invalid",{headers:{"x-forwarded-for":"192.0.2.1"}})),"");
  const conversation=randomUUID();
  await recordPranaActivity(db,conversation,secret,"en");
  await recordPranaActivity(db,conversation,secret,"en");
  const activity=await db.verification.findMany({where:{id:{startsWith:pranaActivityPrefix}}});
  assert.deepEqual(activity.map(row=>[row.identifier,row.value]),[["en","2"]]);
  console.log("Guest quota, owned source, one-shot dispatch, private completion, scoped receipt, email cap and expirations passed.");
}
