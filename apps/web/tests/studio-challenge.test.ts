import assert from "node:assert/strict";
import test from "node:test";
import { emailChallenge, turnstileSettings, verifyEmailChallenge } from "../src/server/studio-challenge.ts";

test("Turnstile email proof is pinned to the mailbox, browser, verified host, action and freshness", async () => {
  const now = Date.now(), secret = "fixture-app-secret".repeat(3);
  const {nonce,binding} = emailChallenge("first",secret,undefined,now);
  const settings = {sitekey:"fixture-site",secret:"fixture-provider"};
  const answer = {success:true,hostname:"vastunord-web.vercel.app",action:"studio_email",cdata:binding,challenge_ts:new Date(now).toISOString()};
  let calls = 0;
  const verify = (mail:string, at:number, result:typeof answer) =>
    verifyEmailChallenge(settings,mail,secret,nonce,binding,"opaque-token",async (url,options) => {
      calls++;
      assert.equal(url,"https://challenges.cloudflare.com/turnstile/v0/siteverify");
      assert.equal(options?.redirect,"error");
      return Response.json(result);
    },at);
  assert.equal(await verify("second",now,answer),null);
  assert.equal(await verify("first",now+300000,answer),null);
  assert.equal(calls,0);
  for(const changes of [{hostname:"elsewhere.example"},{action:"render"},{success:false},{cdata:"other"},
    {challenge_ts:new Date(now-600000).toISOString()}]) assert.equal(await verify("first",now,{...answer,...changes}),null);
  const receipt = await verify("first",now,answer);
  assert.match(receipt!.tokenKey,/^[a-f0-9]{64}$/);
  assert.ok(!JSON.stringify(receipt).includes("opaque-token"));
  assert.equal(turnstileSettings({STUDIO_TURNSTILE_SITE_KEY:"1x00000000000000000000AA",STUDIO_TURNSTILE_SECRET_KEY:"x"}),null);
});
