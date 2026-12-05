import { expect, test } from "@playwright/test";

test("public knowledge search survives an article and return", async ({ page }) => {
  await page.goto("/en/resources");
  const search = page.getByRole("searchbox", { name: "Search resources" });
  await search.fill("virtual staging");
  await expect(page).toHaveURL(/q=virtual\+staging/);
  const card = page.locator("article.mp-read").first();
  await expect(card).toContainText("Guide");
  await card.getByRole("link").click();
  await expect(page.getByRole("heading", { name: "Next step" })).toBeVisible();
  await page.getByRole("link", { name: "All guides" }).click();
  await expect(search).toHaveValue("virtual staging");
  await page.reload();
  await expect(search).toHaveValue("virtual staging");
});

test("the legacy Studio knowledge link opens the public collection and preserves the selected topic", async ({ page, baseURL }) => {
  await page.context().addCookies([{name:"vn-locale",value:"en",url:baseURL!}]);
  await page.goto("/app/knowledge");
  await expect(page).toHaveURL(/\/en\/resources$/);
  const topics = page.getByRole("navigation", { name: "Filter by topic" });
  const material = topics.getByRole("button", { name: "Materials", exact:true });
  await material.click();
  await expect(material).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/topic=5/);
  const results = page.locator(".knowledge-results[aria-busy=false]");
  await results.locator("article.mp-read").first().getByRole("link").click();
  await page.getByRole("link", { name: "All guides" }).click();
  await expect(page).toHaveURL(/\/en\/resources\?topic=5/);
  await expect(material).toHaveAttribute("aria-pressed", "true");
});
