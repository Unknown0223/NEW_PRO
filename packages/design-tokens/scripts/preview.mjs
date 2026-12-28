#!/usr/bin/env node
import fs from "node:fs";
import { loadNormalizedTokens } from "./lib/flatten.mjs";
import { flattenLeaves, toCssVarName } from "./lib/flatten.mjs";
import { TOKENS_JSON } from "./lib/paths.mjs";

const tokens = loadNormalizedTokens(
  JSON.parse(fs.readFileSync(TOKENS_JSON, "utf8"))
);

console.log("=== Salec Design Tokens CLI preview (Stage 0) ===\n");
console.log("action.primary       ", tokens.color.action.primary);
console.log("action.primaryHover  ", tokens.color.action.primaryHover);
console.log("action.primaryPressed", tokens.color.action.primaryPressed);
console.log("action.onPrimary     ", tokens.color.action.onPrimary);
console.log("action.disabledBg    ", tokens.color.action.disabledBg);
console.log("action.disabledFg    ", tokens.color.action.disabledFg);
console.log("role.tezyukCover     ", tokens.color.role.tezyukCover);
console.log("role.expeditor       ", tokens.color.role.expeditor);
console.log("themes count         ", Object.keys(tokens.themes).length);
console.log("\n--- CSS vars (sample) ---");
const leaves = flattenLeaves(tokens);
for (const key of [
  "color.action.primary",
  "color.action.disabledFg",
  "color.text.secondary",
  "themes.classic.decor.primary"
]) {
  console.log(`${toCssVarName(key)}: ${leaves[key]}`);
}
console.log("\nNote: not wired into globals.css / Flutter runtime (Wire A).");
