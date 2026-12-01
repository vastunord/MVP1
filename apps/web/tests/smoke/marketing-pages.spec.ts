import { expect, test } from "@playwright/test";

test("homepage opens the embedded concept guidance in both languages", async ({page}) => {
  for (const [prefix, caveat] of [["", "AI kan endre detaljer"], ["/en", "AI can change details"]]) {
    await page.goto(prefix || "/");
    const homeUrl = page.url();
    const faq = page.locator(".story-faq");
    await faq.getByRole("searchbox").fill(prefix ? "exact proportions" : "proporsjonene");
    await faq.locator(".faq-tile").click();
    const entry = faq.getByRole("dialog");
    await expect(entry.getByRole("combobox")).toHaveValue("geometry");
    await expect(entry).toContainText(caveat);
    await entry.getByRole("button", { name: prefix ? "Close" : "Lukk" }).click();
    await expect(page).toHaveURL(homeUrl);
  }
});

test("footer terms and privacy stay in the selected language", async ({ page }) => {
  for (const [prefix, terms, privacy] of [["", "Bruksvilkår", "Personvern og informasjonskapsler"], ["/en", "Terms of use", "Privacy and cookies"]]) {
    await page.goto(prefix + "/");
    if (!prefix) {
      await page.getByRole("button", { name: "Avvis valgfrie", exact: true }).click();
    }
    await page.getByRole("contentinfo").getByRole("link", { name: terms }).click();
    await expect(page).toHaveURL(new RegExp(prefix + "/terms$"));
    await expect(page.getByRole("heading", { name: terms, level: 1 })).toBeVisible();
    await page.getByRole("main").getByRole("link", { name: privacy }).click();
    await expect(page).toHaveURL(new RegExp(prefix + "/privacy$"));
    await expect(page.getByRole("main")).toContainText("Azure OpenAI");
    await expect(page.getByRole("main")).toContainText(prefix ? "only after storage completes" : "først når lagringen er fullført");
  }
});

test("resource search, topic filters and direct articles work together", async ({
  page,
}) => {
  await page.goto("/en/resources");
  const main = page.locator("main");
  await main.getByLabel("Search resources").fill("Virtual staging or traditional staging?");
  await expect(main.locator(".mp-read")).toHaveCount(1);
  await main.locator(".mp-read > a").click();
  await expect(main.getByText(/Virtual staging illustrates/)).toBeVisible();
  await page.goBack();
  await main.getByLabel("Search resources").fill("zzzzz");
  await expect(main.getByText("No guides or visual studies match your search.")).toBeVisible();
  await main.getByRole("button", { name: "Show all resources" }).click();
  await main.getByRole("button", {name: "Practical guides"}).click();
  await expect(main.locator(".mp-read")).toHaveCount(12);
  await expect(main.getByRole("navigation", {name:"Article pages"})).toContainText("18");
  await expect(main.locator(".mp-read").first()).toContainText("Read guide");
  await main.getByRole("button", {name: "All resources"}).click();
  await main.getByRole("link", { name: "Materials", exact: true }).click();
  await expect(
    main.getByRole("group", { name: "Filter by topic", exact: true })
      .getByRole("button", { name: "Materials", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const results = main.locator(".mp-read");
  await expect(results).toHaveCount(12);
  const firstPageTitles = await results.locator("strong").allTextContents();
  const pages = main.getByRole("navigation", { name: "Article pages" });
  await pages.getByRole("button", { name: "Next" }).click();
  await expect(pages).toContainText("Page 2");
  await expect(results.locator("strong").first()).not.toHaveText(firstPageTitles[0]);
  await pages.getByRole("button", { name: "Previous" }).click();
  await expect(results.locator("strong").first()).toHaveText(firstPageTitles[0]);
  const allTopics = main.getByRole("group", { name: "Filter by topic" })
    .getByRole("button", { name: "All topics", exact: true });
  await allTopics.focus();
  await page.keyboard.press("Space");
  await expect(allTopics).toHaveAttribute("aria-pressed", "true");
});

test("living-room workflow, public gallery and contact destination", async ({page}) => {
  await page.goto("/en/features");
  const main = page.locator("main");
  await main.locator("#explore").getByRole("link", {name: /Reimagine a room/}).click();
  await expect(page).toHaveURL(/\/app\/tools\/room-reimagination$/);
  await page.goto("/en/pricing");
  await expect(page).toHaveURL("/en/contact?topic=partnership#contact-form");
  await expect(main.locator("#contact-form .mp-kicker")).toHaveText("Partnerships");
  await page.getByRole("contentinfo").getByRole("link", {name:"Try Studio for free", exact:true}).click();
  await expect(page).toHaveURL(/\/app\/?$/);
  await page.goto("/en/contact");
  await main.getByRole("link", {name:/Partnerships/}).click();
  await expect(main.locator("#contact-form .mp-kicker")).toHaveText("Partnerships");
  await expect(main.locator("a[href^='mailto:']")).toHaveCount(0);
});
test("article permalinks and living-room solution preserve locale", async ({
  page,
}) => {
  await page.goto("/en/resources/virtual-staging-vs-traditional-staging");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Virtual staging or traditional staging?",
  );
  await page.getByRole("link", { name: "All guides" }).click();
  await expect(page).toHaveURL(/\/en\/resources$/);
  await page.goto("/en/solutions/living-room-design");
  await expect(page).toHaveURL(/\/en\/features$/);
  const missing = await page.request.get("/resources/unpublished-article");
  expect(missing.status()).toBe(404);
});
