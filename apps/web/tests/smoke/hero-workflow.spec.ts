import { expect, test } from "@playwright/test";
import { resolve } from "node:path";

for (const mobile of [false, true]) {
  test(`homepage draft and assistant navigation (${mobile ? "mobile" : "desktop"})`, async ({ page }) => {
    const en = !mobile;
    await page.setViewportSize({ width: mobile ? 390 : 1440, height: 844 });
    await page.emulateMedia({ reducedMotion: mobile ? "reduce" : "no-preference" });
    await page.goto(en ? "/en" : "/");
    await page.getByRole("button", {name:en ? /Reject/ : /Avvis/}).first().click();
    const composer = page.locator("#home-composer");
    await composer.getByRole("textbox").fill("Keep the daylight.");
    await composer.locator('input[type=file]').setInputFiles(resolve("public/media/hero/timber-loft-before.webp"));
    await composer.getByRole("combobox").selectOption("owned");
    await expect(composer.getByRole("textbox")).toHaveValue("Keep the daylight.");
    await expect(composer.locator(".home-generate")).toBeDisabled();
    await expect(page.getByRole("link",{name:/Open Studio|Åpne Studio/i})).toHaveCount(0);
    const source = await page.locator(".hero-room img").evaluate(async element => {
      const photo = element as HTMLImageElement;
      await photo.decode();
      return photo.currentSrc;
    });
    expect(source).toContain(mobile ? "living-room-900" : "living-room-2048");
    const dock = page.locator(".vn-prana-dock");
    await expect(dock).toHaveText("");
    await dock.click();
    const dialog = page.locator(".vn-prana-dialog");
    await expect(dialog.locator(".prana-menu > :is(a,button)")).toHaveCount(4);
    await dialog.locator('[data-choice="tips"]').click();
    await expect(dialog.locator(".prana-guide-card")).toBeVisible();
    await dialog.locator(".prana-back").click();
    await page.keyboard.press("Escape");
    await expect(dock).toBeFocused();
    await dock.click();
    await dialog.locator(".prana-menu a").click();
    await expect(page).toHaveURL(/contact$/);
    await page.locator(".vg-brand").click();
    await expect(composer.getByRole("textbox")).toBeVisible();
  });
}
