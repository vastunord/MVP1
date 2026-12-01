import { expect, test } from "@playwright/test";
import { foundersLetter } from "../../src/components/about-story-letter";

for (const width of [390, 768, 1440]) {
  test(`About tells the complete founders’ story and preserves both paths at ${width}px`, async ({ page, context, baseURL }) => {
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
        await expect(pageStory.locator(":scope > section")).toHaveCount(11);
        await expect(pageStory.getByRole("heading", { level: 1 })).toHaveCount(1);
        await expect(pageStory.getByRole("heading", { level: 2 })).toHaveCount(10);
        const letter = pageStory.locator(".about-letter");
        for (const paragraph of foundersLetter[language]) await expect(letter).toContainText(paragraph);
        await expect(letter).toContainText(en ? "The Co-founders, Vastu Nord" : "Medgrunnleggerne av Vastu Nord");
        await expect(pageStory.locator(".about-compare > li")).toHaveCount(6);
        await expect(pageStory.locator(".about-values dt")).toHaveCount(7);
        await expect(pageStory.locator(".about-steps li")).toHaveCount(4);
        await expect(pageStory.locator(".about-steps li").last()).toContainText(en ? "longer-term ambition" : "langsiktig ambisjon");
        const images = pageStory.locator("img");
        await expect(images).toHaveCount(5);
        for (const img of await images.all()) {
          await img.scrollIntoViewIfNeeded();
          await img.evaluate(image => (image as HTMLImageElement).decode());
          await expect(img).toHaveAttribute("alt", /.+/);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await expect(pageStory.locator(".about-hero-copy")).toHaveCSS("animation-name", "none");
        const studio = pageStory.getByRole("link", { name: en ? "Try Studio for free" : "Prøv Studio gratis" });
        await expect(studio).toHaveCount(2);
        await expect(studio.first()).toHaveAttribute("href", /^\/app\/?$/);
        const gallery = pageStory.locator(`.about-actions a[href='${prefix}/gallery']`);
        await expect(gallery).toHaveCount(2);
        // Both destinations are exercised at every size, across locales and themes.
        const destination = theme === "dark" ? gallery.last() : studio.first();
        const target = theme === "dark" ? new RegExp(prefix + "/gallery/?$") : /\/app\/?$/;
        await destination.focus();
        await expect(destination).toBeFocused();
        await Promise.all([page.waitForURL(target, {waitUntil:"commit"}), destination.press("Enter")]);
      }
    }
  });
}
