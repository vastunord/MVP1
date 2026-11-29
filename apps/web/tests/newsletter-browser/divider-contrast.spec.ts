import { expect, test, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";
import { visualEvidence } from "../smoke/visual-evidence";

function luminance(rgb: ArrayLike<number>, offset = 0) {
  const linear = (value: number) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(rgb[offset]) + 0.7152 * linear(rgb[offset + 1]) + 0.0722 * linear(rgb[offset + 2]);
}
function contrast(a: number, b: number) {
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
async function edgeContrast(stage: Locator, edge: Locator) {
  await stage.scrollIntoViewIfNeeded();
  const stageBox = (await stage.boundingBox())!;
  const edgeBox = (await edge.boundingBox())!;
  const {data, info} = await sharp(await stage.screenshot()).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const x = Math.round((edgeBox.x - stageBox.x) * info.width / stageBox.width);
  const weakest = [0.25, 0.5, 0.75].map(fraction => {
    const y = Math.round(info.height * fraction);
    const sample = (dx: number) => luminance(data,(y * info.width + x + dx) * info.channels);
    const edgeSamples = [-1,0,1,2].map(sample);
    return Math.min(...[-4,5].map(dx => Math.max(...edgeSamples.map(l => contrast(l, sample(dx))))));
  });
  return Math.min(...weakest);
}

async function focusContrast(page: Page, range: Locator) {
  await range.scrollIntoViewIfNeeded();
  const box = (await range.boundingBox())!;
  const {data,info} = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const x = Math.floor(box.x + box.width / 2);
  const top = Math.round(box.y);
  const pixel = (offset: number) => luminance(data, ((top - offset) * info.width + x) * info.channels);
  return Math.max(...[3,4,5,6,7,8].map(offset => contrast(pixel(offset),pixel(10))));
}

for (const theme of ["light", "dark"] as const) {
  test("rendered reveal contrasts and keyboard controls in " + theme, async ({page}, info) => {
    await page.setViewportSize({width:1280,height:900});
    await page.emulateMedia({reducedMotion:"no-preference",colorScheme:theme});
    await page.addInitScript(() => {
      localStorage.setItem("vn-cookie-choices",JSON.stringify({version:1,decidedAt:new Date().toISOString(),statistics:false,marketing:false}));
      localStorage.setItem("vn-newsletter-display",JSON.stringify({version:1,state:"confirmed"}));
    });
    for (const path of ["/en","/app/tools/room-reimagination"]) {
      await page.goto(path);
      if (path.startsWith("/app")) await page.getByRole("button",{name:/^(Sammenlign eksempel|Compare example)$/}).click();
      const reveal=page.locator(".transformation-reveal");
      const playback=reveal.getByRole("button");
      const range=reveal.getByRole("slider");
      await expect(playback).toBeEnabled();
      await range.fill("50");
      await expect(reveal).toHaveAttribute("data-revealing","true");
      const stage=reveal.locator(".reveal-concept .reveal-photo");
      const edge=stage.locator(".reveal-edge");
      await expect(edge).toHaveAttribute("aria-hidden","true");
      const results: Record<string,number> = {};
      for(const background of ["photograph","white","black"]) {
        const style=background==="photograph" ? undefined : await page.addStyleTag({content:".reveal-photo {background:"+background+" !important;} .reveal-photo img {visibility:hidden !important;}"});
        results[background] = await edgeContrast(stage,edge);
        expect(results[background],path+" / "+background+" edge").toBeGreaterThanOrEqual(3);
        if (style) await style.evaluate(el => { el.parentNode?.removeChild(el); });
      }
      await playback.focus();
      await playback.press("Tab");
      await expect(range).toBeFocused();
      await range.press("ArrowRight");
      await expect(range).toHaveValue("51");
      await range.press("Home");
      await expect(range).toHaveValue("0");
      await range.press("End");
      await expect(range).toHaveValue("100");
      await range.press("ArrowLeft");
      await expect(range).toHaveValue("99");
      const ring=await range.evaluate(el=>({
        visible:el.matches(":focus-visible"),style:getComputedStyle(el).outlineStyle,width:parseFloat(getComputedStyle(el).outlineWidth),
      }));
      expect(ring.visible).toBe(true);
      expect(ring.style).toBe("solid");
      expect(ring.width).toBeGreaterThanOrEqual(2);
      results.focusRing = await focusContrast(page,range);
      expect(results.focusRing,path+" range focus ring").toBeGreaterThanOrEqual(3);
      await range.fill("50");
      await range.press("ArrowRight");
      await visualEvidence(info,"v82-focused-"+(path.startsWith("/app")?"studio":"home")+"-"+theme,await reveal.screenshot());
      await info.attach((path.startsWith("/app")?"studio":"home")+"-"+theme+"-pixel-ratios",{
        body:JSON.stringify(results),contentType:"application/json"
      });
      console.log(theme,path,"minimum edge contrast",JSON.stringify(results));
    }
  });
}
