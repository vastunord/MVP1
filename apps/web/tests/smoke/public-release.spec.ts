import { expect, test, type Page } from "@playwright/test";

const publicPages = ["", "/gallery", "/resources", "/about", "/contact"] as const;
const privatePages = ["/guest-result", "/newsletter/confirm", "/newsletter/unsubscribe"] as const;

async function assertFits(page: Page) {
  await expect.poll(() => page.evaluate(() =>
    Math.max(document.body.scrollWidth, document.documentElement.scrollWidth) - innerWidth
  )).toBeLessThanOrEqual(2);
}

test.beforeEach(async ({ context, baseURL }) => {
  await context.route("**/*", route => route.request().url().startsWith(baseURL + "/") &&
    ["GET","HEAD"].includes(route.request().method()) ? route.continue() : route.abort());
  await context.addInitScript(() => {
    localStorage.setItem("vn-cookie-choices", JSON.stringify({ version:1, decidedAt:new Date().toISOString(), statistics:false, marketing:false }));
    localStorage.setItem("vn-newsletter-display", JSON.stringify({ version:1, state:"minimized" }));
  });
});

for (const [locale,prefix,theme] of [["en","/en","dark"],["nb-NO","","light"]] as const) {
  test(`public navigation, theme and private shells · ${locale}`, async ({ context, page, baseURL }) => {
    await context.addCookies([{ name:"vn-theme", value:theme, url:baseURL! }]);
    for (const path of [...publicPages,...privatePages]) {
      const response=await page.goto(prefix + path || "/");
      expect(response?.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("data-theme",theme);
      await expect(page.getByRole("main").getByRole("heading",{level:1})).toHaveCount(1);
      await assertFits(page);
      if(path==="/resources"){
        const href=await page.locator('main a[href*="/resources/"]').first().getAttribute("href");
        expect(href).toBeTruthy();
        expect((await page.goto(href!))?.status()).toBe(200);
        await assertFits(page);
      }
    }
    await page.goto(prefix || "/");
    for (const [link,hash] of [["FAQ","faq"],["Terms","terms"],["Privacy","privacy"]]) {
      const trigger=page.locator(`footer a[href$="#${hash}"]`).first();
      await expect(trigger,link).toBeVisible();
      await trigger.click();
      const dialog=page.locator("dialog[open]");
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
    }
  });
}

test("the composer saves requirements as part of a local brief", async ({ page }) => {
  await page.goto("/en");
  await page.locator("#home-brief").fill("Bring more light into the room.");
  await page.getByText("Project requirements",{exact:true}).click();
  await page.locator("#home-project-requirements").fill("Keep the hearth and use local oak.");
  await page.locator(".home-generate").click();
  const review=page.locator("#composer-review[open]");
  await expect(review).toContainText("Keep the hearth and use local oak.");
  await expect(review.locator('input[type="email"]')).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator("#home-project-requirements")).toHaveValue("Keep the hearth and use local oak.");
});

test("the private viewer header reflows at 200% text size and zoom", async ({ page }) => {
  await page.setViewportSize({width:640,height:960});
  await page.goto("/guest-result");
  await page.evaluate(() => document.documentElement.style.zoom="2");
  await assertFits(page);
});
