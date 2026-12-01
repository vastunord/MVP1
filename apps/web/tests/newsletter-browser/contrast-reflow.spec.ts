import { expect, test } from "@playwright/test";
import sharp from "sharp";

for (const theme of ["light", "dark"]) {
  test(`representative brand controls have readable text on their rendered surface in ${theme} mode`, async ({ page, context }) => {
    await context.addCookies([{ name: "vn-theme", value: theme, url: "http://127.0.0.1:3111" }]);
    await page.addInitScript(() => {
      localStorage.setItem("vn-cookie-choices", JSON.stringify({ version: 1, decidedAt: new Date().toISOString(), statistics: false, marketing: false }));
      localStorage.setItem("vn-newsletter-display", JSON.stringify({ version: 1, state: "confirmed" }));
    });
    await page.goto("/en");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    for (const locator of [page.locator("a.mk-action:not(.secondary)").first(), page.locator(".vn-prana-dock")]) {
      await expect(locator).toBeVisible();
      const values = await locator.evaluate((element) => {
        const nodes=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);
        let node=nodes.nextNode();
        while(node && !node.textContent?.trim()) node=nodes.nextNode();
        if(!node || !node.parentElement) throw Error("Expected visible control label");
        const range=document.createRange();range.selectNodeContents(node);
        const label=range.getBoundingClientRect(), box=element.getBoundingClientRect(), style=getComputedStyle(node.parentElement);
        return {color:style.color,size:parseFloat(style.fontSize),weight:parseInt(style.fontWeight),
          x:label.left-box.left,y:label.top-box.top,w:label.width,h:label.height};
      });
      function rgb(value: string) {
        const match = value.match(/^rgb\(\s*([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)\s*\)$/);
        if (!match) throw new Error(`Expected opaque rgb, received ${value}`);
        return match.slice(1).map(Number);
      }
      function luminance(color: number[]) {
        const linear = color.map((v) => v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
        return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
      }
      // A glass control's computed background may be transparent while the
      // underlying photo or gradient is visible. Sample the actual label area
      // with only glyph paint disabled, retaining the entire composited surface.
      const image=await locator.screenshot({scale:"css",animations:"disabled",style:"a.mk-action, a.mk-action *, .vn-prana-dock, .vn-prana-dock *{-webkit-text-fill-color:transparent!important;text-shadow:none!important}"});
      const {data,info}=await sharp(image).removeAlpha().raw().toBuffer({resolveWithObject:true});
      const a=luminance(rgb(values.color));let ratio=Infinity;
      for(let y=Math.max(0,Math.ceil(values.y));y<Math.min(info.height,values.y+values.h);y+=2){
        for(let x=Math.max(0,Math.ceil(values.x));x<Math.min(info.width,values.x+values.w);x+=2){
          const i=(y*info.width+x)*info.channels,b=luminance([data[i],data[i+1],data[i+2]]);
          ratio=Math.min(ratio,(Math.max(a,b)+.05)/(Math.min(a,b)+.05));
        }
      }
      expect(Number.isFinite(ratio),"label must occupy visible pixels").toBe(true);
      const largeText = values.size >= 24 || (values.size >= 56 / 3 && values.weight >= 700);
      expect(ratio, `${values.color} on rendered label area (${values.size}px / ${values.weight})`).toBeGreaterThanOrEqual(largeText ? 3 : 4.5);
    }
  });
}

for (const route of ["/en", "/en/login", "/app/tools/room-reimagination", "/app/renders"]) {
  for (const width of [390, 768, 1280, 1440]) {
    test(`${route} has no page-level horizontal overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(route);
      const geometry = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
      expect(geometry.scroll).toBeLessThanOrEqual(geometry.client);
    });
  }
}
