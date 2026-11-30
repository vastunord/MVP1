import { expect, test } from "@playwright/test";
import { homeComparisons } from "../../src/lib/home-comparisons";
import { visualEvidence } from "./visual-evidence";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("vn-newsletter-display", JSON.stringify({ version: 1, state: "minimized" }));
    localStorage.setItem("vn-cookie-choices", JSON.stringify({ version: 1, decidedAt: new Date().toISOString(), statistics: false, marketing: false }));
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
});

for (const width of [320, 768, 1440]) {
  test(`three additional owner studies retain complete images at ${width}px`, async ({ page }, info) => {
    test.setTimeout(180000);
    const mutations: string[] = [];
    page.on("request", request => {
      if (request.method() === "POST" && /\/api\/studio\/.*render/.test(new URL(request.url()).pathname)) mutations.push(request.url());
    });
    await page.setViewportSize({ width, height: 900 });
    for (const colorScheme of ["dark", "light"] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      const en = colorScheme === "light";
      await page.goto(en ? "/en" : "/");
      const rotation = page.locator(".comparison-rotation");
      const previous = rotation.getByRole("button", { name: en ? "Previous comparison" : "Forrige sammenligning" });
      await expect(previous).toBeEnabled();
      await previous.focus();
      for (const study of homeComparisons.slice(-3).reverse()) {
        await previous.press("Enter");
        await expect(rotation.locator("strong")).toHaveText(study.title[en ? 1 : 0]);
        const original = rotation.getByRole("img", { name: study.beforeAlt[en ? 1 : 0], exact: true });
        const concept = rotation.getByRole("img", { name: study.afterAlt[en ? 1 : 0], exact: true });
        for (const [photo, path] of [[original, study.before], [concept, study.after]] as const) {
          await expect(photo).toHaveAttribute("src", path);
          await photo.evaluate(image => (image as HTMLImageElement).decode());
          await expect(photo).toHaveCSS("object-fit", "contain");
        }
        if (study.presentation === "paired") {
          const before = await original.boundingBox(), after = await concept.boundingBox();
          expect(before && after && before.x + before.width <= after.x + 1).toBeTruthy();
          await expect(rotation.getByRole("slider")).toHaveCount(0);
          await expect(rotation.locator(".comparison-framing")).toBeVisible();
          await expect(rotation.locator(".comparison-paired img")).toHaveCount(2);
        } else {
          const slider = rotation.getByRole("slider");
          await slider.focus();
          await slider.press("Home");
          await slider.press("ArrowRight");
          await expect(slider).toHaveValue("1");
          await slider.press("End");
        }
        expect(await rotation.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
        const evidenceName = `pair-${study.id}-${colorScheme}-${width}`;
        await visualEvidence(info, evidenceName, await rotation.screenshot({ path: info.outputPath(evidenceName + ".png") }));
      }
    }
    expect(mutations).toEqual([]);
  });
}

test("gallery and Studio use the same reviewed photographic pair", async ({ page }) => {
  test.setTimeout(120000);
  await page.goto("/en/gallery");
  const gallery = page.locator(".gallery-comparisons");
  await gallery.locator("summary").click();
  const previous = gallery.getByRole("button", { name: "Previous comparison" });
  await previous.click();
  await previous.click();
  await expect(gallery.locator("strong")).toHaveText("Gallery-wall living room");
  await expect(gallery.locator(".comparison-paired img")).toHaveCount(2);
  await page.goto("/app/tools/room-reimagination");
  await page.getByRole("button", { name: /^(Sammenlign eksempel|Compare example)$/ }).click();
  await page.locator(".comparison-examples summary").click();
  await page.locator(".comparison-example-grid button").filter({ hasText: /Stue med bildevegg|Gallery-wall living room/ }).click();
  await expect(page.locator(".studio-canvas .comparison-paired img").last()).toHaveAttribute("src", "/media/examples/salon-wall-after.webp");
  await expect(page.locator(".studio-canvas .reveal-result")).toHaveCount(0);
});

test("visible homepage rotates until paused and keeps manual navigation under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion:"no-preference" });
  await page.clock.install();
  await page.goto("/en");
  const carousel = page.locator(".comparison-rotation");
  const caption = carousel.locator("strong");
  await carousel.scrollIntoViewIfNeeded();
  await expect(carousel.getByRole("button",{name:"Pause rotating comparisons"})).toBeEnabled();
  await expect(carousel.locator(".comparison-rotation-footer [aria-live]")).toHaveAttribute("aria-live", "off");
  await expect(caption).toHaveText(homeComparisons[0].title[1]);
  await page.clock.fastForward(13000);
  await expect(caption).toHaveText(homeComparisons[1].title[1]);
  await carousel.getByRole("button",{name:"Pause rotating comparisons"}).click();
  await page.mouse.move(0,0);
  await page.keyboard.press("Tab");
  await page.clock.fastForward(13000);
  await expect(caption).toHaveText(homeComparisons[1].title[1]);
  await page.emulateMedia({ reducedMotion:"reduce" });
  await expect(carousel.getByRole("button",{name:"Resume rotating comparisons"})).toHaveCount(0);
  await carousel.getByRole("button",{name:"Next comparison"}).click();
  await expect(caption).toHaveText(homeComparisons[2].title[1]);
});
