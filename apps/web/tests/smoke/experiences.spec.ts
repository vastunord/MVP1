import { expect, test } from "@playwright/test";

test("the room study changes room, light, season and material", async ({
  page,
}) => {
  await page.goto("/app/home-experience");
  const main = page.locator("#main");
  await main.getByRole("button", { name: "Neste rom" }).click();
  await expect(main.getByRole("heading", { name: "Kjøkken" })).toBeVisible();
  await main.getByRole("button", { name: "Soverom" }).click();
  await expect(main.getByRole("heading", { name: "Soverom" })).toBeVisible();
  await main.getByRole("button", { name: "Kveldslys" }).click();
  await main.getByRole("button", { name: "Vinter" }).click();
  await expect(main.locator("figure")).toHaveClass(/xp-evening/);
  await expect(main.locator("figure")).toHaveClass(/xp-season-2/);
  await main.getByRole("button", { name: "Mørk valnøtt" }).click();
  await main.getByRole("button", { name: "Se materialdetaljer" }).click();
  await expect(main.locator("#xp-material-note")).toContainText(
    "En dyp brunfarge",
  );
});

test("knowledge and Prana offer local reading and accessible empty states", async ({
  page,
}) => {
  await page.goto("/app/knowledge");
  const main = page.locator("#main");
  await main.getByLabel("Søk i guidene").fill("zzzz");
  await expect(
    main.getByRole("heading", { name: "Ingen treff" }),
  ).toBeVisible();
  await main.getByRole("button", { name: "Vis alle guider" }).click();
  await main
    .getByRole("group", { name: "Tema", exact: true })
    .getByRole("button", { name: "Materialer", exact: true }).click();
  await expect(main.locator("details")).toHaveCount(1);
  await main.locator("summary").click();
  await expect(main.getByText(/Legg prøver av tre/)).toBeVisible();
  await expect(main.getByRole("link", { name: /Prana/ })).toHaveCount(0);
  await page.locator(".vn-prana-dock").and(page.getByRole("button", { name: "Spør Prana", exact:true })).click();
  const panel = page.getByRole("dialog", { name: /^(Ask|Spør) Prana$/ });
  await expect(panel).toBeVisible();
  expect(await panel.evaluate((node) => node.matches(":modal"))).toBe(false);
  await panel.getByRole("tab", { name: "Quick Tips", exact:true }).click();
  await panel
    .getByRole("group", { name: "Velg tema", exact: true })
    .getByRole("button", { name: "Planløsning", exact: true }).click();
  await expect(
    panel.getByRole("heading", { name: "Plass til å bevege seg" }),
  ).toBeVisible();
  await panel.getByRole("tab", { name: "Film", exact: true }).click();
  await expect(panel.getByRole("link", { name: /@VastuNord/ })).toHaveAttribute("href", "https://www.youtube.com/@VastuNord");
  await main.getByLabel("Søk i guidene").focus();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(page.locator(".vn-prana-dock").and(page.getByRole("button", { name: "Spør Prana", exact:true }))).toBeFocused();
});

test("sample budget and wallet work without payments", async ({ page }) => {
  await page.goto("/app/budget");
  const main = page.locator("#main");
  const firstAmount = main.locator(".xp-category strong").first();
  const before = await firstAmount.textContent();
  await main.getByRole("button", { name: /Enkel oppfriskning/ }).click();
  await expect(firstAmount).not.toHaveText(before!);
  await page.goto("/app/billing");
  await main.getByRole("link", { name: "Se kredittoversikt" }).click();
  await expect(main.getByRole("heading", {name:"Bruksoversikt"})).toBeVisible();
  await expect(main.getByRole("status")).toHaveText(/Logg inn|utilgjengelige/);
  await expect(main.getByRole("button", {name:/Vipps|Stripe/})).toHaveCount(0);
});
