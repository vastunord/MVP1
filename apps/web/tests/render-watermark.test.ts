import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { brandRender } from "../src/server/render-watermark.ts";
import { hasRenderWatermark, currentRenderWatermark, firstRenderWatermarkPolicy, previousRenderWatermarkPolicy, renderWatermarkPolicy, requiresRenderDisclosure, paidRenderPolicy, disclosureV3 } from "../src/lib/render-output-policy.ts";

test("only a server-versioned output receives the new treatment", () => {
  assert.equal(hasRenderWatermark({outputPolicy:paidRenderPolicy}),false);
  assert.equal(requiresRenderDisclosure({outputPolicy:disclosureV3}),true);
  assert.equal(hasRenderWatermark(null), false);
  assert.equal(hasRenderWatermark({ version: 1 }), false);
  assert.equal(hasRenderWatermark({ requested: { outputPolicy: renderWatermarkPolicy } }), false);
  assert.equal(hasRenderWatermark({ version: 1, outputPolicy: renderWatermarkPolicy }), true);
  assert.equal(hasRenderWatermark({outputPolicy:firstRenderWatermarkPolicy}),true);
  assert.equal(currentRenderWatermark({outputPolicy:firstRenderWatermarkPolicy}),false);
  assert.equal(hasRenderWatermark({outputPolicy:previousRenderWatermarkPolicy}),true);
  assert.equal(currentRenderWatermark({outputPolicy:previousRenderWatermarkPolicy}),true);
  assert.equal(requiresRenderDisclosure({outputPolicy:previousRenderWatermarkPolicy}),false);
  assert.equal(requiresRenderDisclosure({outputPolicy:renderWatermarkPolicy}),true);
});

test("the new disclosure preserves native dimensions and distinguishes source transformations", async () => {
  const width = 1280, height = 720;
  const master = await sharp({create:{width,height,channels:3,background:"#ecebe7"}}).png().toBuffer();
  const transformed = await brandRender(master,width,height,true,{assetId:"fixture-a",transformed:true});
  const generated = await brandRender(master,width,height,true,{assetId:"fixture-a",transformed:false});
  assert.deepEqual((await sharp(transformed).metadata()).width,width);
  assert.deepEqual((await sharp(transformed).metadata()).height,height);
  assert.notDeepEqual(transformed,generated);
  assert.deepEqual(transformed,await brandRender(master,width,height,true,{assetId:"fixture-a",transformed:true}));
});

test("official dark lockup remains visible on a bright concept and the older recovery treatment stays distinct",async()=>{
  const width=600,height=400;
  const master=await sharp({create:{width,height,channels:3,background:"#ffffff"}}).webp().toBuffer();
  const next=await brandRender(master,width,height);
  const prior=await brandRender(master,width,height,false);
  assert.notDeepEqual(next,prior);
  const pixels=await sharp(next).removeAlpha().raw().toBuffer();
  const counts=[0,0,0,0];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)
    if(pixels[(y*width+x)*3]<170)counts[Number(x>=width/2)+2*Number(y>=height/2)]++;
  assert(counts.every(n=>n>50));
});

test("the diagonal wordmark is in the delivered pixels in every quadrant and the master stays unchanged", async () => {
  for (const [width,height] of [[720,480],[380,700]]) {
    const master = await sharp({create:{width,height,channels:3,background:"#101010"}}).webp().toBuffer();
    const original = Buffer.from(master);
    const bytes = await brandRender(master,width,height);
    const {data,info} = await sharp(bytes).removeAlpha().raw().toBuffer({resolveWithObject:true});
    assert.equal(info.width,width);
    assert.equal(info.height,height);
    const counts = [0,0,0,0];
    for(let y=0; y<height; y++) for(let x=0; x<width; x++) {
      if(data[(y*width+x)*info.channels] > 135) counts[Number(x>=width/2)+2*Number(y>=height/2)]++;
    }
    assert(counts.every(count=>count>50), "a visible repeat is present in every quadrant");
    assert.deepEqual(master,original);
    assert.deepEqual(await brandRender(master,width,height),bytes,"recovery produces identical pixels");
  }
});
