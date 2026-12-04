import assert from "node:assert/strict";
import { test } from "node:test";
import { renderConsentText, renderConsentVersion } from "../src/lib/render-processing-consent.ts";
import { newRenderConsent, verifyRenderConsent, snapshotHash } from "../src/server/studio-render-consent.ts";
import { projectHistoryExcerpt, providerProjectBrief, projectRequirementsLimit, revisionBriefLimit } from "../src/lib/studio-project-brief.ts";

const secret="studio-consent-fixture-key-not-production";
const now=Date.UTC(2026,11,3,11);
const snapshot={
  principal:"mailbox",
  session:"session",
  locale:"en" as const,
  scope:"bounded-fixture",
  request:{id:"render",prompt:"An oak reading room",count:1,ratio:"Auto",ids:["asset"],declaration:renderConsentVersion},
  source:[{id:"asset",basis:"SELF_DECLARED",version:"first",digest:"first-hash"}],
  lineage:null,
};

test("the English processing declaration is exact and the retained receipt stores only its digest",()=>{
  assert.equal(renderConsentText.en,"I confirm I have the rights to any attached images and have removed all personal data. I allow VastuNord to store my files privately, use its tools to refine my brief, and share the inputs with third-party services to generate my render.");
  const token=newRenderConsent(snapshot,secret,now);
  const receipt=verifyRenderConsent(snapshot,token,secret,now+1000);
  assert.equal(receipt.version,renderConsentVersion);
  assert.match(receipt.receiptId,/^[a-f0-9]{64}$/);
  assert.notEqual(receipt.receiptId,token);
  assert.equal(receipt.acceptedAt,new Date(now).toISOString());
  assert.equal(receipt.briefRevision,snapshotHash(snapshot.request.prompt));
  assert.equal(receipt.sourceRevision,snapshotHash(snapshot.source));
  assert.equal(receipt.scope,snapshot.scope);
});

test("missing, stale, altered, or cross-visitor permission cannot be replayed",()=>{
  const token=newRenderConsent(snapshot,secret,now);
  assert.throws(()=>verifyRenderConsent(snapshot,undefined,secret,now),/declaration/);
  assert.throws(()=>verifyRenderConsent(snapshot,token,secret,now+300_000),/changed/);
  for (const next of [
    {...snapshot,session:"another"},
    {...snapshot,principal:"another"},
    {...snapshot,locale:"nb-NO" as const},
    {...snapshot,scope:"public"},
    {...snapshot,request:{...snapshot.request,prompt:"Revised brief"}},
    {...snapshot,source:[{...snapshot.source[0],version:"next"}]},
    {...snapshot,source:[{...snapshot.source[0],basis:"DERIVED_RENDER"}]},
    {...snapshot,request:{...snapshot.request,count:2}},
  ]) assert.throws(()=>verifyRenderConsent(next,token,secret,now),/changed/);
  const stored=[{digest:"first-hash",version:"first",basis:"SELF_DECLARED",id:"asset"}];
  assert.equal(verifyRenderConsent({...snapshot,source:stored},token,secret,now).sourceRevision,snapshotHash(stored));
});

test("project requirements and the selected history are bound to rendering consent",()=>{
  const request={...snapshot.request,requirements:"Keep the fireplace",historyRevision:"a".repeat(64)};
  const state={...snapshot,request};
  const token=newRenderConsent(state,secret,now);
  const consent=verifyRenderConsent(state,token,secret,now);
  assert.equal(consent.requirementsRevision,snapshotHash(request.requirements));
  assert.equal(consent.historyRevision,request.historyRevision);
  for(const update of [{requirements:"Remove the fireplace"},{historyRevision:undefined}])
    assert.throws(()=>verifyRenderConsent({...state,request:{...request,...update}},token,secret,now),/changed/);
});

test("the provider brief retains complete current instructions and requirements within the existing limit",()=>{
  const requirements="o".repeat(projectRequirementsLimit), current="n".repeat(revisionBriefLimit);
  const history=[projectHistoryExcerpt("🪑".repeat(450)),projectHistoryExcerpt("old".repeat(200))];
  const prompt=providerProjectBrief(current,requirements,history,"x".repeat(3000));
  assert(prompt.length<=4000);
  assert(prompt.includes(requirements));
  assert(prompt.endsWith(current));
  assert(history.every(item=>prompt.includes(item) && item.isWellFormed()));
  assert.equal(providerProjectBrief("Legacy brief","",[],"Refined"),"Refined");
});
