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

test("soft status washes exist in tokens and generated outputs", () => {
  const tokens = loadNormalizedTokens(
    JSON.parse(fs.readFileSync(TOKENS_JSON, "utf8"))
  );
  assert.equal(tokens.color.soft.success, "#eafbef");
  assert.equal(tokens.color.soft.warning, "#fff7ed");
  assert.equal(tokens.color.soft.danger, "#fee2e2");
  assert.equal(tokens.color.soft.info, "#e0f2fe");
  assert.equal(tokens.color.soft.onSuccess, "#064e3b");
  assert.equal(tokens.color.soft.onWarning, "#78350f");
  assert.equal(tokens.color.soft.onDanger, "#7f1d1d");
  assert.equal(tokens.color.soft.onInfo, "#0c4a6e");

  const css = fs.readFileSync(OUT_CSS, "utf8");
  const dart = fs.readFileSync(OUT_DART, "utf8");
  assert.match(css, /--salec-color-soft-success:\s*#eafbef;/);
  assert.match(css, /--salec-color-soft-danger:\s*#fee2e2;/);
  assert.match(dart, /softSuccess = Color\(0xFFEAFBEF\)/);
  assert.match(dart, /softDanger = Color\(0xFFFEE2E2\)/);
  assert.match(dart, /softOnWarning = Color\(0xFF78350F\)/);
});
