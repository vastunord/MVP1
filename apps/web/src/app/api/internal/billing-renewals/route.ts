import { createDatabase } from "@/server/db";
import { sameBytes, merchant } from "@/server/billing-policy";
import { scheduleRenewals, reconcileMerchant } from "@/server/billing-store";

export async function GET(request: Request) {
  if (
    !merchant("vipps", process.env) && !merchant("stripe", process.env)
  )
    return new Response(null, { status: 404 });
  if (
    !process.env.CRON_SECRET ||
    !sameBytes(
      request.headers.get("authorization") || "",
      "Bearer " + process.env.CRON_SECRET,
    )
  )
    return new Response(null, { status: 401 });
  const db = createDatabase();
  try {
    const [vipps,stripe,renewals]=await Promise.allSettled([
      reconcileMerchant(db,"vipps",process.env),reconcileMerchant(db,"stripe",process.env),
      merchant("vipps",process.env) && process.env.BILLING_RENEWALS_ENABLED==="true"?scheduleRenewals(db,process.env):Promise.resolve({examined:0,pending:0}),
    ]);
    const results=[vipps,stripe,renewals].map(r=>r.status==="fulfilled"?r.value:{examined:0,pending:1});
    return Response.json({vipps:results[0],stripe:results[1],renewals:results[2]}, { status: results.some(r=>r.pending)?503:200 });
  } catch {
    return new Response(null, { status: 503 });
  } finally {
    await db.$disconnect();
  }
}
