import { fileURLToPath } from "node:url";
import pg from "pg";
import { BlobNotFoundError, head, del } from "@vercel/blob";
import {
  matchesDatabase,
  productionStore,
} from "../src/server/production-target.ts";
import { eraseRequestedAccount } from "./requested-account-erasure.mjs";

export function privateEraser(options, sdk = { head, del }) {
  const host =
    productionStore.slice("store_".length).toLowerCase() +
    ".private.blob.vercel-storage.com";
  return async (key) => {
    if (
      !/^private\/[\w-]{1,160}\/[\w-]{1,180}\.(?:jpe?g|png|webp|mp4)$/i.test(
        key,
      )
    )
      throw Error("Unverified object key");
    const inspect = async () => {
      try {
        const data = await sdk.head(key, options),
          url = new URL(data.url);
        if (
          url.protocol !== "https:" ||
          ![host, "store_" + host].includes(url.host) ||
          url.pathname !== "/" + key ||
          url.search ||
          url.hash ||
          url.username ||
          url.password ||
          data.pathname !== key ||
          !data.etag
        )
          throw Error("Object binding mismatch");
        return data;
      } catch (error) {
        if (error instanceof BlobNotFoundError) return null;
        throw error;
      }
    };
    const data = await inspect();
    if (!data) return;
    await sdk.del(data.url, { ...options, ifMatch: data.etag });
    if (await inspect()) throw Error("Object absence unconfirmed");
  };
}

async function main() {
  const [mode, userId, requestedAt, ...extra] = process.argv.slice(2);
  if (
    !["--plan", "--execute-retention-cleared"].includes(mode) ||
    !userId ||
    !requestedAt ||
    extra.length
  )
    throw Error("Invalid operator selection");
  const e = process.env,
    role = "vastunord_prod_migrator",
    host = "ep-shiny-block-bhmlplzm.c-10.eu-central-1.aws.neon.tech";
  if (
    e.VERCEL_ENV !== "production" ||
    e.APP_ENV !== "production" ||
    e.VERCEL_PROJECT_ID !== "prj_LyZA1xMnM4efg5U8SIAfGD4GIDc0" ||
    !matchesDatabase(e.DIRECT_DATABASE_URL, host, role) ||
    e.BLOB_STORE_ID !== productionStore
  )
    throw Error("Unverified operator context");
  const options = { storeId: productionStore };
  if (e.BLOB_READ_WRITE_TOKEN) {
    if (
      !e.BLOB_READ_WRITE_TOKEN.startsWith(
        "vercel_blob_rw_" + productionStore.slice(6) + "_",
      )
    )
      throw Error("Blob credential scope mismatch");
    options.token = e.BLOB_READ_WRITE_TOKEN;
  } else if (e.VERCEL_OIDC_TOKEN) {
    options.oidcToken = e.VERCEL_OIDC_TOKEN;
  } else throw Error("Blob operator identity unavailable");
  const url = new URL(e.DIRECT_DATABASE_URL);
  const db = new pg.Client({
    host,
    user: role,
    database: "neondb",
    password: decodeURIComponent(url.password),
    ssl: { rejectUnauthorized: true },
    connectionTimeoutMillis: 10000,
  });
  try {
    await db.connect();
    const {
      rows: [identity],
    } = await db.query(
      `SELECT current_user=$1 AND current_database()='neondb' AND current_schema()='public'
      AND current_setting('neon.branch_id')='br-wild-unit-bhin6sli' AND current_setting('neon.endpoint_id')='ep-shiny-block-bhmlplzm'
      AND NOT pg_has_role(current_user,'neon_superuser','MEMBER') AS ok`,
      [role],
    );
    if (!identity.ok) throw Error("Unexpected database identity");
    if (mode === "--execute-retention-cleared") {
      const {
        rows: [permissions],
      } = await db.query(`SELECT NOT EXISTS (SELECT FROM (VALUES
        ('User','UPDATE'),('User','DELETE'),('Workspace','UPDATE'),('Workspace','DELETE'),
        ('Project','UPDATE'),('Project','DELETE'),('Session','DELETE'),('Account','DELETE'),
        ('Verification','DELETE'),('TestRenderTester','DELETE'),('Membership','DELETE'),
        ('GalleryItem','UPDATE'),('GalleryItem','DELETE'),('ConsentGrant','UPDATE'),('ConsentGrant','DELETE'),
        ('EditorialReview','DELETE'),('AssetVersion','DELETE'),('UploadIntent','DELETE'),('Asset','DELETE'),
        ('RenderJob','UPDATE'),('RenderJob','DELETE'),('AuditEvent','UPDATE'),('AuditEvent','INSERT'),('AuditEvent','DELETE')
      ) r(tab,op) WHERE NOT has_table_privilege(current_user,format('public.%I',tab),op)) AS ok`);
      if (!permissions.ok) throw Error("Operator privileges unavailable");
    }
    const result = await eraseRequestedAccount(db, {
      userId,
      requestedAt,
      execute: mode === "--execute-retention-cleared",
      removeVerifiedBlob: privateEraser(options),
    });
    console.log(JSON.stringify(result));
    if (["HELD", "NO_MATCHING_REQUEST"].includes(result.state))
      process.exitCode = 2;
  } finally {
    await db.end();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1])
  main().catch((error) => {
    // Provider and SQL errors may contain sensitive record metadata.
    const code =
      typeof error.code === "string" && /^[A-Z0-9]{5}$/.test(error.code)
        ? error.code
        : "unconfirmed";
    console.error(
      "Account erasure stopped. Review the protected request and retry after resolving the failure.",
      code,
    );
    process.exitCode = 1;
  });
