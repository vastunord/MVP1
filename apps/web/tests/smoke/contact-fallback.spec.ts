import { expect, test } from "@playwright/test";
import { enquiryImproveVersion } from "../../src/lib/render-processing-consent";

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
    await form.locator("input[name=givenName]").fill("Studio");
    await form.locator("input[name=familyName]").fill("Fixture");
    await form.locator("input[autocomplete=email]").fill("fixture@example.invalid");
    await form.locator("textarea").fill("I have a question about the living room.");
    await form.locator("input[name=permission]").check();
    await form.locator("button[type=submit]").click();
    await expect(form.getByRole("alert")).toBeVisible();
    await form.locator("button[type=submit]").click();
    await expect(form.getByRole("status")).toContainText(en?"Your enquiry is in our inbox":"Henvendelsen er mottatt");
    expect(posts).toHaveLength(2);
    expect(posts[0]).toEqual(posts[1]);
    expect(posts[0]).toMatchObject({name:"Studio Fixture",email:"fixture@example.invalid",phone:"",topic:"partnership", permission:true, policy:"contact-reply-v1"});
  });
}

test("contact improvement sends only the description and retains the draft if a session expires", async ({page}) => {
  const bodies: unknown[] = [];
  await page.route("**/api/studio/improve", async route => {
    bodies.push(route.request().postDataJSON());
    await route.fulfill({status:bodies.length === 1 ? 401 : 200,
      json:bodies.length === 1 ? {error:"Verified sign-in required"} : {kind:"home",answer:"I would like help creating a warm, layered living room. Could you advise me?"}});
  });
  await page.goto("/en/contact");
  const form = page.locator("#contact-form");
  await form.locator("input[name=givenName]").fill("Private");
  await form.locator("input[name=familyName]").fill("Contact");
  await form.locator("input[autocomplete=email]").fill("private@example.invalid");
  await form.getByRole("textbox",{name:"Message",exact:true}).fill("Warm layers for the room");
  await form.getByRole("button",{name:"Improve with Prāṇa"}).click();
  await expect(form.getByRole("status").filter({hasText:"session could not be verified"})).toBeVisible();
  await expect(form.getByRole("textbox",{name:"Message",exact:true})).toHaveValue("Warm layers for the room");
  await form.getByRole("button",{name:"Improve with Prāṇa"}).click();
  await expect(form.getByRole("textbox",{name:"Message",exact:true})).toHaveValue("I would like help creating a warm, layered living room. Could you advise me?");
  expect(bodies).toEqual(Array(2).fill({question:"Warm layers for the room",language:"en",purpose:"enquiry",permission:enquiryImproveVersion}));
});

for (const en of [false, true]) {
  test(`contact tools are inline, named and preserve the visitor's enquiry · ${en ? "en" : "nb"}`, async ({page}) => {
    const original = en ? "my render wont download can you help me" : "jeg får ikke lastet ned bildet mitt kan dere hjelpe";
    const improved = en ? "I cannot download my render. Could you help me?" : "Jeg får ikke lastet ned bildet mitt. Kan dere hjelpe meg?";
    const bodies: Record<string, unknown>[] = [];
    await page.route("**/api/studio/improve", async route => {
      bodies.push(route.request().postDataJSON());
      await route.fulfill({status:200,json:{kind:"home",answer:improved}});
    });
    await page.goto((en ? "/en" : "") + "/contact");
    const form = page.locator("#contact-form form");
    await expect(form.getByRole("textbox",{name:en?"First Name":"Fornavn",exact:true})).toBeVisible();
    await expect(form.getByRole("textbox",{name:en?"Last Name":"Etternavn",exact:true})).toBeVisible();
    await expect(form.locator("details, summary")).toHaveCount(0);
    const editor = form.locator(".vn-support-message-editor");
    const improve = editor.getByRole("button",{name:en?"Improve with Prāṇa":"Forbedre med Prāṇa",exact:true});
    const mic = editor.getByRole("button",{name:en?/Dictat/:/Dikter/});
    await expect(improve.locator("img")).toHaveAttribute("src","/brand/prana.svg");
    await expect(mic.locator("svg")).toBeVisible();
    await improve.focus();
    await expect(improve.locator(".vn-support-tool-tip")).toBeVisible();
    await expect(form.locator(".vn-support-writing-help")).toContainText(en ? "Rewriting sends only the draft" : "Bare meldingsutkastet sendes ved omskriving");
    await editor.locator("textarea").fill(original);
    await improve.click();
    await expect(editor.locator("textarea")).toHaveValue(improved);
    expect(bodies).toEqual([{question:original,language:en?"en":"nb-NO",purpose:"enquiry",permission:enquiryImproveVersion}]);
    const area = (await editor.locator("textarea").boundingBox())!;
    const microphone = (await mic.boundingBox())!;
    expect(microphone.x).toBeGreaterThan(area.x+area.width/2);
    expect(microphone.y).toBeGreaterThan(area.y+area.height/2-8);
    expect(microphone.x+microphone.width).toBeLessThanOrEqual(area.x+area.width);
    expect(microphone.y+microphone.height).toBeLessThanOrEqual(area.y+area.height);
    const undo = editor.getByRole("button",{name:en?"Undo improvement":"Angre forbedring",exact:true});
    await undo.click();
    await expect(editor.locator("textarea")).toHaveValue(original);
    await expect(undo).toHaveCount(0);
    await improve.click();
    await expect(editor.locator("textarea")).toHaveValue(improved);
    await editor.locator("textarea").fill(original+".");
    await expect(undo).toHaveCount(0);
  });
}

test("sharing a Prāṇa question prefills only the local editable contact draft",async({page})=>{
  await page.addInitScript(()=>sessionStorage.setItem("vn:prana-support-draft:v1",JSON.stringify({text:"How would I light a reading room?",createdAt:Date.now()})));
  const posts:unknown[]=[];
  await page.route("**/api/contact",route=>{posts.push(route.request().postDataJSON());return route.fulfill({status:201,json:{status:"received"}})});
  await page.goto("/en/contact?topic=support&source=prana#contact-form");
  await expect(page.locator("#contact-form textarea")).toHaveValue("How would I light a reading room?");
  expect(await page.evaluate(()=>sessionStorage.getItem("vn:prana-support-draft:v1"))).toBeNull();
  expect(posts.length).toBe(0);
  await page.locator("#contact-form textarea").fill("Please help with lighting near my sofa.");
  await page.locator("#contact-form input[name=givenName]").fill("Test");
  await page.locator("#contact-form input[name=familyName]").fill("Contact");
  await page.locator("#contact-form input[autocomplete=email]").fill("test@example.invalid");
  await page.locator("#contact-form input[name=permission]").check();
  await page.locator("#contact-form button[type=submit]").click();
  await expect.poll(()=>posts.length).toBe(1);
  expect(posts[0]).toMatchObject({source:"prana",message:"Please help with lighting near my sofa."});
});

test("contact country and domain controls submit one normalized phone and full email",async({page})=>{
  const posts:unknown[]=[];
  await page.route("**/api/contact",route=>{
    posts.push(route.request().postDataJSON());
    return route.fulfill({status:posts.length===1?503:201,json:{status:posts.length===1?"unavailable":"received"}});
  });
  await page.goto("/en/contact", {waitUntil:"networkidle"});
  const form=page.locator("#contact-form form");
  await form.getByLabel("First Name").fill("Ada");
  await form.getByLabel("Last Name").fill("Lovelace");
  await form.getByLabel("Country or region").selectOption("US");
  await form.getByLabel(/Contact No/).fill("202 555 0104");
  await form.getByLabel("Email address").fill("ada+studio");
  await form.getByLabel("Email domain",{exact:true}).selectOption("gmail.com");
  await form.getByLabel("Message",{exact:true}).fill("Please help with the reading corner.");
  await form.locator("input[name=permission]").check();
  await form.getByRole("button",{name:"Send message"}).click();
  await expect(form.getByRole("alert")).toBeVisible();
  await form.getByLabel("Email domain",{exact:true}).selectOption("custom");
  await form.getByLabel("Custom email domain").fill("mail.example.org");
  await form.getByRole("button",{name:"Send message"}).click();
  await expect.poll(()=>posts.length).toBe(2);
  expect(posts[0]).toMatchObject({name:"Ada Lovelace",phone:"+12025550104",email:"ada+studio@gmail.com"});
  expect(posts[1]).toMatchObject({name:"Ada Lovelace",phone:"+12025550104",email:"ada+studio@mail.example.org"});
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
