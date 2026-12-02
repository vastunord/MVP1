import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import jsQR from "jsqr";
import { brandGalleryRender, renderContactUrl } from "../src/server/render-brand-export.ts";

test("gallery export preserves full dimensions and embeds a readable canonical contact QR", async () => {
  for (const [width,height] of [[1240,760],[520,960]]) {
    const input=await sharp({create:{width,height,channels:3,background:"#7a745b"}}).webp().toBuffer();
    const bytes=await brandGalleryRender(input,width,height,"asset-fixture",true);
    assert.deepEqual(bytes,await brandGalleryRender(input,width,height,"asset-fixture",true));
    const {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    assert.deepEqual([info.width,info.height],[width,height]);
    const code=jsQR(new Uint8ClampedArray(data),width,height);
    assert.equal(code?.data,renderContactUrl);
    assert.equal(renderContactUrl,"https://vastunord-web.vercel.app/en/contact");
  }
});
