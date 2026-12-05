import { get } from "@vercel/blob";
import { type NextRequest } from "next/server";
import { createDatabase } from "@/server/db";
import { verifiedExportBytes } from "@/server/export-bytes";
import { guestIdentity, studioMailbox, validDeliveryEmail } from "@/server/guest-studio";
import { jobIdPattern, RenderError } from "@/server/mnml";
import { isProductionDatabase, productionStore } from "@/server/production-target";
import { mailboxCookie } from "@/server/studio-mailbox";
import { ownedProjectHistory, ownedRework } from "@/server/studio-render-source";
import { renderContactPrefix } from "@/server/studio-auto-delivery";
import { studioPreview } from "@/server/studio-view-bytes";
import { currentMarkedExport } from "@/server/render-version-storage";

const headers={"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex",
  "X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"same-origin"};
const reply=(value:unknown,status=200)=>Response.json(value,{status,headers});

export async function GET(request:NextRequest) {
  if (process.env.VERCEL_ENV!=="production" || process.env.APP_ENV!=="production" ||
      !isProductionDatabase(process.env.DATABASE_URL) || process.env.BLOB_STORE_ID!==productionStore)
    return reply({error:"Private Studio unavailable"},503);
  const id=request.nextUrl.searchParams.get("id");
  if (!id || !jobIdPattern.test(id)) return reply({error:"Invalid render"},400);
  const db=createDatabase();
  try {
    const principal=await studioMailbox(db,request.cookies.get(mailboxCookie)?.value);
    if (!principal) return reply({error:"Verified mailbox required"},401);
    const parent=await ownedRework(db,id,principal);
    const image=request.nextUrl.searchParams.get("image");
    if (image===null) {
      const [contact,project]=await Promise.all([
        parent.anchor ? db.verification.findFirst({where:{id:renderContactPrefix+parent.anchor,expiresAt:{gt:new Date()}},
          select:{value:true}}) : null,
        ownedProjectHistory(db,id,principal),
      ]);
      const address:unknown=contact ? JSON.parse(contact.value).email : undefined;
      const verifiedEmail=typeof address==="string" && validDeliveryEmail(address) &&
        guestIdentity("email",address,process.env.BETTER_AUTH_SECRET ?? "")===principal ? address : undefined;
      return reply({id:parent.id,asset:parent.asset,brief:parent.prompt ?? "",ratio:parent.ratio,
        original:parent.original,references:parent.references,unavailable:parent.unavailable,project,verifiedEmail});
    }
    if (![parent.asset,parent.original,...parent.references].includes(image)) return reply({error:"Private image unavailable"},404);
    const original=await db.asset.findFirst({where:{id:image,workspaceId:parent.workspaceId,projectId:parent.projectId,
      state:"VALIDATED",mimeType:"image/webp",privateObjectKey:"private/"+parent.workspaceId+"/"+image+".webp"}});
    const asset=original && await currentMarkedExport(db,original);
    if (!asset?.sha256) return reply({error:"Private image unavailable"},404);
    const blob=await get(asset.privateObjectKey,{access:"private",storeId:productionStore,useCache:false});
    if (!blob || blob.statusCode!==200) return reply({error:"Private image unavailable"},404);
    if (blob.blob.contentType!=="image/webp" || blob.blob.size!==Number(asset.byteSize)) {
      await blob.stream.cancel();
      return reply({error:"Private image unavailable"},404);
    }
    const bytes=await verifiedExportBytes(blob.stream,Number(asset.byteSize),asset.sha256);
    const preview=new Uint8Array(await studioPreview(bytes,"thumb"));
    return new Response(preview,{headers:{...headers,"Content-Type":"image/webp","Content-Length":String(preview.length)}});
  } catch(error) {
    if (error instanceof RenderError) return reply({error:error.message},error.status);
    return reply({error:"Private Studio unavailable"},503);
  } finally { await db.$disconnect(); }
}
