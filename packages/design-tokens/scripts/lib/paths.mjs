import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** packages/design-tokens */
export const PACKAGE_ROOT = path.resolve(__dirname, "../..");

/** monorepo root (SALEC) */
export const REPO_ROOT = path.resolve(PACKAGE_ROOT, "../..");

export const TOKENS_JSON = path.join(PACKAGE_ROOT, "tokens.json");

export const OUT_CSS = path.join(REPO_ROOT, "frontend/app/generated/salec-tokens.css");
export const OUT_TS = path.join(REPO_ROOT, "frontend/lib/generated/salec-tokens.ts");
export const OUT_DART = path.join(
  REPO_ROOT,
  "mobile/lib/core/theme/generated/salec_tokens.dart"
);

export const APP_THEME_TS = path.join(REPO_ROOT, "frontend/lib/app-theme.ts");
