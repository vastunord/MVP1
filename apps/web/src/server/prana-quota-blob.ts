import "server-only";
import { get, head, put, BlobNotFoundError, BlobPreconditionFailedError } from "@vercel/blob";
import { productionStore } from "./production-target";
import { BlobQuotaChanged, type QuotaStore } from "./prana-quota";

const pathname = "operations/prana/visitor-quota-v1.json";
export function visitorQuotaStore(): QuotaStore {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (process.env.BLOB_STORE_ID !== productionStore || process.env.VERCEL_ENV !== "production" ||
      (token && !token.startsWith("vercel_blob_rw_" + productionStore.slice(6) + "_")))
    throw Error("Private quota store unavailable");
  return {
    async read() {
      const before = await head(pathname,{storeId:productionStore}).catch(error=>{
        if (error instanceof BlobNotFoundError) return null;
        throw error;
      });
      const result = await get(pathname, { access: "private", storeId: productionStore, useCache: false });
      if (result === null) return null;
      if (result.statusCode !== 200) throw Error("Quota read failed");
      if (!result.blob.etag || result.blob.size > 65_536) {
        await result.stream.cancel();
        throw Error("Quota read failed");
      }
      const after = await head(pathname,{storeId:productionStore});
      const window = await new Response(result.stream).json();
      // Compare the edge response with the object API's current version. The
      // object API supplies the exact validator accepted by conditional puts.
      const normalize=(etag:string)=>etag.replace(/^W\//,"").replace(/^"|"$/g,"");
      if (!before || before.etag!==after.etag || normalize(after.etag)!==normalize(result.blob.etag))
        throw new BlobQuotaChanged();
      return { window, etag:after.etag };
    },
    async save(value, etag) {
      try {
        await put(pathname, JSON.stringify(value), {
          access: "private", storeId: productionStore, contentType: "application/json", addRandomSuffix: false,
          ...(etag ? { ifMatch: etag, allowOverwrite: true } : { allowOverwrite: false }),
        });
        return true;
      } catch (error) {
        if (error instanceof BlobPreconditionFailedError) return false;
        throw error;
      }
    },
  };
}
