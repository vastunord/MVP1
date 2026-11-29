// Read-only customer checks except for two explicitly requested Groq consultations.
// Emits statuses/counts only. No access URLs, private identifiers or provider secrets.
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const origin = "https://vastunord-web.vercel.app";
const browser = await chromium.launch({channel:"msedge",headless:true});
const evidence = {at:new Date().toISOString(), origin, http:{}, visitorReplies:{}};
try {
  const context = await browser.newContext({baseURL:origin,reducedMotion:"reduce",serviceWorkers:"block"});
  const page=await context.newPage();
  const response=await page.goto("/app/",{waitUntil:"domcontentloaded"});
  assert.equal(response?.status(),200);
  const links=page.locator('a[href^="/app/tools/"]');
  const routes=[...new Set(await links.evaluateAll(nodes=>nodes.map(link=>link.getAttribute("href").split("?")[0])))];
  assert.equal(routes.length,17);
  for(const route of routes) assert.equal((await context.request.get(route)).status(),200);
  evidence.publicToolRoutes=routes.length;
  await page.goto("/en");
  const hero = page.locator(".photo-hero");
  await hero.locator(".hero-room img").evaluate(async image => { await image.decode(); });
  const featuredRoutes = [];
  const next = hero.getByRole("button", {name:"Next workflow"});
  for (let i=0; i<routes.length; i++) {
    const link = hero.locator(".hero-tool-link");
    featuredRoutes.push(await link.getAttribute("href"));
    await link.locator("img").evaluate(async image => { await image.decode(); });
    await next.focus();
    await next.press("Enter");
  }
  assert.deepEqual([...new Set(featuredRoutes)].sort(), [...routes].sort());
  assert.equal(await hero.locator(".hero-tool-link").getAttribute("href"),featuredRoutes[0]);
  evidence.bannerWorkflowLinks=featuredRoutes.length;
  for(const route of ["/","/en","/faq","/en/faq","/robots.txt","/sitemap.xml","/api/projects",
    "/api/account/export","/api/account/workspace","/api/account/usage","/api/billing","/api/internal/render-reconcile","/api/internal/billing-renewals"]) {
    evidence.http[route]=(await context.request.get(route)).status();
  }
  await page.goto("/en/faq");
  evidence.faqEntries=await page.locator("main details").count();
  if (process.argv.includes("--consult")) {
    for (const [language,question,terms] of [
      ["en","What kind of lamp would help in a small reading corner?",/lamp|light|reading/i],
      ["nb-NO","Hvilken lampe passer til en liten lesekrok?",/lamp|lys|lese/i],
    ]) {
      const reply=await context.request.post("/api/prana",{headers:{Origin:origin},data:{language,question}});
      const body=await reply.json().catch(()=>({}));
      evidence.visitorReplies[language]={status:reply.status(),meaningful:body.kind==="home" && typeof body.answer==="string" && terms.test(body.answer)};
    }
  }
  console.log(JSON.stringify(evidence));
  assert(Object.entries(evidence.http).filter(([path])=>!path.startsWith("/api/")).every(([,code])=>code===200));
  assert([401,503].includes(evidence.http["/api/projects"]));
  assert([401,503].includes(evidence.http["/api/account/export"]));
  for(const route of ["/api/account/workspace","/api/account/usage","/api/billing"])assert.equal(evidence.http[route],401);
  assert.equal(evidence.http["/api/internal/render-reconcile"],401);
  assert([401,404].includes(evidence.http["/api/internal/billing-renewals"]));
  assert.equal(evidence.faqEntries,26);
  assert(Object.values(evidence.visitorReplies).every(reply=>reply.meaningful));
} finally { await browser.close(); }
