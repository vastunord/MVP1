import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

// Both official horizontal lockups include the architectural symbol and custom lettering.
const brandPath = path.join(process.cwd(), "public/brand");

export async function brandRender(
  master: Buffer,
  width: number,
  height: number,
  alternate = true,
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
          path.join(brandPath, "vastunord-primary-teal.svg"),
          "utf8",
        )
      ).replace(
        "<svg ",
        `<svg x="5" y="${rowHeight + 4}" width="${markWidth}" height="${markHeight}" `,
      )
    : "";
  const overlay =
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <defs><pattern id="repeat" width="${tile}" height="${rowHeight * (alternate ? 2 : 1)}" patternUnits="userSpaceOnUse" patternTransform="rotate(-26)">
      <g opacity=".78">${wordmark}${second}</g></pattern></defs>
    <rect width="100%" height="100%" fill="url(#repeat)"/></svg>`);
  return sharp(master)
    .composite([{ input: overlay }])
    .webp({ quality: 90 })
    .toBuffer();
}
