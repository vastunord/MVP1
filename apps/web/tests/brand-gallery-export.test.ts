import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import sharp from "sharp";
import jsQR from "jsqr";
import { brandGalleryRender, renderContactUrl, verifiedRenderQr } from "../src/server/render-brand-export.ts";

test("gallery export preserves full dimensions and embeds a readable canonical contact QR", async () => {
  for (const {width,height,background} of [
    {width:1240,height:760,background:"#ece5d5"},{width:520,height:960,background:"#212620"},
  ]) {
    const input=await sharp({create:{width,height,channels:3,background}}).webp().toBuffer();
    const bytes=await brandGalleryRender(input,width,height,"asset-fixture",true);
    assert.deepEqual(bytes,await brandGalleryRender(input,width,height,"asset-fixture",true));
    const {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    assert.deepEqual([info.width,info.height],[width,height]);
    const code=jsQR(new Uint8ClampedArray(data),width,height);
    assert.equal(code?.data,renderContactUrl);
    assert.deepEqual(await verifiedRenderQr(bytes,width,height),{url:renderContactUrl,verified:true});
    assert.equal(renderContactUrl,"https://vastunord-web.vercel.app/en/contact");
  }
});

test("the final disclosure and reference are identical without a host font", async () => {
  const scratch=await mkdtemp(path.join(os.tmpdir(),"vn-disclosure-"));
  try {
    const config=path.join(scratch,"fonts.conf");
    await writeFile(config,`<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd">
<fontconfig><dir>${scratch}/empty</dir><cachedir>${scratch}</cachedir></fontconfig>`);
    const script=`
      import sharp from 'sharp';
      import { brandGalleryRender } from './src/server/render-brand-export.ts';
      const width=620,height=400;
      const input=await sharp({create:{width,height,channels:3,background:'#685c51'}}).webp().toBuffer();
      process.stdout.write(await brandGalleryRender(input,width,height,'asset-font-fixture',false));
    `;
    const flags=["--experimental-strip-types","--input-type=module","--eval",script];
    const regular=spawnSync(process.execPath,flags);
    const fontless=spawnSync(process.execPath,flags,{env:{...process.env,FONTCONFIG_FILE:config}});
    assert.equal(regular.status,0,regular.stderr.toString());
    assert.equal(fontless.status,0,fontless.stderr.toString());
    assert.deepEqual(fontless.stdout,regular.stdout);
  } finally {
    await rm(scratch,{recursive:true,force:true});
  }
});
