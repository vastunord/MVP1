import { expect, test } from "@playwright/test";

test("security shows the actual sign-in method and preserves private account actions", async ({
  page,
}) => {
  await page.goto("/personal?mode=security-google&lang=en&theme=light");
  await expect(
    page.getByRole("heading", { name: "Account settings" }),
  ).toBeVisible();
  await expect(
    page.getByRole("definition").filter({ hasText: "anna@example.invalid" }),
  ).toBeVisible();
  await expect(
    page.getByText("Google is connected.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Password sign-in is not enabled for this account.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.getByText("Change password", { exact: true })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("link", { name: "Download my account data" }),
  ).toHaveAttribute("href", "/api/account/export");
  await expect(
    page.getByRole("button", { name: "Sign out on all devices" }),
  ).toBeVisible();
  await page.goto("/personal?mode=security&lang=en&theme=light");
  await page
    .locator("summary")
    .filter({ hasText: /^Change password$/ })
    .click();
  await expect(
    page.getByLabel("Current password", { exact: true }),
  ).toBeVisible();
});

test("signup offers resend for the submitted address and honors the server retry time", async ({page}) => {
  await page.route("**/api/auth/sign-up/email", route => route.fulfill({json:{user:{id:"fixture"}}}));
  let calls = 0;
  await page.route("**/api/auth/send-verification-email", route => {
    calls++; expect(route.request().postDataJSON().email).toBe("test@example.invalid");
    return route.fulfill({ status:429,headers:{"retry-after":"5"},json:{code:"RATE_LIMIT_EXCEEDED",message:"Wait"} });
  });
  await page.goto("/login?mode=signup");
  await page.getByLabel("Your name").fill("Studio Tester");
  await page.getByLabel("Email",{exact:true}).fill("test@example.invalid");
  await page.getByLabel("Password",{exact:true}).fill("fixture-password");
  await page.getByRole("button",{name:"Show password"}).click();
  await expect(page.getByLabel("Password",{exact:true})).toHaveAttribute("type","text");
  await page.getByRole("button",{name:"Create account",exact:true}).click();
  const resend = page.getByRole("button",{name:"Resend verification email"});
  await resend.click();
  await expect(resend).toBeDisabled();
  expect(calls).toBe(1);
  await page.getByRole("button",{name:"Use another address"}).click();
  await expect(page.getByLabel("Email",{exact:true})).toBeVisible();
});
