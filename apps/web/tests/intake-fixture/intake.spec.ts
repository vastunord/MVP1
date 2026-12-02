import { expect, test, type Page } from "@playwright/test";

test("session receipt removes its bearer from the address and downloads only its selected watermarked result",async({page})=>{
  const token="s_"+"A".repeat(43);
  const body=Buffer.from("fixture-image");
  let downloads=0;
  await page.route("**/api/studio/session-results",route=>{
    const input=route.request().postDataJSON();
    expect(input.token).toBe(token);
    if(input.action==="list")return route.fulfill({json:{items:[{index:0,tool:"room-reimagination"},{index:1,tool:"virtual-home-staging"}]}});
    expect(input.action).toBe("download");expect(input.index).toBe(1);downloads++;
    return route.fulfill({contentType:"image/webp",body});
  });
  await page.goto("/guest-result#"+token);
  const second=page.getByRole("button",{name:/Download private result 2/});
  await expect(second).toBeVisible();
  expect(new URL(page.url()).hash).toBe("");
  const waiting=page.waitForEvent("download");
  await second.click();
  expect((await waiting).suggestedFilename()).toBe("Vastu-Nord-Studio-2.webp");
  expect(downloads).toBe(1);
});

test("guest Studio sends only a selected source, applied country brief and explicit optional support copy", async ({page}) => {
  const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a66kAAAAASUVORK5CYII=","base64");
  let uploads=0, submissions=0, copies=0;
  await page.route("**/api/studio/session-results",route=>{
    const body=route.request().postDataJSON();expect(body.action).toBe("send");expect(body.guest).toBe(true);expect(body.enquiry).toMatchObject({name:"Fixture Visitor",phone:"+47 12345678"});
    expect(body.consent).toBe(true);copies++;return route.fulfill({json:{sent:true}});
  });
  await page.route("**/api/guest/studio**",async route=>{
    const op=new URL(route.request().url()).searchParams.get("action");
    if(op==="session")return route.fulfill({json:{}});
    if(op==="upload"){uploads++;return route.fulfill({json:{assetId:"guest-source",projectId:"guest-private"}});}
    if(op==="asset")return route.fulfill({contentType:"image/png",body:png});
    if(route.request().method()==="POST"){
      const brief=route.request().postDataJSON();expect(brief.sourceAssetId).toBe("guest-source");expect(brief.prompt).toContain("Norway");expect(brief.consent).toBe(true);
      submissions++;return route.fulfill({json:{id:brief.id,state:"SUCCEEDED",sourceAssetId:brief.sourceAssetId,outputAssetId:"guest-result",media:"image",
        submissionSettings:{outputPolicy:"vastunord-diagonal-v2"}}});
    }
    return route.fulfill({json:[]});
  });
  await page.goto("/app/tools/room-reimagination?gate=guest");
  const generate=page.getByRole("button",{name:"Generate room"});
  await expect(generate).toBeDisabled();
  const source=page.locator("#source-image");
  await source.locator('input[type=file]').setInputFiles({name:"studio.png",mimeType:"image/png",buffer:png});
  await expect.poll(()=>uploads).toBe(1);
  await page.getByText("Local materials and climate",{exact:true}).click();
  await page.getByRole("textbox",{name:"Country or region"}).fill("Norway");
  await page.getByRole("button",{name:"Add to description"}).click();
  await page.getByRole("checkbox",{name:/Send this photo/}).check();
  await expect(generate).toBeEnabled();
  await generate.click();
  const delivery=page.locator(".guest-delivery");
  await page.locator(".result-delivery summary").click();
  await expect(delivery).toBeVisible();
  await delivery.getByRole("textbox", {name:"Name",exact:true}).fill("Fixture Visitor");
  await delivery.getByRole("textbox", {name:"Verified email address"}).fill("fixture@example.invalid");
  await delivery.getByRole("textbox", {name:"Contact number"}).fill("+47 12345678");
  await delivery.getByRole("textbox", {name:"How can we help you build this?"}).fill("Can you help source the oak finishes?");
  await delivery.getByRole("button",{name:"Send my link"}).click();
  await expect(delivery.getByRole("status")).toContainText("Link sent");
  expect(copies).toBe(1);expect(submissions).toBe(1);
  await page.goto("/app/tools/room-reimagination?gate=guest-unavailable");
  await expect(generate).toBeDisabled();
  await expect(page.getByText(/Guest renders are temporarily unavailable/)).toBeVisible();
  await source.locator('input[type=file]').setInputFiles({name:"device.png",mimeType:"image/png",buffer:png});
  expect(uploads).toBe(1);expect(submissions).toBe(1);
});


async function showWorkspace(page: Page) {
  const summary = page.locator("summary").filter({hasText: /^(Choose a workspace|Velg arbeidsområde)$/});
  await expect(summary).toBeVisible();
  if (!await summary.evaluate(element => element.closest("details")?.open)) await summary.click();
}

async function chooseOwnedImage(page: Page, projectId: string, id: string) {
  await page.route("**/api/account/images?**", route => route.fulfill({json:{
    page:1, pageSize:24, total:1, projects:[{id:projectId,name:projectId}],
    images:[{id, projectId, projectName:projectId, title:"Fixture source", kind:"upload", mimeType:"image/png"}],
  }}));
  await page.getByRole("button", {name:"Use saved image"}).click();
  await page.getByRole("button", {name:/Fixture source/}).click();
  await expect(page.getByRole("button", {name:/Fixture source/})).toHaveAttribute("aria-pressed", "true");
}

test("anonymous, unavailable service and account allowance gates offer distinct next actions", async ({page}) => {
  let writes = 0;
  await page.route("**/api/**", route => {
    if (route.request().method() === "POST") writes++;
    return route.fulfill({json:[]});
  });
  for (const [gate, message] of [
    ["anonymous", "Sign in to save and render your photo"], ["service", "Private rendering is temporarily unavailable"],
    ["expired", "Your test allowance has expired"], ["held", "Units are held for existing jobs"], ["empty", "You have no available image units"],
    ["shared-capacity", "Free rendering capacity is currently unavailable"],
  ]) {
    await page.goto("/app/tools/room-reimagination?gate=" + gate, {waitUntil:"domcontentloaded"});
    const help = page.locator("#action-help");
    await expect(help).toContainText(message);
    if (gate === "anonymous") await expect(help.getByRole("link")).toHaveAttribute("href", /login\?returnTo=/);
    if (["expired","held","empty"].includes(gate)) await expect(help.getByRole("link")).toHaveAttribute("href", "/en/contact?topic=support#contact-form");
    await expect(page.getByRole("button", {name:"Generate room"})).toBeDisabled();
  }
  expect(writes).toBe(0);
});

test("sponsored rendering shows zero customer cost without a personal wallet reservation", async ({page}) => {
  await page.route("**/api/**", route => route.fulfill({json:[]}));
  await page.goto("/app/tools/room-reimagination?gate=sponsored");
  const action = page.locator("#review-render");
  await expect(action).toContainText("Vastu Nord covers this image. It is free to you.");
  await expect(action).not.toContainText(/purchased image unit|after reservation|test attempt/);
  await expect(action.getByRole("checkbox")).not.toBeChecked();
  await expect(action.getByRole("button", {name:"Generate room"})).toBeDisabled();
});

for (const [width, height] of [[1363,936], [1280,800], [360,800]]) {
  test(`ready Studio action and unit quote are reachable at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({width,height});
    await page.route("**/api/**", route => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/api/projects") return route.fulfill({ json:[{id:"project",name:"Fixture project"}] });
      if (path === "/api/projects/project/assets") return route.fulfill({ json:[{id:"source",mimeType:"image/png",createdAt:"2026-01-01"}] });
      return route.fulfill({json:[]});
    });
    await page.goto("/app/tools/room-reimagination");
    await showWorkspace(page);
    await page.getByRole("radio", {name:"Fixture project"}).check();
    await chooseOwnedImage(page, "project", "source");
    await page.getByRole("checkbox", {name:/Send this photo/}).check();
    await page.evaluate(() => window.scrollTo({top:0,behavior:"instant"}));
    if (width === 360) await page.getByRole("link", {name:"Review",exact:true}).click();
    const generate = page.getByRole("button", {name:"Generate room"});
    await expect(generate).toBeEnabled();
    const geometry = await page.locator(".studio-editor, .studio-workbench, .studio-workbench .inspector, .inspector-scroll, .primary-action").evaluateAll(nodes => nodes.map(node => {
      const box = node.getBoundingClientRect(), style = getComputedStyle(node);
      return [node.className, Math.round(box.top), Math.round(box.height), style.display, style.maxHeight];
    }));
    for (const item of [generate, page.getByText("5 available · 4 after reservation")]) {
      const bounds = await item.boundingBox();
      expect(bounds).not.toBeNull();
      expect(bounds!.y).toBeGreaterThanOrEqual(0);
      expect(bounds!.y + bounds!.height, JSON.stringify(geometry)).toBeLessThanOrEqual(height);
    }
  });
}

test("a saved source can leave reference mode and become ready without making a render request", async ({ page }) => {
  let posts = 0;
  await page.route("**/api/**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/projects") return route.fulfill({ json: [{id:"project-a", name:"My room"}] });
    if (path === "/api/projects/project-a/assets") return route.fulfill({ json: [{id:"saved-source", mimeType:"image/png", createdAt:"2026-01-01"}] });
    if (path.includes("/api/assets/")) return route.fulfill({contentType:"image/svg+xml", body:'<svg xmlns="http://www.w3.org/2000/svg" width="4" height="3"><rect width="4" height="3"/></svg>'});
    if (route.request().method() === "POST") posts++;
    return route.fulfill({ json: [] });
  });
  await page.goto("/editor");
  await showWorkspace(page);
  await page.getByRole("radio", { name: "My room" }).check();
  await chooseOwnedImage(page, "project-a", "saved-source");
  await expect(page.locator(".studio-engine")).toBeVisible();
  await page.getByRole("checkbox", {name:"Guide the design with a reference"}).check();
  await page.getByRole("checkbox", {name:/Send this photo/}).check();
  const generate = page.getByRole("button", {name:"Generate room"});
  await expect(generate).toBeDisabled();
  await page.getByRole("button", {name:"Use my photo only"}).click();
  await expect(generate).toBeEnabled();
  await expect(page.getByRole("checkbox", {name:"Guide the design with a reference"})).not.toBeChecked();
  expect(posts).toBe(0);
});

test("a device preview becomes a render source only after the private upload succeeds", async ({ page }) => {
  let uploads = 0;
  let submissions = 0;
  await page.route("**/api/projects", route => route.fulfill({ json: [{ id: "owned", name: "My room" }] }));
  await page.route("**/api/projects/owned/assets", route => {
    if (route.request().method() === "POST") {
      uploads++;
      if (uploads === 1) return route.fulfill({ status: 503 });
      return route.fulfill({ status: 201, json: { assetId: "owned-photo" } });
    }
    return uploads ? route.abort() : route.fulfill({ json: [] });
  });
  await page.route("**/api/studio/renders**", route => {
    if (route.request().method() === "POST") submissions++;
    return route.fulfill({ json: [] });
  });
  await page.goto("/editor");
  await page.getByLabel("Choose or drop an image").setInputFiles({ name: "room.png", mimeType: "image/png", buffer: Buffer.from("fixture") });
  await expect(page.getByText("Local preview · upload to save")).toBeVisible();
  const generate = page.locator('button[aria-describedby="action-help"]');
  await expect(generate).toBeDisabled();
  const save = page.getByRole("button", { name: "Save photo to project" });
  await save.click();
  await expect(page.locator("#action-help")).toContainText("The photo could not be saved");
  await expect(generate).toBeDisabled();
  await save.click();
  await expect(page.getByText("Photo saved and selected. The image list could not refresh.")).toBeVisible();
  await expect(page.getByText("Private project photo", { exact: true })).toBeVisible();
  await expect(generate).toBeDisabled();
  await expect(page.locator("#action-help")).toContainText("Confirm that MNML may process");
  await page.getByLabel(/Send this photo/).check();
  await expect(generate).toBeEnabled();
  expect(uploads).toBe(2);
  expect(submissions).toBe(0);
});

test("restored project images do not replace a newly selected local image", async ({ page }) => {
  await page.route("**/api/**", async (route) => {
    const url = route.request().url();
    if (url.includes("/api/assets/")) return route.fulfill({ status: 404 });
    if (url.includes("/assets")) return route.fulfill({ json: [{ id: "saved-image", mimeType: "image/png", createdAt: "2026-01-01" }] });
    return route.fulfill({ json: [{ id: "project-a", name: "First" }, { id: "project-b", name: "Second" }] });
  });
  await page.goto("/maya");
  await showWorkspace(page);
  await page.getByRole("radio", { name: "Second" }).check();
  await chooseOwnedImage(page, "project-b", "saved-image");
  await showWorkspace(page);
  await page.getByRole("radio", { name: "First" }).check();
  await page.getByRole("button", {name:"Upload new"}).click();
  await page.getByLabel("Choose or drop an image").setInputFiles({ name: "local.png", mimeType: "image/png", buffer: Buffer.from("synthetic fixture") });
  await showWorkspace(page);
  await page.getByRole("radio", { name: "Second" }).check();
  await expect(page.getByText("local.png")).toBeVisible();
  await expect(page.getByRole("button", {name:"Delete selected image"})).toHaveCount(0);
});

test("late project image results cannot restore an image into another project", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  let requested!: () => void;
  const pending = new Promise<void>((resolve) => { requested = resolve; });
  await page.route("**/api/**", async (route) => {
    const url = route.request().url();
    if (url.includes("/api/assets/")) return route.fulfill({ status: 404 });
    if (url.includes("project-a/assets")) { requested(); await gate; return route.fulfill({ json: [{ id: "old-image", mimeType: "image/png", createdAt: "2026-01-01" }] }); }
    if (url.includes("project-b/assets")) return route.fulfill({ json: [{ id: "new-image", mimeType: "image/png", createdAt: "2026-01-01" }] });
    return route.fulfill({ json: [{ id: "project-a", name: "First" }, { id: "project-b", name: "Second" }] });
  });
  await page.goto("/maya");
  await pending;
  await showWorkspace(page);
  await page.getByRole("radio", { name: "Second" }).check();
  await page.locator("summary").filter({hasText:"Reference images"}).click();
  await expect(page.getByRole("group", {name:"First reference"}).locator("img")).toHaveAttribute("src", /new-image/);
  const stale = page.waitForResponse("**/api/projects/project-a/assets");
  release();
  await stale;
  await expect(page.getByRole("group", {name:"First reference"}).locator("img")).toHaveAttribute("src", /new-image/);
});

test("Maya restores only currently authorized project images and references", async ({ page }) => {
  let deleted = false;
  let writes = 0;
  await page.route("**/api/**", async (route) => {
    if (route.request().method() !== "GET") writes++;
    const url = route.request().url();
    if (url.includes("/api/assets/")) return route.fulfill({ status: 404 });
    if (url.includes("/assets")) return route.fulfill({ json: deleted ? [{ id: "reference", mimeType: "image/png", createdAt: "2026-01-01" }] : [{ id: "source", mimeType: "image/png", createdAt: "2026-01-01" }, { id: "reference", mimeType: "image/png", createdAt: "2026-01-01" }] });
    return route.fulfill({ json: [{ id: "project-a", name: "First" }] });
  });
  await page.goto("/maya");
  await chooseOwnedImage(page, "project-a", "source");
  await page.getByText("Reference images", { exact: true }).click();
  await page.getByRole("group", { name: "First reference" }).getByRole("radio", { name: "Image 1" }).check();
  await page.reload();
  await expect(page.getByRole("button", {name:"Delete selected image"})).toBeVisible();
  await page.getByText("Reference images", { exact: true }).click();
  await expect(page.getByRole("group", { name: "First reference" }).getByRole("radio", { name: "Image 1" })).toBeChecked();
  await page.getByRole("button", { name: "Switch account" }).click();
  await expect(page.getByRole("button", {name:"Delete selected image"})).toHaveCount(0);
  await page.getByRole("button", { name: "Switch account" }).click();
  await expect(page.getByRole("button", {name:"Delete selected image"})).toBeVisible();
  deleted = true;
  await page.reload();
  await expect(page.getByText("A previously selected image is no longer available. Choose another.")).toBeVisible();
  await expect(page.getByRole("button", {name:"Delete selected image"})).toHaveCount(0);
  expect(writes).toBe(0);
});

test("same-route account switch clears private project names, local sources and the previous brief", async ({ page }) => {
  let owner = "A";
  await page.route("**/api/projects", route => route.fulfill({ json: [{ id: "project-" + owner, name: "Private workspace " + owner }] }));
  await page.route("**/api/projects/*/assets", route => route.fulfill({ json: [] }));
  await page.goto("/maya");
  await showWorkspace(page);
  await expect(page.getByRole("radio", { name: "Private workspace A" })).toBeChecked();
  await page.locator("#prompt").fill("Owner A private brief");
  await page.getByLabel("Choose or drop an image").setInputFiles({ name: "private-a.png", mimeType: "image/png", buffer: Buffer.from("fixture") });
  await expect(page.getByText("private-a.png")).toBeVisible();
  owner = "B";
  await page.getByRole("button", { name: "Switch account" }).click();
  await showWorkspace(page);
  await expect(page.getByRole("radio", { name: "Private workspace B" })).toBeChecked();
  await showWorkspace(page);
  await expect(page.getByRole("radio", { name: "Private workspace A" })).toHaveCount(0);
  await expect(page.getByText("private-a.png")).toHaveCount(0);
  await expect(page.getByText(/Your unsaved image was not retained/)).toHaveCount(0);
  await expect(page.getByLabel("Choose or drop an image")).toHaveValue("");
  await expect(page.locator("#prompt")).toHaveValue("");
});

test("Maya draft restores per account, project and tool without uploading or submitting", async ({ page }) => {
  let writes = 0;
  await page.route("**/api/**", async (route) => {
    if (route.request().method() !== "GET") writes++;
    if (route.request().url().includes("/assets")) return route.fulfill({ json: [] });
    return route.fulfill({ json: [{ id: "project-a", name: "First" }, { id: "project-b", name: "Second" }] });
  });
  await page.goto("/maya");
  const prompt = page.locator("#prompt");
  await showWorkspace(page);
  await expect(page.getByRole("radio", { name: "First" })).toBeChecked();
  await prompt.fill("Project A draft");
  await showWorkspace(page);
  await page.getByRole("radio", { name: "Second" }).check();
  await expect(prompt).toHaveValue("");
  await prompt.fill("Project B draft");
  await showWorkspace(page);
  await page.getByRole("radio", { name: "First" }).check();
  await expect(prompt).toHaveValue("Project A draft");
  await showWorkspace(page);
  await page.getByRole("radio", { name: "Second" }).check();
  await expect(prompt).toHaveValue("Project B draft");
  await page.getByRole("button", { name: "Switch tool" }).click();
  await page.getByRole("button", { name: "Switch tool" }).click();
  await showWorkspace(page);
  await page.getByRole("radio", { name: "Second" }).check();
  await expect(page.locator("#prompt")).toHaveValue("Project B draft");
  await page.reload();
  await showWorkspace(page);
  await page.getByRole("radio", { name: "Second" }).check();
  await expect(page.locator("#prompt")).toHaveValue("Project B draft");
  await page.getByRole("button", { name: "Switch account" }).click();
  await expect(page.locator("#prompt")).toHaveValue("");
  expect(writes).toBe(0);
});

// Component-level browser test: controlled HTTP responses, not an auth/API integration test.
test("Studio return survives sign-in errors and recovery links, then opens the intended screen", async ({ page }) => {
  let attempts = 0;
  await page.route("**/api/auth/sign-in/email", async route => {
    attempts++;
    await route.fulfill(attempts === 1
      ? { status: 401, json: { code: "INVALID_EMAIL_OR_PASSWORD", message: "Invalid test credentials" } }
      : { json: { redirect: false } });
  });
  await page.goto("/login?returnTo=%2Fapp%2Flibrary");
  await expect(page.getByRole("link", { name: "Forgot password?" })).toHaveAttribute("href", "/en/forgot-password?returnTo=%2Fapp%2Flibrary");
  await expect(page.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/en/signup?returnTo=%2Fapp%2Flibrary");
  await page.getByLabel("Email", { exact: true }).fill("visitor@example.invalid");
  await page.getByLabel("Password", { exact: true }).fill("fixture-only");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const loginError = page.locator(".auth-panel").getByRole("alert");
  await expect(loginError).toContainText("The email or password is incorrect.");
  await expect(loginError.getByRole("link", {name:"Contact support"})).toHaveAttribute("href", "/en/contact?topic=support#contact-form");
  const successfulLogin = page.waitForResponse(response => response.url().endsWith("/api/auth/sign-in/email") && response.status() === 200);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await successfulLogin;
  await page.waitForURL("**/app/library");
  await expect(page.getByRole("heading", { name: "Room Reimagination" })).toBeVisible();
});

test("first visit can skip naming and retry into the Studio library", async ({ page }) => {
  let requests = 0;
  await page.route("**/api/workspaces/personal", async route => {
    expect(route.request().postDataJSON()).toEqual({ name: "My workspace" });
    requests++;
    await route.fulfill({ status: requests === 1 ? 503 : 201, json: {} });
  });
  await page.goto("/onboarding");
  const skip = page.getByRole("button", { name: "Skip naming and open Studio" });
  await skip.click();
  await expect(page.locator(".auth-panel").getByRole("alert")).toContainText("Studio could not be set up.");
  await skip.click();
  await expect(page).toHaveURL(/\/app\/library$/);
  await expect(page.getByRole("link").filter({ hasText: "Room Reimagination" }).first()).toBeVisible();
  expect(requests).toBe(2);
});

test("start without a named project and upload to the returned private workspace", async ({ page }) => {
  let uploaded = false;
  const keys: string[] = [];
  await page.route("**/api/workspaces/independent", async route => {
    keys.push(route.request().headers()["idempotency-key"]);
    expect(route.request().postDataJSON()).toEqual({ locale: "en" });
    if (keys.length === 1) return route.fulfill({ status: 503 });
    return route.fulfill({ status: 201, json: { id: "independent-a", name: "Untitled workspace" } });
  });
  await page.route("**/api/projects", route => {
    expect(route.request().method()).toBe("GET");
    return route.fulfill({ json: [] });
  });
  await page.route("**/api/projects/independent-a/assets", route => {
    if (route.request().method() === "POST") {
      uploaded = true;
      return route.fulfill({ status: 201, json: { assetId: "input-a" } });
    }
    return route.fulfill({ json: uploaded ? [{ id: "input-a", mimeType: "image/png" }] : [] });
  });
  await page.goto("/");
  const start = page.getByRole("button", { name: "Start without a project" });
  await expect(page.getByTestId("selection")).toContainText('"projectId":""');
  await start.click();
  await expect(page.getByText("Could not open the workspace. Try again.")).toBeVisible();
  await start.click();
  await expect(page.getByLabel("Choose or drop an image")).toBeFocused();
  expect(keys).toHaveLength(2);
  expect(keys[0]).toEqual(keys[1]);
  await page.getByLabel("Choose or drop an image").setInputFiles({ name: "source.png", mimeType: "image/png", buffer: Buffer.from("fixture") });
  await page.getByRole("button", { name: "Upload image" }).click();
  await expect(page.getByTestId("selection")).toContainText('"sourceAssetId":"input-a"');
  await expect(page.getByTestId("selection")).toContainText('"projectId":"independent-a"');
});

test("first project retry, duplicate prevention, switching and reload explain unsaved file", async ({ page }) => {
  const projects: { id: string; name: string }[] = [];
  let workspaces = 0, attempts = 0;
  const keys: string[] = [];
  await page.route("**/api/workspaces/personal", async route => {
    workspaces++;
    await route.fulfill({ json: { id: "workspace" }, status: 201 });
  });
  await page.route("**/api/projects**", async route => {
    const request = route.request();
    if (request.url().includes("/assets")) return route.fulfill({ json: [] });
    if (request.method() === "GET") return route.fulfill({ json: projects });
    attempts++;
    keys.push(request.headers()["idempotency-key"]);
    if (attempts === 1) return route.fulfill({ status: 503 });
    const body = request.postDataJSON();
    const project = { id: `project-${projects.length + 1}`, name: body.name };
    projects.push(project);
    return route.fulfill({ status: 201, json: project });
  });
  await page.goto("/");
  await page.getByLabel("Describe the room").fill("Retain this brief");
  await showWorkspace(page);
  await page.getByText("Create project", { exact: true }).click();
  await page.getByLabel("Project name").fill("Living room");
  await page.getByRole("button", { name: "Create project and continue" }).click();
  await expect(page.locator('p[role="status"]')).toContainText("Could not create");
  await expect(page.getByLabel("Describe the room")).toHaveValue("Retain this brief");
  await page.getByRole("button", { name: "Create project and continue" }).dblclick();
  await expect(page.locator('p[role="status"]')).toContainText("Project created");
  expect(attempts).toBe(2);
  expect(keys[0]).toBe(keys[1]);
  expect(workspaces).toBe(2); // idempotent workspace endpoint called on retry
  await expect(page.getByLabel("Choose or drop an image")).toBeFocused();
  await page.getByLabel("Choose or drop an image").setInputFiles({ name: "synthetic.png", mimeType: "image/png", buffer: Buffer.from("synthetic fixture") });
  await showWorkspace(page);
  const createSection = page.locator("summary").filter({hasText:/^Create project$/});
  if (!await createSection.evaluate(element => element.closest("details")?.open)) await createSection.click();
  await page.getByLabel("Project name").fill("Second room");
  await page.getByRole("button", { name: "Create project and continue" }).click();
  await expect(page.getByText("synthetic.png")).toBeVisible();
  await showWorkspace(page);
  await page.getByRole("radio", { name: "Living room" }).check();
  await expect(page.getByText("synthetic.png")).toBeVisible();
  await expect(page.getByLabel("Describe the room")).toHaveValue("Retain this brief");
  await expect(page.getByLabel("Room setting")).toHaveValue("Warm");
  await page.reload();
  await expect(page.getByText("synthetic.png")).toHaveCount(0);
  await expect(page.getByLabel("Choose or drop an image")).toHaveValue("");
  await expect(page.locator('p[role="status"]')).toContainText("Choose it again");
});

test("saved project image is cleared when switching to a different project", async ({ page }) => {
  await page.route("**/api/projects**", async route => {
    const url = route.request().url();
    if (url.includes("/project-a/assets")) return route.fulfill({ json: [{ id: "asset-a", mimeType: "image/png", createdAt: "2026-01-01" }] });
    if (url.includes("/project-b/assets")) return route.fulfill({ json: [] });
    return route.fulfill({ json: [{ id: "project-a", name: "First" }, { id: "project-b", name: "Second" }] });
  });
  await page.route("**/api/assets/**", route => route.fulfill({ status: 404 }));
  await page.goto("/");
  await chooseOwnedImage(page, "project-a", "asset-a");
  await expect(page.getByTestId("preview")).toContainText("asset-a");
  await showWorkspace(page);
  await page.getByRole("radio", { name: "Second" }).check();
  await expect(page.getByTestId("preview")).toBeEmpty();
  await expect(page.getByTestId("selection")).toContainText('"sourceAssetId":""');
});

test("delayed creation prevents duplicates; locale switch retains draft and client navigation requests reselection", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  let posts = 0;
  const projects: { id: string; name: string }[] = [];
  await page.route("**/api/workspaces/personal", route => route.fulfill({ status: 201, json: { id: "workspace" } }));
  await page.route("**/api/projects**", async route => {
    if (route.request().url().includes("/assets")) return route.fulfill({ json: [] });
    if (route.request().method() === "GET") return route.fulfill({ json: projects });
    posts++;
    await gate;
    projects.push({ id: "project-a", name: "Living room" });
    return route.fulfill({ status: 201, json: projects[0] });
  });
  await page.goto("/");
  await page.getByLabel("Describe the room").fill("Retain draft");
  await page.getByLabel("Room setting").fill("Oak");
  await showWorkspace(page);
  await page.getByText("Create project", { exact: true }).click();
  await page.getByLabel("Project name").fill("Living room");
  const create = page.getByRole("button", { name: "Create project and continue" });
  await create.click();
  await expect(page.getByRole("button", { name: "Creating…" })).toBeDisabled();
  await expect.poll(() => posts).toBe(1);
  release();
  await expect(page.getByText("Project created. Choose an image.")).toBeVisible();
  await page.getByLabel("Choose or drop an image").setInputFiles({ name: "synthetic.png", mimeType: "image/png", buffer: Buffer.from("fixture") });
  await page.getByRole("button", { name: "Switch language" }).click();
  await expect(page.getByText("synthetic.png")).toBeVisible();
  await expect(page.getByLabel("Describe the room")).toHaveValue("Retain draft");
  await expect(page.getByLabel("Room setting")).toHaveValue("Oak");
  await showWorkspace(page);
  await expect(page.getByRole("radio", { name: "Living room" })).toBeChecked();
  await page.getByRole("link", { name: "Other page" }).click();
  await expect(page.getByRole("heading", { name: "Other fixture page" })).toBeVisible();
  await page.goBack();
  await expect(page.getByText("Your unsaved image was not retained. Choose it again.")).toBeVisible();
  await expect(page.getByText("synthetic.png")).toHaveCount(0);
  await expect(page.getByLabel("Describe the room")).toHaveValue("");
  await expect(page.getByLabel("Room setting")).toHaveValue("Warm");
  await showWorkspace(page);
  await expect(page.getByRole("radio", { name: "Living room" })).toBeChecked();
});

test("project creation and switching cannot race an in-flight upload", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/projects**", async route => {
    const request = route.request();
    if (request.url().includes("/assets") && request.method() === "POST") {
      await gate;
      return route.fulfill({ json: { assetId: "asset-a" }, status: 201 });
    }
    if (request.url().includes("/assets")) return route.fulfill({ json: [] });
    return route.fulfill({ json: [{ id: "project-a", name: "First" }, { id: "project-b", name: "Second" }] });
  });
  await page.goto("/");
  await showWorkspace(page);
  await page.getByText("Create project", { exact: true }).click();
  await page.getByLabel("Project name").fill("Third");
  await page.getByLabel("Choose or drop an image").setInputFiles({ name: "draft.png", mimeType: "image/png", buffer: Buffer.from("fixture") });
  await page.getByRole("button", { name: "Upload image" }).click();
  await expect(page.getByRole("button", { name: "Uploading…" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Create project and continue" })).toBeDisabled();
  await showWorkspace(page);
  await expect(page.getByRole("radio", { name: "Second" })).toBeDisabled();
  release();
  await expect(page.getByText("Saved privately.")).toBeVisible();
  await expect(page.getByTestId("selection")).toContainText('"projectId":"project-a"');
  await expect(page.getByTestId("selection")).toContainText('"sourceAssetId":"asset-a"');
});

test("a delayed previous-project image list cannot replace the selected project's images", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/projects**", async route => {
    const url = route.request().url();
    if (url.includes("/project-a/assets")) {
      await gate;
      return route.fulfill({ json: [{ id: "asset-a", mimeType: "image/png", createdAt: "2026-01-01" }] });
    }
    if (url.includes("/project-b/assets")) return route.fulfill({ json: [{ id: "asset-b", mimeType: "image/png", createdAt: "2026-01-01" }] });
    return route.fulfill({ json: [{ id: "project-a", name: "First" }, { id: "project-b", name: "Second" }] });
  });
  await page.route("**/api/assets/**", route => route.fulfill({ status: 404 }));
  const firstRequest = page.waitForRequest("**/api/projects/project-a/assets");
  await page.goto("/");
  await firstRequest;
  await showWorkspace(page);
  await page.getByRole("radio", { name: "Second" }).check();
  await chooseOwnedImage(page, "project-b", "asset-b");
  await expect(page.getByTestId("selection")).toContainText('"sourceAssetId":"asset-b"');
  const staleResponse = page.waitForResponse("**/api/projects/project-a/assets");
  release();
  await staleResponse;
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await expect(page.getByTestId("selection")).toContainText('"projectId":"project-b"');
  await expect(page.getByTestId("selection")).toContainText('"sourceAssetId":"asset-b"');
});

test("actual Editor warns after reload and navigation when unsaved text and choices reset", async ({ page }) => {
  await page.route("**/api/projects**", route => route.fulfill({ json: [] }));
  await page.goto("/editor");
  await page.locator("#prompt").fill("Private synthetic brief");
  await page.getByRole("radio", { name: "Japandi" }).check();
  const stored = await page.evaluate(() => JSON.stringify(sessionStorage));
  expect(stored).not.toContain("Private synthetic brief");
  await page.reload();
  await expect(page.getByRole("status").filter({ hasText: "previous unsaved description and settings" })).toBeVisible();
  await expect(page.locator("#prompt")).toHaveValue("");
  await expect(page.getByRole("radio", { name: "Japandi" })).not.toBeChecked();
  await page.locator("#prompt").fill("Another private fixture");
  await page.getByRole("link", { name: "Other fixture page" }).click();
  await expect(page.getByRole("heading", { name: "Other fixture page" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("status").filter({ hasText: "previous unsaved description and settings" })).toBeVisible();
  await expect(page.locator("#prompt")).toHaveValue("");
});

test("actual Editor retains tool, locale, brief, style and source through create failure and retry", async ({ page }) => {
  const projects = [{ id: "first", name: "Existing" }];
  let creations = 0;
  await page.route("**/api/workspaces/personal", route => route.fulfill({ status: 201, json: { id: "workspace" } }));
  await page.route("**/api/projects**", async route => {
    if (route.request().url().includes("/assets")) return route.fulfill({ json: [] });
    if (route.request().method() === "GET") return route.fulfill({ json: projects });
    creations++;
    if (creations === 1) return route.fulfill({ status: 503 });
    projects.push({ id: "second", name: "New room" });
    return route.fulfill({ status: 201, json: projects[1] });
  });
  await page.goto("/editor");
  await expect(page.locator(".canvas-heading h1")).toContainText("Room Reimagination");
  await page.locator("#prompt").fill("Keep the oak shelving");
  await page.getByRole("radio", { name: "Japandi" }).check();
  await page.getByLabel("Choose or drop an image").setInputFiles({ name: "source.png", mimeType: "image/png", buffer: Buffer.from("synthetic") });
  await showWorkspace(page);
  await page.getByText("Create project", { exact: true }).click();
  await page.getByLabel("Project name").fill("New room");
  await page.getByRole("button", { name: "Create project and continue" }).click();
  await expect(page.getByText("Could not create the project. Try again.")).toBeVisible();
  await page.getByRole("button", { name: "Create project and continue" }).click();
  await expect(page.getByText("Project created. Choose an image.")).toBeVisible();
  await showWorkspace(page);
  await expect(page.getByRole("radio", { name: "New room" })).toBeChecked();
  await expect(page.locator("#prompt")).toHaveValue("Keep the oak shelving");
  await expect(page.getByRole("radio", { name: "Japandi" })).toBeChecked();
  await expect(page.getByText("source.png")).toBeVisible();
  await showWorkspace(page);
  await page.getByRole("radio", { name: "Existing" }).check();
  await expect(page.locator("#prompt")).toHaveValue("Keep the oak shelving");
  await expect(page.getByRole("radio", { name: "Japandi" })).toBeChecked();
  await expect(page.getByText("source.png")).toBeVisible();
  await showWorkspace(page);
  await page.getByRole("radio", { name: "New room" }).check();
  await page.getByRole("button", { name: "Switch fixture locale" }).click();
  await expect(page.locator(".canvas-heading h1")).toContainText("Room Reimagination");
  await expect(page.locator("#prompt")).toHaveValue("Keep the oak shelving");
  await expect(page.getByRole("radio", { name: "Japandi" })).toBeChecked();
  await expect(page.getByText("source.png")).toBeVisible();
  await showWorkspace(page);
  await expect(page.getByRole("radio", { name: "New room" })).toBeChecked();
});
test("Prana protects text composition, submits with Enter and sends answered context once", async ({ page }) => {
  const requests: Array<{question:string; history:unknown[]}> = [];
  page.on("request", request => {
    if (new URL(request.url()).pathname === "/api/prana" && request.method() === "POST") requests.push(request.postDataJSON());
  });
  await page.goto("/prana?lang=en");
  const question = page.getByRole("textbox", {name:"Your question"});
  await question.fill("How should I light");
  await question.dispatchEvent("keydown", {key:"Enter", isComposing:true});
  await question.dispatchEvent("keydown", {key:"Enter", keyCode:229});
  await question.press("Shift+Enter");
  await expect(question).toHaveValue("How should I light\n");
  expect(requests).toHaveLength(0);
  await question.press("Enter");
  await expect(page.getByRole("log")).toContainText("Fixture answer");
  const followup = page.getByRole("textbox", {name:"Continue the conversation"});
  await followup.fill("What about oak?");
  await followup.press("Enter");
  await expect(page.getByRole("log")).toContainText("Fixture follow-up");
  expect(requests.map(request => request.question)).toEqual(["How should I light", "What about oak?"]);
  expect(requests[0].history).toEqual([]);
  expect(requests[1].history).toEqual([
    {role:"user",content:"How should I light"},
    {role:"assistant",content:expect.stringContaining("Fixture answer")},
  ]);
});

test("a saved image outside the newest hundred remains selectable and restores after reload", async ({ page }) => {
  const projectId = "older-room";
  const id = "older-owned-photo";
  const owned = { id, projectId, projectName: "Older room", title:"Older room photo", mimeType:"image/webp", kind:"upload", createdAt:"2026-01-01" };
  let writes = 0;
  let directLookups = 0;
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url());
    if (route.request().method() !== "GET") writes++;
    if (url.pathname === "/api/projects") return route.fulfill({json:[{id:projectId,name:"Older room"}]});
    if (url.pathname.endsWith("/assets")) return route.fulfill({json:Array.from({length:100}, (_,index) => ({
      id:"newer-" + index, mimeType:"image/png", createdAt:"2026-02-01",
    }))});
    if (url.pathname === "/api/account/images") {
      if (url.searchParams.has("id")) {
        expect(url.searchParams.get("id")).toBe(id);
        expect(url.searchParams.get("project")).toBe(projectId);
        directLookups++;
      }
      return route.fulfill({json:{images:[owned],projects:[{id:projectId,name:"Older room"}],page:1,pageSize:24,total:1}});
    }
    return route.fulfill({json:[]});
  });
  await page.goto("/maya");
  await page.getByRole("button",{name:"Use saved image"}).click();
  const image = page.getByRole("button",{name:/Older room photo/});
  await image.click();
  await expect(image).toHaveAttribute("aria-pressed","true");
  await page.reload();
  await expect(page.getByRole("img",{name:"Selected private image"})).toHaveAttribute("src", new RegExp(id));
  expect(directLookups).toBeGreaterThanOrEqual(2);
  expect(writes).toBe(0);
});
