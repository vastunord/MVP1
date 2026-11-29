import { createDatabase } from "@/server/db";
import { sameBytes } from "@/server/billing-policy";
import { mnmlConfig } from "@/server/mnml";
import { productionStore } from "@/server/production-target";
import { reconcileStudioOutput } from "@/server/studio-jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !sameBytes(request.headers.get("authorization") || "", "Bearer " + secret))
    return new Response(null, { status: 401 });
  const provider = mnmlConfig();
  if (process.env.VERCEL_ENV !== "production" || process.env.APP_ENV !== "production" ||
      process.env.BLOB_STORE_ID !== productionStore || !provider)
    return new Response(null, { status: 503 });
  const db = createDatabase();
  try {
    const [target] = await db.$queryRaw<{ok:boolean}[]>`SELECT current_database()='neondb'
      AND current_user='vastunord_prod_runtime' AND current_setting('neon.branch_id',true)='br-wild-unit-bhin6sli' AS ok`;
    if (!target?.ok) return new Response(null, {status:503});
    const result = await reconcileStudioOutput(db, provider.key);
    console.info("Vastu Nord scheduled render reconciliation", { ...result, at: new Date().toISOString() });
    return Response.json(result, {headers:{"Cache-Control":"no-store"}});
  } catch {
    console.error("Vastu Nord scheduled render reconciliation failed");
    return new Response(null, { status: 503 });
  } finally {
    await db.$disconnect();
  }
}
