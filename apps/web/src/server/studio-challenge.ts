import type { Prisma } from "@/generated/prisma/client";
import { isProductionDatabase } from "./production-target.ts";
import { approvedSender } from "./mail-identity.ts";
import { createHmac } from "node:crypto";
import { guestToken, tokenHash, validGuestToken } from "./guest-studio.ts";

export const captchaCookie = "__Host-vn-studio-challenge";
const hostname = "vastunord-web.vercel.app";
export const generationCaptchaCookie = "__Host-vn-studio-generation";
const emailAction = "studio_email";
export const generationAction = "studio_generation";

export function turnstileSettings(env: Record<string,string|undefined>) {
  const sitekey = env.STUDIO_TURNSTILE_SITE_KEY?.trim();
  const secret = env.STUDIO_TURNSTILE_SECRET_KEY?.trim();
  if (!sitekey || !secret || /^[123]x0{5}/i.test(sitekey) || /^[123]x0{5}/i.test(secret)) return null;
  return {sitekey,secret};
}

export function studioVerificationStatus(env: Record<string,string|undefined>) {
  return {
    enabled:env.VN_STUDIO_EMAIL_ENABLED === "true",
    production:env.VERCEL_ENV === "production" && env.APP_ENV === "production" && isProductionDatabase(env.DATABASE_URL),
    sender:env.AUTH_EMAIL_PROVIDER === "resend" && approvedSender(env.AUTH_EMAIL_FROM) && Boolean(env.RESEND_API_KEY),
    sessionSecret:(env.BETTER_AUTH_SECRET || "").length >= 32,
    captcha:Boolean(turnstileSettings(env)),
  };
}

// cData is echoed by the provider. Bind it to the browser cookie and the specific mailbox.
export function emailChallenge(emailHash: string, secret: string, nonce = guestToken(), now = Date.now(), action = emailAction) {
  const issued = Math.floor(now / 1000);
  const data = createHmac("sha256",secret).update(JSON.stringify([action,hostname,nonce,emailHash,issued])).digest("hex");
  return { nonce, binding:issued + "_" + data };
}

export async function verifyEmailChallenge(settings: {sitekey:string;secret:string}, emailHash: string, appSecret: string,
  nonce: unknown, binding: unknown, token: unknown, http = fetch, now = Date.now(), action = emailAction) {
  if (!validGuestToken(nonce) || typeof binding !== "string" || !/^\d{10}_[0-9a-f]{64}$/.test(binding) ||
    typeof token !== "string" || !token.trim() || token.length>2048) return null;
  const issued = Number(binding.slice(0,10)) * 1000;
  if (issued>now || now-issued>=300000 || emailChallenge(emailHash,appSecret,nonce,issued,action).binding!==binding) return null;
  const response = await http("https://challenges.cloudflare.com/turnstile/v0/siteverify",{
    method:"POST", redirect:"error", cache:"no-store", signal:AbortSignal.timeout(8000),
    body:new URLSearchParams({secret:settings.secret,response:token}),
  });
  if (!response.ok) throw Error("Human verification unavailable");
  const data = await response.json();
  const ts = Date.parse(data.challenge_ts);
  if (data.success!==true || data.hostname!==hostname || data.action!==action || data.cdata!==binding ||
    !Number.isFinite(ts) || ts<issued-1000 || ts>now+1000 || now-ts>=300000) return null;
  return {tokenKey:tokenHash(JSON.stringify(["turnstile",settings.sitekey,token])),nonceKey:tokenHash(nonce)};
}

// Consume both identities in the same transaction as the protected operation.
export async function consumeEmailChallenge(tx: Prisma.TransactionClient, receipt: {tokenKey:string;nonceKey:string}) {
  for (const key of ["token:" + receipt.tokenKey,"nonce:" + receipt.nonceKey]) {
    const id = "vn:studio-mail:captcha:" + key;
    const inserted = await tx.$executeRaw`INSERT INTO "Verification" (id,identifier,value,"expiresAt","createdAt","updatedAt")
      VALUES (${id},${id},'used',NOW()+interval '10 minutes',NOW(),NOW()) ON CONFLICT (id) DO NOTHING`;
    if (!inserted) throw new CaptchaUsed();
  }
}
export class CaptchaUsed extends Error {}
