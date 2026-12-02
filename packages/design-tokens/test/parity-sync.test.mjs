import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { loadNormalizedTokens, flattenLeaves, toCssVarName } from "../scripts/lib/flatten.mjs";
import { assertThemeParity, parseAppThemeIds } from "../scripts/lib/parity.mjs";
import {
  TOKENS_JSON,
  APP_THEME_TS,
  OUT_CSS,
  OUT_TS,
  OUT_DART
} from "../scripts/lib/paths.mjs";

test("theme ID parity with app-theme.ts (17 ids)", () => {
  const tokens = loadNormalizedTokens(
    JSON.parse(fs.readFileSync(TOKENS_JSON, "utf8"))
  );
  const ids = parseAppThemeIds(fs.readFileSync(APP_THEME_TS, "utf8"));
  assert.equal(ids.length, 17);
  assertThemeParity(tokens, ids);
});

test("generated CSS/TS/Dart stay in sync for action.primary", () => {
  assert.ok(fs.existsSync(OUT_CSS), "CSS output missing — run tokens:build");
  assert.ok(fs.existsSync(OUT_TS), "TS output missing — run tokens:build");
  assert.ok(fs.existsSync(OUT_DART), "Dart output missing — run tokens:build");

  const tokens = loadNormalizedTokens(
    JSON.parse(fs.readFileSync(TOKENS_JSON, "utf8"))
  );
  const primary = tokens.color.action.primary;
  assert.equal(primary, "#0f766e");

  const css = fs.readFileSync(OUT_CSS, "utf8");
  const ts = fs.readFileSync(OUT_TS, "utf8");
  const dart = fs.readFileSync(OUT_DART, "utf8");

  assert.match(css, new RegExp(`${toCssVarName("color.action.primary")}:\\s*${primary};`));
  assert.match(ts, new RegExp(`"primary": "${primary}"`));
  assert.match(dart, /actionPrimary = Color\(0xFF0F766E\)/);

  const leaves = flattenLeaves(tokens);
  assert.equal(leaves["color.action.disabledBg"], "#f1f5f9");
  assert.equal(leaves["color.action.disabledFg"], "#475569");
  assert.match(
    css,
    new RegExp(`${toCssVarName("color.action.disabledBg")}:\\s*#f1f5f9;`)
  );
  assert.match(
    css,
    new RegExp(`${toCssVarName("color.action.disabledFg")}:\\s*#475569;`)
  );
});
