import { expect, test } from "@playwright/test";

for (const route of ["/", "/en", "/contact", "/en/contact", "/faq", "/en/faq", "/resources", "/en/resources", "/resources/virtual-staging-vs-traditional-staging", "/en/resources/virtual-staging-vs-traditional-staging", "/login", "/en/login", "/privacy", "/en/privacy", "/app/library"]) {
  test(`${route} has a single branded title and decorative action icons`, async ({ page }) => {
    await page.goto(route);
    const title = await page.title();
    expect(title).not.toEqual("");
    expect(title.match(/Vastu Nord/gi)).toHaveLength(1);
    if (route !== "/" && route !== "/en") expect(title).not.toBe("Vastu Nord");
    const icons = page.locator("a.mk-action svg");
    for (let i = 0; i < await icons.count(); i++) {
      await expect(icons.nth(i)).toHaveAttribute("aria-hidden", "true");
      const action = icons.nth(i).locator("xpath=..");
      await expect(action).toHaveAccessibleName(/\S/);
      expect(await action.getAttribute("aria-label")).not.toBe("");
    }
  });
}

for (const prefix of ["", "/en"]) {
  test(`${prefix}/pricing preserves the locale and opens a partnership inquiry`, async ({ page }) => {
    await page.goto(prefix + "/pricing");
    await expect(page).toHaveURL(prefix + "/contact?topic=partnership#contact-form");
    await expect(page.locator("#contact-form form")).toBeVisible();
  });
}
