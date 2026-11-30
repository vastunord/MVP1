import { expect, test } from "@playwright/test";
import sharp from "sharp";

function luminance(channels: ArrayLike<number>) {
  const linear = Array.from(channels).slice(0, 3).map(value => {
    const channel = value / 255;
    return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
  });
  return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
}

for (const theme of ["light", "dark"] as const) {
  test(`the partnership contact card has readable contrast in ${theme} mode`, async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "vn-theme", value: theme, url: baseURL! }]);
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    await page.goto("/en/pricing");
    const consent = page.getByRole("button", { name: /reject optional/i });
    if (await consent.isVisible()) await consent.click();
    const card = page.locator("#contact-paths a").filter({hasText:"Partnerships"});
    const foreground = await card.locator("p").first().evaluate(element => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = getComputedStyle(element).color;
      ctx.fillRect(0, 0, 1, 1);
      return Array.from(ctx.getImageData(0, 0, 1, 1).data);
    });
    const { info, data } = await sharp(await card.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    // Sample the clear padding beside the text, including the painted gradient.
    for (const fraction of [.25, .5, .75]) {
      const offset = (Math.floor(info.height * fraction) * info.width + info.width - 10) * info.channels;
      const background = luminance(data.subarray(offset, offset + 3));
      const ink = luminance(foreground);
      expect((Math.max(ink, background) + .05) / (Math.min(ink, background) + .05)).toBeGreaterThanOrEqual(4.5);
    }
  });
}
