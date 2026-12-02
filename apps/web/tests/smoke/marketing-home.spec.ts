import { test, expect } from "@playwright/test";

test("home study controls and transformation directions lead into the Studio", async ({
  page,
}) => {
  await page.goto("/en");
  await expect(
    page.getByRole("heading", { name: /Where possibilities.*take shape/i }),
  ).toBeVisible();
  const hero = page.locator(".photo-hero");
  const slider = page.locator(".possibility-comparison").getByRole("slider", { name: "Compare original and concept" });
  await expect(
    hero.getByRole("button", { name: "Compare", exact: true }),
  ).toHaveCount(0);
  await slider.focus();
  await page.keyboard.press("End");
  await expect(slider).toHaveValue("100");
  await page.keyboard.press("Home");
  await expect(slider).toHaveValue("0");
  const possibility = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: /The hardest part/ }) });
  await expect(
    possibility.getByRole("link", { name: "Open Studio" }),
  ).toHaveCount(0);
  for (const label of [
    "Choose a direction",
    "Image studies",
    "How it works",
    "Who it’s for",
  ]) {
    await expect(
      page.getByRole("main").locator(".mk-label").filter({ hasText: label }),
    ).toHaveCount(0);
  }
  const illustrations = page.locator("#from-photo li img");
  await expect(illustrations).toHaveCount(3);
  for (const image of await illustrations.all()) {
    await expect(image).toHaveAttribute("alt", /.+/);
    await image.scrollIntoViewIfNeeded();
    await image.evaluate(node => (node as HTMLImageElement).decode());
  }
  const topics = page.locator(".faq-collage button");
  await expect(topics).toHaveCount(7);
  await topics.first().click();
  const dialog = page.locator(".faq-reader");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("combobox")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(topics.first()).toBeFocused();
  await expect(page.locator("#home-brief")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("legacy study links open the current Studio composer without creating private assets", async ({ page }) => {
  const writes: string[] = [];
  page.on("request", request => {
    if (request.method() === "POST" && /^\/api\/(projects|assets|studio|guest)\b/.test(new URL(request.url()).pathname))
      writes.push(request.url());
  });
  for (const path of ["room-reimagination?sample=hero-city-living", "lighting-reimagination?sample=unknown"]) {
    await page.goto("/app/tools/" + path);
    await expect(page).toHaveURL(/\/app$/);
    const studio = page.locator("main.free-studio");
    await expect(studio.getByRole("textbox")).toBeEditable();
    await expect(studio.locator(".free-studio-files li")).toHaveCount(0);
    await expect(studio.locator("footer button")).toBeDisabled();
  }
  expect(writes).toEqual([]);
});

test("sign-in keeps the fixed room-upload destination through account steps", async ({
  page,
}) => {
  await page.goto("/en/login?intent=room-upload");
  const main = page.getByRole("main");
  await main.getByRole("link", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/en\/signup\?intent=room-upload$/);
  await main.getByRole("link", { name: "Already have an account?" }).click();
  await expect(page).toHaveURL(/\/en\/login\?intent=room-upload$/);
  await main.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page).toHaveURL(/\/en\/forgot-password\?intent=room-upload$/);
  await page.goto("/en/login?intent=unrecognized");
  await expect(
    main.getByRole("link", { name: "Create account" }),
  ).toHaveAttribute("href", "/en/signup");
});

test("the Norwegian photo entry works on a narrow screen with private uploads closed", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const hero = page.locator(".photo-hero");
  await page.getByRole("button", {name:/Avvis/}).first().click();
  await hero.getByRole("textbox").fill("Mer dagslys");
  await expect(hero.getByRole("textbox")).toHaveValue("Mer dagslys");
  await hero.locator(".home-generate").click();
  await expect(page.getByRole("dialog", { name: "Din designidé" })).toContainText("Mer dagslys");
});
