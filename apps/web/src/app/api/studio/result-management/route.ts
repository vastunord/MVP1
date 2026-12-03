import { NextResponse, type NextRequest } from "next/server";
import { authBaseUrl, isTrustedMutationOrigin } from "@/server/auth-readiness";
import { createDatabase } from "@/server/db";
import { RenderError } from "@/server/mnml";
import { isProductionDatabase } from "@/server/production-target";
import { requestBody } from "@/server/request-auth";
import { applyResultManagement, managementCookie, readResultManagement, resultManagementSession } from "@/server/studio-result-management";

const headers = {
  "Cache-Control":"private, no-store", "Referrer-Policy":"no-referrer",
  "X-Content-Type-Options":"nosniff", "X-Robots-Tag":"noindex, nofollow",
};
const reply = (data:unknown,status=200) => NextResponse.json(data,{status,headers});
const cookieOptions = {httpOnly:true,secure:true,sameSite:"strict" as const,path:"/"};

export async function POST(request: NextRequest) {
  const secret = process.env.BETTER_AUTH_SECRET ?? "";
  if (process.env.VERCEL_ENV!=="production" || process.env.APP_ENV!=="production" ||
      !isProductionDatabase(process.env.DATABASE_URL) || secret.length<32)
    return reply({error:"Unavailable"},503);
  if (!isTrustedMutationOrigin(request.headers.get("origin"),authBaseUrl())) return reply({error:"Invalid origin"},403);
  if (request.headers.get("content-type")?.split(";")[0]!=="application/json") return reply({error:"Invalid request"},400);
  const data = await requestBody(request).catch(()=>null);
  if (!data) return reply({error:"Invalid request"},400);
  const db = createDatabase();
  try {
    if (data.action==="exchange" || data.action==="read") {
      const session = data.action==="exchange" ? resultManagementSession(data.token,secret) : request.cookies.get(managementCookie)?.value;
      const result = await readResultManagement(db,session,secret);
      const response = reply(result);
      if (data.action==="exchange" && session) response.cookies.set(managementCookie,session,{
        ...cookieOptions,maxAge:Math.max(1,Math.min(900,Math.ceil((result.expiresAt.getTime()-Date.now())/1000))),
      });
      return response;
    }
    const {action,renderId,confirmed} = data;
    if ((action!=="withdraw-publication" && action!=="withdraw-processing") || confirmed!==true ||
        typeof renderId!=="string" || !/^[\w-]{1,100}$/.test(renderId)) return reply({error:"Confirm the requested action"},400);
    await db.$transaction(tx=>applyResultManagement(tx,request.cookies.get(managementCookie)?.value,secret,renderId,action));
    const response=reply({recorded:true});
    if (action==="withdraw-processing") response.cookies.set(managementCookie,"",{...cookieOptions,maxAge:0});
    return response;
  } catch (error) {
    return error instanceof RenderError
      ? reply({error:"This private management link is unavailable"},error.status)
      : reply({error:"Management is temporarily unavailable"},503);
  } finally {
    await db.$disconnect();
  }
}
