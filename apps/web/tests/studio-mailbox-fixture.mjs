import assert from "node:assert/strict";
import { CaptchaUsed, consumeEmailChallenge } from "../src/server/studio-challenge.ts";
import { randomBytes } from "node:crypto";
import { confirmStudioCode, issueStudioCode, MailboxLimited, studioMailbox } from "../src/server/studio-mailbox.ts";
import { guestIdentity, guestToken, tokenHash } from "../src/server/guest-studio.ts";

export async function checkStudioMailbox(db) {
  const secret = randomBytes(32).toString("hex");
  const redeem = (tokenKey,nonceKey) => db.$transaction(tx => consumeEmailChallenge(tx,{tokenKey,nonceKey}));
  await redeem("test-token-a","test-nonce-a");
  await assert.rejects(redeem("test-token-a","test-nonce-b"),CaptchaUsed);
  await assert.rejects(redeem("test-token-b","test-nonce-a"),CaptchaUsed);
  await redeem("test-token-b","test-nonce-b");
  const send = email => db.$transaction(tx => issueStudioCode(tx,email,"192.0.2.8",secret));
  const confirm = (token,code) => db.$transaction(tx => confirmStudioCode(tx,token,code,secret));
  const first = await send("first@example.invalid");
  await assert.rejects(send("FIRST@example.invalid"), MailboxLimited);
  const row = await db.verification.findUniqueOrThrow({where:{id:"vn:studio-mail:challenge:" + tokenHash(first.token)}});
  assert.equal(Object.values(JSON.parse(row.value)).includes(first.code),false);
  assert.equal(await confirm(guestToken(),first.code),null);
  const sessions = await Promise.all([confirm(first.token,first.code),confirm(first.token,first.code)]);
  assert.equal(sessions.filter(Boolean).length,1);
  const session = sessions.find(Boolean);
  assert.equal(await studioMailbox(db,session),guestIdentity("email","first@example.invalid",secret));
  assert.equal(await studioMailbox(db,first.token),null);
  await db.verification.update({where:{id:"vn:studio-mail:session:" + tokenHash(session)},data:{expiresAt:new Date(0)}});
  assert.equal(await studioMailbox(db,session),null);
  const second = await send("second@example.invalid");
  const wrong = second.code === "00000000" ? "00000001" : "00000000";
  for (let i=0;i<5;i++) assert.equal(await confirm(second.token,wrong),null);
  assert.equal(await confirm(second.token,second.code),null);
  const expired = await send("third@example.invalid");
  await db.verification.update({where:{id:"vn:studio-mail:challenge:" + tokenHash(expired.token)},data:{expiresAt:new Date(0)}});
  assert.equal(await confirm(expired.token,expired.code),null);
}
