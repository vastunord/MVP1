import { del } from "@vercel/blob";
import { createDatabase } from "@/server/db";
import { sameBytes } from "@/server/billing-policy";
import { expireStagedSource } from "@/server/studio-source-intake";
import { expirePrivateResult } from "@/server/private-result-expiry";
import { isProductionDatabase, productionStore } from "@/server/production-target";

export const maxDuration = 60;
export const dynamic = "force-dynamic";
export async function GET(request:Request) {
  const secret = process.env.CRON_SECRET;
  const headers = {"Cache-Control":"private, no-store"};
  if (!secret || !sameBytes(request.headers.get("authorization") || "","Bearer "+secret))
    return new Response(null,{status:401,headers});
  if (process.env.VERCEL_ENV !== "production" || process.env.APP_ENV !== "production" ||
    !isProductionDatabase(process.env.DATABASE_URL) || process.env.BLOB_STORE_ID!==productionStore)
    return new Response(null,{status:503,headers});
  const db = createDatabase();
  try {
    let deleted = 0;
    const deadline = Date.now()+30000;
    const remove = (key:string) => del(key,{storeId:productionStore,abortSignal:AbortSignal.timeout(5000)});
    while (deleted<20 && Date.now()<deadline && await expirePrivateResult(db,remove)) deleted++;
    let expiredSources = 0;
    while (expiredSources<20 && Date.now()<deadline && await expireStagedSource(db,remove)) expiredSources++;
    return Response.json({deleted,expiredSources},{headers});
  } catch { return new Response(null,{status:503,headers}); }
  finally { await db.$disconnect(); }
}
