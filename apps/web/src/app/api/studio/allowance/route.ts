import { NextRequest } from "next/server";
import { authBaseUrl, isTrustedMutationOrigin } from "@/server/auth-readiness";
import { createDatabase } from "@/server/db";
import { guestIdentity, studioMailbox, validDeliveryEmail } from "@/server/guest-studio";
import { intakeReply } from "@/server/intake";
import { requestBody } from "@/server/request-auth";
import { guestActivation } from "@/server/studio-activation";
import { notifyRenderIncrease, requestRenderIncrease } from "@/server/studio-increase";
import { mailboxCookie } from "@/server/studio-mailbox";

export async function POST(request: NextRequest) {
  if (guestActivation()?.mode!=="public") return intakeReply("unavailable",503);
  if (!isTrustedMutationOrigin(request.headers.get("origin"),authBaseUrl())) return intakeReply("unavailable",403);
  if (request.headers.get("content-type")?.split(";")[0]!=="application/json") return intakeReply("invalid",415);
  const body=await requestBody(request).catch(()=>null);
  const email=typeof body?.email==="string" ? body.email.trim().toLowerCase() : "";
  if (!validDeliveryEmail(email)) return intakeReply("invalid",400);
  const locale=body?.locale==="nb-NO" ? "nb-NO" : "en";
  const secret=process.env.BETTER_AUTH_SECRET!;
  const db=createDatabase();
  try {
    const principal=await studioMailbox(db,request.cookies.get(mailboxCookie)?.value);
    if (!principal || guestIdentity("email",email,secret)!==principal) return intakeReply("unavailable",403);
    const ticket=await db.$transaction(tx=>requestRenderIncrease(tx,email,principal,locale));
    if (!ticket) return intakeReply("available",409);
    if (!ticket.notifiedAt) {
      try {
        await notifyRenderIncrease(db,{id:ticket.id,email},secret);
      } catch { /* Keep the request in the report and retry with the same delivery key. */ }
    }
    return intakeReply("received",201);
  } catch { return intakeReply("unavailable",503); }
  finally { await db.$disconnect(); }
}
