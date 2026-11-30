import { expect, test } from "@playwright/test";
import { visualEvidence } from "./visual-evidence";

test("pool mode change clears a spillover selection that is no longer available", async ({ page, context }) => {
  await context.addCookies([{ name: "vn-locale", value: "en", url: "http://127.0.0.1:3100" }]);
  await page.goto("/app/tools/pool-redesign");
  await page.getByRole("radio", { name: /^Pool \+ Spa Arrange/ }).check();
  await page.getByRole("radio", { name: "Spillover spa", exact: true }).check();
  await page.getByRole("radio", { name: /^Pool Plan a pool/ }).check();
  await page.getByRole("radio", { name: /^Spa Shape a dedicated/ }).check();
  await expect(page.getByRole("radio", { name: "Hot tub (above ground)", exact: true })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Spillover spa", exact: true })).toHaveCount(0);
});

for (const width of [390, 768, 1280, 1440]) {
  test(`Maya room controls remain usable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/app/tools/room-reimagination");
    await expect(page.locator(".studio-engine h2")).toContainText("Model");
    await expect(page.getByRole("radio", { name:"Prajñā Lite v1.0" })).toBeVisible();
    await page.getByText("Avanserte innstillinger", { exact:true }).click();
    const style = page.getByRole("group", { name: "Bildestil" });
    await expect(style.getByRole("radio")).toHaveCount(9);
    await expect(style.getByRole("radio", { name: "Ren 3D" })).toBeEnabled();
    await style.getByRole("radio", { name: "Ren 3D" }).check();
    await expect(style.getByRole("radio", { name: "Ren 3D" })).toBeChecked();
    await page.getByRole("button", {name:"Tilbakestill verktøyvalg"}).click();
    await expect(style.getByRole("radio", { name: "Fotorealistisk" })).toBeChecked();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    expect(overflow).toBe(false);
  });
}

for (const [width, locale, theme] of [[390, "nb-NO", "light"], [768, "en", "dark"], [1280, "nb-NO", "dark"], [1440, "en", "light"]] as const) {
  test(`Maya advanced panel ${width} ${locale} ${theme}`, async ({ page, context }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await context.addCookies([{ name: "vn-locale", value: locale, url: "http://127.0.0.1:3100" }, { name: "vn-theme", value: theme, url: "http://127.0.0.1:3100" }]);
    await page.goto("/app/tools/room-reimagination");
    const advanced = page.getByText(locale === "en" ? "Advanced settings" : "Avanserte innstillinger", { exact: true });
    await advanced.click();
    await expect(page.getByText(locale === "en" ? "Using tool defaults" : "Bruker standardvalg")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (width === 390) {
      const reset = page.locator(".editor-reset");
      await reset.scrollIntoViewIfNeeded();
      const resetBox = await reset.boundingBox();
      const dockBox = await page.locator(".vn-prana-dock").boundingBox();
      expect(resetBox && dockBox && (resetBox.x + resetBox.width <= dockBox.x || resetBox.y + resetBox.height <= dockBox.y || resetBox.y >= dockBox.y + dockBox.height)).toBe(true);
    }
    await visualEvidence(info, `editor-${width}-${locale}-${theme}`, await page.screenshot());
  });
}
