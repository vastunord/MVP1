import assert from "node:assert/strict";
import { test } from "node:test";
import { parseSupport, supportOperator, contactPolicy } from "../src/lib/support.ts";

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
