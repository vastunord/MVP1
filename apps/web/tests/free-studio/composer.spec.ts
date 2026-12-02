import { expect, test } from "@playwright/test";
import { resolve } from "node:path";

for (const [lang, theme, width] of [
  ["en", "light", 1440], ["nb-NO", "dark", 390], ["en", "dark", 320],
  ["nb-NO", "light", 768], ["en", "dark", 2560],
] as const) {
  test(`local attachments and draft at ${width}px, ${lang}, ${theme}`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width, height: 920 });
    await context.addCookies([
      { name: "vn-locale", value: lang, url: baseURL! },
      { name: "vn-theme", value: theme, url: baseURL! },
    ]);
    const writes: string[] = [];
    page.on("request", request => {
      if (request.method() === "POST" && /\/api\/(guest|studio)/.test(request.url())) writes.push(request.url());
    });
    await page.goto("/app");
    const studio = page.locator(".free-studio");
    await studio.locator("textarea").fill("Keep the timber frame.");
    const file = resolve("public/media/hero/timber-loft-before.webp");
    const input = studio.locator('input[type="file"]');
    await input.setInputFiles(file);
    await studio.locator("select").selectOption("unknown");
    await expect(studio.getByText(lang === "en" ? "Clarify permission or choose a different image." : "Avklar tillatelsen eller velg et annet bilde.")).toBeVisible();
    await input.setInputFiles(Array(4).fill(file));
    await expect(studio.getByRole("status").filter({ hasText: lang === "en" ? "three images" : "tre bilder" })).toBeVisible();
    await expect(studio.locator("li")).toHaveCount(1);
    await studio.locator("select").selectOption("licensed");
    await studio.getByLabel(lang === "en" ? "Permission or licence from" : "Tillatelse eller lisens fra").fill("Example licence");
    await input.setInputFiles(Array(2).fill(file));
    await expect(studio.locator("li")).toHaveCount(3);
    const chooser = page.waitForEvent("filechooser");
    await studio.getByRole("button", {name: lang === "en" ? "Replace" : "Bytt bilde", exact:true}).first().click();
    await (await chooser).setFiles(resolve("public/media/hero/stone-bath-before.webp"));
    await expect(studio.locator("li").first()).toContainText("stone-bath-before.webp");
    await expect(studio.locator("select").first()).toHaveValue("");
    await expect(studio.locator("li").first().getByRole("textbox")).toHaveCount(0);
    await expect(studio.locator("footer button")).toBeDisabled();
    await studio.getByRole("button", {name: lang === "en" ? "Remove" : "Fjern", exact:true}).first().click();
    await expect(studio.locator("li")).toHaveCount(4);
    await expect(studio.locator("textarea")).toHaveValue("Keep the timber frame.");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(writes).toEqual([]);
  });
}
