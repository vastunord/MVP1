import { expect, test } from "@playwright/test";

test("enabled invitation delays, validates and retries without losing the request", async ({ page }) => {
  await page.clock.install();
  let requests = 0;
  let release: (() => void) | undefined;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/newsletter", async (route) => {
    requests++;
    if (requests === 1) return route.fulfill({ status: 503, json: { status: "unavailable" } });
    await pending;
    return route.fulfill({ status: 202, json: { status: "check-email" } });
  });
  await page.goto("/en");
  await page.bringToFront();
  await page.getByRole("button", { name: "Reject optional" }).click();
  await page.clock.fastForward(26_000);
  const dialog = page.getByRole("dialog", { name: "Vastu Nord newsletter" });
  await expect(dialog).toHaveCount(0);
  await page.clock.fastForward(1_500);
  await expect(dialog).toBeVisible();
  const email = dialog.getByLabel("Email address");
  const consent = dialog.getByRole("checkbox");
  const submit = dialog.getByRole("button", { name: "Sign up" });
  await email.fill("bad-email");
  await submit.click();
  expect(requests).toBe(0);
  await email.fill("synthetic@example.invalid");
  await submit.click();
  expect(requests).toBe(0);
  await consent.check();
  await submit.click();
  await expect(dialog.getByRole("alert")).toContainText("could not complete");
  await expect(email).toHaveValue("synthetic@example.invalid");
  await expect(consent).toBeChecked();
  await dialog.getByRole("button", { name: "Try again" }).click();
  await submit.click();
  await expect(dialog.getByRole("button", { name: "Sending…" })).toBeDisabled();
  expect(requests).toBe(2);
  release?.();
  await expect(dialog.getByRole("status")).toContainText("confirmation email");
  expect(requests).toBe(2);
  await dialog.getByRole("button", { name: "Close", exact: true }).last().click();
  await expect(dialog).toHaveCount(0);
  const dock = page.getByRole("button", { name: "Newsletter", exact: true });
  await expect(dock).toBeVisible();
  await page.reload();
  await expect(dialog).toHaveCount(0);
  await expect(dock).toBeVisible();
  await dock.click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dock).toBeFocused();
});
for (const width of [390, 768, 1363]) {
  test(`newsletter, cookies and Prana remain separate at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript(() => {
      localStorage.setItem("vn-cookie-choices", JSON.stringify({ version: 1, decidedAt: new Date().toISOString(), statistics: false, marketing: false }));
      localStorage.setItem("vn-newsletter-display", JSON.stringify({ version: 1, state: "minimized" }));
    });
    await page.goto("/en");
    const dock = page.getByRole("button", { name: "Newsletter", exact: true });
    await dock.click();
    await expect(page.getByRole("dialog", { name: "Vastu Nord newsletter" })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.locator(".vn-prana-dock").and(page.getByRole("button", { name: "Ask Prana", exact:true })).click();
    await expect(page.getByRole("dialog", { name: /^(Ask|Spør) Prana$/ })).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Vastu Nord newsletter" })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Change cookie preferences" }).click();
    await expect(page.getByRole("dialog", { name: "Cookie settings" })).toBeVisible();
    await expect(page.getByRole("dialog", { name: /^(Ask|Spør) Prana$/ })).toHaveCount(0);
  });
}

test("confirmed subscription suppresses the enabled offer", async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    localStorage.setItem("vn-cookie-choices", JSON.stringify({ version: 1, decidedAt: new Date().toISOString(), statistics: false, marketing: false }));
    localStorage.setItem("vn-newsletter-display", JSON.stringify({ version: 1, state: "confirmed" }));
  });
  await page.goto("/en");
  await page.bringToFront();
  await page.clock.fastForward(60_000);
  await expect(page.getByRole("dialog", { name: "Vastu Nord newsletter" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Newsletter", exact: true })).toHaveCount(0);
});

test("Norwegian dark theme has a usable invitation and dismissal", async ({ page, context }) => {
  await context.addCookies([{ name: "vn-theme", value: "dark", url: "http://127.0.0.1:3111" }]);
  await page.addInitScript(() => {
    localStorage.setItem("vn-cookie-choices", JSON.stringify({ version: 1, decidedAt: new Date().toISOString(), statistics: false, marketing: false }));
    localStorage.setItem("vn-newsletter-display", JSON.stringify({ version: 1, state: "minimized" }));
  });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Nyhetsbrev", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Nyhetsbrev fra Vastu Nord" });
  await expect(dialog.getByRole("button", { name: "Meld meg på" })).toBeVisible();
  await dialog.getByRole("button", { name: "Ikke nå" }).click();
  await expect(page.getByRole("button", { name: "Nyhetsbrev", exact: true })).toBeFocused();
});

test("Prana pauses the newsletter timer and the offer resumes after closing", async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    localStorage.setItem("vn-cookie-choices", JSON.stringify({ version: 1, decidedAt: new Date().toISOString(), statistics: false, marketing: false }));
  });
  await page.goto("/en");
  await page.bringToFront();
  const launcher = page.locator(".vn-prana-dock").and(page.getByRole("button", { name: "Ask Prana", exact:true }));
  await expect(launcher).toBeVisible();
  await page.clock.runFor(100);
  await page.clock.fastForward(10_000);
  await launcher.click();
  await expect(page.getByRole("dialog", { name: /^(Ask|Spør) Prana$/ })).toBeVisible();
  await page.clock.fastForward(40_000);
  const offer = page.getByRole("dialog", { name: "Vastu Nord newsletter" });
  await expect(offer).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: /^(Ask|Spør) Prana$/ })).toHaveCount(0);
  // Run the next animation frame so the close handler restores focus before
  // advancing the offer timer; real users also get that frame before 27s elapse.
  await page.clock.runFor(100);
  await expect(launcher).toBeFocused();
  await page.clock.fastForward(18_000);
  await expect(offer).toBeVisible();
});

test("enabled newsletter does not interrupt sign-in or Studio", async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    localStorage.setItem("vn-cookie-choices", JSON.stringify({ version: 1, decidedAt: new Date().toISOString(), statistics: false, marketing: false }));
  });
  for (const route of ["/en/login", "/app/tools/room-reimagination"]) {
    await page.goto(route);
    await page.bringToFront();
    await page.clock.runFor(100);
    await page.clock.fastForward(60_000);
    await expect(page.getByRole("dialog", { name: /Vastu Nord newsletter|Nyhetsbrev fra Vastu Nord/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Newsletter|Nyhetsbrev/, exact: true })).toHaveCount(0);
  }
});

test("cookie choices take precedence over an enabled newsletter invitation", async ({ page }) => {
  await page.clock.install();
  await page.goto("/en");
  await page.bringToFront();
  const offer = page.getByRole("dialog", { name: "Vastu Nord newsletter" });
  const notice = page.getByRole("complementary", { name: "Your cookie choices" });
  await expect(notice).toBeVisible();
  await page.clock.fastForward(60_000);
  await expect(offer).toHaveCount(0);
  await notice.getByRole("button", { name: "Customize" }).click();
  const settings = page.getByRole("dialog", { name: "Cookie settings" });
  await expect(settings).toBeVisible();
  await page.clock.fastForward(60_000);
  await expect(offer).toHaveCount(0);
  await settings.getByRole("button", { name: "Save choices" }).click();
  await expect(settings).toHaveCount(0);
  await page.clock.runFor(100);
  await page.clock.fastForward(28_000);
  await expect(offer).toBeVisible();
});

test("active resource search is not interrupted by an enabled offer", async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    localStorage.setItem("vn-cookie-choices", JSON.stringify({ version: 1, decidedAt: new Date().toISOString(), statistics: false, marketing: false }));
  });
  await page.goto("/en/resources");
  await page.bringToFront();
  const search = page.getByRole("searchbox", { name: "Search resources" });
  await search.fill("daylight");
  await expect(search).toBeFocused();
  await page.clock.fastForward(60_000);
  await expect(page.getByRole("dialog", { name: "Vastu Nord newsletter" })).toHaveCount(0);
  await expect(search).toHaveValue("daylight");
  await expect(search).toBeFocused();
});
