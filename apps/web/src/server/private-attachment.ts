import { verifiedExportBytes } from "./export-bytes.ts";
import { authorizeAsset, MediaAccessError, type Actor, type AssetRecord } from "./media.ts";

type FileRecord = AssetRecord & { projectName: string | null; createdAt: Date; sha256?: string | null };
type PrivateObject = {
  stream: ReadableStream<Uint8Array>;
  blob: { contentType: string; size: number };
};

const extensions: Record<string,string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "video/mp4": "mp4",
};

/** Preserve API errors while giving a native browser download a way back. */
export function downloadFailure(request: Request, response: Response) {
  response.headers.set("Cache-Control", "private, no-store");
  if (new URL(request.url).searchParams.get("attachment") !== "1" ||
      !request.headers.get("accept")?.includes("text/html")) return response;
  const english = /(?:^|;\s*)vn-locale=en(?:;|$)/.test(request.headers.get("cookie") ?? "");
  const missing = response.status === 404;
  const signin = response.status === 401;
  const title = english ? "Download unavailable" : "Nedlasting utilgjengelig";
  const message = signin
    ? (english ? "Sign in again to open your private image." : "Logg inn igjen for å åpne det private bildet ditt.")
    : missing
      ? (english ? "This saved file is unavailable." : "Denne lagrede filen er utilgjengelig.")
      : (english ? "The file could not be downloaded. You can retry the same file." : "Filen kunne ikke lastes ned. Du kan prøve samme fil igjen.");
  const action = signin
    ? (english ? '<a href="/en/login?returnTo=%2Fapp%2Fmy-studio">Sign in</a>' : '<a href="/login?returnTo=%2Fapp%2Fmy-studio">Logg inn</a>')
    : missing ? "" : '<a href="?attachment=1">' + (english ? "Retry download" : "Prøv å laste ned igjen") + '</a>';
  return new Response(`<!doctype html><html lang="${english ? "en" : "nb"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Vastu Nord</title><main><h1>${title}</h1><p>${message}</p><p>${action}</p><a href="/app/my-studio">${english ? "My Studio" : "Mitt Studio"}</a></main></html>`, {
    status: response.status,
    headers: {"Content-Type":"text/html; charset=utf-8", "Cache-Control":"private, no-store", "Referrer-Policy":"no-referrer", "X-Content-Type-Options":"nosniff"},
  });
}

export async function privateAttachment(
  actor: Actor, asset: FileRecord | null,
  readObject: (key: string) => Promise<PrivateObject | null>,
) {
  if (!asset || !authorizeAsset(actor, asset)) throw new MediaAccessError();
  const file = await readObject(asset.objectKey);
  if (!file) throw new MediaAccessError();
  const extension = extensions[file.blob.contentType];
  if (!extension || file.blob.contentType !== asset.mimeType || file.blob.size !== asset.byteSize) {
    await file.stream.cancel();
    throw new Error("Stored file metadata mismatch");
  }
  const project = asset.projectName?.normalize("NFKD").replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/gi, "-").slice(0, 50).replace(/^-+|-+$/g,"") || "Studio";
  const suffix = asset.id.replace(/[^a-z0-9]/gi,"").slice(-8);
  const filename = `VastuNord_${project}_${asset.createdAt.toISOString().slice(0,10)}_${suffix}.${extension}`;
  const body = asset.sha256 ? await verifiedExportBytes(file.stream, asset.byteSize, asset.sha256) : file.stream;
  return new Response(body, {headers: {
    "Content-Type": file.blob.contentType, "Content-Length": String(file.blob.size),
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
  }});
}
