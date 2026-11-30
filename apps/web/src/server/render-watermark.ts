import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

// This is the same founder-approved, outlined wordmark used in the website footer.
const logoPath = path.join(process.cwd(), "public/brand/vastunord-primary-ivory.svg");

export async function brandRender(master: Buffer, width: number, height: number) {
  const logo = await readFile(logoPath, "utf8");
  const tile = Math.max(48, Math.round(Math.min(width, height) * 0.52));
  const markWidth = Math.round(tile * 0.77);
  const markHeight = Math.max(3, Math.round(markWidth * 62.4401 / 677.211));
  const rowHeight = Math.max(markHeight + 8, Math.round(tile * 0.42));
  const wordmark = logo.replace("<svg ", `<svg x="5" y="4" width="${markWidth}" height="${markHeight}" `);
  const overlay = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <defs><pattern id="repeat" width="${tile}" height="${rowHeight}" patternUnits="userSpaceOnUse" patternTransform="rotate(-26)">
      <g opacity=".78">${wordmark}</g></pattern></defs>
    <rect width="100%" height="100%" fill="url(#repeat)"/></svg>`);
  return sharp(master).composite([{ input: overlay }]).webp({ quality: 90 }).toBuffer();
}
