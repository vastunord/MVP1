import assert from "node:assert/strict";
import test from "node:test";
import { neonReader, verifyNeonMetadata } from "../scripts/neon-metadata.mjs";
import { runOperator, pinnedPassword, checkDeployedRenderScheduler } from "../scripts/neon-production-release.mjs";

test("manual reconciliation uses the fixed Production origin, rejects redirects and validates the result", async () => {
  let calls = 0;
  await checkDeployedRenderScheduler("fixture", async (url, options) => {
    calls++;
    assert.equal(url, "https://vastunord-web.vercel.app/api/internal/render-reconcile");
    assert.equal(options.headers.Authorization, "Bearer fixture");
    assert.equal(options.redirect, "error");
    return Response.json({ checked: 1, completed: 1 });
  });
  assert.equal(calls, 1);
  await assert.rejects(checkDeployedRenderScheduler("", () => assert.fail()), /Missing scheduler/);
  await assert.rejects(checkDeployedRenderScheduler("fixture", () => new Response(null, {status:401})), /HTTP 401/);
  await assert.rejects(checkDeployedRenderScheduler("fixture", () => Response.json({checked:0, completed:1})), /Unexpected render scheduler result/);
});

const env = { VN_NEON_OPERATOR:"apply-reviewed", APP_ENV:"production", VERCEL_ENV:"production",
  VERCEL_PROJECT_ID:"prj_LyZA1xMnM4efg5U8SIAfGD4GIDc0", NeonCodexAdmin:"fixture-token" };
const project = "morning-morning-84319525", branch = "br-wild-unit-bhin6sli", endpoint = "ep-shiny-block-bhmlplzm";
const uri = "postgresql://vastunord_prod_migrator:fixture@" + endpoint + ".c-10.eu-central-1.aws.neon.tech/neondb?sslmode=require";
const recovery = { id:"br-royal-mode-bh8zoq0h",current_state:"ready",project_id:project,parent_id:branch,parent_lsn:"0/1C57580" };
function api(point) {
  return async (url, options) => {
    assert.equal(options.headers.Authorization, "Bearer fixture-token");
    const path = new URL(url).pathname;
    if (path.endsWith(project)) return Response.json({project:{id:project,region_id:"aws-eu-central-1"}});
    if (path.endsWith(branch)) return Response.json({branch:{id:branch,name:"production",project_id:project}});
    if (path.endsWith(recovery.id)) return Response.json({branch:point});
    if (path.endsWith(endpoint)) return Response.json({endpoint:{id:endpoint,project_id:project,branch_id:branch,type:"read_write"}});
    assert.equal(new URL(url).searchParams.get("role_name"),"vastunord_prod_migrator");
    return Response.json({uri});
  };
}
test("GitHub metadata verification makes only the four pinned GET requests", async () => {
  const paths = [];
  const fixture = api(recovery);
  const read = neonReader("fixture-token", (url, options) => {
    assert.equal(options.method ?? "GET", "GET");
    assert.equal(options.redirect, "error");
    assert.equal(new URL(url).origin, "https://console.neon.tech");
    paths.push(new URL(url).pathname);
    return fixture(url, options);
  });
  await verifyNeonMetadata(read);
  const root = "/api/v2/projects/" + project;
  assert.deepEqual(paths, [root, root + "/branches/" + branch, root + "/branches/" + recovery.id,
    root + "/endpoints/" + endpoint]);
});

test("protected runner binds the existing migrator to the verified project and recovery point",async()=>{
  const stages=[];
  await runOperator(env,api(recovery),(mode,password)=>{assert.equal(password,"fixture");stages.push(mode)},async()=>{stages.push("runtime")});
  assert.deepEqual(stages,["--status","runtime","--apply","--runtime-grants","--status"]);
  const stopped=[];
  await assert.rejects(runOperator(env,api(recovery),mode=>stopped.push(mode),async()=>{throw Error("runtime denied")}),/runtime denied/);
  assert.deepEqual(stopped,["--status"]);
  const enrollment=[];
  await runOperator({...env,VN_NEON_OPERATOR:"enroll-verified"},api(recovery),mode=>enrollment.push(mode),async()=>enrollment.push("runtime"));
  assert.deepEqual(enrollment,["--status","runtime","--enroll-tester","--status"]);
  const readOnly=[];
  await runOperator({...env,VN_NEON_OPERATOR:"inspect-reviewed"},api(recovery),mode=>readOnly.push(mode),async()=>readOnly.push("runtime"));
  assert.deepEqual(readOnly,["--status","runtime"]);
  for (const change of [{parent_id:"other"},{current_state:"error"}])
    await assert.rejects(runOperator(env,api({...recovery,...change}),()=>assert.fail("Unexpected DDL")), /Unexpected branch/);
  await assert.rejects(runOperator(env,async()=>new Response(null,{status:403})),/project HTTP 403/);
  for (const value of [uri.replace("migrator","runtime"),uri.replace(endpoint,endpoint+"-pooler"),uri.replace("neondb?","other?")])
    assert.throws(()=>pinnedPassword(value));
});

test("explicit shared-budget enrollment passes only the approved nonsecret fields to the pinned runner",async()=>{
  const terms = {MNML_NONCOMMERCIAL_BUDGET_ID:"noncommercial-fixture",MNML_NONCOMMERCIAL_MAX_ATTEMPTS:"2",
    MNML_NONCOMMERCIAL_MAX_SPEND_MICROUSD:"198000",MNML_NONCOMMERCIAL_STARTS_AT:"2026-01-01T00:00:00Z",
    MNML_NONCOMMERCIAL_EXPIRES_AT:"2026-01-02T00:00:00Z"};
  const stages=[];
  await runOperator({...env,VN_NEON_OPERATOR:"fund-noncommercial",...terms},api(recovery),(mode,pw,fields)=>{
    assert.equal(pw,"fixture");
    if(mode==="--fund-noncommercial")assert.deepEqual(fields,terms);
    stages.push(mode);
  },async()=>stages.push("runtime"));
  assert.deepEqual(stages,["--status","runtime","--fund-noncommercial"]);
  await assert.rejects(runOperator({...env,VN_NEON_OPERATOR:"fund-noncommercial"},()=>assert.fail("Unexpected network operation")),/identifier/);
  await assert.rejects(runOperator({...env,VN_NEON_OPERATOR:"fund-noncommercial",...terms,VERCEL_PROJECT_ID:"wrong"},
    ()=>assert.fail("Unexpected network operation")),/Unexpected operator project/);
});
