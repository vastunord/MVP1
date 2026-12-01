import { expect, test } from "@playwright/test";

for (const en of [false,true]) {
  test(`contact topic, acknowledgement and safe retry · ${en ? "en" : "nb"}`, async ({page}) => {
    const posts: Record<string, unknown>[] = [];
    await page.route("**/api/contact", async route => {
      posts.push(route.request().postDataJSON());
      await route.fulfill({status:posts.length === 1 ? 503 : 201, json:{status:posts.length === 1 ? "unavailable" : "received"}});
    });
    await page.goto((en?"/en":"")+"/contact?topic=watermark#contact-form");
    const form = page.locator("#contact-form");
    await expect(page.locator("#contact-paths .vn-contact-path-photo")).toHaveCount(5);
    await expect(form.locator('a[href="/app/"]')).toHaveCount(0);
    await expect(form.locator(".mp-kicker")).toHaveText(en?"Watermark":"Vannmerke");
    await page.getByRole("link",{name:en?/^Partnerships/:/^Samarbeid/}).click();
    await expect(form.locator(".mp-kicker")).toHaveText(en?"Partnerships":"Samarbeid");
    await expect(form.locator("textarea")).toHaveValue(en?"I would like to partner on ":"Jeg ønsker å samarbeide om ");
    await form.locator("input[name=name]").fill("Studio fixture");
    await form.locator("input[name=email]").fill("fixture@example.invalid");
    await form.locator("textarea").fill("I have a question about the living room.");
    await form.locator("input[name=permission]").check();
    await form.locator("button[type=submit]").click();
    await expect(form.getByRole("alert")).toBeVisible();
    await form.locator("button[type=submit]").click();
    await expect(form.getByRole("status")).toContainText(en?"Your enquiry is in our inbox":"Henvendelsen er mottatt");
    expect(posts).toHaveLength(2);
    expect(posts[0]).toEqual(posts[1]);
    expect(posts[0]).toMatchObject({topic:"partnership", permission:true, policy:"contact-reply-v1"});
  });
}

test("contact improvement sends only the description and retains the draft if a session expires", async ({page}) => {
  const bodies: unknown[] = [];
  await page.route("**/api/studio/improve", async route => {
    bodies.push(route.request().postDataJSON());
    await route.fulfill({status:bodies.length === 1 ? 401 : 200,
      json:bodies.length === 1 ? {error:"Verified sign-in required"} : {kind:"home",answer:"A warm, layered living room."}});
  });
  await page.goto("/en/contact");
  const form = page.locator("#contact-form");
  await form.locator("input[name=name]").fill("Private contact");
  await form.locator("input[name=email]").fill("private@example.invalid");
  await form.getByRole("textbox",{name:"Message",exact:true}).fill("Warm layers for the room");
  await form.getByRole("button",{name:"Improve with Prana"}).click();
  await expect(form.getByRole("status")).toContainText("session could not be verified");
  await expect(form.getByRole("textbox",{name:"Message",exact:true})).toHaveValue("Warm layers for the room");
  await form.getByRole("button",{name:"Improve with Prana"}).click();
  await expect(form.getByRole("textbox",{name:"Message",exact:true})).toHaveValue("A warm, layered living room.");
  expect(bodies).toEqual(Array(2).fill({question:"Warm layers for the room",language:"en",purpose:"enquiry"}));
});

test("sharing a Prana question prefills only the local editable contact draft",async({page})=>{
  await page.addInitScript(()=>sessionStorage.setItem("vn:prana-support-draft:v1",JSON.stringify({text:"How would I light a reading room?",createdAt:Date.now()})));
  const posts:unknown[]=[];
  await page.route("**/api/contact",route=>{posts.push(route.request().postDataJSON());return route.fulfill({status:201,json:{status:"received"}})});
  await page.goto("/en/contact?topic=support&source=prana#contact-form");
  await expect(page.locator("#contact-form textarea")).toHaveValue("How would I light a reading room?");
  expect(await page.evaluate(()=>sessionStorage.getItem("vn:prana-support-draft:v1"))).toBeNull();
  expect(posts.length).toBe(0);
  await page.locator("#contact-form textarea").fill("Please help with lighting near my sofa.");
  await page.locator("#contact-form input[name=name]").fill("Test");
  await page.locator("#contact-form input[name=email]").fill("test@example.invalid");
  await page.locator("#contact-form input[name=permission]").check();
  await page.locator("#contact-form button[type=submit]").click();
  await expect.poll(()=>posts.length).toBe(1);
  expect(posts[0]).toMatchObject({source:"prana",message:"Please help with lighting near my sofa."});
});

test("offline cookie decision stays effective and synchronizes once under its original receipt on reload", async ({page}) => {
  const receipts: Record<string, unknown>[] = [];
  await page.route("**/api/privacy/choices", async route => {
    receipts.push(route.request().postDataJSON());
    await route.fulfill({status:receipts.length === 1 ? 503 : 201,json:{status:receipts.length === 1 ? "unavailable" : "recorded"}});
  });
  await page.goto("/en/contact");
  await page.getByRole("button",{name:"Reject optional",exact:true}).click();
  await expect.poll(()=>receipts.length).toBe(1);
  await expect.poll(()=>page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith("vn-pending-privacy-receipt:")))).toBe(true);
  await page.reload();
  await expect.poll(()=>receipts.length).toBe(2);
  expect(receipts[0]).toEqual(receipts[1]);
  expect(receipts[0]).toMatchObject({version:1,statistics:false,marketing:false});
  await expect.poll(()=>page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith("vn-pending-privacy-receipt:")))).toBe(false);
  await expect(page.getByRole("button",{name:"Reject optional",exact:true})).toHaveCount(0);
});
