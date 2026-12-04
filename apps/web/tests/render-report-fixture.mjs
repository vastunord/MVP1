import assert from "node:assert/strict";

const ids=Array.from({length:25},(_,index)=>"report-job-"+String(index+1).padStart(2,"0"));
const children=ids.slice(0,5);
const anchor=children[0], requestId="report-request", workspaceId="report-workspace", projectId="report-project";
const email="render@example.invalid", asset="report-output";
const original="=Original visitor brief", refined="Prāṇa brief",effective="Exact provider brief";
const sourceRevisions=[
  {id:"report-parent-output",version:"parent-marked-version",digest:"a".repeat(64),basis:"DERIVED_RENDER",parentRenderId:"report-parent"},
  {id:"report-reference",version:"source-original-version",digest:"b".repeat(64),basis:"SELF_DECLARED"},
  {id:"report-reference-extra",version:"source-extra-version",digest:"c".repeat(64),basis:"SELF_DECLARED"},
];
const lineage={parentRenderId:"report-parent",parentAssetId:sourceRevisions[0].id,parentVersion:sourceRevisions[0].version,parentHash:sourceRevisions[0].digest};
const consent={receiptId:"d".repeat(64),version:"render-processing-20261203-v1",textHash:"e".repeat(64),locale:"en",
  acceptedAt:new Date().toISOString(),briefRevision:"f".repeat(64),sourceRevision:"0".repeat(64),lineageRevision:"1".repeat(64),
  scope:"mnml-api-terms-20261023-private-synthetic-evaluation"};
const hashMaster="2".repeat(64), hashMarked="3".repeat(64);
const privateSessionDigest="6".repeat(64), privateNetworkDigest="7".repeat(64), customerDigest="8".repeat(64);
const masterKey="private/render-masters/"+workspaceId+"/"+asset+".webp";
const v2Key="private/"+workspaceId+"/"+asset+".webp";
const v3Key="private/"+workspaceId+"/"+asset+"-marked-v3.webp";

export async function seedRenderReport(database){
  await database.query('INSERT INTO "Workspace"(id,name) VALUES ($1,$2)',[workspaceId,"Rendering report fixture"]);
  await database.query('INSERT INTO "Project"(id,"workspaceId",name,"updatedAt") VALUES ($1,$2,$3,now())',
    [projectId,workspaceId,"Rendering report fixture"]);
  await database.query(`INSERT INTO "RetailSupplierBudget"(id,active,"startsAt","endsAt","maxAttempts","maxMicrousd","maxUnitMicrousd")
    VALUES ('report-budget',true,now()-interval '1 day',now()+interval '1 day',5,495000,99000)`);
  await database.query(`INSERT INTO "GuestStudioSession"("keyHash","workspaceId","projectId","expiresAt")
    VALUES ($3,$1,$2,now()+interval '1 day')`,[workspaceId,projectId,privateSessionDigest]);
  for(const [index,id] of ids.entries()){
    const settings=index<5?{batch:anchor,manifestDigest:"fixture-manifest",provider:"mnml",providerModelId:"v4.5-fast",operation:"renders",
      outputPolicy:"vastunord-gallery-glass-qr-v5",...lineage}:{};
    const state=index===0||index===5?"SUCCEEDED":index===1?"FAILED":"QUEUED";
    await database.query(`INSERT INTO "RenderJob"(id,"workspaceId","projectId","toolId",state,"submissionSettings","createdAt","updatedAt",
      "providerJobId","outputAssetId","chargedUsd")
      VALUES ($1,$2,$3,'room-reimagination',$4::"JobState",$5::jsonb,now()-interval '4 hours'+$6::int*interval '1 minute',now(),$7,$8,$9)`,
      [id,workspaceId,projectId,state,JSON.stringify(settings),index,index===0?"provider-job-fixture":null,index===0?asset:null,index===0?0.099:null]);
    if(index<5){
      await database.query(`INSERT INTO "GuestStudioAttempt"("jobId","sessionHash","ipHash","emailHash")
        VALUES ($1,$2,$3,$4)`,[id,privateSessionDigest,privateNetworkDigest,customerDigest]);
      await database.query(`INSERT INTO "RetailSupplierAttempt"("jobId","budgetId","reservedMicrousd","settledMicrousd",state)
        VALUES ($1,'report-budget',99000,$2,$3)`,[id,index===0?99000:index===1?0:null,index<2?"SETTLED":index===2?"UNCERTAIN":"RESERVED"]);
    }
  }
  await database.query(`INSERT INTO "Asset"(id,"workspaceId","projectId",state,"privateObjectKey","mimeType","byteSize",sha256,width,height)
    VALUES ($1,$2,$3,'VALIDATED',$4,'image/webp',100,$5,1536,1024)`,[asset,workspaceId,projectId,v2Key,"4".repeat(64)]);
  for(const [version,key,digest] of [[1,masterKey,hashMaster],[2,v2Key,"4".repeat(64)],[3,v3Key,hashMarked]]){
    await database.query(`INSERT INTO "AssetVersion"(id,"assetId","workspaceId",version,"privateObjectKey","mimeType","byteSize",sha256)
      VALUES ($1,$2,$3,$4,$5,'image/webp',100,$6)`,[asset+"-v"+version,asset,workspaceId,version,key,digest]);
  }
  const master={jobId:anchor,version:1,mimeType:"image/webp",width:1536,height:1024,byteSize:100,sha256:hashMaster,
    providerSha256:"5".repeat(64),transform:"normalized-webp-v1"};
  const batch={manifest:{requestId,source:sourceRevisions,briefRecord:"v1",ratio:"3:2",model:"fast",lineage,consent,
    promptVersion:"prana-interior-refinement-v1",supplierScope:consent.scope},children,digest:"fixture-manifest"};
  const events=[
    ["studio-batch:"+requestId,"studio.render.batch.admitted","project",projectId,batch],
    ["studio-provider-accepted:"+anchor,"studio.provider.accepted","renderJob",anchor,{}],
    ["studio-render-master-intent:"+asset,"render.master.prepared","asset",asset,master],
    ["studio-render-master-ready:"+asset,"render.master.created","asset",asset,master],
    ["studio-private-ready:"+asset,"studio.result.private-ready","asset",asset,{}],
    ["report-export-v2","render.export.created","asset",asset,{version:2,sha256:"4".repeat(64)}],
    ["report-export-v3","render.export.created","asset",asset,{version:3,sha256:hashMarked,transform:"vastunord-gallery-glass-qr-v6",
      qr:{verified:false,url:"https://vastunord-web.vercel.app/en/contact"},master}],
    ["report-rights-requested","studio.guest.rights","asset",asset,{decision:"request-publication",caseId:"private-review-case"}],
  ];
  for(const [id,action,type,target,metadata] of events)await database.query(`INSERT INTO "AuditEvent"
    (id,"workspaceId",action,"targetType","targetId",metadata) VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
    [id,workspaceId,action,type,target,JSON.stringify(metadata)]);
  const contacts={email,language:"en",device:"Desktop",browser:"Chrome",network:"192.0.2.0/24"};
  const delivery={deliveryId:"report-delivery-opaque-id",status:"accepted",providerStatus:"bounced",providerMessageId:"report-provider-message",
    outputIds:[anchor],acceptedAt:new Date().toISOString(),lastAttemptAt:new Date().toISOString(),attemptCount:2};
  for(const [id,value] of [
    ["vn:studio-mail:render-contact:"+anchor,contacts],
    ["vn:studio-mail:delivery:"+anchor,delivery],
    ["vn:studio-render:brief:"+requestId,{prompt:original,refinedPrompt:refined,effectivePrompt:effective}],
  ])await database.query(`INSERT INTO "Verification"
    (id,identifier,value,"expiresAt","createdAt","updatedAt") VALUES ($1,$1,$2,now()+interval '1 day',now(),now())`,
    [id,JSON.stringify(value)]);
}

export async function checkRenderReport(load,expireContact,expireOutput,expireBrief) {
  const report=await load({tab:"activity",search:email.toUpperCase(),ascending:true});
  assert.equal(report.kind,"renders");
  assert.equal(report.filtered,5);
  assert.deepEqual(report.rows.map(row=>row.renderId),children);
  assert.equal(new Set(report.rows.map(row=>row.renderId)).size,5);
  const [first,failed,uncertain]=report.rows;
  assert.equal(first.batchAnchor,anchor);
  assert.equal(first.requestId,requestId);
  assert.equal(first.parentRenderId,lineage.parentRenderId);
  assert.equal(first.parentAssetId,lineage.parentAssetId);
  assert.equal(first.parentVersionId,lineage.parentVersion);
  assert.equal(first.originalPrompt,original);
  assert.equal(first.refinedPrompt,refined);
  assert.equal(first.effectivePrompt,effective);
  assert.equal(first.consentReceipt,consent.receiptId);
  assert.equal(first.sourceRevision,consent.sourceRevision);
  assert.equal(first.consentAt,consent.acceptedAt);
  assert.equal(first.sourceCount,3);
  assert.deepEqual(first.sources.map(source=>source.rights),["DERIVED_RENDER","SELF_DECLARED","SELF_DECLARED"]);
  assert.equal(first.sources[0].versionId,sourceRevisions[0].version);
  assert.equal(first.email,email);
  assert.equal(first.device,"Desktop");
  assert.equal(first.browser,"Chrome");
  assert.equal(first.network,"192.0.2.0/24");
  assert.equal(first.customerId,"VN-"+customerDigest.slice(0,24));
  assert.equal(first.networkCustomers,1);
  assert.equal((await load({tab:"activity",search:first.customerId})).filtered,5);
  assert.equal((await load({tab:"activity",search:first.network})).filtered,5);
  assert.ok(first.dispatchedAt&&first.providerCompletedAt&&first.exportReadyAt);
  assert.equal(first.masterSha256,hashMaster);
  assert.equal(first.masterVersionId,asset+"-v1");
  assert.equal(first.masterStatus,"ready");
  assert.equal(first.exportVersionId,asset+"-v3");
  assert.equal(first.exportSha256,hashMarked);
  assert.equal(first.exportWidth,1536);
  assert.equal(first.exportHeight,1024);
  assert.equal(first.qrVerified,"false");
  assert.equal(first.reservedMicroUsd,99000);
  assert.equal(first.settledMicroUsd,99000);
  assert.equal(first.releasedMicroUsd,0);
  assert.equal(first.providerStatus,undefined);
  assert.equal(first.deliveryProviderStatus,"bounced");
  assert.equal(first.deliveryAttempts,2);
  assert.equal(failed.deliveryStatus,null);
  assert.equal(failed.releasedMicroUsd,99000);
  assert.equal(uncertain.status,"UNCERTAIN");
  assert.equal(uncertain.failure,"supplier outcome uncertain");
  const wire=JSON.stringify(report);
  assert.doesNotMatch(wire,/private\//);
  assert.ok(!wire.includes(privateSessionDigest)&&!wire.includes(privateNetworkDigest));
  assert.equal((await load({tab:"activity",search:anchor})).filtered,1);
  assert.equal((await load({tab:"activity",batch:requestId})).filtered,5);
  assert.equal((await load({tab:"activity",parent:lineage.parentRenderId})).filtered,5);
  assert.equal((await load({tab:"activity",publication:"requested"})).filtered,1);
  assert.equal((await load({tab:"activity",delivery:"failed"})).filtered,1);
  assert.equal((await load({tab:"activity",files:"missing-export"})).filtered,1);
  assert.equal((await load({tab:"activity",expiry:"available"})).filtered,1);
  assert.equal((await load({tab:"activity",state:"UNCERTAIN"})).filtered,1);
  const page=await load({tab:"activity",ascending:true,page:2});
  assert.deepEqual(page.rows.map(row=>row.renderId),ids.slice(20));
  assert.equal(page.total,25);assert.equal(page.filtered,25);assert.equal(page.pages,2);
  const csv=await load({tab:"activity",batch:requestId,format:"csv"});
  assert.match(csv,/^render_id,/);
  assert.match(csv,/source_3_rights_decision/);
  assert.match(csv,/"'=Original visitor brief"/);
  assert.doesNotMatch(csv,/private\//);
  assert.ok(!csv.includes(privateSessionDigest)&&!csv.includes(privateNetworkDigest));
  await expireContact(anchor);
  assert.equal((await load({tab:"activity",search:email})).filtered,0);
  assert.equal((await load({tab:"activity",search:anchor})).rows[0].network,null);
  if(expireBrief){
    await expireBrief(requestId);
    const retired=(await load({tab:"activity",search:anchor})).rows[0];
    assert.equal(retired.originalPrompt,null);
    assert.equal(retired.refinedPrompt,null);
    assert.equal(retired.effectivePrompt,null);
    assert.equal(retired.consentReceipt,consent.receiptId);
  }
  if(expireOutput){
    await expireOutput(asset);
    const expired=(await load({tab:"activity",expiry:"expired"})).rows;
    assert.equal(expired.length,1);
    assert.equal(expired[0].renderId,anchor);
    assert.equal(expired[0].masterStatus,"removed");
    assert.equal(expired[0].exportStatus,"removed");
    assert.equal(expired[0].originalPrompt,null);
  }
}

export async function checkRenderReportBrowser(origin,operatorCookie,executablePath){
  const {chromium}=await import("@playwright/test");
  const browser=await chromium.launch({executablePath});
  try {
    for(const width of [320,1440]){
      const context=await browser.newContext({viewport:{width,height:width===320?568:900},colorScheme:width===320?"dark":"light"});
      try {
        await context.addCookies(operatorCookie.split("; ").map(cookie=>{
          const equals=cookie.indexOf("=");
          return {name:cookie.slice(0,equals),value:cookie.slice(equals+1),url:origin};
        }));
        const page=await context.newPage();
        if(width===1440) await page.clock.install();
        const response=await page.goto(origin+"/admin/contacts?lang=en&tab=activity");
        assert.equal(response.status(),200);
        assert.equal(await page.locator(".vn-visitor-dock").count(),0);
        await page.getByRole("link",{name:"Explore reports"}).waitFor();
        const dashboard=page.getByRole("region",{name:"Overview"});
        await dashboard.getByRole("heading",{name:"Activity over 7 days"}).waitFor();
        await dashboard.getByText("View daily counts",{exact:true}).click();
        assert.equal(await dashboard.getByRole("table").locator("tbody tr").count(),7);
        await page.route("**/api/admin/support/dashboard?since=*",async route=>{
          const snapshot=await route.fetch();
          assert.equal(snapshot.status(),200);
          await route.fulfill({response:snapshot,json:{...await snapshot.json(),newEnquiries:2,newRenders:1}});
        });
        if(width===1440) await page.clock.fastForward(61_000);
        else await dashboard.getByRole("button",{name:"Refresh dashboard"}).click();
        await dashboard.getByRole("status").filter({hasText:"3 new since"}).waitFor();
        await dashboard.getByRole("button",{name:"Mark as seen"}).click();
        await dashboard.getByRole("status").filter({hasText:"No new items"}).waitFor();
        if(process.env.VN_SUPPORT_SCREENSHOTS)
          await page.screenshot({path:process.env.VN_SUPPORT_SCREENSHOTS+"/operator-"+width+".png",fullPage:true});
        const region=page.getByRole("region",{name:"Render records"});
        const renderHeading=region.getByRole("columnheader").first();
        assert.equal(await renderHeading.innerText(),"Render ID");
        const search=page.getByRole("searchbox",{name:/Render ID, customer ID, email or network/});
        await search.fill(anchor);
        await page.getByRole("button",{name:"Apply",exact:true}).click();
        const row=region.getByRole("row").filter({hasText:anchor});
        const details=row.getByRole("button",{name:"View details"});
        await details.waitFor();
        await details.focus();
        await page.keyboard.press("Enter");
        await region.getByRole("heading",{name:"Identity and lineage"}).waitFor();
        await region.getByRole("button",{name:"Download watermarked"}).waitFor();
        await region.getByRole("link",{name:/Unwatermarked copy/}).waitFor();
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
        const chooser=page.getByText("Choose columns",{exact:true});
        await chooser.click();
        await page.getByRole("checkbox",{name:"Parent Render ID",exact:true}).check();
        await region.getByRole("columnheader",{name:"Parent Render ID",exact:true}).waitFor();
        const leading=await renderHeading.evaluate(el=>el.getBoundingClientRect().x);
        await region.evaluate(el=>{el.scrollLeft=el.scrollWidth;});
        const scrolled=await renderHeading.evaluate(el=>el.getBoundingClientRect().x);
        assert.ok(Math.abs(scrolled-leading)<1,"Render ID remains sticky during horizontal table scrolling");
      } finally {await context.close();}
    }
  } finally {await browser.close();}
}
