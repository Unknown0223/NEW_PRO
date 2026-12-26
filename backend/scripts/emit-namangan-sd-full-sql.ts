/**
 * Namangan SD full SQL — wrapper.
 * npx tsx scripts/emit-namangan-sd-full-sql.ts [--out path]
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const target = path.join(here, "emit-branch-sd-full-sql.ts");
const extra = process.argv.slice(2);
const args = ["tsx", target, "--branch", "namangan", ...extra];
const r = spawnSync("npx", args, { stdio: "inherit", shell: true });
process.exit(r.status ?? 1);
