import "server-only";
import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import { productionStore } from "./production-target";
import type { QuotaStore } from "./prana-quota";

const pathname = "operations/prana/visitor-quota-v1.json";
export function visitorQuotaStore(): QuotaStore {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (process.env.BLOB_STORE_ID !== productionStore || process.env.VERCEL_ENV !== "production" ||
      (token && !token.startsWith("vercel_blob_rw_" + productionStore.slice(6) + "_")))
    throw Error("Private quota store unavailable");
  return {
    async read() {
      const result = await get(pathname, { access: "private", storeId: productionStore, useCache: false });
      if (result === null) return null;
      if (result.statusCode !== 200) throw Error("Quota read failed");
      if (!result.blob.etag || result.blob.size > 65_536) {
        await result.stream.cancel();
        throw Error("Quota read failed");
      }
      // The ETag comes from the same response as the bytes. Concurrent writes
      // therefore retry through the existing conditional-save path.
      return { window: await new Response(result.stream).json(), etag:result.blob.etag };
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
