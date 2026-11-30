import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

for (const width of [320, 390, 768, 1024, 1440, 1920]) {
  test(`saved detail at ${width}px opens the exact result with visible download and no new job`, async ({page})=>{
    await page.setViewportSize({width,height:width===320?600:850});
    await page.emulateMedia({reducedMotion:"reduce"});
    let generationRequests = 0;
    let lookup = "";
    let favorite = false;
    await page.route("**/api/projects", r=>r.fulfill({json:[{id:"project-a",name:"Dining room"}]}));
    await page.route("**/api/studio/renders?**", r=>{
      if (r.request().method()!=="GET") generationRequests++;
      lookup = new URL(r.request().url()).searchParams.get("id") || "";
      return r.fulfill({json:lookup==="saved-a" ? [{id:"saved-a",state:"SUCCEEDED",toolId:"room-reimagination",
        sourceAssetId:"source",outputAssetId:"output",media:"image",outputMimeType:"image/png",
        submissionSettings:{version:1,resolved:{profile:"prajna-lite-v1"}}}] : []});
    });
    await page.route("**/api/account/images**", r=>{
      if(r.request().method()==="PATCH") favorite=r.request().postDataJSON().favorite;
      return r.fulfill({json:{images:[{id:"output",favorite}],updated:1}});
    });
    await page.route("**/api/assets/*/download",r=>r.fulfill({contentType:"image/png",body:png}));
    await page.route("**/api/assets/output/download?attachment=1", r=>r.fulfill({contentType:"image/png",
      headers:{"Content-Disposition":'attachment; filename="result.png"'},body:png}));
    await page.goto("/?project=project-a&render=saved-a");
    const download = page.getByRole("link",{name:"Download result", exact:true});
    await expect(download).toBeInViewport({ratio:1});
    expect(lookup).toBe("saved-a");
    const [file] = await Promise.all([page.waitForEvent("download"),download.click()]);
    expect(file.suggestedFilename()).toBe("result.png");
    expect(await readFile((await file.path())!)).toEqual(png);
    await page.getByRole("button",{name:"Zoom in"}).click();
    await expect(page.getByText("150%",{exact:true})).toBeVisible();
    await page.getByRole("button",{name:"Fit",exact:true}).click();
    await page.getByRole("button",{name:"Compare",exact:true}).click();
    await expect(page.getByRole("slider")).toHaveCount(0);
    await page.getByRole("button",{name:"Compare",exact:true}).click();
    const range = page.getByRole("slider");
    await range.press("ArrowRight");
    await expect(range).toHaveValue("51");
    await page.getByRole("button",{name:"Favorite",exact:true}).click();
    await expect(page.getByRole("button",{name:"Favorite",exact:true})).toHaveAttribute("aria-pressed","true");
    await expect(page.getByText("Prajñā Lite v1.0")).toBeVisible();
    await expect(page.getByText("PNG",{exact:true})).toBeVisible();
    await expect(page.getByRole("link",{name:"Download original"})).toHaveAttribute("href","/api/assets/source/download?attachment=1");
    await expect(page.getByRole("link",{name:"Create another version"})).toHaveAttribute("href","/app/tools/room-reimagination?project=project-a&source=source#desired-result");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(generationRequests).toBe(0);
  });
}

// Synthetic browser responses exercise gallery UI only, not API authorization.
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
for (const width of [320, 1440]) {
  test(`Studio shows Download above the completed image at ${width}px`, async ({ page }) => {
    await page.setViewportSize({width, height:width === 320 ? 600 : 900});
    const calls: string[] = [];
    await page.route("**/api/studio/renders**", route => {
      calls.push(route.request().method());
      return route.fulfill({json:[{id:"saved-studio",state:"SUCCEEDED",toolId:"room-reimagination",
        sourceAssetId:"source", outputAssetId:"output",media:"image"}]});
    });
    await page.route("**/api/account/usage?**",route => route.fulfill({json:{row:null}}));
    await page.route("**/api/assets/*/download",route => route.fulfill({contentType:"image/png",body:png}));
    await page.route("**/api/assets/output/download?attachment=1",route => route.fulfill({
      contentType:"image/png", headers:{"Content-Disposition":'attachment; filename="studio.png"'},body:png}));
    await page.goto("/poll");
    await page.getByText("Project renders",{exact:true}).click();
    await page.getByRole("button",{name:/saved-st/}).click();
    const download=page.getByRole("link",{name:"Download result"});
    await expect(download).toBeInViewport({ratio:1});
    const [file] = await Promise.all([page.waitForEvent("download"),download.click()]);
    expect(await readFile((await file.path())!)).toEqual(png);
    await expect(page.getByRole("link",{name:"Image details"})).toHaveAttribute("href","/app/renders?project=project&render=saved-studio");
    await page.getByRole("button",{name:"Compare with source"}).click();
    await expect(page.getByRole("slider",{name:"Before and after comparison"})).toBeVisible();
    expect(calls).toEqual(["GET"]);
  });
}
test("different source and output proportions show two undistorted images", async ({ page }) => {
  let loadImages!: () => void;
  const imagesReady = new Promise<void>(resolve => { loadImages = resolve; });
  await page.route("**/api/projects", route => route.fulfill({json: [{id:"project", name:"Room"}]}));
  await page.route("**/api/studio/renders?**", route => route.fulfill({json: [{id:"job",state:"SUCCEEDED",sourceAssetId:"source",outputAssetId:"output",toolId:"room-reimagination",media:"image"}]}));
  await page.route("**/api/assets/*/download", async route => {
    await imagesReady;
    const width = route.request().url().includes("/source/") ? 80 : 160;
    return route.fulfill({contentType:"image/svg+xml",body:`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="80"><rect width="100%" height="100%" fill="gray"/></svg>`});
  });
  await page.goto("/");
  await page.getByRole("button",{name:/View result/}).click();
  const stage = page.locator(".vn-private-comparison");
  const initial = await stage.boundingBox();
  loadImages();
  await expect(page.getByRole("img",{name:"Original image"})).toBeVisible();
  await expect(page.getByRole("slider")).toHaveCount(0);
  await expect(page.getByText(/different proportions/i)).toBeVisible();
  expect(Math.abs((await stage.boundingBox())!.height - initial!.height)).toBeLessThanOrEqual(1);
});
test("gallery distinguishes sign-in, first workspace, loading and error recovery", async ({ page }) => {
  let current = 401;
  let release!: () => void;
  let gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/projects", async route => {
    const status = current;
    await gate;
    return status === 200 ? route.fulfill({ json: [] }) : route.fulfill({ status });
  });
  await page.goto("/");
  await expect(page.getByText("Loading projects…")).toBeVisible();
  release();
  await expect(page.getByRole("link", { name: "Sign in to see your renders" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in to see your renders" })).toHaveAttribute("href", "/en/login?returnTo=%2Fapp%2Frenders");
  current = 403;
  gate = new Promise<void>(resolve => { release = resolve; });
  await page.reload();
  await expect(page.getByText("Loading projects…")).toBeVisible();
  release();
  await expect(page.getByText("Start a private workspace to save renders.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open Studio" })).toHaveAttribute("href", /^\/app\/?$/);
  current = 500;
  gate = new Promise<void>(resolve => { release = resolve; });
  await page.reload();
  release();
  await expect(page.getByText("Could not load saved renders.")).toBeVisible();
  current = 200;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Start a private workspace to save renders.")).toBeVisible();
});
test("an owned project with no completed renders has a distinct empty state", async ({ page }) => {
  await page.route("**/api/projects", route => route.fulfill({ json: [{ id: "project", name: "Synthetic project" }] }));
  await page.route("**/api/studio/renders?**", route => route.fulfill({ json: [] }));
  await page.goto("/");
  await expect(page.getByText("No saved renders in this project yet.")).toBeVisible();
  await expect(page.getByRole("button", { name: /View result/ })).toHaveCount(0);
});
for (const missing of ["source", "output"] as const) {
  test(`gallery explains a missing ${missing} separately`, async ({ page }) => {
    await page.route("**/api/projects", route => route.fulfill({ json: [{ id: "project", name: "Synthetic project" }] }));
    await page.route("**/api/studio/renders?**", route => route.fulfill({ json: [{ id: "job", state: "SUCCEEDED", sourceAssetId: "source", outputAssetId: "output", toolId: "room-reimagination", media: "image" }] }));
    await page.route("**/api/assets/*/download", route => {
      const absent = new URL(route.request().url()).pathname.includes(`/${missing}/`);
      return absent ? route.fulfill({ status: 404, body: "" }) : route.fulfill({ status: 200, contentType: "image/png", body: png });
    });
    await page.goto("/");
    if (missing === "output") await expect(page.getByText("Preview unavailable")).toBeVisible();
    await page.getByRole("button", { name: /View result/ }).click();
    if (missing === "source") {
      await expect(page.locator(".vn-private-renders").getByRole("alert")).toContainText("original image is unavailable");
      await expect(page.getByRole("slider")).toHaveCount(0);
      await expect(page.getByRole("link", { name: "Download result" })).toBeVisible();
    } else {
      await expect(page.locator(".vn-private-renders").getByRole("alert")).toContainText("saved result could not be loaded");
      await expect(page.getByRole("img", {name:"Original image"})).toBeVisible();
      await expect(page.getByRole("slider")).toHaveCount(0);
      await expect(page.getByRole("link", { name: "Download result" })).toHaveCount(0);
    }
  });
}

test("a result without a recorded original explains why comparison is absent", async ({ page }) => {
  await page.route("**/api/projects", route => route.fulfill({ json: [{ id: "project", name: "Synthetic project" }] }));
  await page.route("**/api/studio/renders?**", route => route.fulfill({ json: [{ id: "job", state: "SUCCEEDED", sourceAssetId: null, outputAssetId: "output", toolId: "room-reimagination", media: "image" }] }));
  await page.route("**/api/assets/*/download", route => route.fulfill({ contentType: "image/png", body: png }));
  await page.goto("/");
  await page.getByRole("button", { name: /View result/ }).click();
  await expect(page.getByRole("status")).toContainText("No original image is recorded");
  await expect(page.getByRole("slider")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Download result" })).toBeVisible();
  await page.route("**/api/assets/output/download?attachment=1", route => route.fulfill({
    contentType: "image/png", headers: {"Content-Disposition": 'attachment; filename="result.png"'}, body: png,
  }));
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", {name:"Download result"}).click(),
  ]);
  expect(download.suggestedFilename()).toBe("result.png");
  expect(await download.failure()).toBeNull();
});

test("a failed job reports the recorded unit outcome for its funding source", async ({ page }) => {
  const jobs = [
    { id: "held-test", source: "ACCEPTANCE", settlement: "UNCERTAIN" },
    { id: "paid-unit", source: "PAID", settlement: null },
  ];
  await page.route("**/api/studio/renders?**", route => route.fulfill({json: jobs.map(job => ({
    id: job.id, state: "FAILED", toolId: "room-reimagination", media: "image", waitingForSubmission: false,
  }))}));
  await page.route("**/api/account/usage?**", route => {
    const jobId = new URL(route.request().url()).searchParams.get("jobId");
    const job = jobs.find(row => row.id === jobId);
    return route.fulfill({json: {row: job ? {...job, jobId, state:"FAILED"} : null}});
  });
  await page.goto("/poll");
  await page.getByText("Project renders", {exact:true}).click();
  await page.getByRole("button", {name:/held-tes/}).click();
  await expect(page.getByText(/Test allowance · 1 held/)).toBeVisible();
  await page.getByRole("button", {name:/paid-uni/}).click();
  await expect(page.getByText(/Purchased allowance · 1 released/)).toBeVisible();
});

test("a failed status check retries the same job without another submission", async ({ page }) => {
  let submissions = 0, checks = 0;
  await page.route("**/api/studio/renders", async route => {
    const input = route.request().postDataJSON();
    if (input.action === "status") {
      checks++;
      expect(input.id).toBe("synthetic-job");
      return checks === 1 ? route.fulfill({ status: 502, json: { error: "unavailable" } }) : route.fulfill({ json: { id: "synthetic-job", state: "RUNNING", media: "image", waitingForSubmission: false } });
    }
    submissions++;
    return route.fulfill({ json: { id: "synthetic-job", state: "RUNNING", media: "image", waitingForSubmission: false } });
  });
  await page.clock.install();
  await page.goto("/poll");
  await page.getByRole("checkbox").check();
  await page.locator(".primary-action > button").first().click();
  await page.clock.fastForward(3000);
  await expect(page.getByText(/Could not check or save this result/)).toBeVisible();
  await page.getByRole("button", { name: "Check again" }).click();
  await page.clock.fastForward(3000);
  await expect.poll(() => checks).toBe(2);
  expect(submissions).toBe(1);
});

test("after reload a known running job resumes from authorized history without another submission", async ({ page }) => {
  let submissions = 0, checks = 0;
  const row = { id: "12345678-1234-4123-8123-123456789abc", toolId: "room-reimagination", state: "RUNNING", media: "image", waitingForSubmission: false, sourceAssetId: "source", outputAssetId: null };
  await page.route("**/api/studio/renders**", async route => {
    if (route.request().method() === "GET") {
      const query = new URL(route.request().url()).searchParams;
      expect(query.get("id")).toBe(row.id);
      expect(query.get("projectId")).toBe("project");
      expect(query.get("toolId")).toBe(row.toolId);
      return route.fulfill({ json: [row] });
    }
    const input = route.request().postDataJSON();
    if (input.action === "status") {
      checks++;
      expect(input.id).toBe(row.id);
    } else submissions++;
    return route.fulfill({ json: row });
  });
  await page.clock.install();
  await page.goto("/poll");
  await page.getByRole("checkbox").check();
  await page.locator(".primary-action > button").first().click();
  await expect(page.locator(".primary-action").getByRole("status")).toHaveText("Rendering");
  await page.reload();
  await expect(page.locator(".primary-action").getByRole("status")).toHaveText("Rendering");
  await page.clock.fastForward(3000);
  await expect.poll(() => checks).toBe(1);
  expect(submissions).toBe(1);
});

test("recovery never resumes a job absent from owned project history", async ({ page }) => {
  const id = "12345678-1234-4123-8123-123456789abc";
  let submissions = 0, checks = 0, historyCalls = 0;
  await page.route("**/api/studio/renders**", async route => {
    if (route.request().method() === "GET") {
      historyCalls++;
      return route.fulfill({ json: [] });
    }
    const input = route.request().postDataJSON();
    if (input.action === "status") checks++; else submissions++;
    return route.fulfill({ json: {} });
  });
  await page.addInitScript((jobId) => sessionStorage.setItem("vn-render-recovery:project:room-reimagination", jobId), id);
  await page.clock.install();
  await page.goto("/poll");
  await expect.poll(() => historyCalls).toBeGreaterThan(0);
  await page.clock.fastForward(20000);
  expect(checks).toBe(0);
  expect(submissions).toBe(0);
});

test("recovery never polls or resubmits an unconfirmed submission", async ({ page }) => {
  const id = "12345678-1234-4123-8123-123456789abc";
  let submissions = 0, checks = 0;
  await page.route("**/api/studio/renders**", async route => {
    if (route.request().method() === "GET") return route.fulfill({ json: [{ id, toolId: "room-reimagination", state: "QUEUED", media: "image", waitingForSubmission: true, sourceAssetId: "source", outputAssetId: null }] });
    const input = route.request().postDataJSON();
    if (input.action === "status") checks++; else submissions++;
    return route.fulfill({ json: {} });
  });
  await page.addInitScript((jobId) => sessionStorage.setItem("vn-render-recovery:project:room-reimagination", jobId), id);
  await page.clock.install();
  await page.goto("/poll");
  await expect(page.getByText(/Submission is not confirmed/)).toBeVisible();
  await page.clock.fastForward(20000);
  expect(checks).toBe(0);
  expect(submissions).toBe(0);
});

test("switching projects cannot resume the previous project's stored job", async ({ page }) => {
  const id = "12345678-1234-4123-8123-123456789abc";
  let otherHistory = 0, otherChecks = 0;
  await page.route("**/api/studio/renders**", async route => {
    const request = route.request();
    if (request.method() === "GET") {
      if (new URL(request.url()).searchParams.get("projectId") === "other") otherHistory++;
      return route.fulfill({ json: [] });
    }
    const input = request.postDataJSON();
    if (input.action === "status" && input.projectId === "other") otherChecks++;
    return route.fulfill({ json: { id, toolId: "room-reimagination", state: "RUNNING", media: "image", waitingForSubmission: false, sourceAssetId: "source", outputAssetId: null } });
  });
  await page.clock.install();
  await page.goto("/poll");
  await page.getByRole("checkbox").check();
  await page.locator(".primary-action > button").first().click();
  await expect(page.locator(".primary-action").getByRole("status")).toHaveText("Rendering");
  await page.getByRole("button", { name: "Switch project" }).click();
  await page.clock.fastForward(20000);
  expect(otherHistory).toBe(0);
  expect(otherChecks).toBe(0);
});

test("a late response from the previous project cannot replace the new project's canvas", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let posts = 0;
  await page.route("**/api/studio/renders", async route => {
    posts++;
    const request = route.request().postDataJSON();
    expect(request.projectId).toBe("project");
    await gate;
    return route.fulfill({ json: { id: "old-job", state: "SUCCEEDED", media: "image", sourceAssetId: "old-source", outputAssetId: "old-result", waitingForSubmission: false } });
  });
  await page.goto("/poll");
  await page.getByRole("checkbox").check();
  await page.locator(".primary-action > button").first().click();
  await expect(page.locator(".primary-action > button").first()).toBeDisabled();
  await page.getByRole("button", { name: "Switch project" }).click();
  const response = page.waitForResponse("**/api/studio/renders");
  release();
  await response;
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await expect(page.getByTestId("result")).toBeEmpty();
  await expect.poll(() => posts).toBe(1);
});

test("unconfirmed submissions remain explicit and are not sent automatically", async ({ page }) => {
  let posts = 0;
  await page.route("**/api/studio/renders**", route => {
    if (route.request().method() === "POST") { posts++; return route.fulfill({ status: 500 }); }
    return route.fulfill({ json: [{ id: "uncertain-job", toolId: "room-reimagination", state: "QUEUED", media: "image", waitingForSubmission: true, sourceAssetId: "source", outputAssetId: null }] });
  });
  await page.clock.install();
  await page.goto("/poll");
  await expect(page.getByText("Project renders", {exact:true})).toBeVisible();
  await page.getByText("Project renders", { exact: true }).click();
  await page.getByRole("button", { name: /Queued · uncertai/ }).click();
  await expect(page.getByText("Submission is not confirmed", { exact: false })).toBeVisible();
  await page.clock.fastForward(60000);
  expect(posts).toBe(0);
});
