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
    const mutations: Record<string, unknown>[] = [];
    await page.route("**/api/account", async (route) => {
      expect(route.request().method()).toBe("PATCH");
      mutations.push(route.request().postDataJSON());
      await route.fulfill({ json: { ok: true } });
    });
    await page.route("**/api/billing", (route) => {
      expect(route.request().method()).toBe("GET");
      return route.fulfill({
        json: {
          providers: [],
          plan: null,
          agreements: [],
          charges: [],
          usage: [],
        },
      });
    });
    await page.route("**/api/account/usage?**", (route) =>
      route.fulfill({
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
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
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
    await expect(
      page.getByRole("heading", {
        name: en ? "Personal information" : "Personopplysninger",
      }),
    ).toBeVisible();
    await expect(
      page.getByText("anna@example.invalid", { exact: true }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("navigation", { name: en ? "My account" : "Min konto" })
        .getByRole("link", { name: en ? "My profile" : "Min profil" }),
    ).toHaveAttribute("aria-current", "page");
    await expect(
      page.getByRole("link", {
        name: en ? /Manage security/ : /Administrer sikkerhet/,
      }),
    ).toHaveAttribute("href", "/app/settings");
    await page
      .getByRole("button", {
        name: en ? "Edit profile" : "Rediger profil",
        exact: true,
      })
      .click();
    const name = page.getByRole("textbox", {
      name: en ? "Name" : "Navn",
      exact: true,
    });
    await expect(name).toHaveValue("Anna Nord");
    await expect(name).toBeFocused();
    await expect(
      page.getByRole("textbox", { name: en ? "About me" : "Om meg" }),
    ).toHaveValue("A reading room");
    await page
      .getByRole("button", {
        name: en ? "Save profile" : "Lagre profil",
        exact: true,
      })
      .click();
    await expect.poll(() => mutations.length).toBe(1);
    expect(mutations[0]).toEqual({
      name: "Anna Nord",
      bio: "A reading room",
      profilePhotoId: "",
      profileCoverId: "",
    });
    await expect(page.getByRole("status")).toContainText(
      en ? "Changes saved." : "Endringene er lagret.",
    );

    await page
      .getByRole("button", {
        name: en ? "Edit preferences" : "Rediger innstillinger",
        exact: true,
      })
      .click();
    await page
      .getByRole("combobox", {
        name: en ? "Appearance" : "Utseende",
        exact: true,
      })
      .selectOption("system");
    await page
      .getByRole("checkbox", {
        name: en ? /Render updates/ : /Jobboppdateringer/,
      })
      .uncheck();
    await page
      .getByRole("button", {
        name: en ? "Save preferences" : "Lagre innstillinger",
        exact: true,
      })
      .click();
    await expect.poll(() => mutations.length).toBe(2);
    expect(mutations[1]).toEqual({
      preferredLocale: en ? "en" : "nb-NO",
      preferredTheme: "system",
      showRenderUpdates: false,
      showCreditUpdates: true,
    });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "system");

    await page
      .getByRole("button", {
        name: en ? "Edit details" : "Rediger opplysninger",
        exact: true,
      })
      .click();
    await name.fill("Unsubmitted change");
    await page
      .getByRole("button", { name: en ? "Cancel" : "Avbryt", exact: true })
      .click();
    await expect(
      page.getByRole("button", {
        name: en ? "Edit details" : "Rediger opplysninger",
        exact: true,
      }),
    ).toBeFocused();
    expect(mutations).toHaveLength(2);
    await expect(
      page.getByRole("heading", { name: "Anna Nord" }),
    ).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      )
      .toBe(true);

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
    expect(mutations).toHaveLength(2);
  });
}

test("profile retains entered values after failure and retries only the edited section", async ({
  page,
}) => {
  const writes: unknown[] = [];
  await page.route("**/api/account", async (route) => {
    writes.push(route.request().postDataJSON());
    await route.fulfill({ status: writes.length === 1 ? 503 : 200, json: {} });
  });
  await page.goto("/personal?mode=profile&lang=en&theme=light");
  await page.getByRole("button", { name: "Edit profile", exact: true }).click();
  const name = page.getByRole("textbox", { name: "Name", exact: true });
  await name.fill("Anna Nord Updated");
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Your changes are still here",
  );
  await expect(name).toHaveValue("Anna Nord Updated");
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Changes saved");
  expect(writes).toEqual([
    {
      name: "Anna Nord Updated",
      bio: "A reading room",
      profilePhotoId: "",
      profileCoverId: "",
    },
    {
      name: "Anna Nord Updated",
      bio: "A reading room",
      profilePhotoId: "",
      profileCoverId: "",
    },
  ]);
});

for (const width of [375, 1280]) {
  test(`owned cover keeps avatar and identity stable · ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.route("**/api/assets/owned-profile-image/download", (route) =>
      route.fulfill({
        contentType: "image/png",
        body: Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
          "base64",
        ),
      }),
    );
    await page.goto("/personal?mode=profile&lang=en&theme=light&media=1");
    await expect(
      page.getByRole("img", { name: "My cover image" }),
    ).toBeVisible();
    const avatar = await page
      .locator(".ac-identity-row .ac-initials")
      .boundingBox();
    const identity = await page.locator(".ac-identity").boundingBox();
    expect(avatar).not.toBeNull();
    expect(identity).not.toBeNull();
    expect(avatar!.width).toBeLessThan(100);
    expect(identity!.width).toBeGreaterThan(avatar!.width);
    await expect(
      page.getByRole("link", { name: /Reading room/ }).first(),
    ).toHaveAttribute("href", "/app/projects/reading-room");
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      )
      .toBe(true);
    await page.goto(
      "/personal?mode=profile&lang=en&theme=light&media=1&account=second",
    );
    await expect(page.getByRole("heading", { name: "Nora Sør" })).toBeVisible();
    await expect(page.getByText("anna@example.invalid")).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Reading room/ })).toHaveCount(
      0,
    );
  });
}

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

test("profile image can be previewed, cancelled, and saved without a room project", async ({page}) => {
  let uploads = 0;
  let selected: unknown;
  await page.route("**/api/account/profile-image", route => { uploads++; return route.fulfill({ status: 201, json: {assetId:"private-profile"} }); });
  await page.route("**/api/account", route => { selected = route.request().postDataJSON().profilePhotoId; return route.fulfill({ json: {} }); });
  await page.goto("/personal?mode=profile&lang=en&theme=light");
  const open = page.getByRole("button",{name:"Edit profile",exact:true});
  const choose = page.getByLabel("Upload profile photo", {exact:false});
  const file = {name:"photo.png",mimeType:"image/png",buffer:Buffer.from("fixture")};
  await open.click();
  await choose.setInputFiles(file);
  await expect(page.locator('.ac-image-preview img[src^="blob:"]')).toHaveCount(1);
  await page.getByRole("button",{name:"Cancel",exact:true}).click();
  expect(uploads).toBe(0);
  await open.click();
  await choose.setInputFiles(file);
  await page.getByRole("button",{name:"Save profile",exact:true}).click();
  await expect.poll(() => selected).toBe("private-profile");
  expect(uploads).toBe(1);
});

test("a failed cover upload discards just the newly staged profile photo", async ({page}) => {
  const discarded: string[] = [];
  let uploads = 0;
  await page.route("**/api/account/profile-image", route => {
    uploads++;
    return uploads === 1 ? route.fulfill({status: 201,json:{assetId:"temp-photo"}}) : route.fulfill({status: 503,json:{}});
  });
  await page.route("**/api/account/profile-image?id=*", route => {
    expect(route.request().method()).toBe("DELETE");
    discarded.push(new URL(route.request().url()).searchParams.get("id")!);
    return route.fulfill({status: 204});
  });
  await page.goto("/personal?mode=profile&lang=en&theme=light");
  await page.getByRole("button",{name:"Edit profile",exact:true}).click();
  const file = {name:"photo.png",mimeType:"image/png",buffer:Buffer.from("fixture")};
  await page.getByLabel("Upload profile photo").setInputFiles(file);
  await page.getByLabel("Upload cover image").setInputFiles(file);
  await page.getByRole("button",{name:"Save profile",exact:true}).click();
  await expect(page.getByRole("form", {name:"Edit personal information"}).getByRole("alert")).toContainText("Could not save the private image");
  await page.getByRole("button",{name:"Cancel",exact:true}).click();
  expect(discarded).toEqual(["temp-photo"]);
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
