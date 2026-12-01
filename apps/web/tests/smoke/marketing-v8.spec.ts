import {expect, test} from "@playwright/test";

for (const [prefix, locale, width] of [["/en", "en", 1440], ["", "nb-NO", 390]] as const) {
  test(`V8 editorial card ownership, FAQ and availability · ${locale}`, async ({page}) => {
    await page.setViewportSize({width, height:900});
    const assets = new Set<string>();
    for (const [path, expected] of [
      ["/", {process:3}], ["/features", {explore:6,steps:4}],
    ] as const) {
      await page.goto(prefix + path);
      const cards = page.locator(path === "/" ? ".home-process ol" : ".v8-story-cards");
      await expect(cards).toHaveCount(Object.keys(expected).length);
      if (path === "/") {
        await expect(page.locator("main .faq-tile")).toHaveCount(7);
        await expect(page.locator(".v8-questions")).toHaveCount(0);
      }
      for(const [group, count] of Object.entries(expected)) {
        if (group !== "process") {
          await expect(page.locator(`#${group} .story-heading a`)).toHaveText(/Try Studio for free|Prøv Studio gratis/);
        }
        const entries = page.locator(group === "process" ? ".home-process ol > li" : `.v8-${group} > li`);
        await expect(entries).toHaveCount(count);
        for(const entry of await entries.all()) {
          const image = entry.locator("img");
          await expect(image).toHaveAttribute("alt", /.+/);
          await image.evaluate(node => node.scrollIntoView({block:"center", behavior:"instant"}));
          await expect.poll(() => image.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
          const src = await image.getAttribute("src");
          expect(assets.has(src!)).toBe(false);
          assets.add(src!);
          const imageRect = await image.boundingBox();
          const caption = await (group === "process" ? entry.locator("strong") : entry.getByRole("heading")).boundingBox();
          expect(caption!.y).toBeGreaterThanOrEqual(imageRect!.y + imageRect!.height - 1);
          if(group === "explore") await expect(entry.getByRole("link")).toHaveAttribute("href",/^\/app\/tools\//);
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await expect(page.locator("#variations, .mp-variant")).toHaveCount(0);
    }
    await page.goto(prefix + "/about");
    await expect(page.locator(".about-story > section")).toHaveCount(11);
    const studies = page.locator(".about-story img");
    await expect(studies).toHaveCount(5);
    for (const image of await studies.all()) {
      await expect(image).toHaveAttribute("alt", /.+/);
      const source = await image.getAttribute("src");
      expect(assets.has(source!)).toBe(false);
      assets.add(source!);
    }
    expect(assets.size).toBe(18);
    await page.goto(prefix + "/faq");
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", {level:1})).toHaveText(locale === "en" ? "Frequently asked questions" : "Vanlige spørsmål");
    const tiles = main.locator(".faq-tile");
    await expect(tiles).toHaveCount(7);
    const sound = main.locator(".faq-sound");
    await expect(sound).toHaveAttribute("aria-pressed","false");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed","true");
    await sound.click();
    for (const image of await tiles.locator("img").all()) {
      await image.scrollIntoViewIfNeeded();
      await image.evaluate(node => (node as HTMLImageElement).decode());
    }
    const search = main.getByRole("searchbox");
    await search.fill("Prajñā");
    await expect(tiles).toHaveCount(1);
    await tiles.first().focus();
    await page.keyboard.press("Enter");
    const reader = main.getByRole("dialog");
    await expect(reader.getByRole("combobox")).toHaveValue("profiles");
    await expect(reader.getByRole("link")).toHaveAttribute("href",prefix + "/features");
    await page.keyboard.press("Escape");
    await expect(tiles.first()).toBeFocused();
    await search.fill(locale === "en" ? "renovation contractor" : "håndverker");
    await tiles.first().click();
    await expect(reader.getByRole("combobox")).toHaveValue("price");
    await page.mouse.click(2, 2);
    await expect(reader).toBeHidden();
    await search.fill("unmatchable_query");
    await expect(tiles).toHaveCount(0);
    await main.getByRole("button", {name: locale === "en" ? "Clear search" : "Tøm søket"}).click();
    await expect(tiles).toHaveCount(7);
    await page.goto(prefix + "/pricing");
    await expect(page).toHaveURL(prefix + "/contact?topic=partnership#contact-form");
    await expect(page.locator("#contact-form form")).toBeVisible();
    await expect(page.getByRole("main").locator("a[href='/app/billing']")).toHaveCount(0);
  });
}
