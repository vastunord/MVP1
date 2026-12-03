import sharp from "sharp";

export function studioPreview(bytes: Uint8Array, size: "thumb" | "preview") {
  const edge=size === "thumb" ? 240 : 1400;
  return sharp(bytes,{limitInputPixels:40_000_000,failOn:"error"})
    .resize(edge,edge,{fit:"inside",withoutEnlargement:true}).webp({quality:size==="thumb" ? 76 : 87}).toBuffer();
}
