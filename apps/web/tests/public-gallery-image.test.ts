import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { galleryDerivative } from "../src/server/public-gallery-image.ts";

test("public image uses an approved display derivative, strips metadata and rechecks withdrawal after the private read",async()=>{
  const data=await sharp({create:{width:1600,height:800,channels:3,background:"teal"}})
    .jpeg().withExif({IFD0:{Artist:"Private fixture author"}}).toBuffer();
  const asset={key:"private/ws/asset.jpg",mime:"image/jpeg",size:data.length};
  const read=async(key:string)=>({statusCode:200,blob:{pathname:key,size:asset.size,contentType:asset.mime},stream:new Response(new Uint8Array(data)).body});
  assert.equal(await galleryDerivative(async()=>null,()=>assert.fail("No private read without approval")),null);
  let calls=0;
  assert.equal(await galleryDerivative(async()=>++calls===1?asset:null,read),null);
  assert.equal(await galleryDerivative(async()=>asset,()=>read("private/ws/source.jpg")),null);
  const transformed=await galleryDerivative(async()=>asset,read);
  assert.ok(transformed);
  const output=await sharp(transformed).metadata();
  assert.equal(output.format,"webp");assert.equal(output.width,1280);assert.equal(output.height,640);assert.equal(output.exif,undefined);
  assert.ok(!transformed.includes("Private fixture author"));
});
