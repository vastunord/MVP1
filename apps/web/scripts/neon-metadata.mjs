import { fileURLToPath } from "node:url";

export const project = "morning-morning-84319525";
export const branch = "br-wild-unit-bhin6sli";
const recovery = "br-royal-mode-bh8zoq0h";
export const endpoint = "ep-shiny-block-bhmlplzm";

export function neonReader(binding, http = fetch) {
  const base = "https://console.neon.tech/api/v2/projects/" + project;
  return async function read(path, label) {
    const reply = await http(base + path, { headers: { Authorization: "Bearer " + binding },
      redirect: "error", cache: "no-store", signal: AbortSignal.timeout(12000) });
    if (!reply.ok) throw Error("Neon API " + label + " HTTP " + reply.status);
    return reply.json();
  };
}

export async function verifyNeonMetadata(read) {
  const p = (await read("", "project")).project;
  if (p?.id !== project || p.region_id !== "aws-eu-central-1") throw Error("Unexpected Neon project/region");
  console.log("Verified the pinned Frankfurt project (read-only).");
  const b = (await read("/branches/" + branch, "branch")).branch;
  const r = (await read("/branches/" + recovery, "recovery")).branch;
  const e = (await read("/endpoints/" + endpoint, "compute")).endpoint;
  if (b?.id !== branch || b.name !== "production" || b.project_id !== project ||
      r?.id !== recovery || r.project_id !== project || r.parent_id !== branch ||
      r.parent_lsn?.toUpperCase() !== "0/1C57580" || r.current_state !== "ready" ||
      e?.id !== endpoint || e.branch_id !== branch || e.project_id !== project || e.type !== "read_write")
    throw Error("Unexpected branch, recovery point or compute metadata");
  console.log("Verified Production project, Frankfurt branch, compute and recovery child.");
  if (Number.isSafeInteger(p.history_retention_seconds) && p.history_retention_seconds >= 0)
    console.log("Neon project history retention in seconds:", p.history_retention_seconds);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    if (process.env.NEON_PROJECT_ID !== project)
      throw Error("Set NEON_PROJECT_ID to the Vastu Nord project ID.");
    const binding = process.env.NEON_API_KEY?.trim();
    if (!binding || binding.includes("://"))
      throw Error("Supply a Neon API key through NEON_API_KEY.");
    await verifyNeonMetadata(neonReader(binding));
  } catch (error) {
    const safe = /^(Set NEON_PROJECT_ID|Supply a Neon API key|Unexpected |Neon API )/;
    console.error(safe.test(error.message) ? error.message : "Neon metadata request failed.");
    process.exitCode = 1;
  }
}
