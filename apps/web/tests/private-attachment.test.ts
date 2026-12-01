import { test } from "node:test";
import assert from "node:assert/strict";
import { downloadFailure, privateAttachment } from "../src/server/private-attachment.ts";

const actor = {userId:"a",workspaceId:"w"};
test("native download failures preserve denial and retry the same file only", async () => {
  const request = new Request("https://example.test/api/assets/mine/download?attachment=1", {
    headers: {accept:"text/html", cookie:"vn-locale=en"},
  });
  for (const status of [401,404,503]) {
    const response = downloadFailure(request, Response.json({}, {status}));
    const html = await response.text();
    assert.equal(response.status,status);
    assert.equal(response.headers.get("cache-control"),"private, no-store");
    assert.match(html,/My Studio/);
    assert.equal(html.includes("Retry download"), status===503);
    assert.equal(html.includes("Sign in again"),status===401);
  }
  const api = downloadFailure(new Request(request.url),Response.json({}, {status:404}));
  assert.match(api.headers.get("content-type") ?? "",/json/);
});
const asset = {
  id:"file-87654321", projectName:'Ås / room\r\n"x', createdAt:new Date("2026-11-30T10:32Z"),
  workspaceId:"w", ownerId:"a", origin:"USER" as const, state:"VALIDATED" as const,
  objectKey:"private/test/photo.webp", mimeType:"image/webp",byteSize:3,
};
test("private file transfer keeps the stored bytes and a safe filename", async () => {
  const bytes = Uint8Array.from([0, 254, 255]);
  const result = await privateAttachment(actor,asset,async key => {
    assert.equal(key,asset.objectKey);
    return {stream:new Blob([bytes]).stream(),blob:{size:3,contentType:"image/webp"}};
  });
  assert.equal(result.headers.get("Content-Disposition"), 'attachment; filename="VastuNord_As-room-x_2026-11-30_87654321.webp"');
  assert.equal(result.headers.get("Content-Type"),"image/webp");
  assert.equal(result.headers.get("Cache-Control"),"private, no-store");
  assert.equal(result.headers.get("Location"),null);
  assert.deepEqual(new Uint8Array(await result.arrayBuffer()),bytes);
});
test("a private file is authorized before storage access",async () => {
  for (const denied of [null,{...asset,ownerId:"b"},{...asset,workspaceId:"elsewhere"},{...asset,state:"DELETED" as const}]) {
    let reads = 0;
    await assert.rejects(privateAttachment(actor,denied,async()=>{reads++;return null;}),/Asset access denied/);
    assert.equal(reads,0);
  }
});
test("a mismatched file is closed and cannot be exported with the wrong format", async () => {
  let cancelled = false;
  await assert.rejects(privateAttachment(actor,asset,async()=>({
    stream:new ReadableStream({cancel(){cancelled=true;}}),blob:{size:3,contentType:"image/png"},
  })),/metadata mismatch/);
  assert.equal(cancelled,true);
});

test("marked export integrity blocks same-size replacement and truncated storage streams", async () => {
  const { createHash } = await import("node:crypto");
  const expected = Uint8Array.from([1, 2, 3]);
  const sha256 = createHash("sha256").update(expected).digest("hex");
  const read = (bytes: Uint8Array) => privateAttachment(actor,{...asset,sha256,byteSize:3}, async () => ({
    stream: new ReadableStream({ start(c) { c.enqueue(bytes); c.close(); } }),
    blob: {contentType:asset.mimeType, size:3},
  }));
  assert.deepEqual(new Uint8Array(await (await read(expected)).arrayBuffer()),expected);
  for(const wrong of [[1,2],[1,2,4],[1,2,3,4]]) await assert.rejects(read(Uint8Array.from(wrong)),/Invalid stored export/);
});
