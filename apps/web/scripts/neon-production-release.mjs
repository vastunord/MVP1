// Operator-only Vercel build entry. No HTTP route imports this module.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const project = "morning-morning-84319525";
const branch = "br-wild-unit-bhin6sli";
const recovery = "br-royal-mode-bh8zoq0h";
const endpoint = "ep-shiny-block-bhmlplzm";
const role = "vastunord_prod_migrator";
const host = endpoint + ".c-10.eu-central-1.aws.neon.tech";
const base = "https://console.neon.tech/api/v2/projects/" + project;

export function pinnedPassword(uri) {
  let parsed;
  try { parsed = new URL(uri); } catch { throw Error("Invalid migrator URI"); }
  if (!["postgresql:", "postgres:"].includes(parsed.protocol) || parsed.hostname !== host ||
      parsed.pathname !== "/neondb" || parsed.username !== role || !parsed.password ||
      (parsed.port && parsed.port !== "5432") || parsed.hash ||
      !["require", "verify-full"].includes(parsed.searchParams.get("sslmode")))
    throw Error("Unexpected direct migrator target");
  return decodeURIComponent(parsed.password);
}

export async function runOperator(env, http = fetch, invoke = runPinned) {
  if (env.VN_NEON_OPERATOR !== "apply-reviewed") return;
  if (env.VERCEL_ENV !== "production" || env.APP_ENV !== "production" ||
      env.VERCEL_PROJECT_ID !== "prj_LyZA1xMnM4efg5U8SIAfGD4GIDc0")
    throw Error("Unexpected operator project");
  const binding = env.NeonCodexAdmin?.trim();
  if (!binding) throw Error("NeonCodexAdmin unavailable in operator context");
  if (/^postgres(ql)?:/i.test(binding))
    throw Error("NeonCodexAdmin is a database URI; independent recovery metadata unavailable in this binding");
  async function read(path, label) {
    const reply = await http(base + path, { headers: { Authorization: "Bearer " + binding },
      redirect: "error", cache: "no-store", signal: AbortSignal.timeout(12000) });
    if (!reply.ok) throw Error("NeonCodexAdmin " + label + " HTTP " + reply.status);
    return reply.json();
  }
  const p = (await read("", "project")).project;
  if (p?.id !== project || p.region_id !== "aws-eu-central-1") throw Error("Unexpected Neon project/region");
  const b = (await read("/branches/" + branch, "branch")).branch;
  const r = (await read("/branches/" + recovery, "recovery")).branch;
  const e = (await read("/endpoints/" + endpoint, "compute")).endpoint;
  if (b?.id !== branch || b.name !== "production" || b.project_id !== project ||
      r?.id !== recovery || r.project_id !== project || r.parent_id !== branch ||
      r.parent_lsn?.toUpperCase() !== "0/1C57580" || r.current_state !== "ready" ||
      e?.id !== endpoint || e.branch_id !== branch || e.project_id !== project || e.type !== "read_write")
    throw Error("Unexpected branch, recovery point or compute metadata");
  console.log("NeonCodexAdmin verified Production project, Frankfurt branch, compute and recovery child.");
  const query = new URLSearchParams({ branch_id: branch, endpoint_id: endpoint, database_name: "neondb",
    role_name: role, pooled: "false" });
  const password = pinnedPassword((await read("/connection_uri?" + query, "migrator binding")).uri);
  for (const mode of ["--status", "--apply", "--runtime-grants", "--status"]) invoke(mode, password);
}

function runPinned(mode, password) {
  // The reviewed runner consumes standard input. Only nonsecret diagnostic text
  // from that runner goes to the build log. Prisma uses the pinned direct host.
  const childEnv = Object.fromEntries(["PATH","Path","SystemRoot","TEMP","TMP","HOME","LANG"]
    .filter(key => process.env[key]).map(key => [key, process.env[key]]));
  const result = spawnSync(process.execPath, [fileURLToPath(new URL("./production-migrations.mjs", import.meta.url)), mode],
    { input: password, env: childEnv, stdio: ["pipe", "inherit", "inherit"], timeout: 155000 });
  if (result.status !== 0) throw Error("Pinned migration runner failed at " + mode);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { await runOperator(process.env); } catch (error) {
    const safe = /^(NeonCodexAdmin |Pinned migration runner failed at |Unexpected |Invalid migrator URI)/;
    console.error(safe.test(error.message) ? error.message : "Protected Neon request failed before completion");
    process.exitCode = 1;
  }
}
