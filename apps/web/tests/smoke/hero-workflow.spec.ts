import { expect, test } from "@playwright/test";
import { tools } from "@vastunord/contracts/tools";
import { visualEvidence } from "./visual-evidence";

for (const mobile of [false, true]) {
  test(`photographic banner opens each exact workflow and wraps (${mobile ? "mobile" : "desktop"})`, async ({ page }, info) => {
    await page.setViewportSize({ width: mobile ? 390 : 1440, height: mobile ? 844 : 900 });
    await page.emulateMedia({ reducedMotion:"reduce" });
    await page.goto(mobile ? "/" : "/en");
    await page.getByRole("button", { name: mobile ? /Avvis/ : /Reject/ }).first().click();
    const hero = page.locator(".photo-hero");
    const card = hero.locator(".hero-tool-link");
    const entry = hero.getByRole("link", {name: mobile ? "Klikk her for å åpne Studio. Prøv det gratis." : "Click here to access the studio. Try it free.", exact: true});
    await expect(entry).toHaveAttribute("href", /^\/app\/?$/);
    await expect(hero.getByRole("slider")).toHaveCount(0);
    await expect(hero.getByRole("button", { name: mobile ? "Start rotasjonen" : "Start rotation" })).toBeVisible();
    const photo = hero.locator(".hero-room img");
    expect(await photo.evaluate(async n => { const img=n as HTMLImageElement; await img.decode(); return img.currentSrc; })).toContain(mobile ? "living-room-900" : "living-room-2048");
    await visualEvidence(info, mobile ? "banner-corner-mobile" : "banner-corner-desktop", await hero.screenshot());
    const next = hero.getByRole("button", { name: mobile ? "Neste arbeidsflyt" : "Next workflow" });
    for (const tool of tools) {
      await expect(card).toHaveAttribute("href", tool.route);
      await expect(card).toContainText(tool.name);
      await card.locator("img").evaluate(img => (img as HTMLImageElement).decode());
      await next.focus();
      await next.press("Enter");
    }
    await expect(card).toHaveAttribute("href", tools[0].route);
    await hero.getByRole("button", { name: mobile ? "Forrige arbeidsflyt" : "Previous workflow" }).click();
    await card.click();
    await expect(page).toHaveURL(new RegExp(tools[tools.length - 1].route + "/?$"));
  });
}

test("rotation advances without input and pauses while the tool link has focus", async ({page}) => {
  await page.clock.install();
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.goto("/en");
  const card = page.locator(".hero-tool-link");
  await expect(page.getByRole("button", {name:"Pause rotation"})).toBeVisible();
  await page.clock.fastForward(6100);
  await expect(card).toHaveAttribute("href",tools[1].route);
  await card.focus();
  await page.clock.fastForward(12000);
  await expect(card).toHaveAttribute("href",tools[1].route);
});
