import type { TestInfo } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

/** Opt in on an isolated local candidate to refresh tracked visual evidence. */
export async function visualEvidence(info: TestInfo, key: string, image: Buffer) {
  const body = await sharp(image).resize({width:1050,withoutEnlargement:true}).webp({quality:82}).toBuffer();
  await info.attach(key,{body,contentType:"image/webp"});
  if (process.env.VN_CAPTURE_GLASS === "1") {
    const dir=path.resolve(process.cwd(),"../../docs/evidence/v8-glass");
    await mkdir(dir,{recursive:true});
    await writeFile(path.join(dir,key+".webp"),body);
  }
}
