import { test, expect } from "@playwright/test";

test("home study controls and transformation directions lead into the Studio", async ({
  page,
}) => {
  await page.goto("/en");
  await expect(
    page.getByRole("heading", { name: "See what’s possible." }),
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
    possibility.getByRole("link", { name: "Try Studio for free" }),
  ).toHaveAttribute("href", "/app");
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
  await page.locator("#from-photo .story-heading").getByRole("link", {name:"Try Studio for free"}).click();
  await expect(page).toHaveURL(/app\/tools\/room-reimagination$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("a selected public study remains the source when reopening or switching tools", async ({
  page,
}) => {
  const privateRequests: string[] = [];
  page.on("request", (request) => {
    const pathname = new URL(request.url()).pathname;
    if (/^\/api\/(projects|assets)(\/|$)/.test(pathname))
      privateRequests.push(pathname);
  });
  await page.goto("/en");
  const original = "/media/hero/city-living-before.webp";
  await page.goto("/app/tools/room-reimagination?sample=hero-city-living");
  const canvas = page.locator(".studio-canvas");
  const source = canvas.locator(".selected-stage img");
  await expect(source).toBeVisible();
  expect(decodeURIComponent((await source.getAttribute("src"))!)).toContain(
    original,
  );
  await expect(canvas.locator("figcaption")).toContainText(
    "Selected source photo",
  );
  await expect(page.locator("input[type=file]")).toHaveCount(0);
  await expect(page.locator(".primary-action button")).toBeDisabled();
  await page.reload();
  await expect(source).toBeVisible();
  await page.locator(".selected-study").getByText("Workflow", {exact: true}).click();
  await page.getByRole("link", { name: "Change the lighting" }).click();
  await expect(page).toHaveURL(
    /\/app\/tools\/lighting-reimagination\?sample=hero-[\w-]+$/,
  );
  await expect(source).toBeVisible();
  await page
    .getByRole("banner")
    .getByRole("button", { name: "NO – Norsk bokmål" })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "nb-NO");
  await expect(page).toHaveURL(
    /\/app\/tools\/lighting-reimagination\?sample=hero-[\w-]+$/,
  );
  await expect(canvas.locator(".selected-stage img")).toBeVisible();
  await page
    .getByRole("banner")
    .getByRole("button", { name: "EN – English" })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.goto("/app/tools/lighting-reimagination?sample=unknown");
  await expect(canvas.locator("figcaption")).toContainText("Studio reference");
  expect(privateRequests).toEqual([]);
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
  await expect(
    hero.getByRole("button", { name: "Neste arbeidsflyt" }),
  ).toBeVisible();
  await expect(
    hero.getByRole("link", { name: "Last opp ditt bilde" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: /Avvis/ }).first().click();
  const primary = hero.getByRole("link", { name: "Klikk her for å åpne Studio. Prøv det gratis." });
  await Promise.all([page.waitForURL(/\/app\/?$/), primary.click()]);
  await expect(page.locator(".tool-card")).toHaveCount(17);
});
