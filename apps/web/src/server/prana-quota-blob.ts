import "server-only";
import { get, head, put, BlobNotFoundError, BlobPreconditionFailedError } from "@vercel/blob";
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
      const metadata = await head(pathname, { storeId: productionStore }).catch(error => {
        if (error instanceof BlobNotFoundError) return null;
        throw error;
      });
      const result = await get(pathname, { access: "private", storeId: productionStore, useCache: false });
      if (result === null) return null;
      if (result.statusCode !== 200 || result.blob.size > 65_536) throw Error("Quota read failed");
      const window = await new Response(result.stream).json();
      if (!metadata) throw Error("Quota version unavailable");
      const after = await head(pathname, { storeId: productionStore });
      if (metadata.etag !== after.etag) throw Error("Quota changed while reading");
      return { window, etag: after.etag };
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
