import assert from "node:assert/strict";
import { test } from "node:test";
import { homepageRoute, homePanelHref } from "../src/lib/homepage-surface.ts";
import { controlledTestEmails, isControlledTester } from "../src/server/studio-activation.ts";
import { guestIdentity } from "../src/server/guest-studio.ts";

test("controlled routing exposes public information and keeps unrelated pages closed",()=>{
  const query=new URLSearchParams();
  for (const path of ["/","/en","/gallery","/en/gallery","/about","/en/about","/contact","/en/contact","/resources","/en/resources",
    "/en/resources/choosing-the-right-interior-style","/brand/prana.svg","/media/signature/living-room-900.webp",
    "/guest-result","/en/guest-result","/guest-result/manage","/newsletter/confirm",
    "/en/newsletter/unsubscribe","/api/studio/mailbox","/admin/contacts"]) {
    assert.equal(homepageRoute(path,query),"allow",path);
  }
  for (const path of ["/login","/en/login","/signup","/en/signup","/app","/app/renders","/app/support-admin",
    "/gallery/private","/en/about/more","/en/resources/journal/one/more","/admin/other","/private.html"]) {
    assert.equal(homepageRoute(path,query),"hidden",path);
  }
  assert.equal(homepageRoute("/en/login",new URLSearchParams({returnTo:"/admin/contacts"})),"allow");
  assert.equal(homepageRoute("/en/login",new URLSearchParams({returnTo:"/app"})),"hidden");
  assert.deepEqual(homepageRoute("/en/features",query),{offer:"/en/virtual-staging"});
  assert.deepEqual(homepageRoute("/pricing",query),{offer:"/virtual-staging"});
  assert.deepEqual(homepageRoute("/en/faq",query),{panel:"faq",home:"/en"});
  assert.deepEqual(homepageRoute("/privacy",query),{panel:"privacy",home:"/"});
  assert.deepEqual(homepageRoute("/en/terms",query),{panel:"terms",home:"/en"});
  assert.equal(homePanelHref("privacy","en"),"/en#privacy");
});

test("only the two configured mailboxes may start controlled verification",()=>{
  const secret="controlled-test-fixture-secret-without-real-keys";
  const env={VN_STUDIO_TEST_EMAIL:" original@example.invalid ",VN_STUDIO_SECOND_TEST_EMAIL:" Second@example.invalid "};
  const principal=(email:string)=>guestIdentity("email",email,secret);
  assert.deepEqual(controlledTestEmails(env),["original@example.invalid","second@example.invalid"]);
  for (const email of ["original@example.invalid","Second@example.invalid"])
    assert.equal(isControlledTester(principal(email),secret,env),true);
  assert.equal(isControlledTester(principal("third@example.invalid"),secret,env),false);
  assert.deepEqual(controlledTestEmails({...env,VN_STUDIO_SECOND_TEST_EMAIL:"bad"}),[]);
  assert.deepEqual(controlledTestEmails({...env,VN_STUDIO_SECOND_TEST_EMAIL:"original@example.invalid"}),[]);
});
