import { expect, test } from "@playwright/test";

test("image source choice switches between upload and the owned saved images", async ({ page }) => {
  await page.route("**/api/account/images?**", route => route.fulfill({json:{
    images:[{id:"owned",title:"Room · owned",kind:"result",projectId:"other-project",projectName:"Other room",mimeType:"image/webp"}],
    projects:[{id:"other-project",name:"Other room"}],total:1,page:1,pageSize:24,
  }}));
  await page.route("**/api/projects**", route => {
    if (route.request().url().includes("/assets"))
      return route.fulfill({json:[{id:"owned",mimeType:"image/webp",createdAt:"2026-11-30T10:00:00Z"}]});
    return route.fulfill({json:[{id:"synthetic-project",name:"My room"}]});
  });
  await page.goto("/app/tools/demo");
  await expect(page.getByLabel("Choose or drop an image")).toBeEnabled();
  await page.getByRole("button", {name:"Use saved image"}).click();
  await expect(page.getByLabel("Choose or drop an image")).toHaveCount(0);
  await page.getByRole("button", {name:/Room · owned/}).click();
  await expect(page.getByTestId("preview")).toContainText("/api/assets/owned/download");
  await expect(page.getByText("Saved image selected. New renders will be saved in Other room.")).toBeVisible();
  await expect(page.getByRole("button", {name:/Room · owned/})).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", {name:"Upload new"}).click();
  await expect(page.getByLabel("Choose or drop an image")).toBeVisible();
});

test("an unavailable cross-project image cannot become the selected source", async ({ page }) => {
  await page.route("**/api/account/images?**", route => route.fulfill({json:{
    images:[{id:"foreign",title:"Unavailable image",kind:"upload",projectId:"elsewhere",projectName:"Other",mimeType:"image/webp"}],
    projects:[],total:1,page:1,pageSize:24,
  }}));
  await page.route("**/api/projects**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/projects/elsewhere/assets") return route.fulfill({status:404});
    if (path.endsWith("/assets")) return route.fulfill({json:[]});
    return route.fulfill({json:[{id:"current",name:"My room"}]});
  });
  await page.goto("/app/tools/demo");
  await page.getByRole("button", {name:"Use saved image"}).click();
  await page.getByRole("button", {name:"Unavailable image"}).click();
  await expect(page.getByText("That image is unavailable. Try again.")).toBeVisible();
  await expect(page.getByTestId("preview")).toBeEmpty();
});

test("pending private upload continues through Prana and cookie interactions without an automatic offer", async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    localStorage.setItem("vn-cookie-choices", JSON.stringify({ version: 1, decidedAt: new Date().toISOString(), statistics: false, marketing: false }));
  });
  let uploadRequests = 0;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/projects**", async (route) => {
    const request = route.request();
    if (request.url().includes("/assets") && request.method() === "POST") {
      uploadRequests++;
      await gate;
      return route.fulfill({ status: 201, json: { assetId: "synthetic-asset" } });
    }
    if (request.url().includes("/assets")) return route.fulfill({ json: [] });
    return route.fulfill({ json: [{ id: "synthetic-project", name: "Synthetic project" }] });
  });
  await page.route("https://**/*", (route) => route.abort());
  await page.goto("/app/tools/demo");
  const input = page.getByLabel("Choose or drop an image");
  await expect(input).toBeEnabled();
  await input.setInputFiles({ name: "synthetic.png", mimeType: "image/png", buffer: Buffer.from("synthetic-only") });
  await page.getByRole("button", { name: "Upload image" }).click();
  await expect(page.getByRole("button", { name: "Uploading…" })).toBeDisabled();
  expect(uploadRequests).toBe(1);
  await page.locator(".vn-prana-dock").and(page.getByRole("button", { name: "Ask Prana", exact:true })).click();
  await expect(page.getByRole("dialog", { name: "Ask Prana" })).toBeVisible();
  await page.clock.fastForward(60_000);
  await expect(page.getByRole("dialog", { name: "Vastu Nord newsletter" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Uploading…" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Change cookie preferences" }).click();
  const settings = page.getByRole("dialog", { name: "Cookie settings" });
  await expect(settings).toBeVisible();
  release();
  await expect(page.getByRole("status").filter({ hasText: "Saved privately." })).toBeAttached();
  await settings.getByRole("button", { name: "Save choices" }).click();
  await expect(page.getByText("Saved privately.")).toBeVisible();
  await expect(page.getByTestId("preview")).toContainText("/api/assets/synthetic-asset/download");
  expect(uploadRequests).toBe(1);
});
for (const source of ["owned", "other"]) {
  test(`Create another version restores only its owned original (${source})`, async ({ page }) => {
    let writes = 0;
    await page.route("**/api/**", route => {
      if (route.request().method() !== "GET") writes++;
      const path = new URL(route.request().url()).pathname;
      if (path === "/api/projects") return route.fulfill({json:[{id:"first",name:"First room"},{id:"selected",name:"Selected room"}]});
      if (path === "/api/projects/selected/assets") return route.fulfill({json:[{id:"owned", mimeType:"image/webp",createdAt:"2026-11-30T10:00:00Z"}]});
      return route.fulfill({status:404});
    });
    await page.goto("/app/tools/demo?project=selected&source=" + source + "#desired-result");
    if (source === "owned") {
      await expect(page.getByTestId("preview")).toHaveText("/api/assets/owned/download");
    } else {
      await expect(page.getByText(/That original is unavailable/)).toBeVisible();
      await expect(page.getByTestId("preview")).toBeEmpty();
    }
    expect(writes).toBe(0);
  });
}
