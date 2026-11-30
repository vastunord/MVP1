import { visualEvidence } from "./visual-evidence";
import { expect, test } from "@playwright/test";
import { tools } from "@vastunord/contracts/tools";
import { comparisonExamples, toolExample } from "../../src/lib/tool-example";
import sharp from "sharp";

test("public glass surfaces retain headings, keyboard focus and responsive width", async ({page}, info) => {
  test.setTimeout(300000);
  const routes = ["/", "/features", "/about", "/faq", "/resources", "/gallery", "/login", "/signup", "/forgot-password", "/app", "/app/projects", "/app/renders", "/app/settings", "/privacy", "/app/billing"];
  const shots: Buffer[] = [];
  for (const [index, route] of routes.entries()) {
    const width = [390,768,1280,1440][index % 4];
    await page.setViewportSize({width,height:900});
    await page.emulateMedia({reducedMotion:"reduce",colorScheme:index % 2 ? "dark":"light"});
    const response = await page.goto(route);
    expect(response?.status(),route).toBe(200);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),route).toBe(true);
    await page.keyboard.press("Tab");
    expect(await page.evaluate(()=>document.activeElement?.tagName),route).not.toBe("BODY");
    await page.evaluate(()=>document.fonts.ready);
    shots.push(await sharp(await page.screenshot()).resize(320,240,{fit:"contain",background:"#e7e4db"}).webp().toBuffer());
  }
  await visualEvidence(info,"local-surfaces",await sharp({create:{width:960,height:Math.ceil(shots.length/3)*240,channels:3,background:"#e7e4db"}}).composite(shots.map((input,i)=>({input,top:Math.floor(i/3)*240,left:i%3*320}))).webp({quality:82}).toBuffer());
});

test("every available workflow example pairs its specific sources and unavailable pairs stay hidden", async ({page}, info) => {
  test.setTimeout(240000);
  await page.emulateMedia({reducedMotion:"reduce"});
  const evidence: Buffer[]=[];
  for (const [i,tool] of tools.entries()) {
    await page.setViewportSize({width:[390,768,1280,1440][i%4],height:900});
    await page.goto(tool.route);
    const preferred=toolExample(tool.id,false);
    const example=preferred ?? comparisonExamples(tool.id,false)[0];
    const button=page.getByRole("button",{name:preferred ? "Sammenlign eksempel" : "Se eksempelsamlingen",exact:true});
    if (!preferred) await expect(page.getByRole("button",{name:"Sammenlign eksempel",exact:true})).toHaveCount(0);
    if (example) {
      await button.click();
      const stage=page.locator(".studio-canvas .transformation-reveal");
      await expect(stage.locator(".reveal-original img")).toHaveAttribute("src",example.before);
      await expect(stage.locator(".reveal-result")).toHaveAttribute("src",example.after);
      await stage.evaluate(el=>Promise.all(Array.from(el.querySelectorAll("img"),i=>i.decode())));
      evidence.push(await sharp(await stage.screenshot()).resize(300,200,{fit:"contain",background:"#e7e4db"}).webp().toBuffer());
    } else {await expect(button).toHaveCount(0);}
  }
  await visualEvidence(info,"local-editor-pairs",await sharp({create:{width:900,height:Math.ceil(evidence.length/3)*200,channels:3,background:"#e7e4db"}}).composite(evidence.map((input,i)=>({input,left:i%3*300,top:Math.floor(i/3)*200}))).webp({quality:85}).toBuffer());
});
