import { createHash } from "node:crypto";

// Buffer only one bounded, full-resolution export. Validate before releasing its first byte.
export async function verifiedExportBytes(stream: ReadableStream<Uint8Array>, size: number, sha256: string) {
  if (!/^[a-f0-9]{64}$/.test(sha256)) {
    await stream.cancel();
    throw Error("Invalid stored export");
  }
  const bytes = await readStoredExportBytes(stream, size);
  if (createHash("sha256").update(bytes).digest("hex") !== sha256) throw Error("Invalid stored export");
  return bytes;
}

export async function readStoredExportBytes(stream: ReadableStream<Uint8Array>, size: number) {
  if (!Number.isSafeInteger(size) || size < 1 || size > 64 * 1024 * 1024) {
    await stream.cancel();
    throw Error("Invalid stored export");
  }
  const reader = stream.getReader();
  const bytes = new Uint8Array(size);
  let offset = 0;
  try {
    for (;;) {
      const {value,done} = await reader.read();
      if (done) break;
      if (offset + value.byteLength > size) throw Error("Invalid stored export");
      bytes.set(value,offset);
      offset += value.byteLength;
    }
    if (offset !== size) throw Error("Invalid stored export");
    return bytes;
  } finally { await reader.cancel(); }
}
