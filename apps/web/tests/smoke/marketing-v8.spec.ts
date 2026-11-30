import {expect, test} from "@playwright/test";

for (const [prefix, locale, width] of [["/en", "en", 1440], ["", "nb-NO", 390]] as const) {
  test(`V8 editorial card ownership, FAQ and availability · ${locale}`, async ({page}) => {
    await page.setViewportSize({width, height:900});
    const assets = new Set<string>();
    for (const [path, expected] of [
      ["/", {process:3}], ["/features", {explore:6,steps:4}], ["/about",{audiences:3}],
    ] as const) {
      await page.goto(prefix + path);
      const cards = page.locator(path === "/" ? ".home-process ol" : ".v8-story-cards");
      await expect(cards).toHaveCount(Object.keys(expected).length);
      if (path === "/") {
        await expect(page.locator("main .v8-faq details")).toHaveCount(26);
        await expect(page.locator(".v8-questions")).toHaveCount(0);
      }
      for(const [group, count] of Object.entries(expected)) {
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
    expect(assets.size).toBe(16);
    await page.goto(prefix + "/faq");
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", {level:1})).toHaveText(locale === "en" ? "Frequently asked questions" : "Vanlige spørsmål");
    await expect(main.locator("details")).toHaveCount(26);
    await expect(main.getByRole("heading", {level:2})).toHaveCount(5);
    const search = main.getByRole("searchbox");
    await search.fill("Prajñā");
    await expect(main.locator("details")).toHaveCount(1);
    await main.locator("summary").focus();
    await page.keyboard.press("Enter");
    await expect(main.locator("details")).toHaveAttribute("open","");
    await expect(main.locator("details a")).toHaveAttribute("href",prefix + "/features");
    await search.fill(locale === "en" ? "renovation contractor" : "håndverker");
    await expect(main.locator("#price")).toBeVisible();
    await search.fill("unmatchable_query");
    await expect(main.locator("details")).toHaveCount(0);
    await main.getByRole("button").click();
    await expect(main.locator("details")).toHaveCount(26);
    await page.goto(prefix + "/pricing");
    await expect(page).toHaveURL(prefix + "/contact?topic=partnership#contact-form");
    await expect(page.locator("#contact-form form")).toBeVisible();
    await expect(page.getByRole("main").locator("a[href='/app/billing']")).toHaveCount(0);
  });
}
