import { test, expect } from "@playwright/test";

test("the homepage goes straight to the creation workspace and links to the FAQ", async ({ page }) => {
  await page.goto("/en");
  await page.getByRole("button", { name: /Reject/ }).first().click();
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: /See your future space.*before it exists/i })).toBeVisible();
  await expect(main.getByRole("button", { name: "Add images" })).toBeInViewport();
  await expect(main.getByRole("textbox")).toBeInViewport();
  await expect(main.getByRole("button", { name: "Explore", exact: true })).toBeInViewport();
  await expect(main.locator(".possibility-story, .home-process, .faq-tile, .hero-light-toggle")).toHaveCount(0);
  const header = page.getByRole("banner");
  await expect(header.locator('a[href="/app/settings"], a[href="/app/my-studio"]')).toHaveCount(0);
  const theme = header.getByRole("button", {name: "Toggle light and dark theme"});
  await theme.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", /light|dark/);
  await page.getByRole("contentinfo").getByRole("link", { name: /frequently asked questions/i }).click();
  await expect(page).toHaveURL(/\/en\/faq$/);
  await expect(page.locator(".faq-tile")).toHaveCount(7);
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
