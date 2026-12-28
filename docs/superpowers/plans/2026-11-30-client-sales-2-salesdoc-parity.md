# Client-sales-2 SalesDoc parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/reports/client-sales-2` ni SalesDoc `/report/customer/minimum` (2.0) ga yaqin: tablar, AKB, xarita, filtrlar, mijoz ustunlari.

**Architecture:** Mavjud CS2 API ni boyitish + FE ni SDC-uslubida split qilish (workspace + filters + clients/agents tables). НКБ 2-davr 2-wave.

**Tech Stack:** Next.js, React Query, Fastify/Prisma, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-30-client-sales-2-salesdoc-parity-design.md`  
**Probe:** `tmp/salesdoc-probe-client-sales-2/` (gitignore)

## Global Constraints

- Picker labels: faqat nom.
- Fayl ≤400 satr; `client-sales-2/page.tsx` (~800) split majburiy.
- Map: `/clients/map?ids=` (cap 5000); bo‘sh tanlovda navigatsiya yo‘q + hint.
- floatLabelWhenSelected on multi filters.
- НКБ / MML / currency — 1-wave skip agar domen yo‘q.
- Commit/deploy faqat so‘ralganda.
- `tmp/` probe va parollar commit qilinmaydi.

## Review Focus

- Tab almashtirish selection/map state ni buzmasin (faqat clients tabda checkbox).
- Min/max sum BE `sumFrom`/`sumTo` (yoki mavjud maydonlar) bilan mos.
- Brand/teg filter optionlari bo‘sh bo‘lsa UI yashirinadi, crash yo‘q.
- Dual Excel (clients/agents) ishlashda qoladi.
- FlatReport / SDC sahifalariga regressiya yo‘q.

## File map

| Path | Role |
|------|------|
| `frontend/app/(dashboard)/reports/client-sales-2/page.tsx` | thin re-export |
| `frontend/components/reports/client-sales-2/*` | workspace, filters, tables, map href reuse |
| `backend/.../client-sales-2.*` | parse/filters/report: brand, tags, address, firm, min/max |
| `frontend/tests/client-sales-2-*.test.ts` | contracts |
| `backend/tests/client-sales-2-*.test.ts` | parse/columns |

---

### Task 1: BE — list fields + filter options gaps

**Files:**
- Modify: `backend/src/modules/reports/client-sales-2.parse.ts`, `.filters.ts`, `.report.ts`, `.types.ts` (yoki list-columns helper)
- Test: `backend/tests/client-sales-2-parity-fields.contract.test.ts`

**Interfaces:**
- Clients row qo‘shimcha: `phone`, `address`, `firm_name` (nullable → ""), keep enriched fields if already present.
- Filters query: `sum_from`/`sum_to` (yoki existing), `brand_ids`, `client_tag_ids` when tables exist.
- filter-options: `brands`, `client_tags` arrays `{id,name}` (name-only display).

- [ ] **Step 1:** Failing contract — mapping includes `address`, `firm_name`; parse accepts `sum_from`/`sum_to`/`brand_ids`.
- [ ] **Step 2:** Run FAIL — `cd backend && npx vitest run tests/client-sales-2-parity-fields.contract.test.ts`
- [ ] **Step 3:** Implement SQL joins/selects; if `firm_name` column missing use empty string; brands from products brand; tags from client_tags if present else empty options.
- [ ] **Step 4:** PASS + `npx tsc -p tsconfig.json --noEmit`
- [ ] **Step 5:** Commit (so‘ralsa) `feat(reports): enrich client-sales-2 fields for SD 2.0 parity`

---

### Task 2: FE split + tab chrome + map

**Files:**
- Create: `frontend/components/reports/client-sales-2/workspace.tsx`, `filters-bar.tsx`, `clients-table.tsx`, `agents-table.tsx`, `types.ts`
- Reuse: `client-sales-sdc/build-map-href.ts` (import) yoki shared `lib/build-client-map-href.ts`
- Modify: `frontend/app/(dashboard)/reports/client-sales-2/page.tsx` → export workspace
- Test: `frontend/tests/client-sales-2-map-href.test.ts` (reuse assertions) + chrome smoke contract

**Interfaces:**
- Tabs: `clients` | `agents` (default clients).
- Checkbox + `buildClientSalesMapHref`; hint «Сначала отметьте клиентов».
- Map button: sky chrome (SDC toolbar style).
- Agents table only on agents tab; clients table on clients tab.
- Keep column settings dialogs + sort where practical (≤400).

- [ ] **Step 1:** Failing test — workspace module exports / map href wiring.
- [ ] **Step 2:** FAIL
- [ ] **Step 3:** Split page; wire tabs + map; floatLabelWhenSelected on Multi.
- [ ] **Step 4:** PASS + `npm run lint:errors --prefix frontend` + `audit:max-loc`
- [ ] **Step 5:** Commit (so‘ralsa) `feat(reports): CS2 tab workspace and map selection`

---

### Task 3: Filters parity (min/max, brand, tags) + AKB cards

**Files:**
- Modify: `client-sales-2/filters-bar.tsx`, workspace query params
- Modify: workspace summary cards from `category_summary` (ensure report returns it for CS2 — Task 1 if missing)
- Test: `frontend/tests/client-sales-2-filters.contract.test.ts` (source asserts min/max + brand placeholders)

**Interfaces:**
- Draft fields: `sum_from`, `sum_to` (string/number), `brand_ids[]`, `client_tag_ids[]`
- Apply/Reset clears them
- Cards grid like SDC when `category_summary` length > 0

- [ ] **Step 1–4:** TDD asserts + implement
- [ ] **Step 5:** Commit (so‘ralsa) `feat(reports): CS2 filters min/max brand tags and AKB cards`

---

### Task 4: Clients table columns SD order

**Files:**
- Modify: `clients-table.tsx`, column defs, excel export headers
- Test: column order contract

**Interfaces:**
Default visible order: checkbox, ID, Название, Телефон, Адрес, Категория, Сумма, Кол-во, Объем, Агент, Территория; `firm_name` if non-empty data exists in page (or always column «Фирма» with —).

- [ ] **Step 1–4:** TDD + implement
- [ ] **Step 5:** Commit (so‘ralsa) `feat(reports): CS2 client columns match SD 2.0`

---

### Task 5: Verification gate

- [ ] `npm run lint:errors --prefix frontend`
- [ ] `npm run typecheck --prefix frontend` (branch files clean; legacy park)
- [ ] `cd backend && npx tsc -p tsconfig.json --noEmit`
- [ ] `npm run audit:max-loc`
- [ ] Focused vitest FE+BE for CS2
- [ ] Manual: `/reports/client-sales-2` tabs + map (optional if servers up)

---

## Self-review

- Spec goals 1–5 → Tasks 2–4; BE → Task 1; НКБ deferred documented.
- Review Focus covered by tests + map empty hint.
