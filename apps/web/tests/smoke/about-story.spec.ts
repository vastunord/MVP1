import { expect, test } from "@playwright/test";

for (const width of [390, 768, 1440]) {
  test(`About presents the company and preserves both paths at ${width}px`, async ({ page, context, baseURL }) => {
    test.setTimeout(120000);
    await page.addInitScript(() => {
      localStorage.setItem("vn-cookie-choices", JSON.stringify({version:1, decidedAt:new Date().toISOString(), statistics:false, marketing:false}));
      localStorage.setItem("vn-newsletter-display", JSON.stringify({version:1, state:"minimized"}));
    });
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ["light", "dark"] as const) {
      for (const language of ["nb", "en"] as const) {
        const en = language === "en";
        const prefix = en ? "/en" : "";
        await context.addCookies([{ name: "vn-theme", value: theme, url: baseURL! }]);
        await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
        await page.goto(prefix + "/about");
        const pageStory = page.locator(".about-story");
        await expect(pageStory.locator(":scope > section")).toHaveCount(1);
        await expect(pageStory.getByRole("heading", { level: 1 })).toHaveCount(1);
        await expect(pageStory).toContainText(/Shenoy Gruppen/i);
        await expect(pageStory.getByRole("link", {name:"contact@vastu.no"})).toHaveAttribute("href","mailto:contact@vastu.no");
        await expect(pageStory.locator(`.about-actions a[href='${prefix}/contact']`)).toBeVisible();
        const images = pageStory.locator("img");
        await expect(images).toHaveCount(1);
        for (const img of await images.all()) {
          await img.scrollIntoViewIfNeeded();
          await img.evaluate(image => (image as HTMLImageElement).decode());
          await expect(img).toHaveAttribute("alt", /.+/);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        expect(await pageStory.evaluate(article => article.getBoundingClientRect().height)).toBeLessThanOrEqual(900);
        await expect(pageStory.locator(".about-hero-copy")).toHaveCSS("animation-name", "none");
        const studio = pageStory.getByRole("link", { name: en ? "Open Studio" : "Åpne Studio" });
        await expect(studio).toHaveCount(0);
        const gallery = pageStory.locator(`.about-actions a[href='${prefix}/gallery']`);
        await expect(gallery).toHaveCount(1);
        const destination = gallery;
        const target = new RegExp(prefix + "/gallery/?$");
        await destination.focus();
        await expect(destination).toBeFocused();
        await Promise.all([page.waitForURL(target, {waitUntil:"commit"}), destination.press("Enter")]);
      }
    }
  });
}
