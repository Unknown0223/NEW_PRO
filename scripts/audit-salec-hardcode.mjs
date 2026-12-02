#!/usr/bin/env node
/**
 * Stage 5 gate: teal/emerald + transition-all hardcodes.
 *
 * Usage:
 *   node scripts/audit-salec-hardcode.mjs
 *   node scripts/audit-salec-hardcode.mjs --write-allowlist
 *   node scripts/audit-salec-hardcode.mjs --json
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  classifyViolations,
  findHardcodeHits,
  isStrictPath,
  toPosix
} from "./lib/salec-hardcode-policy.mjs";

const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ALLOWLIST_PATH = path.join(repoRoot, "scripts", "legacy-salec-color-hardcode.txt");
const args = new Set(process.argv.slice(2));
const writeAllowlist = args.has("--write-allowlist");
const asJson = args.has("--json");

const SCAN_ROOTS = [
  path.join(repoRoot, "frontend", "app"),
  path.join(repoRoot, "frontend", "components"),
  path.join(repoRoot, "frontend", "lib"),
  path.join(repoRoot, "packages", "design-tokens")
];

const SKIP_DIR = new Set([
  "node_modules",
  ".next",
  "dist",
  "build",
  "coverage",
  ".git",
  "vendor"
]);

function loadAllowlist() {
  if (!existsSync(ALLOWLIST_PATH)) return new Set();
  return new Set(
    readFileSync(ALLOWLIST_PATH, "utf8")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#"))
  );
}

function walk(dir, out) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (SKIP_DIR.has(name)) continue;
    const full = path.join(dir, name);
    let st;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    if (st.isDirectory()) {
      walk(full, out);
      continue;
    }
    if (!/\.(tsx?|jsx?|mjs|cjs|css)$/i.test(name)) continue;
    if (/\.(test|spec)\.(tsx?|jsx?|mjs)$/i.test(name)) continue;
    out.push(full);
  }
}

function scan() {
  const files = [];
  for (const root of SCAN_ROOTS) walk(root, files);
  const fileHits = new Map();
  for (const abs of files) {
    const rel = toPosix(path.relative(repoRoot, abs));
    const src = readFileSync(abs, "utf8");
    const hits = findHardcodeHits(src);
    if (hits.length) fileHits.set(rel, hits);
  }
  return fileHits;
}

function main() {
  const fileHits = scan();

  if (writeAllowlist) {
    const legacy = [...fileHits.keys()].filter((f) => !isStrictPath(f)).sort();
    const header = [
      "# Stage 5 legacy allowlist — teal/emerald and/or transition-all hardcodes.",
      "# Do not add new paths. Prefer Salec tokens / salec-action-* / StatusBadge.",
      "# Regenerate only with: node scripts/audit-salec-hardcode.mjs --write-allowlist",
      ""
    ].join("\n");
    mkdirSync(path.dirname(ALLOWLIST_PATH), { recursive: true });
    writeFileSync(ALLOWLIST_PATH, `${header}${legacy.join("\n")}\n`, "utf8");
    console.log(`[audit:salec-hardcode] wrote ${legacy.length} paths → scripts/legacy-salec-color-hardcode.txt`);
    const strictHits = [...fileHits.entries()].filter(([f]) => isStrictPath(f));
    if (strictHits.length) {
      console.error("[audit:salec-hardcode] STRICT ZONE still has hits — fix before CI:");
      for (const [f, hits] of strictHits) {
        console.error(`  ${f} (${hits.length})`);
      }
      process.exit(1);
    }
    return;
  }

  const allowlist = loadAllowlist();
  const strictOnAllow = [...allowlist].filter((p) => isStrictPath(p));
  if (strictOnAllow.length) {
    console.error(
      `[audit:salec-hardcode] FAIL allowlist contains ${strictOnAllow.length} strict-zone path(s):`
    );
    for (const p of strictOnAllow.slice(0, 20)) console.error(`  ${p}`);
    process.exit(1);
  }
  const { violations, staleAllow } = classifyViolations(fileHits, allowlist);

  if (asJson) {
    console.log(JSON.stringify({ violations, staleAllow, hitFiles: fileHits.size }, null, 2));
  } else {
    console.log(`[audit:salec-hardcode] scanned hits in ${fileHits.size} file(s); allowlist ${allowlist.size}`);
    if (violations.length) {
      console.error(`[audit:salec-hardcode] FAIL ${violations.length} violation(s):`);
      for (const v of violations.slice(0, 40)) {
        console.error(`  [${v.reason}] ${v.file}`);
        for (const h of v.hits.slice(0, 3)) {
          console.error(`    L${h.line} ${h.kind}: ${h.text}`);
        }
      }
      if (violations.length > 40) console.error(`  … +${violations.length - 40} more`);
    } else {
      console.log("[audit:salec-hardcode] OK — no new hardcodes outside allowlist; strict zone clean");
    }
    if (staleAllow.length) {
      console.warn(
        `[audit:salec-hardcode] WARN ${staleAllow.length} allowlist path(s) no longer match (prune when convenient)`
      );
    }
  }

  process.exit(violations.length ? 1 : 0);
}

main();
