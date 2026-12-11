#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { loadNormalizedTokens } from "./lib/flatten.mjs";
import { generateCss, generateTs, generateDart } from "./lib/generate.mjs";
import { assertThemeParity, parseAppThemeIds } from "./lib/parity.mjs";
import {
  TOKENS_JSON,
  OUT_CSS,
  OUT_TS,
  OUT_DART,
  APP_THEME_TS
} from "./lib/paths.mjs";

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function ensureDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function writeOrCheck(filePath, content, check) {
  const next = content.replace(/\r\n/g, "\n");
  if (check) {
    if (!fs.existsSync(filePath)) {
      console.error(`[tokens:check] missing: ${filePath}`);
      process.exitCode = 1;
      return;
    }
    const prev = fs.readFileSync(filePath, "utf8").replace(/\r\n/g, "\n");
    if (prev !== next) {
      console.error(`[tokens:check] out of date: ${filePath}`);
      process.exitCode = 1;
      return;
    }
    console.log(`[tokens:check] ok: ${path.relative(process.cwd(), filePath)}`);
    return;
  }
  ensureDir(filePath);
  fs.writeFileSync(filePath, next, "utf8");
  console.log(`[tokens:build] wrote ${path.relative(process.cwd(), filePath)}`);
}

function main() {
  const check = process.argv.includes("--check");
  const raw = readJson(TOKENS_JSON);
  const tokens = loadNormalizedTokens(raw);

  const appThemeSource = fs.readFileSync(APP_THEME_TS, "utf8");
  const appThemeIds = parseAppThemeIds(appThemeSource);
  assertThemeParity(tokens, appThemeIds);

  writeOrCheck(OUT_CSS, generateCss(tokens), check);
  writeOrCheck(OUT_TS, generateTs(tokens), check);
  writeOrCheck(OUT_DART, generateDart(tokens), check);

  if (process.exitCode) {
    console.error("[tokens:check] FAILED — run: npm run tokens:build");
    process.exit(process.exitCode);
  }
  if (!check) {
    console.log("[tokens:build] done");
  }
}

main();
