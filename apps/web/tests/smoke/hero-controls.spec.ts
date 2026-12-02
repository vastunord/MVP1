import { test, expect } from "@playwright/test";

for (const [width, height] of [[320, 568], [390, 844], [768, 900], [1440, 900]]) {
  test(`homepage command bar fits the first screen at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(width === 768 ? "/" : "/en");
    await page.getByRole("button", { name: /Reject|Avvis/ }).first().click();
    const composer = page.locator(".home-brief-tools");
    await expect(composer).toBeInViewport({ ratio: 1 });
    const header = page.getByRole("banner");
    await expect(header).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(page.locator(".hero-light")).toHaveAttribute("data-moving", "false");
    await expect(page.locator(".hero-light canvas")).toHaveCSS("opacity", "0");
    await expect(page.locator(".hero-light-toggle")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}
