import sharp from "sharp";
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from "../lib/image-upload-policy";

export async function readStudioPhoto(request: Request) {
  const contentType = request.headers.get("content-type") || "";
  if (!IMAGE_TYPES.includes(contentType as (typeof IMAGE_TYPES)[number]))
    return Response.json(
      { error: "Unsupported image type" },
      { status: 400 },
    );
  const declared = Number(request.headers.get("content-length") || 0);
  if (
    !Number.isSafeInteger(declared) ||
    declared < 0 ||
    declared > MAX_IMAGE_BYTES
  )
    return Response.json({ error: "Image is too large" }, { status: 413 });
  const reader = request.body?.getReader();
  if (!reader)
    return Response.json({ error: "Image is required" }, { status: 400 });
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.byteLength;
    if (size > MAX_IMAGE_BYTES) {
      await reader.cancel();
      return Response.json({ error: "Image is too large" }, { status: 413 });
    }
    chunks.push(part.value);
  }
  if (!size)
    return Response.json({ error: "Image is required" }, { status: 400 });
  const bytes = Buffer.concat(chunks);
  try {
    const image = sharp(bytes, {
      limitInputPixels: 16_000_000,
      failOn: "error",
    });
    const metadata = await image.metadata();
    const format: Record<string, string> = {
      "image/jpeg": "jpeg",
      "image/png": "png",
      "image/webp": "webp",
    };
    if (
      metadata.format !== format[contentType] ||
      !metadata.width ||
      !metadata.height ||
      (metadata.pages ?? 1) > 1
    )
      throw new Error("Invalid image");
    await image.stats();
  } catch {
    return Response.json({ error: "Invalid image" }, { status: 400 });
  }
  return {bytes,contentType,size};
}
