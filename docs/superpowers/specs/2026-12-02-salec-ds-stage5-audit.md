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

- `PIVOT_SAVED_CHROME_BACKLOG` empty (18 saved-chromes migrated); pivot toolbars use `PivotToolbar` strip.
- Remaining `MODULE_SHELL_HEADER_BACKLOG`: reports pivot filter chrome (dataset filters beyond toolbar).
- Replace allowlisted teal/emerald over time (strangler).
- Flutter: Tezyuk primaryContainer/outline bridged; share screens → SalecButton; residual soft status containers + other TezyukColors.primary actions still open.
- Broader axe coverage beyond dashboard smoke; prune stale allowlist entries when files go clean.

## Resume checkpoint (2026-12-03 session 3)

Branch: `feat/tezyuk-expeditor-wave0-1`. Burned clients balance-detail / merge-compare / audit-snapshot + visit-planner PageHeader chrome; wrapped pivot toolbars (universal-discounts/sales/bonuses/tasks + report-builder) in `PivotToolbar`; Flutter Tezyuk primaryContainer/outline → SalecTokens and share FilledButtons → SalecButton. Tests: `ds-stage5-checkpoint.test.ts`, `module-shell-backlog.test.ts`, `app_theme_salec_bridge_test.dart`, `tezyuk_theme_test.dart`. Next: reports pivot filter chrome; Flutter soft status container tokens + remaining TezyukColors.primary screen actions.

## Component usage (short)

```tsx
import { FormField, StatusBadge, DataTableSurface, SkipToMain } from "@/components/design-system";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button"; // variant="salec" | "salecLink"
```

Flutter: `package:salesdoc_mobile/core/design_system/salec_design_system.dart` + `SalecTheme.light()`.
