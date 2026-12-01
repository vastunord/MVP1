import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { guestToken,validGuestToken,tokenHash,guestIdentity,guestSession,reserveDelivery } from "../src/server/guest-studio.ts";
import { startJob,syncJob,reconcileStudioOutput } from "../src/server/studio-jobs.ts";
import { parseRender } from "../src/server/mnml.ts";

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
  async function session(ipHash){
    const token=guestToken();assert(validGuestToken(token));
    const w=await db.workspace.create({data:{name:"Guest"}});
    const p=await db.project.create({data:{workspaceId:w.id,name:"Guest"}});
    const sessionHash=tokenHash(token);
    await db.$executeRaw`INSERT INTO "GuestStudioSession" ("keyHash","workspaceId","projectId","expiresAt")
      VALUES(${sessionHash},${w.id},${p.id},now()+interval '1 hour')`;
    const source=await db.asset.create({data:{workspaceId:w.id,projectId:p.id,ownerId:null,state:"VALIDATED",mimeType:"image/png",byteSize:64,privateObjectKey:"guest-test-"+p.id}});
    return {actor:{userId:"",workspaceId:w.id,guest:{sessionHash,ipHash}},projectId:p.id,sourceAssetId:source.id};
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
      continue; // This earlier render must also count when the guest first supplies an address.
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
  await assert.rejects(create(b,make(b,7)),/limit reached/);
  const differentNetwork=await session(guestIdentity("ip","198.51.100.20",secret));
  const newBrief=make(differentNetwork,1);
  await create(differentNetwork,newBrief);await syncJob(db,"fixture",differentNetwork.actor,differentNetwork.projectId,newBrief.id,fake);
  await assert.rejects(db.$transaction(tx=>reserveDelivery(tx,differentNetwork.actor.guest.sessionHash,newBrief.id,email,secret)),/email limit reached/);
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
  console.log("Guest quota, owned source, one-shot dispatch, private completion, scoped receipt, email cap and expirations passed.");
}
