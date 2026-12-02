import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { createHash } from "node:crypto";

// Both official horizontal lockups include the architectural symbol and custom lettering.
const brandPath = path.join(process.cwd(), "public/brand");

export async function brandRender(
  master: Buffer,
  width: number,
  height: number,
  alternate = true,
  disclosure?: { assetId: string; transformed: boolean },
  glass = false,
) {
  const logo = await readFile(
    path.join(brandPath, "vastunord-primary-ivory.svg"),
    "utf8",
  );
  const tile = Math.max(48, Math.round(Math.min(width, height) * 0.52));
  const markWidth = Math.round(tile * 0.77);
  const markHeight = Math.max(3, Math.round((markWidth * 62.4401) / 677.211));
  const rowHeight = Math.max(markHeight + 8, Math.round(tile * 0.42));
  const wordmark = logo.replace(
    "<svg ",
    `<svg x="5" y="4" width="${markWidth}" height="${markHeight}" `,
  );
  const second = alternate
    ? (
        await readFile(
          path.join(brandPath, glass ? "vastunord-primary-olive.svg" : "vastunord-primary-teal.svg"),
          "utf8",
        )
      ).replace(
        "<svg ",
        `<svg x="5" y="${rowHeight + 4}" width="${markWidth}" height="${markHeight}" `,
      )
    : "";
  const glassTile = (y: number) => `<rect x="1" y="${y}" width="${markWidth + 8}" height="${markHeight + 8}"
    rx="4" fill="url(#sheen)" stroke="#f7f3e9" stroke-opacity=".2"/>`;
  const overlay = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <defs><linearGradient id="sheen" x2="0" y2="1">
      <stop stop-color="#f7f3e9" stop-opacity=".23"/><stop offset="1" stop-color="#3a4330" stop-opacity=".22"/>
    </linearGradient>
    <pattern id="repeat" width="${tile}" height="${rowHeight * (alternate ? 2 : 1)}" patternUnits="userSpaceOnUse" patternTransform="rotate(-26)">
      ${glass ? glassTile(0) + (alternate ? glassTile(rowHeight) : "") : ""}
      <g opacity="${glass ? ".46" : ".78"}">${wordmark}${second}</g></pattern></defs>
    <rect width="100%" height="100%" fill="url(#repeat)"/></svg>`);
  const layers: { input: Buffer }[] = [{ input: overlay }];
  if (disclosure) {
    const ref = createHash("sha256").update(disclosure.assetId).digest("hex").slice(0, 12);
    const label = disclosure.transformed ? "AI-modified design concept" : "AI-generated design concept";
    const norwegian = disclosure.transformed ? "KI-bearbeidet designkonsept" : "KI-generert designkonsept";
    const font = Math.max(8, Math.min(24, Math.floor(width / 30)));
    const stripHeight = Math.max(font * 4, Math.ceil(height * 0.06));
    const margin = Math.max(4, Math.floor(font / 2));
    const lineWidth = Math.max(1, width - margin * 2);
    layers.push({input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <rect y="${height-stripHeight}" width="${width}" height="${stripHeight}" fill="${glass ? "#3a4330" : "#092f31"}" fill-opacity=".92"/>
      <text x="${margin}" y="${height-stripHeight+font+margin}" fill="#fff" font-family="sans-serif" font-size="${font}" textLength="${Math.min(lineWidth, Math.ceil(font * (label.length + 13) * .65))}" lengthAdjust="spacingAndGlyphs">Vastu Nord · ${label}</text>
      <text x="${margin}" y="${height-stripHeight+font*2+margin}" fill="#fff" font-family="sans-serif" font-size="${font}" textLength="${Math.min(lineWidth, Math.ceil(font * norwegian.length * .65))}" lengthAdjust="spacingAndGlyphs">${norwegian}</text>
      <text x="${margin}" y="${height-margin}" fill="#fff" font-family="sans-serif" font-size="${font}">Ref ${ref}</text>
    </svg>`)});
  }
  return sharp(master)
    .composite(layers)
    .webp({ quality: 90 })
    .toBuffer();
}
