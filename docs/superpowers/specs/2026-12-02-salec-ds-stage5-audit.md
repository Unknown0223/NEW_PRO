# Salec Design System — Stage 5 audit gate

**Date:** 2026-12-02  
**Scope:** Hardcode CI, WIG fixes on DS primitives, backlog honesty (not pixel-perfect 260 pages).

## Gates

| Gate | Command | Status |
|------|---------|--------|
| Color / `transition-all` hardcode | `npm run audit:salec-hardcode` | Wired; legacy allowlist |
| Tokens parity / WCAG | `npm run tokens:check` + `tokens:wcag` | Existing CI job |
| Max LOC | `npm run audit:max-loc` | Existing |
| Web axe smoke | `npx playwright test e2e/a11y-smoke.spec.ts` | Existing CI |
| Flutter DS suite | `flutter test test/unit/salec_*.dart test/widget/salec_*.dart test/golden/` | Local / Stage 4 |

## Hardcode policy

- **Strict zone (must be clean):** `frontend/components/design-system/**`, `frontend/lib/design-system/**`, `frontend/app/design-system.css`, `frontend/app/generated/**`, `packages/design-tokens/**`.
- **Legacy allowlist:** `scripts/legacy-salec-color-hardcode.txt` (teal/emerald utilities and/or `transition-all`).
- **Do not** add new paths to the allowlist. Migrate to `--salec-*` / `salec-action-*` / `StatusBadge` / `SalecTokens`.
- Regenerate baseline only intentionally: `node scripts/audit-salec-hardcode.mjs --write-allowlist`.

## Accessibility / responsive notes (Stage 5)

- Skip link + `#salec-main` landmark (Stage 3); axe dashboard smoke in CI.
- `FormField` wires `aria-describedby` + `aria-invalid` onto the control.
- `LoadingState` / `ForbiddenState` use `aria-live`; `ErrorState` uses `role="alert"`.
- `PageHeader` uses `scroll-mt-20` + `text-pretty`.
- Responsive tables: `DataTableSurface` desktop table / optional mobile cards; full adoption still strangler.
- Flutter: Tezyuk cover ≠ action primary; goldens for button + empty/forbidden. Full `flutter analyze` may fail on non-ASCII workspace paths — run from a clean path in CI runners.

## Open backlog (explicit)

- `PIVOT_SAVED_CHROME_BACKLOG` empty (18 saved-chromes migrated); pivot toolbars use `PivotToolbar` strip; dataset filters use `PivotFilterPanel` + salec `FILTER_PANEL`.
- `MODULE_SHELL_HEADER_BACKLOG` empty (shell/filter chrome samples burned; strangler continues only for allowlisted teal/emerald pages).
- Replace allowlisted teal/emerald over time (strangler) — **366** paths remain after 2026-12-03 high-traffic prune (was 401).
- Flutter `flutterThemeBacklog`: only forever-deferred strangler rows (deep role widgets, per-role goldens, Flutter semantics suite beyond token WCAG). Soft status + cover chrome + AppTypography scale done.
- Broader axe coverage beyond dashboard smoke; prune stale allowlist entries when files go clean.

## Resume checkpoint (2026-12-03 session 5)

Branch: `feat/tezyuk-expeditor-wave0-1`.

Completed this pass:
- Soft status tokens in `packages/design-tokens/tokens.json` (`soft.success|warning|danger|info` + `on*`); WCAG assertions; generated CSS/TS/Dart; Tezyuk + AppColors washes bridged.
- Tezyuk cover-accent chrome (chips/steps/cards/spinners/queue) → `SalecTokens.roleTezyukCover`; `tezyuk_cover_chrome_test.dart`.
- AppTypography clear roles → `SalecTokens.type*`; Dart generator emits rem→px type scale.
- Allowlist strangler: Access / dashboard / face-bridge / orders status / tabel marks samples — teal/emerald **utilities** → `--salec-*` / `salec-action-fill` (arbitrary hex template chrome like access-history `#00897B` is outside the grep gate); allowlist **401 → 366**.
- `flutterThemeBacklog` honesty: residual Tezyuk items removed; remaining rows marked `DEFERRED forever` with plan citations.

Next (only if continuing strangler): more allowlist burn (staff template, payments, reports pages); attendance/cover deep widgets when a concrete screen is in scope — not pixel-perfect sweep.

## Component usage (short)

```tsx
import { FormField, StatusBadge, DataTableSurface, SkipToMain } from "@/components/design-system";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button"; // variant="salec" | "salecLink"
```

Flutter: `package:salesdoc_mobile/core/design_system/salec_design_system.dart` + `SalecTheme.light()`.
