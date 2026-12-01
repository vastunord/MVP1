import assert from "node:assert/strict";
import { test } from "node:test";
import { parseSupport, supportOperator, contactPolicy, csvCell, pranaSupportPrefix,readSharedPranaDraft,supportBrowserFamily } from "../src/lib/support.ts";
import { summarizeOperations } from "../src/server/prana.ts";

const enquiry = { id:"1064593d-29ba-4abd-a62e-59965bc4c691", name:"Test", email:" USER@EXAMPLE.INVALID ",
  message:"Please help with room lighting.", phone:"", topic:"support", locale:"en", permission:true, policy:contactPolicy };
test("support requires an explicit reply permission and only accepts the supported contact fields", () => {
  assert.deepEqual(parseSupport({...enquiry,role:"superuser"}), {id:enquiry.id,name:"Test",email:"user@example.invalid",
    phone:null,message:enquiry.message,topic:"support",locale:"en",policyVersion:contactPolicy});
  for (const input of [{permission:false},{policy:"old"},{topic:"admin"},{email:"abc\n@invalid"},{name:"Test\u0000"},
    {message:"short"},{message:"x".repeat(4001)},{phone:"call tomorrow"},{locale:"pl"},{id:"1"}])
    assert.equal(parseSupport({...enquiry,...input}),null);
});
test("operator access defaults closed and matches a complete explicitly listed verified user ID", () => {
  for (const [id,list] of [["a",undefined],["",","],["a","alice"],["alice","AlicE"],["admin","*"]]) assert.equal(supportOperator(id!, list),false);
  assert.equal(supportOperator("alice","bob, alice"),true);
});

test("only explicit support handoff survives within the draft window; spreadsheet formulas stay inert",()=>{
  const now=Date.now();
  assert.equal(readSharedPranaDraft(JSON.stringify({text:" Room plan ",createdAt:now}),now),"Room plan");
  assert.equal(readSharedPranaDraft(JSON.stringify({text:"expired",createdAt:now-600001}),now),null);
  assert.equal(parseSupport({...enquiry,source:"prana"})?.message,pranaSupportPrefix+enquiry.message);
  assert.equal(parseSupport({...enquiry,topic:"sales",source:"prana"})?.message,enquiry.message);
  assert.equal(supportBrowserFamily("Mozilla/5.0 Chrome/128.0 Safari/537.36 Edg/129.0"),"Edge 129");
  assert.equal(parseSupport({...enquiry,includeDevice:false,browser:"Firefox 130"})?.message,enquiry.message);
  assert.equal(parseSupport({...enquiry,includeDevice:true,browser:"Firefox 130"})?.message,enquiry.message+"\n\n[Browser: Firefox 130]");
  assert.equal(parseSupport({...enquiry,includeDevice:true,browser:"Private full user agent..."})?.message,enquiry.message);
  assert.equal(csvCell(' =2+2'),'"\' =2+2"');
  assert.equal(csvCell('"quoted", detail'), '"""quoted"", detail"');
});

test("admin AI accepts approved counter names only, preserves the deployment and issues one call",async()=>{
  let calls=0;
  const result=await summarizeOperations({key:"fixture",deployment:"gpt-5-mini",endpoint:"https://fixture.invalid"}, "en",
    {newEnquiries:2, privateToken:123, failedPayments:-1},undefined,async(url,init)=>{
      calls++; assert.equal(url,"https://fixture.invalid");
      const body=JSON.parse(String(init?.body));assert.equal(body.model,"gpt-5-mini");
      assert.deepEqual(JSON.parse(body.messages[1].content),{newEnquiries:2});
      return Response.json({choices:[{finish_reason:"stop",message:{content:JSON.stringify({kind:"home",sentences:["Two enquiries are open."]})}}]});
    });
  assert.equal(calls,1);assert.equal(result,"Two enquiries are open.");
});
