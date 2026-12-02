import { expect, test } from "@playwright/test";

for (const [width, en] of [[390,false],[768,true],[1440,true]] as const) {
  test(`paper FAQ and contact sheet stay usable at ${width}px`,async ({page})=>{
    const prefix = en ? "/en" : "";
    await page.setViewportSize({width,height:900});
    await page.emulateMedia({reducedMotion:"reduce",colorScheme:en?"light":"dark"});
    await page.addInitScript(()=>{
      localStorage.setItem("vn-cookie-choices",JSON.stringify({version:1,decidedAt:new Date().toISOString(),statistics:false,marketing:false}));
      localStorage.setItem("vn-newsletter-display",JSON.stringify({version:1,state:"minimized"}));
    });
    await page.goto(prefix+"/faq");
    const faq = page.locator(".story-faq");
    await expect(faq.locator(".faq-tile")).toHaveCount(7);
    await expect(faq.locator(".faq-loose-prints img")).toHaveCount(6);
    const tile = faq.locator(".faq-tile").first();
    await tile.focus();
    await page.keyboard.press("Enter");
    const reader = faq.getByRole("dialog");
    await expect(reader).toBeVisible();
    const bounds = (await reader.boundingBox())!;
    expect(Math.abs(bounds.x+bounds.width/2-width/2)).toBeLessThan(2);
    expect(Math.abs(bounds.y+bounds.height/2-450)).toBeLessThan(2);
    await page.keyboard.press("Escape");
    await expect(tile).toBeFocused();

    await page.goto(prefix+"/contact?topic=partnership#contact-form");
    const form = page.locator(".contact-writing form");
    await expect(form.locator("textarea")).toHaveValue(en?"I would like to partner on ":"Jeg ønsker å samarbeide om ");
    const paths = page.locator("#contact-paths");
    await expect(paths.getByRole("link")).toHaveCount(5);
    await expect(page.locator("#contact-form button[type=submit]")).toBeInViewport({ratio:1});
    const writing = (await page.locator(".contact-writing").boundingBox())!;
    const desk = (await page.locator(".contact-desk").boundingBox())!;
    if (width > 760) expect(writing.x+writing.width).toBeLessThan(desk.x);
    else expect(writing.y+writing.height).toBeLessThan(desk.y);
    await form.locator("textarea").fill("Please keep this personal room brief.");
    await paths.getByRole("link",{name:en?/Watermark/:/Vannmerke/}).click();
    await expect(page.locator("#contact-form .mp-kicker")).toHaveText(en?"Watermark":"Vannmerke");
    await expect(form.locator("textarea")).toHaveValue("Please keep this personal room brief.");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
}
