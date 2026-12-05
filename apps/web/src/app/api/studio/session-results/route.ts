import { verifiedExportBytes } from "@/server/export-bytes";
import { get } from "@vercel/blob";
import { NextResponse, type NextRequest } from "next/server";
import { authBaseUrl, isTrustedMutationOrigin } from "@/server/auth-readiness";
import { createDatabase } from "@/server/db";
import {
  guestIdentity, studioMailbox, guestCookie,
  guestSession,
  tokenHash,
  validDeliveryEmail,
  validGuestToken,
} from "@/server/guest-studio";
import { recordGuestRights } from "@/server/studio-guest-rights";
import { draftCookie, resolveStudioDraft } from "@/server/studio-source-intake";
import { mailboxCookie } from "@/server/studio-mailbox";
import { intakeQuota, IntakeLimited } from "@/server/intake";
import { notificationInbox } from "@/server/mail-identity";
import { contactPolicy, parseSupport } from "@/lib/support";
import { saveEnquiry } from "@/server/support-store";
import { RenderError } from "@/server/mnml";
import { readMarkedFile, sendExistingGuestBatch } from "@/server/studio-auto-delivery";
import { bookImage, studioBookFile } from "@/server/studio-book-file";
import { studioPreview } from "@/server/studio-view-bytes";
import {
  isProductionDatabase,
  productionStore,
} from "@/server/production-target";
import { apiError, requestBody, requestContext } from "@/server/request-auth";
import { sendTransactionalEmail } from "@/server/resend-delivery";
import {
  viewerCookie, viewerSession, viewerGrant, readCollectionGrant, rotateCollection, readSessionResult,
  recoverGuestResults, reserveSessionResults,
} from "@/server/session-results";
import type { PrismaClient } from "@/generated/prisma/client";

const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
  "Cross-Origin-Resource-Policy": "same-origin",
};
const reply = (data: unknown, status = 200) =>
  Response.json(data, { status, headers });
const servingReady=()=>process.env.VERCEL_ENV === "production" && process.env.APP_ENV === "production" &&
  isProductionDatabase(process.env.DATABASE_URL) && process.env.BLOB_STORE_ID === productionStore;

async function viewFile(result:{key:string;sha256:string|null;byteSize:number}, attachment:boolean, thumb=false) {
  const blob=await get(result.key,{access:"private",storeId:productionStore,useCache:false});
  if (!blob || blob.statusCode!==200) throw new RenderError(404,"Private file unavailable");
  if (blob.blob.contentType!=="image/webp" || blob.blob.size!==result.byteSize) {
    await blob.stream.cancel();
    throw new RenderError(404,"Private file unavailable");
  }
  const checked=result.sha256 ? await verifiedExportBytes(blob.stream,result.byteSize,result.sha256) : null;
  const bytes=checked && !attachment ? new Uint8Array(await studioPreview(checked,thumb ? "thumb" : "preview")) : checked;
  return new Response(bytes ?? blob.stream,{headers:{...headers,"Content-Type":"image/webp",
    "Content-Length":String(bytes?.byteLength ?? result.byteSize),
    "Content-Disposition":attachment ? 'attachment; filename="VastuNord-Studio.webp"' : "inline"}});
}

export async function GET(request:NextRequest) {
  if (!servingReady()) return reply({error:"Unavailable"},503);
  const query=request.nextUrl.searchParams;
  const action=query.get("action"), index=query.get("index");
  if (!query.get("collection") || (action!=="book" && (!index || !/^\d{1,3}$/.test(index) ||
    (action!=="preview" && action!=="download" && action!=="input")))) return reply({error:"Invalid selection"},400);
  const db=createDatabase();
  try {
    const grant=viewerGrant(request.cookies.get(viewerCookie)?.value,process.env.BETTER_AUTH_SECRET ?? "",query.get("collection"));
    if (action==="book") {
      const collection=await readCollectionGrant(db,grant);
      if (!("items" in collection) || !collection.items?.length || collection.items.length>5) throw new RenderError(404,"Catalogue unavailable");
      const concepts=[];
      for (const item of collection.items) {
        const file=await readCollectionGrant(db,grant,item.index);
        if ("items" in file || !file.sha256) throw new RenderError(404,"Catalogue unavailable");
        const bytes=await readMarkedFile(file);
        concepts.push({number:item.index,width:item.width,height:item.height,image:await bookImage(bytes)});
      }
      const current=await readCollectionGrant(db,grant);
      if (!("items" in current) || JSON.stringify(current.items)!==JSON.stringify(collection.items))
        throw new RenderError(404,"Catalogue unavailable");
      const html=studioBookFile(query.get("lang")==="en",concepts);
      return new Response(html,{headers:{...headers,"Content-Type":"text/html; charset=utf-8",
        "Content-Disposition":'attachment; filename="VastuNord-Catalogue.html"',
        "Content-Security-Policy":"sandbox allow-scripts; default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:"}});
    }
    const result=await readCollectionGrant(db,grant,Number(index),action==="input" ? "input" : "output");
    if ("items" in result) throw new RenderError(404,"Private file unavailable");
    return await viewFile(result,action==="download",query.get("size")==="thumb");
  } catch(error) {
    return error instanceof RenderError ? reply({error:error.message},error.status) : apiError(error);
  } finally { await db.$disconnect(); }
}

export async function POST(request: NextRequest) {
  const origin = authBaseUrl();
  if (!servingReady())
    return reply({ error: "Unavailable" }, 503);
  if (!isTrustedMutationOrigin(request.headers.get("origin"), origin))
    return reply({ error: "Invalid origin" }, 403);
  let db: PrismaClient | undefined;
  try {
    const input = await requestBody(request);
    const secret = process.env.BETTER_AUTH_SECRET || "";
    if (input.action === "rights") {
      const {asset,decision}=input;
      if (typeof asset!=="string" || !/^[a-f0-9-]{36}$/i.test(asset) ||
          !(decision==="withdraw-processing" || decision==="request-publication" || decision==="withdraw-publication"))
        return reply({error:"Invalid rights request"},400);
      db=createDatabase();
      const principal=await studioMailbox(db,request.cookies.get(mailboxCookie)?.value);
      if (!principal) return reply({error:"Verified mailbox required"},401);
      await db.$transaction(async tx=>{
        await intakeQuota(tx,request,"guest-delivery");
        await recordGuestRights(tx,{assetId:asset,decision,principal});
      });
      return reply({recorded:true});
    }
    if (input.action === "recover") {
      db=createDatabase();
      const emailHash=await studioMailbox(db,request.cookies.get(mailboxCookie)?.value);
      if (!emailHash) return reply({error:"Verified mailbox required"},401);
      const rows=await recoverGuestResults(db,emailHash);
      return reply({collections:rows.map(({id,expiresAt})=>({id,expiresAt}))});
    }
    if (input.action === "exchange") {
      db=createDatabase();
      const result = await readSessionResult(db,input.token);
      const res=NextResponse.json({items:result.items,collection:result.collection},{headers});
      res.cookies.set(viewerCookie,viewerSession(input.token,secret),{httpOnly:true,secure:true,sameSite:"strict",path:"/",maxAge:30*86400});
      return res;
    }
    if (input.action === "list" || input.action === "download") {
      db = createDatabase();
      if (input.action === "download" && typeof input.index !== "number")
        return reply({ error: "Invalid selection" }, 400);
      const index = input.action==="download" ? input.index : undefined;
      const grant = input.token === undefined ? viewerGrant(request.cookies.get(viewerCookie)?.value,secret,
        input.action === "download" ? input.collection ?? null : undefined) : null;
      const result = grant
        ? await readCollectionGrant(db,grant,index)
        : await readSessionResult(db,input.token,index);
      if ("items" in result) return reply({ items: result.items, collection:result.collection });
      return await viewFile(result,input.inline!==true);
    }
    if (
      !["send","rotate"].includes(String(input.action)) ||
      (input.action === "send" && input.consent !== true) ||
      typeof input.id !== "string" ||
      !/^[\w-]{1,100}$/.test(input.id)
    )
      return reply({ error: "Invalid selection" }, 400);
    if (!secret || secret.length < 32)
      return reply({ error: "Unavailable" }, 503);
    let scope: {
        workspaceId: string;
        userId: string | null;
        sessionHash: string;
      },
      email: string;
    let privateBatch=false;
    if (input.guest === true) {
      if (
        typeof input.email !== "string" ||
        !validDeliveryEmail(input.email.trim())
      )
        return reply({ error: "Invalid email" }, 400);
      db = createDatabase();
      email = input.email.trim().toLowerCase();
      const principal=await studioMailbox(db,request.cookies.get(mailboxCookie)?.value);
      if (!principal || principal!==guestIdentity("email",email,secret)) return reply({error:"Verified mailbox required"},403);
      const [batch]=await recoverGuestResults(db,principal,input.id);
      privateBatch=Boolean(batch);
      if (batch) {
        scope={userId:null,workspaceId:batch.workspaceId,sessionHash:batch.sessionHash};
      } else {
        const draft=request.cookies.get(draftCookie)?.value;
        const studio=await resolveStudioDraft(db,draft,principal);
        if (studio) scope={userId:null,workspaceId:studio.workspaceId,sessionHash:studio.sessionHash};
        else {
          const token=request.cookies.get(guestCookie)?.value;
          if (!validGuestToken(token)) return reply({error:"Private result unavailable"},404);
          const sessionHash=tokenHash(token), session=await guestSession(db,sessionHash);
          if (!session) return reply({error:"Private result unavailable"},404);
          scope={userId:null,workspaceId:session.workspaceId,sessionHash};
        }
      }
    } else {
      const ctx = await requestContext(request, true);
      if ("response" in ctx) return ctx.response;
      db = ctx.db;
      if (!ctx.sessionScope)
        return reply({ error: "Verified session required" }, 401);
      const user = await db.user.findFirst({
        where: {
          id: ctx.userId,
          emailVerified: true,
          deletionRequestedAt: null,
        },
        select: { email: true },
      });
      if (!user) return reply({ error: "Verified address required" }, 403);
      scope = {
        userId: ctx.userId,
        workspaceId: (await ctx.projects.getWorkspace(ctx.userId)).id,
        sessionHash: ctx.sessionScope,
      };
      email = user.email;
    }
    const emailHash = guestIdentity("email",email,secret);
    if (!scope.userId && await studioMailbox(db,request.cookies.get(mailboxCookie)?.value)!==emailHash)
      return reply({error:"Verified mailbox required"},403);
    if (input.action==="rotate") {
      const jobId=input.id;
      await db.$transaction(tx=>rotateCollection(tx,scope,jobId,emailHash));
      return reply({revoked:true});
    }
    const details = input.enquiry;
    const enquiry = details && typeof details === "object" && !Array.isArray(details)
      ? parseSupport({
          ...details, email, permission: input.consent, policy: contactPolicy,
          locale: input.language === "en" ? "en" : "nb-NO", topic: "sales",
        })
      : null;
    if (details !== undefined && (!enquiry || !enquiry.phone ||
        typeof input.email !== "string" || input.email.trim().toLowerCase() !== email.toLowerCase()))
      return reply({ error: "Use the verified email address and complete the contact details" }, 400);
    const copy = !privateBatch && input.supportCopy === true,
      cc = copy ? notificationInbox(process.env) : null;
    if (copy && !cc) return reply({ error: "Support copy unavailable" }, 503);
    const id = input.id;
    const reservation = await db.$transaction(async (tx) => {
      await intakeQuota(tx, request, "guest-delivery");
      const result = privateBatch ? null : await reserveSessionResults(
        tx,
        scope,
        id,
        email,
        copy,
        secret,
        input.language === "en" ? "en" : "nb",
      );
      if (enquiry && await saveEnquiry(tx, {...enquiry, message: enquiry.message + "\n\nStudio collection reference: " + id}) === "conflict")
        throw new RenderError(409, "The enquiry changed. Submit it again.");
      return result;
    });
    if (enquiry) {
      const support = notificationInbox(process.env);
      const pending = support && await db.supportRequest.count({where:{id:enquiry.id,notifiedAt:null}});
      if (support && pending) {
        try {
          await sendTransactionalEmail(support, "VastuNord · Studio enquiry",
            [enquiry.name, enquiry.email, enquiry.phone, enquiry.message, "Studio reference: " + id].join("\n\n"),
            "support-" + enquiry.id);
          await db.supportRequest.update({where:{id:enquiry.id},data:{notifiedAt:new Date()}});
        } catch { /* The enquiry already exists in the protected support inbox. */ }
      }
    }
    if (!reservation) {
      const delivery = await sendExistingGuestBatch(db,scope,id,email,input.language === "en" ? "en" : "nb",secret);
      return reply({sent:delivery==="sent",delivery},delivery==="sent" ? 200 :
        delivery==="retry" || delivery==="pending" ? 202 : delivery==="failed" ? 503 : 404);
    }
    if (!reservation.sent) {
      const en = reservation.language === "en";
      const link = origin + "/guest-result#" + reservation.token;
      await sendTransactionalEmail(
        email,
        en ? "Your Studio session images" : "Bildene fra Studio-økten din",
        (en
          ? "Use this private link to download your Studio images. Each image shows its own expiry. Keep the link private."
          : "Bruk denne private lenken for å laste ned Studio-bildene dine. Hvert bilde viser når det utløper. Behold lenken privat.") +
          "\n\n" +
          link,
        reservation.key,
        cc || undefined,
      );
      await db.$transaction(async (tx) => {
        await tx.auditEvent.createMany({
          data: [
            {
              id: reservation.key + "-sent",
              action: "studio.session.delivery.sent",
              actorId: scope.userId,
              workspaceId: scope.workspaceId,
              targetId: id,
              targetType: "renderJob",
            },
          ],
          skipDuplicates: true,
        });
        if (!scope.userId)
          await tx.$executeRaw`UPDATE "GuestStudioAttempt" SET "deliveredAt"=coalesce("deliveredAt",now()) WHERE "jobId"=${id} AND "sessionHash"=${scope.sessionHash}`;
      });
    }
    return reply({ sent: true });
  } catch (error) {
    if (error instanceof RenderError)
      return reply({ error: error.message }, error.status);
    if (error instanceof IntakeLimited)
      return reply({ error: "Try again later" }, 429);
    return apiError(error);
  } finally {
    await db?.$disconnect();
  }
}
