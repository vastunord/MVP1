import { expect, test } from "@playwright/test";

for (const [lang, theme, width] of [
  ["en", "light", 1280],
  ["nb", "dark", 375],
  ["en", "dark", 375],
  ["nb", "light", 1280],
] as const) {
  test(`private account surfaces · ${lang} ${theme} ${width}`, async ({
    page,
  }) => {
    const en = lang === "en";
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    await page.addInitScript((theme) => {
      document.documentElement.dataset.theme = theme;
    }, theme);
    let mutations = 0;
    await page.route("**/api/account", async (r) => {
      expect(r.request().method()).toBe("PATCH");
      expect(r.request().postDataJSON().name).toBe("Anna Nord");
      mutations++;
      await r.fulfill({ json: { ok: true } });
    });
    await page.route("**/api/billing", (r) => {
      expect(r.request().method()).toBe("GET");
      return r.fulfill({
        json: {
          providers: [],
          plan: null,
          agreements: [],
          charges: [],
          usage: [],
        },
      });
    });
    await page.route("**/api/account/usage?**", (r) =>
      r.fulfill({
        json: {
          allowance: {
            paid: { allocated: 3, available: 2, used: 1, held: 0 },
            test: null,
          },
          points: [{ day: "2026-11-29", used: 1, held: 0 }],
          rows: [],
          more: false,
        },
      }),
    );
    async function visit(mode: string) {
      await page.goto(
        "/personal?" + new URLSearchParams({ lang, theme, mode }),
      );
    }
    await visit("dashboard");
    await expect(
      page.getByRole("heading", { name: "Anna Nord" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: en ? "Current renders" : "Bildejobber",
      }),
    ).toBeVisible();
    await visit("profile");
    await page
      .getByRole("button", { name: en ? "Edit profile" : "Rediger profil" })
      .click();
    await expect(
      page.getByRole("textbox", { name: en ? "Name" : "Navn", exact: true }),
    ).toHaveValue("Anna Nord");
    await expect(
      page.getByRole("textbox", { name: en ? "About me" : "Om meg" }),
    ).toHaveValue("A reading room");
    await page
      .getByRole("button", { name: en ? "Save" : "Lagre", exact: true })
      .click();
    await expect.poll(() => mutations).toBe(1);
    await visit("billing");
    const trigger = page.getByRole("button", {
      name: en ? "View plans" : "Vis abonnement",
    });
    await trigger.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    await expect(page.locator("meter")).toHaveCount(1);
    await expect(
      page.getByRole("cell", { name: "1", exact: true }),
    ).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      )
      .toBe(true);
    expect(mutations).toBe(1);
  });
}
