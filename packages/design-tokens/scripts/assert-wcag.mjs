#!/usr/bin/env node
import fs from "node:fs";
import { loadNormalizedTokens } from "./lib/flatten.mjs";
import { contrastRatio } from "./lib/contrast.mjs";
import { TOKENS_JSON } from "./lib/paths.mjs";

const AA_TEXT = 4.5;

function mustPass(label, fg, bg) {
  const ratio = contrastRatio(fg, bg);
  if (ratio < AA_TEXT) {
    throw new Error(
      `WCAG FAIL ${label}: ${fg} on ${bg} = ${ratio.toFixed(2)} (need ≥ ${AA_TEXT})`
    );
  }
  console.log(`PASS ${label}: ${ratio.toFixed(2)}`);
}

function mustFail(label, fg, bg) {
  const ratio = contrastRatio(fg, bg);
  if (ratio >= AA_TEXT) {
    throw new Error(
      `Expected FAIL ${label}: ${fg} on ${bg} = ${ratio.toFixed(2)} (wanted < ${AA_TEXT})`
    );
  }
  console.log(`PASS guard ${label} stays below AA (${ratio.toFixed(2)})`);
}

function main() {
  const tokens = loadNormalizedTokens(
    JSON.parse(fs.readFileSync(TOKENS_JSON, "utf8"))
  );
  const a = tokens.color.action;
  const soft = tokens.color.soft;
  const text = tokens.color.text;
  const surface = tokens.color.surface;

  // White text on primary ladder
  mustPass("onPrimary on primary", a.onPrimary, a.primary);
  mustPass("onPrimary on primaryHover", a.onPrimary, a.primaryHover);
  mustPass("onPrimary on primaryPressed", a.onPrimary, a.primaryPressed);

  // Primary as text/link
  mustPass("primary on white", a.primary, "#ffffff");
  mustPass("primary on canvas", a.primary, surface.canvas);
  mustPass("primary on primarySoft", a.primary, a.primarySoft);
  mustPass("primary on softPrimaryMax", a.primary, soft.primaryMax);

  // Forbidden soft must NOT meet AA with primary text (guard)
  mustFail("primary on soft.primaryForbidden", a.primary, soft.primaryForbidden);

  // Disabled
  mustPass("disabledFg on disabledBg", a.disabledFg, a.disabledBg);
  mustPass("disabledFg on white", a.disabledFg, "#ffffff");

  // Secondary text on canvas
  mustPass("text.secondary on canvas", text.secondary, surface.canvas);

  // Soft max must be the darkest allowed for primary text
  if (a.primarySoft === soft.primaryForbidden) {
    throw new Error("primarySoft must not equal soft.primaryForbidden");
  }

  // Soft status washes — solid fg on wash bg (Flutter status containers)
  const status = tokens.color.status;
  mustPass("status.success on soft.success", status.success, soft.success);
  mustPass("status.warning on soft.warning", status.warning, soft.warning);
  mustPass("status.danger on soft.danger", status.danger, soft.danger);
  mustPass("status.info on soft.info", status.info, soft.info);
  mustPass("soft.onSuccess on soft.success", soft.onSuccess, soft.success);
  mustPass("soft.onWarning on soft.warning", soft.onWarning, soft.warning);
  mustPass("soft.onDanger on soft.danger", soft.onDanger, soft.danger);
  mustPass("soft.onInfo on soft.info", soft.onInfo, soft.info);

  console.log("[tokens:wcag] all assertions passed");
}

main();
