# Client-sales SDC parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/reports/client-sales` da filtr float-label, SD jadval ustunlari, galochka tanlov va belgilanganlarni `/clients/map?ids=` orqali ko‘rsatish.

**Architecture:** Shared `SearchableMultiSelectPanel` ga opt-in `floatLabelWhenSelected`. CS2 report list SQL ga `is_active`, supervisor, visit days, last purchase qo‘shiladi (CS3 pattern). SDC workspace split: selection + map href + clients table; territory OKB tuzatiladi.

**Tech Stack:** Next.js client components, React Query, Fastify/Prisma raw SQL, Vitest/contract tests.

**Spec:** `docs/superpowers/specs/2026-11-30-client-sales-sdc-parity-design.md`

## Global Constraints

- Picker labels: faqat nom (kod faqat `searchText`).
- Fayl ≤400 satr (`audit:max-loc`); SDC workspace split majburiy.
- Map focus: mavjud `parseFocusIds` / `?ids=` (max 5000).
- Bo‘sh tanlovda xarita ochilmaydi — inline xabar/toast.
- Commit/deploy faqat so‘ralganda.
- FlatReport `MultiFilter` (`triggerPlaceholder="Все"`) regressiya qilmasin.

## Review Focus

- `floatLabelWhenSelected=false` (FlatReport): bo‘shda hali ham floating label + «Все».
- `floatLabelWhenSelected=true` + tanlov: tepada label, ichida summary; dublikat yo‘q.
- Bo‘sh `selectedIds` + «Показать на карте»: navigatsiya yo‘q, xabar chiqadi.
- Map `?ids=1,2`: faqat shu clientlar focus (GPS yo‘qlar bannerda).
- CS2 list yangi maydonlari: null → «—» / «Нет»; format visit days CS3 `formatWeekdays` bilan mos.

## File map

| File | Role |
|------|------|
| `frontend/components/ui/searchable-multi-select-panel.tsx` | `floatLabelWhenSelected` prop |
| `frontend/components/reports/client-sales-sdc-workspace.tsx` | thin shell |
| `frontend/components/reports/client-sales-sdc/*` | filters Multi, table, selection/map helpers |
| `backend/src/modules/reports/client-sales-2.report.ts` | list row enrichment |
| `backend/src/modules/reports/client-sales-2` helpers (yoki CS3 dan shared `formatWeekdays`) | visit day format |
| `frontend/tests/...` + `backend/tests/...` | contracts |

---

### Task 1: Float label when selected

**Files:**
- Modify: `frontend/components/ui/searchable-multi-select-panel.tsx`
- Test: `frontend/tests/searchable-multi-select-float-label.test.ts` (yoki mavjud multi-select testga)

**Interfaces:**
- Produces: prop `floatLabelWhenSelected?: boolean` (default `false`)
- Behavior: `true` + `hideOuterLabel` → empty: faqat ichki placeholder (`triggerPlaceholder \|\| label`), absolute top label yo‘q; selected: absolute top `label` + `triggerSummary`

- [ ] **Step 1: Write failing test** asserting empty+float → no duplicate label text node pattern / selected → floating present (component render or pure helper if extracted).

- [ ] **Step 2: Run test — expect FAIL**

Run: `cd frontend && npx vitest run tests/searchable-multi-select-float-label.test.ts`

- [ ] **Step 3: Implement `floatLabelWhenSelected` in both inline + portal trigger branches** (absolute label faqat `selected.size > 0` when prop true; when false keep current always-float).

- [ ] **Step 4: Run test — expect PASS**

- [ ] **Step 5: Commit** (faqat so‘ralsa) `fix(ui): float multi-select label only after selection`

---

### Task 2: CS2 list row enrichment (BE)

**Files:**
- Modify: `backend/src/modules/reports/client-sales-2.report.ts`
- Optional extract: share `formatWeekdays` with CS3 (DRY, ≤400)
- Test: `backend/tests/client-sales-2-list-columns.contract.test.ts`

**Interfaces:**
- Produces on each `clients[]` row: `is_active: boolean`, `supervisor_name: string`, `visit_days: string`, `last_purchase_at: string | null` (ISO date yoki null). `phone` saqlanadi.

- [ ] **Step 1: Failing contract test** — mock/raw shape yoki SQL fragment assert: response mapping includes keys `is_active`, `supervisor_name`, `visit_days`, `last_purchase_at`.

- [ ] **Step 2: Run — FAIL**

Run: `cd backend && npx vitest run tests/client-sales-2-list-columns.contract.test.ts`

- [ ] **Step 3: Extend list CTE** — join `c.is_active`; supervisor via agent `supervisor_user_id` → `users.name`; visit weekdays from `client_agent_assignments` (CS3 `days_agg`); `last_purchase_at` = `MAX` order date in scope (yoki global last like CS3 `last_orders`). Map into return object.

- [ ] **Step 4: Run — PASS** + `npx tsc -p tsconfig.json --noEmit`

- [ ] **Step 5: Commit** (so‘ralsa) `feat(reports): enrich client-sales-2 list columns for SDC`

---

### Task 3: SDC selection + map + table columns (FE)

**Files:**
- Modify/split: `frontend/components/reports/client-sales-sdc-workspace.tsx` (≤400)
- Create: `frontend/components/reports/client-sales-sdc/clients-table.tsx` (checkbox column + new cols)
- Create: `frontend/components/reports/client-sales-sdc/build-map-href.ts` — `buildClientSalesMapHref(ids: number[]): string | null`
- Modify: SDC `Multi` → `floatLabelWhenSelected`
- Test: `frontend/tests/client-sales-sdc-map-href.test.ts`

**Interfaces:**
- `buildClientSalesMapHref(ids)` → `null` if empty; else `/clients/map?ids=${ids.join(",")}` (positive ints, dedupe, cap 5000).
- Clients table: checkbox (row + header select-page); columns order per SD: Id, Название, Дата добавления, Категория, Активный, Сумма, Кол-во, Объем, Супервайзер, Агент, Код агента, Дни посещения, Последний закуп, Территория.
- «Показать на карте»: button (not bare Link); empty → set hint «Сначала отметьте клиентов»; else `router.push` / `window.location` / `<Link href={href}>`.

- [ ] **Step 1: Failing tests** for `buildClientSalesMapHref([]) === null` and `buildClientSalesMapHref([3,1,1]) === "/clients/map?ids=3,1"` (order = first-seen dedupe).

- [ ] **Step 2: Run — FAIL**

Run: `cd frontend && npx vitest run tests/client-sales-sdc-map-href.test.ts`

- [ ] **Step 3: Implement helper + wire UI** (selection state `Set<number>`; clear on applied filter change; floatLabel on Multi; export columns sync).

- [ ] **Step 4: Run — PASS** + `npm run lint:errors --prefix frontend` + `npm run audit:max-loc`

- [ ] **Step 5: Commit** (so‘ralsa) `feat(reports): SDC checkboxes, columns, map focus`

---

### Task 4: Territory OKB fix

**Files:**
- Modify: territory aggregation in SDC (FE) and/or BE summary if needed
- Test: pure helper test `frontend/tests/client-sales-sdc-territory-agg.test.ts`

**Interfaces:**
- `aggregateTerritoryRows(clients)` must not set `okb === akb` blindly. Prefer: AKB = distinct clients with sales in bucket; OKB = same as AKB only if SD defines so — else OKB from API. Minimal fix: rename/display `%` as АКБ-only yoki compute OKB from category_summary/agents if available. Spec: «OKB ≠ AKB chalkashmasin» — if true OKB unknown from page slice, show «—» for OKB/% rather than fake equality.

- [ ] **Step 1: Failing test** — given one client row, output must not claim okb=akb as distinct metrics unless documented; assert `okb` is null/undefined or separate.

- [ ] **Step 2–4: TDD implement + verify**

- [ ] **Step 5: Commit** (so‘ralsa) `fix(reports): stop fake territory OKB on SDC`

---

### Task 5: Verification gate

- [ ] **Step 1:** `npm run lint:errors --prefix frontend`
- [ ] **Step 2:** `npm run typecheck --prefix frontend`
- [ ] **Step 3:** `cd backend && npx tsc -p tsconfig.json --noEmit`
- [ ] **Step 4:** `npm run audit:max-loc`
- [ ] **Step 5:** Manual smoke: SDC filters float; select 2 rows → map shows «Выбрано из списка: 2»

---

## Self-review

- Spec goals → Tasks 1–4 covered; column visibility deferred (spec non-goal).
- FlatReport regressiya → Task 1 default false + Review Focus.
- Types: `last_purchase_at` / `visit_days` / `supervisor_name` / `is_active` consistent FE↔BE.
