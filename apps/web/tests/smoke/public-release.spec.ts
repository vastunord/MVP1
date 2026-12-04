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

test("the gallery opens fitted, pans when zoomed, and resets on reopen", async ({ page }) => {
  await page.goto("/en/gallery");
  const tile=page.locator(".vn-tile-open").first();
  await tile.click();
  const viewer=page.getByRole("dialog");
  const stage=viewer.getByRole("region",{name:"Image preview"});
  const image=stage.getByRole("img");
  await expect.poll(() => image.evaluate((photo:HTMLImageElement) => photo.naturalWidth)).toBeGreaterThan(0);
  await expect.poll(() => image.evaluate((photo:HTMLImageElement) => {
    const {width,height}=photo.getBoundingClientRect();
    return Math.abs(width/height - photo.naturalWidth/photo.naturalHeight);
  })).toBeLessThan(.02);
  await expect(viewer.getByRole("button",{name:"Close preview"})).toBeInViewport();
  await expect(image).toBeInViewport({ratio:.99});
  await expect.poll(() => viewer.evaluate(modal => modal.scrollHeight - modal.clientHeight)).toBeLessThanOrEqual(1);
  await expect.poll(() => stage.evaluate(frame => frame.scrollHeight - frame.clientHeight)).toBeLessThanOrEqual(1);
  await viewer.getByRole("button",{name:"Zoom in"}).click();
  await viewer.getByRole("button",{name:"Zoom in"}).click();
  await expect(viewer.getByRole("status",{name:"Zoom level"})).toHaveText("200%");
  await expect.poll(() => stage.evaluate(frame =>
    Math.max(frame.scrollHeight - frame.clientHeight, frame.scrollWidth - frame.clientWidth)
  )).toBeGreaterThan(1);
  await viewer.getByRole("button",{name:"Zoom out"}).click();
  await expect(viewer.getByRole("status",{name:"Zoom level"})).toHaveText("150%");
  await viewer.getByRole("button",{name:"Fit image"}).click();
  await expect(image).toBeInViewport({ratio:.99});
  await viewer.getByRole("button",{name:"Zoom in"}).click();
  await page.keyboard.press("Escape");
  await expect(viewer).toHaveCount(0);
  await expect(tile).toBeFocused();
  await tile.click();
  await expect(viewer.getByRole("status",{name:"Zoom level"})).toHaveText("100%");
});

test("Knowledge guides and visual studies show the entire photograph", async ({ page }) => {
  await page.goto("/en/resources");
  const first=page.locator(".knowledge-results .mp-read").first();
  await expect(first).toHaveCSS("grid-row-start","auto");
  await expect(first.getByRole("link")).toHaveCSS("display","grid");
  await expect.poll(() => first.evaluate(card => card.getBoundingClientRect().height)).toBeLessThan(225);
  for (const [prefix, path, label] of [
    ["/en","visualize-a-renovation-before-you-build","View full image"],
    ["","window-glow-over-still-water","Vis hele bildet"],
  ]) {
    await page.goto(prefix + "/resources/" + path);
    const trigger=page.getByRole("button",{name:label});
    await expect(trigger.getByRole("img",{includeHidden:true})).toHaveCSS("object-fit","contain");
    await trigger.click();
    const modal=page.getByRole("dialog");
    const image=modal.getByRole("img");
    await expect.poll(() => image.evaluate((photo:HTMLImageElement) => photo.naturalWidth)).toBeGreaterThan(0);
    await expect(image).toHaveCSS("object-fit","contain");
    await expect(image).toBeInViewport({ratio:.99});
    await expect.poll(() => modal.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    await assertFits(page);
  }
});
