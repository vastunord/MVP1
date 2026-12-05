import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import sharp from "sharp";

const collection = "fixture-image-grant";
const token = "s_" + "a".repeat(43);
const renderId = "fixture-render-2";
const fixture = {
  index: 1, renderId, width: 1800, height: 820, createdAt: "2026-12-03T08:00:00Z",
  expiresAt: "2027-01-02T08:00:00Z",
  brief: 'A daylight study. Keep the oak window seat intact. <img src="fixture-injection">',
  refined: "Keep the original geometry and soften the daylight.",
  model: "Prajñā Lite", ratio: "16:9", hasInput: true, canRework: true,
};
const second = { index: 2, renderId: "fixture-render-3", width: 480, height: 640, canRework: true };
const pixel = (width: number, height: number, background = "#778169") =>
  sharp({ create: { width, height, background, channels: 3 } }).webp().toBuffer();

for (const viewport of [{ width: 320, height: 568 }, { width: 1440, height: 900 }]) {
  test("private result opens inline and downloads the selected native file at " + viewport.width, async ({ page, context }, testInfo) => {
    await page.setViewportSize(viewport);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const [preview, portrait, input, native] = await Promise.all([
      pixel(510, 232), pixel(300, 400), pixel(560, 720, "#5b534e"), pixel(fixture.width, fixture.height),
    ]);
    const exchanges: string[] = [];
    const nativeDownloads: string[] = [];
    await page.route("**/api/studio/session-results**", async route => {
      const request = route.request();
      if (request.method() === "POST") {
        const body = request.postDataJSON();
        exchanges.push(body.action);
        if (body.action === "exchange") expect(body.token).toBe(token);
        else expect(body.action).toBe("list");
        await route.fulfill({ json: { items: [fixture, second], collection } });
        return;
      }
      const params = new URL(request.url()).searchParams;
      expect(params.get("collection")).toBe(collection);
      const index = params.get("index");
      const action = params.get("action");
      const wantsDownload = action === "download";
      if (wantsDownload) nativeDownloads.push(index!);
      await route.fulfill({
        body: wantsDownload ? native : action === "input" ? input : index === "1" ? preview : portrait,
        contentType: "image/webp",
        headers: wantsDownload ? { "Content-Disposition": 'attachment; filename="VastuNord-Studio.webp"' } : undefined,
      });
    });
    const response = await page.goto("/en/guest-result?image=1#" + token);
    expect(response?.headers()["cache-control"]).toContain("no-store");
    expect(response?.headers()["referrer-policy"]).toBe("no-referrer");
    await expect(page).toHaveURL(/\/en\/guest-result\?image=1$/);
    await expect(page.getByRole("img", { name: "Watermarked VastuNord render" })).toHaveJSProperty("naturalWidth", 510);
    const download = page.getByRole("link", { name: "Download image", exact: true });
    const box = await download.boundingBox();
    expect(box && box.y + box.height).toBeLessThanOrEqual(viewport.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
    await expect(page.getByRole("button", { name: "Newsletter" })).toBeVisible();
    await expect(page.locator(".vn-cookie-dock")).toBeVisible();
    expect(nativeDownloads).toEqual([]);

    await page.screenshot({ path: testInfo.outputPath("inline-result-" + viewport.width + ".png"), fullPage: true, animations: "disabled" });
    await expect(page.getByText(fixture.brief)).toBeVisible();
    await expect(page.locator('img[src="fixture-injection"]')).toHaveCount(0);
    await expect(page.getByText("Prajñā Lite")).toBeVisible();
    await page.getByRole("button", { name: "Copy brief" }).click();
    await expect(page.getByText("Copied.", { exact: true })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(fixture.brief);

    const compare = page.getByRole("button", { name: "Compare", exact: true });
    await compare.focus();
    await compare.press("Enter");
    await expect(compare).toHaveAttribute("aria-pressed", "true");
    const inputImage = page.getByRole("img", { name: "Original design input" });
    await expect(inputImage).toHaveJSProperty("naturalHeight", 720);
    await expect(inputImage).toHaveCSS("object-fit", "contain");
    const outputImage = page.getByRole("img", { name: "Watermarked VastuNord render" });
    await expect(outputImage).toHaveCSS("filter", "none");
    await expect(page.getByRole("link", { name: "Rework in Studio" })).toHaveAttribute("href", "/en?rework=" + renderId + "#home-composer");

    const requested = page.waitForEvent("download");
    await download.click();
    const file = await requested;
    expect(file.suggestedFilename()).toBe("VastuNord-Studio.webp");
    const bytes = await readFile((await file.path())!);
    const meta = await sharp(bytes).metadata();
    expect([meta.width, meta.height]).toEqual([1800, 820]);
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(createHash("sha256").update(native).digest("hex"));
    expect(nativeDownloads).toEqual(["1"]);

    const chooseSecond = page.getByRole("button", { name: "Image 3", exact: true });
    await chooseSecond.focus();
    await chooseSecond.press("Space");
    await expect(chooseSecond).toBeFocused();
    await expect(page).toHaveURL(/\?image=2$/);
    await expect(page.getByRole("img", { name: "Watermarked VastuNord render" })).toHaveJSProperty("naturalHeight", 400);
    await expect(page.getByRole("button", { name: "Compare", exact: true })).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("img", { name: "Watermarked VastuNord render" })).toHaveJSProperty("naturalHeight", 400);
    expect(exchanges).toEqual(["exchange", "list"]);
  });
}

test("image-only links keep only marked display rights and an unavailable grant discloses no image", async ({ page }) => {
  let accepted = true;
  const preview = await pixel(400, 600);
  await page.route("**/api/studio/session-results**", async route => {
    if (route.request().method() !== "POST") {
      expect(new URL(route.request().url()).searchParams.get("action")).toBe("preview");
      await route.fulfill({ contentType: "image/webp", body: preview });
    } else if (accepted) {
      await route.fulfill({ json: { collection, items: [{ index: 0, width: 400, height: 600 }] } });
    } else {
      await route.fulfill({ status: 404, json: { error: "Unavailable" } });
    }
  });
  await page.goto("/guest-result#" + token);
  await expect(page.getByRole("heading", { name: "Dine private bilder" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Vannmerket VastuNord-bilde" })).toHaveJSProperty("naturalWidth", 400);
  await expect(page.getByRole("link", { name: "Last ned bilde", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sammenlign", exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Bearbeid i Studio" })).toHaveCount(0);
  accepted = false;
  await page.reload();
  await expect(page.getByText("Det private resultatet kunne ikke åpnes.", { exact: false })).toBeVisible();
  await expect(page.getByRole("img", { name: "Vannmerket VastuNord-bilde" })).toHaveCount(0);
});

test("the private catalogue opens, turns pages and downloads HTML on a phone", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  const picture=await pixel(500,350);
  const portable="<html lang=en><title>VastuNord</title><p>Private catalogue</p></html>";
  const actions:string[]=[];
  await page.route("**/api/studio/session-results**",async route=>{
    const request=route.request();
    if(request.method()==="POST"){
      const body=request.postDataJSON();
      expect(body).toEqual({action:"exchange",token});
      await route.fulfill({json:{items:[fixture,second],collection}});
      return;
    }
    const url=new URL(request.url());
    expect(url.searchParams.get("collection")).toBe(collection);
    const action=url.searchParams.get("action")!;
    actions.push(action);
    await route.fulfill(action==="book"
      ? {contentType:"text/html",body:portable}
      : {contentType:"image/webp",body:picture});
  });
  await page.goto("/en/guest-result?book=1#"+token);
  await expect(page).toHaveURL(/book=1$/);
  const book=page.getByRole("region",{name:"Your design catalogue"});
  await expect(book.getByRole("heading",{name:"Your design catalogue"})).toBeVisible();
  await book.getByRole("button",{name:"Open catalogue"}).click();
  await expect(book.getByRole("heading",{name:"Contents"})).toBeVisible();
  await book.getByRole("button",{name:"Design concept 3"}).click();
  await expect(book.getByRole("heading",{name:"Design concept 3"})).toBeVisible();
  await expect(book.getByRole("link",{name:"Rework in Studio"})).toBeVisible();
  await book.focus();
  await page.keyboard.press("ArrowRight");
  await expect(book.getByRole("heading",{name:"Bring the idea to life"})).toBeVisible();
  const download=page.waitForEvent("download");
  await book.getByRole("button",{name:"Download HTML catalogue",exact:true}).click();
  const file=await download;
  expect(file.suggestedFilename()).toBe("VastuNord-Catalogue.html");
  expect(await readFile((await file.path())!,"utf-8")).toBe(portable);
  expect(actions).toContain("book");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
});
