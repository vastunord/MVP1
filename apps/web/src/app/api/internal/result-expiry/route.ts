import { del } from "@vercel/blob";
import { createDatabase } from "@/server/db";
import { sameBytes } from "@/server/billing-policy";
import { retryRenderIncreaseNotifications } from "@/server/studio-increase";
import { guestActivation } from "@/server/studio-activation";
import { advanceQueuedGuestBatch, expireUnclaimedGuestJob, guestRenderUnitPrice } from "@/server/studio-batches";
import { mnmlConfig } from "@/server/mnml";
import { expireStagedSource } from "@/server/studio-source-intake";
import { deliverCompletedGuestBatches, expireResultMailRecords, refreshResultDeliveryStatus } from "@/server/studio-auto-delivery";
import { expirePrivateResult, expireUnfinishedRender } from "@/server/private-result-expiry";
import { correctRetainedGalleryExport, privateRenderObject, writePrivateRenderObject } from "@/server/render-version-storage";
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
    const unfinishedRemoved=Date.now()<deadline ? await expireUnfinishedRender(db,remove) : false;
    let expiredSources = 0;
    while (expiredSources<20 && Date.now()<deadline && await expireStagedSource(db,remove)) expiredSources++;
    let cancelled = 0;
    while (cancelled<20 && Date.now()<deadline && await expireUnclaimedGuestJob(db)) cancelled++;
    let progressed = false;
    const activation=guestActivation();
    const provider=mnmlConfig();
    if (activation && provider && Date.now()<deadline) {
      progressed=await advanceQueuedGuestBatch(db,{key:provider.key,fundingSource:"noncommercial",
        campaignId:activation.budget,quoteMicrousd:guestRenderUnitPrice});
    }
    const secret = process.env.BETTER_AUTH_SECRET;
    const [delivered,mailChecked] = secret && Date.now()<deadline
      ? await Promise.all([deliverCompletedGuestBatches(db,secret),refreshResultDeliveryStatus(db)]) : [0,0];
    if (secret && Date.now()<deadline) await retryRenderIncreaseNotifications(db,secret).catch(()=>null);
    await expireResultMailRecords(db);
    const correction=Date.now()<deadline
      ? await correctRetainedGalleryExport(db,{read:privateRenderObject,write:writePrivateRenderObject}) : "skipped";
    return Response.json({deleted,expiredSources,cancelled,progressed,delivered,mailChecked,unfinishedRemoved,correction},{headers});
  } catch { return new Response(null,{status:503,headers}); }
  finally { await db.$disconnect(); }
}
