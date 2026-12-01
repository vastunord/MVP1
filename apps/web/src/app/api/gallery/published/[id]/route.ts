import { get } from "@vercel/blob";
import { galleryDerivative } from "@/server/public-gallery-image";
import { createDatabase } from "@/server/db";
import { readServerConfig } from "@/server/config";
import { publishedObject } from "@/server/published-renders";

const headers={"Cache-Control":"private, no-store, max-age=0","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, noimageindex"};
const fail=(status:number)=>new Response(null,{status,headers});
export const dynamic="force-dynamic";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}) {
  let db:ReturnType<typeof createDatabase>|undefined;
  try {
    if(!readServerConfig().uploadsEnabled) return fail(404);
    const {id}=await params;
    const reader=createDatabase();db=reader;
    const bytes=await galleryDerivative(()=>publishedObject(reader,id),async key=>{
      const result=await get(key,{access:"private",useCache:false,abortSignal:request.signal});
      return result?.statusCode===200 ? result : null;
    });
    if(!bytes)return fail(404);
    return new Response(new Uint8Array(bytes),{headers:{...headers,"Content-Type":"image/webp","Content-Length":String(bytes.length)}});
  } catch {return fail(503);} finally {await db?.$disconnect();}
}
