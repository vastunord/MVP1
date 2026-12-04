import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createRequire } from "node:module";
import { readFile, readdir, mkdtemp, rm, rmdir, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {fileURLToPath} from "node:url";
import { hashPassword } from "better-auth/crypto";
import { seedRenderReport, checkRenderReport, checkRenderReportBrowser } from "./render-report-fixture.mjs";

// Runs the built application against a disposable loopback database. No provider
// keys, user files or existing database URLs are inherited by the child.
const require = createRequire(import.meta.url);
const dev = createRequire(createRequire(require.resolve("prisma/package.json")).resolve("@prisma/dev"));
const { PGlite } = dev("@electric-sql/pglite");
const { PGLiteSocketServer } = dev("@electric-sql/pglite-socket");
const fixturePort=process.env.VN_SUPPORT_FIXTURE_PORT || "3187";
const origin = "http://127.0.0.1:"+fixturePort;
const localOnly = "data:text/javascript," + encodeURIComponent(`
  import {appendFile} from "node:fs/promises";
  import {randomUUID} from "node:crypto";
  const fetchLocal = globalThis.fetch;
  globalThis.fetch = (input, options) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.href === "https://api.resend.com/emails" && options?.method === "POST") {
      const body=JSON.parse(options.body);
      if (!body.to.every(to=>to.endsWith("@example.invalid"))) throw Error("Unexpected fixture recipient");
      return appendFile(process.env.VN_FIXTURE_MAIL,JSON.stringify({...body,key:new Headers(options.headers).get("Idempotency-Key")})+"\\n")
        .then(()=>Response.json({id:randomUUID()}));
    }
    if (url.hostname !== "127.0.0.1") throw Error("External requests are disabled in this fixture");
    return fetchLocal(input, options);
  };`);

test("built support routes authenticate two local users, protect admin operations and record contact and cookie choices", {timeout:120000}, async () => {
  const memory = await PGlite.create(), socket = new PGLiteSocketServer({db:memory, host:"127.0.0.1",port:0,maxConnections:12});
  const mailboxDir=await mkdtemp(join(tmpdir(),"vn-intake-fixture-"));
  const mailbox=join(mailboxDir,"mail.jsonl");
  let server;
  try {
    const dir = new URL("../prisma/migrations/", import.meta.url);
    for (const name of (await readdir(dir,{withFileTypes:true})).filter(e=>e.isDirectory()).map(e=>e.name).sort())
      await memory.exec(await readFile(new URL(name+"/migration.sql",dir),"utf8"));
    const password = randomBytes(24).toString("hex");
    for (const id of ["operator","customer"]) {
      await memory.query('INSERT INTO "User"(id,email,"emailVerified") VALUES ($1,$2,true)',[id,id+"@example.invalid"]);
      await memory.query('INSERT INTO "Workspace"(id,name,"personalOwnerId") VALUES ($1,$2,$1)',[id,"Fixture workspace"]);
      await memory.query('INSERT INTO "Account"(id,"userId","providerId","accountId",password,"updatedAt") VALUES ($1,$1,\'credential\',$1,$2,now())',[id,await hashPassword(password)]);
    }
    await socket.start();
    const port = Number(socket.getServerConn().split(":").at(-1));
    assert.ok(port>0 && port<65536);
    const env = Object.fromEntries(["PATH","Path","SystemRoot","WINDIR","TEMP","TMP","HOME","USERPROFILE"].filter(k=>process.env[k]).map(k=>[k,process.env[k]]));
    server = spawn(process.execPath,["--import",localOnly,"node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port",fixturePort],{
      cwd:new URL("../",import.meta.url),stdio:["ignore","pipe","pipe"],
      env:{...env,NODE_ENV:"production",APP_ENV:"development",VERCEL:"",VERCEL_ENV:"",BETTER_AUTH_URL:origin,
        AUTH_EMAIL_PROVIDER:"resend",AUTH_EMAIL_FROM:"fixture@example.invalid",RESEND_API_KEY:"fixture-disabled",
        SUPPORT_NOTIFICATION_EMAIL:"inbox@example.invalid",NEWSLETTER_ENABLED:"true",NEWSLETTER_TOKEN_SECRET:randomBytes(32).toString("hex"),
        VN_FIXTURE_MAIL:mailbox,AUTH_ACCESS_MODE:"public",SUPPORT_PRIMARY_OPERATOR_SHA256:createHash("sha256").update("operator").digest("hex")+"\r\n",
        BETTER_AUTH_SECRET:randomBytes(32).toString("hex"),DATABASE_URL:`postgresql://postgres@127.0.0.1:${port}/postgres?sslmode=disable`},
    });
    let ready = false;
    server.stdout.on("data",chunk=>{if(/ready in/i.test(chunk.toString()))ready=true;});
    let failure="";
    server.stderr.on("data",chunk=>{failure+=chunk.toString();});
    for(let i=0;i<120 && !ready && server.exitCode===null;i++) await new Promise(resolve=>setTimeout(resolve,250));
    assert.ok(ready && server.exitCode===null,"Fixture application must start on its dedicated loopback port. "+failure.slice(0,600));
    const send = (path,body,cookie,method="POST",site=origin)=>fetch(origin+path,{method,redirect:"manual",
      headers:{"content-type":"application/json",origin:site,...(cookie?{cookie}:{})},body:JSON.stringify(body)});
    async function login(id) {
      const response = await send("/api/auth/sign-in/email",{email:id+"@example.invalid",password});
      assert.equal(response.status,200,"local verified sign-in");
      const cookie = response.headers.getSetCookie().map(c=>c.split(";")[0]).join("; ");
      assert.ok(cookie); return cookie;
    }
    const input = {id:randomUUID(),name:"Fixture",email:"visitor@example.invalid",phone:"",message:"Can you help with a renovation?",
      topic:"support",locale:"en",permission:true,policy:"contact-reply-v1"};
    await memory.exec(`INSERT INTO "RateLimit"(id,"key",count,"lastRequest") VALUES ('unrelated','login-fixture',2,0),('expired','vn:intake:contact:0:global',7,0)`);
    assert.equal((await send("/api/contact",input,null,"POST","https://example.invalid")).status,403);
    assert.equal((await send("/api/contact",{...input,permission:false})).status,400);
    const firstIntake = await send("/api/contact",input);
    assert.equal(firstIntake.status,201,"support intake; fixture socket " + JSON.stringify(socket.getStats()));
    assert.equal((await send("/api/contact",input)).status,201);
    const messages=async()=>(await readFile(mailbox,"utf8")).trim().split("\n").map(line=>JSON.parse(line));
    assert.deepEqual((await messages()).map(m=>[m.to[0],m.key]),[["inbox@example.invalid","support-"+input.id]]);
    assert.equal((await send("/api/newsletter",{email:"subscriber@example.invalid",consent:true,locale:"en"})).status,202);
    const confirmation=(await messages()).find(m=>m.to[0]==="subscriber@example.invalid");
    const token=new URL(confirmation.text.split("\n").find(line=>line.startsWith(origin+"/en/newsletter/confirm#"))).hash.slice(1);
    assert.equal((await send("/api/newsletter/confirm",{token})).status,200);
    const notice=(await messages()).find(m=>m.subject==="Vastu Nord · Newsletter confirmed");
    assert.deepEqual(notice.to,["inbox@example.invalid"]);
    assert.match(notice.key,/^newsletter-confirmed-/);assert.ok(!notice.text.includes(token));
    assert.equal((await send("/api/contact",{...input,message:"Different content for same ID."})).status,409);
    const choice = {id:randomUUID(),version:1,marketing:false,statistics:false,decidedAt:new Date().toISOString()};
    assert.equal((await send("/api/privacy/choices",choice)).status,201);
    assert.equal((await send("/api/privacy/choices",choice)).status,200);
    assert.equal((await send("/api/privacy/choices",{...choice,marketing:true})).status,409);
    const operator = await login("operator"), customer = await login("customer");
    const adminEntry=await fetch(origin+"/admin/contacts",{redirect:"manual"});
    assert.equal(adminEntry.status,307);
    const signIn=new URL(adminEntry.headers.get("location"),origin);
    assert.match(signIn.pathname,/\/login$/);assert.equal(signIn.searchParams.get("returnTo"),"/admin/contacts");
    assert.match(adminEntry.headers.get("cache-control"),/no-store/);
    for(const [cookie,status] of [[null,401],[customer,403],[operator,200]]){
      const res=await send("/api/admin/support/report",{tab:"enquiries",search:"visitor"},cookie);
      assert.equal(res.status,status);assert.equal((await res.text()).includes(input.email),status===200);
    }
    assert.equal((await send("/api/admin/support/report",{tab:"enquiries"},operator,"POST","https://example.invalid")).status,403);
    assert.equal((await send("/api/admin/support/report",{tab:"secret"},operator)).status,400);
    for(const tab of ["newsletter","activity","prana"]){
      const res=await send("/api/admin/support/report",{tab},operator);
      assert.equal(res.status,200,tab+" report");const report=await res.json();
      assert.equal(report.filtered,tab==="newsletter"?1:0);assert.ok(!JSON.stringify(report).includes(input.email));
    }
    assert.equal((await send("/api/admin/support/report",{tab:"transactions"},operator)).status,400);
    await seedRenderReport(memory);
    const dashboardPath=origin+"/api/admin/support/dashboard";
    for (const [cookie,status] of [[null,401],[customer,403],[operator,200]]) {
      const res=await fetch(dashboardPath,{headers:cookie?{cookie}:{}});
      assert.equal(res.status,status);
      assert.match(res.headers.get("cache-control"),/no-store/);
      const content=await res.text();
      assert.doesNotMatch(content,/visitor@example.invalid|render@example.invalid|report-job-01/);
      if(status!==200) continue;
      const snapshot=JSON.parse(content);
      assert.equal(snapshot.days.length,7);
      assert.equal(snapshot.days.reduce((sum,day)=>sum+day.renders,0),25);
      assert.equal(snapshot.completedRenders,2);
      assert.equal(snapshot.stoppedRenders,1);
      assert.equal(snapshot.newEnquiries,0);
      const since=new URLSearchParams({since:new Date(Date.now()-60*60*1000).toISOString()});
      const recent=await fetch(dashboardPath+"?"+since,{headers:{cookie}});
      const counts=await recent.json();
      assert.equal(counts.newEnquiries,1);
      assert.equal(counts.newSubscribers,1);
    }
    assert.equal((await fetch(dashboardPath+"?since=invalid",{headers:{cookie:operator}})).status,400);
    if(process.env.VN_SUPPORT_BROWSER_EXECUTABLE)
      await checkRenderReportBrowser(origin,operator,process.env.VN_SUPPORT_BROWSER_EXECUTABLE);
    for(const [cookie,status] of [[null,401],[customer,403]]){
      for(const format of [undefined,"csv"]){
        const res=await send("/api/admin/support/report",{tab:"activity",format},cookie);
        assert.equal(res.status,status);
        assert.match(res.headers.get("cache-control"),/no-store/);
        assert.doesNotMatch(await res.text(),/report-job-01|render@example.invalid/);
      }
    }
    await checkRenderReport(async filter=>{
      const reply=await send("/api/admin/support/report",filter,operator);
      assert.equal(reply.status,200,JSON.stringify(filter));
      assert.match(reply.headers.get("cache-control"),/no-store/);
      return filter.format==="csv"?reply.text():reply.json();
    }, anchor=>memory.query(`UPDATE "Verification" SET "expiresAt"=now()-interval '1 second' WHERE id=$1`,
      ["vn:studio-mail:render-contact:"+anchor]),async asset=>{
      await memory.query(`UPDATE "AuditEvent" SET "occurredAt"=now()-interval '31 days' WHERE id=$1`,
        ["studio-private-ready:"+asset]);
      await memory.query(`UPDATE "Asset" SET state='DELETED' WHERE id=$1`,[asset]);
    }, requestId=>memory.query(`UPDATE "Verification" SET "expiresAt"=now()-interval '1 second' WHERE id=$1`,
      ["vn:studio-render:brief:"+requestId]));
    for(const cookie of [null,customer]){
      const res=await send("/api/admin/support/construction-copy",{jobId:"report-job-01",contactId:input.id},cookie);
      assert.equal(res.status,503,"Production-only master route stays closed in this local fixture");
      assert.doesNotMatch(res.headers.get("content-type")??"",/image\//);
    }
    // These columns hold UTC without timezone. Oslo's clock change on October 25,
    // 2026 makes this local report date 25 hours, from 22:00Z to 23:00Z.
    for(const [index,utc] of ["2026-10-24 21:59:59","2026-10-24 22:00:00","2026-10-25 22:59:59","2026-10-25 23:00:00"].entries()){
      await memory.query('INSERT INTO "NewsletterSubscriber"(id,email,locale,"consentVersion",source,"requestedAt") VALUES ($1,$2,\'en\',\'fixture\',\'fixture\',$3)',[randomUUID(),"dst"+index+"@example.invalid",utc]);
    }
    const dst=await send("/api/admin/support/report",{tab:"newsletter",search:"dst",from:"2026-10-25",to:"2026-10-25",ascending:true},operator);
    assert.equal(dst.status,200);
    assert.deepEqual((await dst.json()).rows.map(r=>r.name),["dst1@example.invalid","dst2@example.invalid"]);
    const noMatch=await send("/api/admin/support/report",{tab:"enquiries",from:"2001-01-01",to:"2001-01-01"},operator);
    const filtered=await noMatch.json();assert.equal(filtered.total,1);assert.equal(filtered.filtered,0);assert.deepEqual(filtered.rows,[]);
    const csv=await send("/api/admin/support/report",{tab:"enquiries",format:"csv",search:"renovation"},operator);
    assert.equal(csv.status,200);assert.match(csv.headers.get("Content-Type"),/text\/csv/);assert.ok((await csv.text()).includes(input.email));
    assert.equal((await send("/api/admin/support/summary",{language:"en"},null)).status,401);
    assert.equal((await send("/api/admin/support/summary",{language:"en"},customer)).status,403);
    assert.equal((await send("/api/admin/support/summary",{language:"en"},operator,"POST","https://example.invalid")).status,403);
    assert.equal((await send("/api/admin/support/summary",{language:"en"},operator)).status,503,"missing AI configuration never generates a summary");
    for(const [cookie,status] of [[null,401],[customer,403],[operator,200]]) {
      const answer=await fetch(origin+"/api/admin/support?section=enquiries&format=records",{headers:cookie?{cookie}:{}});
      assert.equal(answer.status,status); assert.match(answer.headers.get("cache-control"),/no-store/);
      assert.equal((await answer.text()).includes(input.email),status===200);
    }
    const conversations=await fetch(origin+"/api/admin/support?section=prana&format=records",{headers:{cookie:operator}});
    assert.equal(conversations.status,200);assert.ok(!(await conversations.text()).includes(input.email));
    for(const [cookie,status] of [[null,401],[customer,403],[operator,200]]) {
      const answer=await fetch(origin+"/api/admin/support",{headers:cookie?{cookie}:{}});
      assert.equal(answer.status,status);
      assert.match(answer.headers.get("cache-control"),/no-store/);
      const body=await answer.text(); assert.ok(!body.includes(input.email));
      if(status===200) assert.match(body,/newEnquiries,1/);
    }
    assert.equal((await send("/api/admin/support",{id:input.id,role:"admin"},customer,"PATCH")).status,403);
    assert.equal((await send("/api/admin/support",{id:input.id},operator,"PATCH","https://example.invalid")).status,403);
    assert.equal((await send("/api/admin/support",{id:input.id},operator,"PATCH")).status,200);
    assert.equal((await send("/api/admin/support",{id:input.id},operator,"PATCH")).status,200);
    assert.equal(Number((await memory.query('SELECT count(*) AS n FROM "AuditEvent" WHERE action=\'support.enquiry.resolved\'')).rows[0].n),1);
    assert.equal((await memory.query('SELECT "resolvedBy","notifiedAt" FROM "SupportRequest"')).rows[0].resolvedBy,"operator");
    assert.ok((await memory.query('SELECT "notifiedAt" FROM "SupportRequest"')).rows[0].notifiedAt);
    const adminPage = await fetch(origin+"/app/support-admin?closed=1",{headers:{cookie:operator}});
    assert.equal(adminPage.status,200); assert.ok((await adminPage.text()).includes(input.email));
    const ordinary = await fetch(origin+"/app/support-admin?closed=1",{headers:{cookie:customer}});
    assert.ok(!(await ordinary.text()).includes(input.email));
    if(process.env.VN_REPORT_VISUAL==="1"){
      const {chromium}=await import("@playwright/test");
      const output=new URL("../../../tmp/visual-audit/reporting-workspace/",import.meta.url);
      await mkdir(output,{recursive:true});
      const browser=await chromium.launch({channel:"msedge",headless:true});
      try{
        for(const [screen,lang,theme,width] of [["desktop","en","dark",1440],["mobile","nb","light",390]]){
          const context=await browser.newContext({viewport:{width,height:900},reducedMotion:"reduce"});
          await context.addCookies([{name:"vn-theme",value:theme,url:origin}]);
          await context.addCookies(operator.split("; ").map(pair=>{
            const at=pair.indexOf("=");return {name:pair.slice(0,at),value:pair.slice(at+1),url:origin};
          }));
          const page=await context.newPage();
          await page.goto(origin+"/admin/contacts?lang="+lang);
          const input=page.getByRole("searchbox");
          const enquiries=page.getByRole("button",{name:lang==="en"?"Enquiries":"Henvendelser",exact:true});
          await enquiries.click();await page.waitForFunction(()=>document.querySelector(".vn-report-browser")?.getAttribute("aria-busy")==="false");
          await input.fill("visitor");await input.press("Enter");
          await page.getByRole("cell",{name:/Fixture/}).waitFor();
          assert.equal(await page.locator("html").evaluate(el=>el.scrollWidth<=innerWidth),true);
          assert.equal(await page.locator(".vn-visitor-dock").count(),0,"Marketing controls must not cover private report filters");
          await page.screenshot({path:join(fileURLToPath(output),screen+".png"),fullPage:true});
          await context.close();
        }
      }finally{await browser.close();}
    }
    for(let i=0;i<2;i++) assert.equal((await send("/api/contact",{...input,id:randomUUID()})).status,201);
    assert.equal((await send("/api/contact",{...input,id:randomUUID()})).status,429);
    assert.equal((await memory.query('SELECT count FROM "RateLimit" WHERE id=\'unrelated\'')).rows[0].count,2);
    assert.equal((await memory.query('SELECT id FROM "RateLimit" WHERE id=\'expired\'')).rows.length,0);
    const extraId=randomUUID(), privatePranaId="vn:prana:activity:"+"f".repeat(64);
    await memory.query(`INSERT INTO "SupportRequest"(id,name,email,locale,topic,message,"policyVersion","createdAt")
      VALUES ($1,'Additional renders','renders@example.invalid','en','support','Request five more','render-allowance-v1',now())`,[extraId]);
    await memory.query(`INSERT INTO "Verification"(id,identifier,value,"expiresAt","createdAt","updatedAt")
      VALUES ($1,'en','2',now()+interval '1 day',now(),now())`,[privatePranaId]);
    const prana=await send("/api/admin/support/report",{tab:"prana"},operator);
    assert.equal(prana.status,200);
    const pranaReport=await prana.json();
    assert.deepEqual(pranaReport.rows.map(row=>[row.status,row.turns,row.email]),[["recorded",2,""]]);
    const report=async()=>{
      const result=await send("/api/admin/support/report",{tab:"allowance"},operator);
      assert.equal(result.status,200);
      return (await result.json()).rows[0];
    };
    assert.equal((await report()).status,"open");
    assert.match((await report()).customerId,/^VN-[a-f0-9]{24}$/);
    const approve=(cookie)=>send("/api/admin/support",{id:extraId,action:"approve-renders"},cookie,"PATCH");
    assert.equal((await approve(customer)).status,403);
    assert.equal((await approve(operator)).status,200);
    assert.equal((await approve(operator)).status,200);
    assert.equal((await report()).status,"approved");
    const quota = await memory.query('SELECT count FROM "RateLimit" WHERE "key" LIKE \'vn:intake:contact:%:global\'');
    assert.equal(quota.rows[0].count,5,"a client refusal must roll back its temporary global reservation");
  } finally {
    if(server && server.exitCode===null){ const ended=once(server,"exit"); server.kill(); await ended; }
    await socket.stop(); await memory.close();
    await rm(mailbox,{force:true}); await rmdir(mailboxDir);
  }
});
