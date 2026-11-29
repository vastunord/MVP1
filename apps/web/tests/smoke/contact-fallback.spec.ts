import { expect, test } from "@playwright/test";

for (const example of [
  { route: "/en/contact", topics: ["Product support", "Sales", "Partnerships", "Feedback"], closed: "Email a short description of your question or browse the guides." },
  { route: "/contact", topics: ["Produkthjelp", "Salg", "Samarbeid", "Tilbakemelding"], closed: "Send en e-post med en kort beskrivelse, eller les guidene." },
]) {
  test(`contact fallback preserves the chosen topic on ${example.route}`, async ({ page }) => {
    const apiRequests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/contact")) apiRequests.push(request.url());
    });
    await page.goto(example.route);
    const main = page.locator("main");
    await expect(main.getByText(example.closed, { exact: true })).toBeVisible();
    await expect(main.locator("form, fieldset")).toHaveCount(0);
    for (const topic of example.topics) {
      await main.getByRole("link", { name: new RegExp(`^${topic}`) }).click();
      const fallback = main.locator('#contact-form a[href^="mailto:contact@vastu.no"]');
      await expect(fallback).toHaveAttribute("href", `mailto:contact@vastu.no?subject=${encodeURIComponent(topic)}`);
    }
    expect(apiRequests).toEqual([]);
  });
}
