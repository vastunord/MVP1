import { requestContext } from "@/server/request-auth";
import { BillingDocumentError, verifiedBillingDocuments, type OwnedBillingDocumentCharge } from "@/server/billing-documents";

export const runtime = "nodejs";
export const maxDuration = 60;
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(request: Request) {
  const ctx = await requestContext(request);
  if (ctx.response) {
    for (const [name, value] of Object.entries(headers)) ctx.response.headers.set(name, value);
    return ctx.response;
  }
  try {
    const charge = new URL(request.url).searchParams.get("charge") || "";
    const result = await verifiedBillingDocuments(ctx.userId, charge, {
      ownedCharge: async (userId, chargeId) => {
        const [row] = await ctx.db.$queryRaw<OwnedBillingDocumentCharge[]>`
          SELECT a.*,c.id AS "chargeId",c."providerRef",c.amount AS "chargeAmount",c.currency AS "chargeCurrency"
          FROM "BillingCharge" c JOIN "BillingAgreement" a ON a.id=c."agreementId"
          WHERE c.id=${chargeId} AND a."userId"=${userId} LIMIT 1`;
        return row || null;
      },
    }, process.env);
    return Response.json(result, { headers });
  } catch (error) {
    return Response.json({ error: "Documents unavailable" }, { status: error instanceof BillingDocumentError ? error.status : 503, headers });
  } finally { await ctx.db.$disconnect(); }
}
