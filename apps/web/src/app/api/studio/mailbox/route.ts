import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { createDatabase } from "@/server/db";
import { authBaseUrl, isTrustedMutationOrigin } from "@/server/auth-readiness";
import { CaptchaUsed, captchaCookie, consumeEmailChallenge, emailChallenge, studioVerificationStatus, turnstileSettings, verifyEmailChallenge } from "@/server/studio-challenge";
import { guestDailyAllowance, studioMailbox, guestIdentity, validDeliveryEmail } from "@/server/guest-studio";
import { requestBody, requestContext } from "@/server/request-auth";
import { isControlledTester } from "@/server/studio-activation";
import { sendTransactionalEmail } from "@/server/resend-delivery";
import { challengeCookie, confirmStudioCode, issueStudioCode, MailboxLimited, mailboxCookie,
  mailboxSessionSeconds } from "@/server/studio-mailbox";

const cookie = { httpOnly:true, secure:true, sameSite:"strict" as const, path:"/" };
const reply = (status: string, code = 200) => NextResponse.json({status}, {status:code,
  headers:{"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex"}});
function available() {
  return Object.values(studioVerificationStatus(process.env)).every(Boolean);
}
export async function GET(request: NextRequest) {
  if (!request.nextUrl.searchParams.has("guest") && getSessionCookie(request.headers)) {
    const context = await requestContext(request);
    if (!("response" in context)) {
      try {
        const member = await context.db.user.findUnique({where:{id:context.userId},select:{email:true,emailVerified:true}});
        if (!member?.emailVerified) return reply("unverified");
        const [paid] = await context.db.$queryRaw<{active:boolean}[]>`SELECT EXISTS (
          SELECT FROM "BillingCharge" c JOIN "BillingAgreement" a ON a.id=c."agreementId"
          WHERE a."userId"=${context.userId} AND c.state='PAID' AND c."capturedAmount"=c.amount
          AND c."refundedAmount"=0 AND c."periodStart"<=now() AND c."periodEnd">now()) AS active`;
        if (paid.active) return reply("paid");
        return verified(await guestDailyAllowance(context.db, guestIdentity("email",member.email,process.env.BETTER_AUTH_SECRET ?? "")));
      } catch { return reply("unavailable",503); }
      finally { await context.db.$disconnect(); }
    }
  }
  if (!available()) return reply("unavailable",503);
  const db = createDatabase();
  try {
    const emailHash = await studioMailbox(db, request.cookies.get(mailboxCookie)?.value);
    if (!emailHash) return reply("unverified");
    return verified(await guestDailyAllowance(db,emailHash));
  } catch { return reply("unavailable",503); }
  finally { await db.$disconnect(); }
}
function verified(allowance: Awaited<ReturnType<typeof guestDailyAllowance>>) {
  return NextResponse.json({status:"verified",allowance},
    {headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex"}});
}
export async function POST(request: NextRequest) {
  if (!available()) return reply("unavailable",503);
  if (!isTrustedMutationOrigin(request.headers.get("origin"), authBaseUrl())) return reply("forbidden",403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return reply("invalid",415);
  const input = await requestBody(request).catch(() => null);
  if (!input) return reply("invalid",400);
  const db = createDatabase();
  const secret = process.env.BETTER_AUTH_SECRET!;
  try {
    if ((input.action === "challenge" || input.action === "send") && typeof input.email === "string" && validDeliveryEmail(input.email.trim())) {
      const address = input.email.trim();
      const emailHash = guestIdentity("email",address,secret);
      if (process.env.VN_STUDIO_ACTIVATION_MODE==="controlled" &&
          !isControlledTester(emailHash,secret))
        return reply("unavailable",503);
      if (input.action === "challenge") {
        const {nonce,binding} = emailChallenge(emailHash,secret);
        const response = NextResponse.json({binding},{headers:{"Cache-Control":"private, no-store"}});
        response.cookies.set(captchaCookie,nonce,{...cookie,maxAge:300});
        return response;
      }
      const receipt = await verifyEmailChallenge(turnstileSettings(process.env)!, emailHash,secret,
        request.cookies.get(captchaCookie)?.value,input.binding,input.token);
      if (!receipt) return reply("challenge_required",403);
      const network = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "shared";
      const {code,token} = await db.$transaction(async tx => {
        await consumeEmailChallenge(tx,receipt);
        return issueStudioCode(tx,address,network,secret);
      });
      const en = input.locale === "en";
      await sendTransactionalEmail(address, en ? "Your VastuNord verification code" : "Bekreftelseskoden din fra VastuNord",
        en ? `Your Studio code is ${code}. Enter it in the same browser within 10 minutes. If you did not request it, you can ignore this message.`
           : `Koden din til Studio er ${code}. Skriv den inn i samme nettleser innen 10 minutter. Hvis du ikke ba om koden, kan du se bort fra meldingen.`);
      const response = reply("sent");
      response.cookies.set(captchaCookie,"",{...cookie,maxAge:0});
      response.cookies.set(challengeCookie,token,{...cookie,maxAge:600});
      response.cookies.set(mailboxCookie,"",{...cookie,maxAge:0});
      return response;
    }
    if (input.action === "confirm") {
      const session = await db.$transaction(tx => confirmStudioCode(tx,request.cookies.get(challengeCookie)?.value,input.code,secret));
      if (!session) return reply("invalid_code",400);
      const response = reply("verified");
      response.cookies.set(mailboxCookie,session,{...cookie,maxAge:mailboxSessionSeconds});
      response.cookies.set(challengeCookie,"",{...cookie,maxAge:0});
      return response;
    }
    return reply("invalid",400);
  } catch (error) { return error instanceof CaptchaUsed ? reply("challenge_required",403) : error instanceof MailboxLimited ? reply("limited",429) : reply("unavailable",503); }
  finally { await db.$disconnect(); }
}
