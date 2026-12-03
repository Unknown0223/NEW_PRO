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
- `MODULE_SHELL_HEADER_BACKLOG` empty (shell/filter chrome samples burned).
- Teal/emerald + `transition-all` allowlist — **0** paths (was 366 → fully burned 2026-12-03 session 6). Gate remains: do not reintroduce utilities; regenerate allowlist only if a regression forces a temporary exception (prefer fixing instead).
- Flutter `flutterThemeBacklog`: only forever-deferred strangler rows (deep role widgets, per-role goldens, Flutter semantics suite beyond token WCAG). Soft status + cover chrome + AppTypography scale done.
- Client Balances: PageHeader + DataTableSurface + salec action/soft status tokens migrated (queries untouched; see `CLIENT_BALANCES_DS_STATUS`).
- Arbitrary hex / custom module skins (e.g. GPS `gps-brand`/`gps-deep`, timesheet wash hex) are outside the teal/emerald utility grep — leave unless a concrete screen migrates.
- Grep gate still omits `shadow-(teal|emerald)-*` and directional `border-[trblxy]-(teal|emerald)-*` by design of `COLOR_HARDCODE_RE`; session 6 follow-up cleared remaining instances found in review.

## Resume checkpoint (2026-12-03 session 6)

Branch: `feat/tezyuk-expeditor-wave0-1`.

### Prod-ready checklist (this branch / DS Stage 5)

- [x] `npm run audit:salec-hardcode` clean (allowlist **0**)
- [x] `npm run tokens:check` + `tokens:wcag`
- [x] Shell / pivot filter backlogs empty
- [x] Broader axe smoke: `/dashboard`, `/orders`, `/payments` (`e2e/a11y-smoke.spec.ts`)
- [x] Locked action primary `#0f766e` + theme IDs unchanged
- [ ] Pixel-perfect migration of ~260 pages — **out of scope** (strangler gate met)
- [ ] Flutter forever-deferred deep widgets/goldens/semantics — **not emptied**
- [ ] Push / Hetzner deploy — **not requested**

Completed this pass:
- Allowlist strangler burn: staff templates, payments, reports, clients, dashboard, orders, access, tabel, payroll, products, plans, settings, GPS token rename (`teal-brand`→`gps-brand`), and remaining modules — teal/emerald utilities → `--salec-*` / soft status tokens; allowlist **366 → 0**.
- Axe smoke expanded to orders + payments shells (same WCAG tags; color-contrast still disabled as before).
- Stage 5 audit + checkpoint docs updated with honest residual (Flutter forever-deferred + Client Balances deferred).

Next (only if needed): Client Balances DS slice when scheduled; Flutter deep widgets only with a concrete screen; keep hardcode gate green.

## Component usage (short)

```tsx
import { FormField, StatusBadge, DataTableSurface, SkipToMain } from "@/components/design-system";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button"; // variant="salec" | "salecLink"
```

Flutter: `package:salesdoc_mobile/core/design_system/salec_design_system.dart` + `SalecTheme.light()`.
