import { createDatabase } from "@/server/db";
import { merchant, signedEvent } from "@/server/billing-policy";
import { processBillingEvent } from "@/server/billing-store";

export async function POST(
  request: Request,
  context: { params: Promise<{ provider: string }> },
) {
  const { provider } = await context.params;
  if (
    (provider !== "stripe" && provider !== "vipps") ||
    !merchant(provider, process.env)
  )
    return new Response(null, { status: 404 });
  const reader = request.body?.getReader();
  if (!reader) return new Response(null, { status: 400 });
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes > 256 * 1024) {
      await reader.cancel();
      return new Response(null, { status: 413 });
    }
    chunks.push(value);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  const secret =
    provider === "vipps"
      ? process.env.VIPPS_WEBHOOK_SECRET
      : process.env.STRIPE_WEBHOOK_SECRET;
  if (!signedEvent(provider, request, raw, secret || ""))
    return new Response(null, { status: 401 });
  const db = createDatabase();
  try {
    await processBillingEvent(db, provider, raw, process.env);
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  } finally {
    await db.$disconnect();
  }
}
