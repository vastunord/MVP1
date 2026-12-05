import { expect, test } from "@playwright/test";
import { resolve } from "node:path";

for (const mobile of [false, true]) {
  test(`homepage draft and assistant navigation (${mobile ? "mobile" : "desktop"})`, async ({ page }) => {
    const en = !mobile;
    await page.setViewportSize({ width: mobile ? 320 : 1440, height: 844 });
    await page.emulateMedia({ reducedMotion: mobile ? "reduce" : "no-preference" });
    await page.goto(en ? "/en" : "/");
    await page.getByRole("button", {name:en ? /Reject/ : /Avvis/}).first().click();
    const composer = page.locator("#home-composer");
    const modelTrigger = composer.locator(".composer-model");
    await expect(modelTrigger).toHaveAccessibleName(/Prajñā Auto/);
    await modelTrigger.press("Enter");
    const model = page.getByRole("dialog", {name: en ? "Model" : "Modell", exact: true});
    await expect(model.locator("form button")).toHaveCount(5);
    await model.getByRole("button", {name: "Prajñā Medium"}).click();
    await expect(modelTrigger).toBeFocused();
    await expect(modelTrigger).toHaveAccessibleName(/Prajñā Medium/);
    const settings = composer.getByRole("button", {name: en ? /Image settings/ : /Bildeinnstillinger/});
    await settings.click();
    const panel = page.getByRole("dialog", {name: en ? "Image settings" : "Bildeinnstillinger"});
    for (const choice of ["16:9", "2K", "4"]) await panel.getByRole("radio", {name: choice, exact: true}).check();
    await page.keyboard.press("Escape");
    await expect(settings).toBeFocused();
    await expect(settings).toHaveAccessibleName(/16:9 · 2K · 4/);
    await composer.getByRole("textbox").fill("Keep the daylight.");
    await composer.locator('input[type=file]').setInputFiles(resolve("public/media/hero/timber-loft-before.webp"));
    await expect(composer.locator(".home-thumbnails img")).toHaveCount(1);
    const toolbar = composer.locator(".home-composer-toolbar");
    const controls = await toolbar.locator(".composer-pill, .home-generate").evaluateAll(buttons =>
      buttons.map(button => {
        const { top, height, width, left, right } = button.getBoundingClientRect();
        const container = button.closest(".home-brief-tools")!.getBoundingClientRect();
        return { middle:top+height/2, width, inside:left>=container.left && right<=container.right };
      }));
    expect(controls).toHaveLength(6);
    for (const control of controls) {
      expect(Math.abs(control.middle-controls[0].middle)).toBeLessThan(1);
      expect(control.width).toBeGreaterThanOrEqual(44);
      expect(control.inside).toBe(true);
    }
    await expect(composer.getByRole("combobox")).toHaveCount(0);
    await expect(composer.getByRole("textbox")).toHaveValue("Keep the daylight.");
    await composer.locator(".home-generate").click();
    const review = page.locator("#composer-review");
    await expect(review).toContainText("Keep the daylight.");
    await expect(review).toContainText("Prajñā Medium · 16:9 · 2K · 4");
    await expect(review).toContainText("timber-loft-before.webp");
    const download = page.waitForEvent("download");
    await review.locator(".review-download").click();
    expect((await download).suggestedFilename()).toMatch(/VastuNord.*txt$/);
    await page.keyboard.press("Escape");
    await expect(composer.locator(".home-generate")).toBeFocused();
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
    await expect(dialog.locator(".prana-menu > :is(a,button)")).toHaveCount(3);
    await expect(dialog.getByText(/Quick Tips|Hurtigtips/)).toHaveCount(0);
    await dialog.locator('[data-choice="ask"]').click();
    await dialog.locator(".prana-back").click();
    await page.keyboard.press("Escape");
    await expect(dock).toBeFocused();
    await dock.click();
    await dialog.locator(".prana-menu a").click();
    if ((await page.getByRole("dialog", { name: /Contact us|Kontakt oss/ }).count())>0) {
      await page.keyboard.press("Escape");
    } else {
      await expect(page).toHaveURL(/contact$/);
      await page.locator(".vg-brand").click();
    }
    await expect(composer.getByRole("textbox")).toBeVisible();
  });
}
