import assert from "node:assert/strict";
import {readdir, readFile} from "node:fs/promises";
import {createRequire} from "node:module";
import test from "node:test";
import {readFundingTerms, provisionNoncommercialBudget, restrictedSupplierLedger} from "../scripts/noncommercial-budget.mjs";

const require = createRequire(import.meta.url);
const dev = createRequire(createRequire(require.resolve("prisma/package.json")).resolve("@prisma/dev"));
const {PGlite} = dev("@electric-sql/pglite");
// A local contract fixture. Production has no default allocation or dates.
const terms = {MNML_NONCOMMERCIAL_BUDGET_ID:"noncommercial-fixture", MNML_NONCOMMERCIAL_MAX_ATTEMPTS:"3",
  MNML_NONCOMMERCIAL_MAX_SPEND_MICROUSD:"198000",MNML_NONCOMMERCIAL_STARTS_AT:"2026-01-01T00:00:00Z",
  MNML_NONCOMMERCIAL_EXPIRES_AT:"2099-01-01T00:00:00.000Z"};

test("operator requires explicit finite integer caps, absolute dates and disjoint funding identity",()=>{
  assert.equal(readFundingTerms(terms).cap,"198000");
  for (const key of Object.keys(terms)) assert.throws(()=>readFundingTerms({...terms,[key]:undefined}));
  for (const change of [
    {MNML_NONCOMMERCIAL_MAX_ATTEMPTS:"0"}, {MNML_NONCOMMERCIAL_MAX_ATTEMPTS:"2147483648"},
    {MNML_NONCOMMERCIAL_MAX_SPEND_MICROUSD:"0.099"}, {MNML_NONCOMMERCIAL_MAX_SPEND_MICROUSD:"98000"},
    {MNML_NONCOMMERCIAL_MAX_SPEND_MICROUSD:"9999999999999999999"},
    {MNML_NONCOMMERCIAL_STARTS_AT:"2026-02-31T00:00:00Z"}, {MNML_NONCOMMERCIAL_EXPIRES_AT:"2099-01-01"},
    {MNML_NONCOMMERCIAL_STARTS_AT:terms.MNML_NONCOMMERCIAL_EXPIRES_AT},
    {MNML_NONCOMMERCIAL_BUDGET_ID:"retail-fixture"}, {MNML_NONCOMMERCIAL_BUDGET_ID:"noncommercial-"+"a".repeat(67)},
    {MNML_TEST_CAMPAIGN_ID:terms.MNML_NONCOMMERCIAL_BUDGET_ID}, {MNML_RETAIL_BUDGET_ID:terms.MNML_NONCOMMERCIAL_BUDGET_ID},
  ]) assert.throws(()=>readFundingTerms({...terms,...change}));
});

test("create once preserves recorded attempts and forbids term replacement, expired windows and reactivation",async()=>{
  const db = new PGlite();
  try {
    const migrations = new URL("../prisma/migrations/",import.meta.url);
    for (const entry of (await readdir(migrations,{withFileTypes:true})).filter(e=>e.isDirectory()).sort((a,b)=>a.name.localeCompare(b.name)))
      await db.exec(await readFile(new URL(entry.name+"/migration.sql",migrations),"utf8"));
    assert.match(await provisionNoncommercialBudget(db,terms),/Created/);
    // Use a genuine isolated FK graph with a recorded supplier reservation.
    await db.query(`INSERT INTO "User"(id,name,email,"updatedAt") VALUES ('test','Name','fixture@example.test',now())`);
    await db.query(`INSERT INTO "Workspace"(id,name,"personalOwnerId") VALUES ('ws','Fixture','test')`);
    await db.query(`INSERT INTO "Project"(id,"workspaceId",name,"updatedAt") VALUES ('project','ws','Fixture',now())`);
    await db.query(`INSERT INTO "RenderJob"(id,"workspaceId","projectId","toolId","updatedAt")
      VALUES ('job','ws','project','room-reimagination',now())`);
    await db.query(`INSERT INTO "RetailSupplierAttempt" ("jobId","budgetId","reservedMicrousd",state)
      VALUES ('job',$1,99000,'UNCERTAIN')`,[terms.MNML_NONCOMMERCIAL_BUDGET_ID]);
    assert.match(await provisionNoncommercialBudget(db,terms),/Existing/);
    for (const change of [{MNML_NONCOMMERCIAL_MAX_ATTEMPTS:"4"}, {MNML_NONCOMMERCIAL_MAX_SPEND_MICROUSD:"495000"},
      {MNML_NONCOMMERCIAL_EXPIRES_AT:"2099-01-02T00:00:00Z"}])
      await assert.rejects(provisionNoncommercialBudget(db,{...terms,...change}),/differs/);
    assert.equal((await db.query('SELECT state FROM "RetailSupplierAttempt"')).rows[0].state,"UNCERTAIN");
    await db.query('UPDATE "RetailSupplierBudget" SET active=false WHERE id=$1',[terms.MNML_NONCOMMERCIAL_BUDGET_ID]);
    await assert.rejects(provisionNoncommercialBudget(db,terms),/inactive/);
    await assert.rejects(provisionNoncommercialBudget(db,{...terms,MNML_NONCOMMERCIAL_BUDGET_ID:"noncommercial-expired",
      MNML_NONCOMMERCIAL_STARTS_AT:"2000-01-01T00:00:00Z",MNML_NONCOMMERCIAL_EXPIRES_AT:"2000-01-02T00:00:00Z"}),/expired/);
    assert.deepEqual((await db.query('SELECT active,"maxAttempts" FROM "RetailSupplierBudget"')).rows,[{active:false,maxAttempts:3}]);
    await db.exec("CREATE ROLE vastunord_prod_runtime LOGIN");
    await db.exec(await readFile(new URL("../scripts/production-retail-grants.sql",import.meta.url),"utf8"));
    await db.exec("SET ROLE vastunord_prod_runtime");
    assert.equal(await restrictedSupplierLedger(db),true);
    await assert.rejects(provisionNoncommercialBudget(db,terms),{code:"42501"});
    await db.exec('RESET ROLE; GRANT UPDATE ("maxAttempts") ON "RetailSupplierBudget" TO vastunord_prod_runtime; SET ROLE vastunord_prod_runtime');
    assert.equal(await restrictedSupplierLedger(db),false);
  } finally { await db.close(); }
});
