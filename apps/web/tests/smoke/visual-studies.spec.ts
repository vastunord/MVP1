import { expect, test } from "@playwright/test";

const slug = "window-glow-over-still-water";

test("mobile reader scans the bilingual study and illustrative palette", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/resources");
  await page.getByRole("button", { name: "Reject optional" }).click();
  const main = page.locator("main");
  await main
    .getByLabel("Search resources")
    .fill("Window glow over still water");
  // The new field guides can reference the same study. Open its own card.
  const study = main.locator(".mp-read").filter({has:page.getByRole("heading",{name:"Window glow over still water",exact:true})});
  await expect(study).toHaveCount(1);
  await study.locator(":scope > a").click();
  await expect(page).toHaveURL(new RegExp("/en/resources/" + slug + "\\?q="));
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(
    "Window glow over still water",
  );
  await expect(
    main.getByRole("img", {
      name: "The lit rooms read first, then the posts in the water.",
    }),
  ).toBeVisible();
  await expect(main.locator(".study-palette li")).toHaveCount(3);
  await expect(main.getByText("This image is an illustration, not a measurement of light or colour in a real room.")).toBeVisible();
  await expect(main.locator(".study-related a")).toHaveCount(2);
  const studio = main.getByRole("link", { name: "Try Studio for free" });
  await expect(studio).toHaveAttribute("href", new RegExp("^/app/tools/[a-z-]+\\?sample=study-" + slug + "$"));
  await studio.click();
  await expect(page.locator(".sample-caption")).toContainText("Window glow over still water");
  await page.goBack();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.goto("/resources/" + slug);
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(
    "Vindusglød over stille vann",
  );
});

test("Studio Knowledge links directly to the same article", async ({
  page,
}) => {
  await page.goto("/app/knowledge");
  const main = page.locator("main");
  const search = main.getByRole("searchbox");
  const english = (await page.locator("html").getAttribute("lang")) === "en";
  await search.fill(
    english ? "Window glow over still water" : "Vindusglød over stille vann",
  );
  const result = main.locator(".xp-study-card");
  await expect(result).toHaveCount(1);
  await result.click();
  await expect(page).toHaveURL(new RegExp("/resources/" + slug + "\\?.*from=studio"));
});
