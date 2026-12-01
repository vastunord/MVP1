import { visualEvidence } from "./visual-evidence";
import { test, expect } from "@playwright/test";

for (const width of [390, 768, 1280, 1440]) {
  test(`signature reveal is synchronized and stable at ${width}px`, async ({page}, testInfo) => {
    const en = width === 1280 || width === 390;
    await page.setViewportSize({width, height:900});
    await page.emulateMedia({colorScheme: width === 768 || width === 1280 ? "dark" : "light", reducedMotion:"no-preference"});
    await page.goto(en ? "/en" : "/");
    const reveal = page.locator(".possibility-comparison .transformation-reveal");
    const slider = reveal.getByRole("slider");
    const original = reveal.locator(".reveal-original");
    const concept = reveal.locator(".reveal-concept");
    // This comparison lives below the homepage hero. Its images load on approach.
    await reveal.scrollIntoViewIfNeeded();
    await expect(reveal.getByRole("button")).toBeEnabled();
    await reveal.evaluate(el=>Promise.all(Array.from(el.querySelectorAll("img"),i=>i.decode())));
    await slider.focus();
    await slider.press("End");
    const a = (await original.boundingBox())!;
    const b = (await concept.boundingBox())!;
    // The rotation stage keeps both photographs beside one another at every width.
    expect(b.width / a.width).toBeCloseTo(2, 1);
    // The enlarged comparison is intentionally edge-to-edge, without a gutter.
    expect(b.x).toBeCloseTo(a.x + a.width, 1);
    expect(b.x + b.width).toBeLessThanOrEqual(width);
    for (const value of [0,25,50,75,100]) {
      await slider.fill(String(value));
      await expect(original).toHaveCSS("opacity",String(value/100));
      await expect(reveal.locator(".reveal-result")).toHaveCSS("clip-path",`inset(0px ${100-value}% 0px 0px)`);
      if (width === 1280) await visualEvidence(testInfo,"progress-"+value,await reveal.screenshot());
    }
    await expect(original.locator(".reveal-photo")).toHaveCSS("filter","blur(0px)");
    const replay = reveal.getByRole("button",{name: en ? "Replay" : "Spill igjen"});
    await replay.press("Enter");
    await expect(slider).toHaveValue("0");
    await slider.press("End");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await visualEvidence(testInfo,"signature-"+width,await reveal.screenshot());
  });
}

test("reduced motion opens directly on a sharp pair and anonymous Studio lists all workflows", async ({page}) => {
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/en");
  const reveal=page.locator(".possibility-comparison .transformation-reveal");
  const slider = reveal.getByRole("slider");
  await expect(slider).toHaveValue("100");
  await slider.focus();
  await slider.press("Home");
  await expect(slider).toHaveValue("0");
  await expect(reveal.locator(".reveal-result")).toHaveCSS("clip-path", /100%/);
  await slider.press("End");
  await expect(slider).toHaveValue("100");
  await expect(reveal.locator(".reveal-original")).toHaveCSS("opacity","1");
  await page.locator(".photo-hero-actions a").first().click();
  const cards=page.locator(".studio-library .tool-card");
  await expect(cards).toHaveCount(17);
  for (const card of await cards.all()) {
    await expect(card.getByRole("heading",{level:3})).toBeVisible();
    await card.locator("img").evaluate(img=>(img as HTMLImageElement).decode());
  }
});
