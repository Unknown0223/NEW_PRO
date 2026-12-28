# Wave 1: Universal Sales Virtual Pivot Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/reports/universal-sales` ni SalesDoc `/pivot/sale` uslubidagi Virtual Pivot ga o‘tkazish — bitta `@salec/pivot-engine` (konstruktor kutubxonasi).

**Architecture:** `GET …/universal-sales/dataset` — savdo **qator** grain (order_items, bonus emas). FE — tasks/universal-bonuses VP shell. Hozirgi Custom page olib tashlanadi. `product-sales` tegilmaydi. Eski agregat GET/export saqlanishi mumkin; UI faqat dataset + pivot export.

**Tech Stack:** Fastify/Prisma, Next.js, `@salec/pivot-engine`, FlatReportFilters (filtr paneli), Vitest.

**Spec:** `docs/superpowers/specs/2026-11-30-salesdoc-pivot-wave-virtual-pivot-design.md` (Wave 1)

**Program:** #1 of 15; keyingi planlar shu pattern.

## Global Constraints

- Fayl ≤400 LOC; picker labels faqat nom.
- Доступ `reports.universalnyy_prodazhi` (view/export) o‘zgartirilmaydi.
- `/reports/product-sales` tegilmaydi.
- Dataset cap `5000`; `truncated` + `total`.
- `datasetId: "universal_sales"` (saved/share izolyatsiya).
- Commit/deploy faqat so‘ralganda.
- Gate: `npm run lint:errors --prefix frontend`; `cd backend && npx tsc -p tsconfig.json --noEmit`; `npm run audit:max-loc`.
- SD probe: password bo‘lsa `/pivot/sale`; yo‘qsa starter fields (quyida).

## File map

| Path | Role |
|------|------|
| `backend/.../universal-sales-report.dataset.ts` | Line SQL + fields + `getUniversalSalesReportDataset` |
| `backend/.../universal-sales-report.service.ts` | Dataset export (hozir product-sales re-export) |
| `backend/.../reports.route.universal-sales.ts` | `GET …/dataset` |
| `backend/tests/universal-sales-report.dataset.pure.test.ts` | Field ids + shape |
| `frontend/components/reports/universal-sales/*` | filters, pivot-fields, toolbar, dialogs, saved-chrome, workspace |
| `frontend/app/(dashboard)/reports/universal-sales/page.tsx` | → VP workspace only |
| `frontend/lib/pivot-bridge.ts` | `UNIVERSAL_SALES_PIVOT_DATASET_ID` |
| `frontend/tests/universal-sales-virtual-pivot.contract.test.ts` | Page/workspace contract |

## Review Focus

- Empty lines → empty pivot, no crash; truncated banner when `total > rows.length`.
- `shipped_date` / date_type: `COALESCE(shipped_at, delivered_at)` where applied (product-sales / builder parity).
- Saved list filters `dataset_id === "universal_sales"` only.
- Agent scope SQL on dataset WHERE.
- Classic Apply with no values → COUNT default (tasks chrome).

**Starter pivot fields** (probe yo‘q bo‘lsa; probe bo‘lsa SPEC bo‘yicha yangilanadi):

`order_id`, `order_status`, `product_name`, `sku`, `category_name`, `client_name`, `client_category`, `agent_name`, `qty`, `volume_m3`, `line_total`, `created_at`, `shipped_at` — types: ids/qty/volume/line_total number; dates date; rest string. (Bonus lines: `oi.is_bonus = false` yoki equivalent — builder call: faqat oddiy savdo qatorlari.)

---

### Task 1: Backend dataset + pure test

**Files:**
- Create: `backend/src/modules/reports/universal-sales-report.dataset.ts`
- Modify: `backend/src/modules/reports/universal-sales-report.service.ts`
- Create: `backend/tests/universal-sales-report.dataset.pure.test.ts`

**Interfaces:**
- Consumes: product-sales / report-builder where patterns; `ReportActor`; filter parse from existing universal-sales / product-sales schemas
- Produces:
  - `UNIVERSAL_SALES_DATASET_CAP = 5000`
  - `UNIVERSAL_SALES_PIVOT_FIELDS` — starter ids above
  - `getUniversalSalesReportDataset(tenantId, filters, actor?) → { fields, rows, total, truncated }`

- [ ] **Step 1: Write failing test** — `UNIVERSAL_SALES_PIVOT_FIELDS.map(f => f.id)` equals starter list; `qty` dataType `number`

- [ ] **Step 2: Run** `cd backend && npx vitest run tests/universal-sales-report.dataset.pure.test.ts` — FAIL (missing)

- [ ] **Step 3: Implement dataset** — order_items ⋈ orders ⋈ products/clients/agent; exclude bonus lines; reuse filter semantics from product-sales where possible; cap 5000; ORDER BY created_at DESC, order_id DESC, oi.id DESC

- [ ] **Step 4: Run** — PASS; export from service.ts (keep old getUniversalSalesReport re-export for legacy route)

- [ ] **Step 5: Commit** — skip unless asked

---

### Task 2: Route `GET …/universal-sales/dataset`

**Files:**
- Modify: `backend/src/modules/reports/reports.route.universal-sales.ts`

**Interfaces:**
- Consumes: `getUniversalSalesReportDataset`, existing query parse / `reportViewPreHandler`
- Produces: `200 { data: { fields, rows, total, truncated } }`

- [ ] **Step 1: Contract test** (route or service-level) — handler exports / path string includes `/dataset`

- [ ] **Step 2: Wire route** next to filter-options

- [ ] **Step 3: Run** focused BE tests — PASS

- [ ] **Step 4: Commit** — skip unless asked

---

### Task 3: FE pivot fields + filter config + bridge id

**Files:**
- Create: `frontend/components/reports/universal-sales/universal-sales-pivot-fields.ts`
- Create: `frontend/components/reports/universal-sales/universal-sales-filter-config.ts` (FlatReportFilters config yoki SDC-style; group_by/search dublikat yo‘q)
- Modify: `frontend/lib/pivot-bridge.ts` — `UNIVERSAL_SALES_PIVOT_DATASET_ID = "universal_sales"`
- Create: `frontend/tests/universal-sales-virtual-pivot.contract.test.ts` (fields + datasetId assertions)

**Interfaces:**
- Produces: `buildUniversalSalesFlatPivotConfig`, `applyUniversalSalesLayoutOptions` (tasks/ub pattern); filter field defs matching filter-options

- [ ] **Step 1: Failing contract** — fields ids + `UNIVERSAL_SALES_PIVOT_DATASET_ID`

- [ ] **Step 2: Implement** fields/filters/bridge

- [ ] **Step 3: Run** `cd frontend && npx vitest run tests/universal-sales-virtual-pivot.contract.test.ts` — PASS

- [ ] **Step 4: Commit** — skip unless asked

---

### Task 4: FE workspace shell + page

**Files:**
- Create: `frontend/components/reports/universal-sales/universal-sales-pivot-toolbar.tsx`
- Create: `frontend/components/reports/universal-sales/universal-sales-pivot-dialogs.tsx`
- Create: `frontend/components/reports/universal-sales/universal-sales-pivot-saved-chrome.tsx`
- Create: `frontend/components/reports/universal-sales/universal-sales-virtual-pivot-workspace.tsx`
- Modify: `frontend/app/(dashboard)/reports/universal-sales/page.tsx` → workspace only
- Modify: `frontend/tests/universal-sales-virtual-pivot.contract.test.ts` — page forbids Custom matrix / requires workspace + `/dataset`

**Interfaces:**
- Consumes: Task 3 builders; shared `VirtualPivotLayoutOptionsDialog`, `VirtualPivotFormatMenu`, `VirtualPivotFieldsModal`, `SharePivotReportDialog`, `usePivot`, `usePivotExport`
- Produces: `UniversalSalesVirtualPivotWorkspace`

- [ ] **Step 1: Extend contract** — page imports workspace; no old Custom table chrome markers (agent: assert no `MetricSwitch` / dual matrix if present)

- [ ] **Step 2: Implement** workspace (clone universal-bonuses; swap API paths + datasetId + permission `reports.universalnyy_prodazhi`)

- [ ] **Step 3: Run** FE contract + `lint:errors` on touched files — PASS

- [ ] **Step 4: Commit** — skip unless asked

---

### Task 5: Verification gate + program note

**Files:**
- Modify: `docs/superpowers/specs/2026-11-30-salesdoc-pivot-wave-virtual-pivot-design.md` — Wave 1 Done note (optional one line)
- No product-sales changes

- [ ] **Step 1: Run**

```bash
npm run lint:errors --prefix frontend
cd backend && npx tsc -p tsconfig.json --noEmit
npm run audit:max-loc
cd frontend && npx vitest run tests/universal-sales-virtual-pivot.contract.test.ts
cd backend && npx vitest run tests/universal-sales-report.dataset.pure.test.ts
```

Expected: all green

- [ ] **Step 2: Smoke** (dev server bo‘lsa) — filter-options + dataset 200; page opens

- [ ] **Step 3: Commit** — skip unless asked

- [ ] **Step 4: Finishing** — merge/PR faqat so‘ralganda; keyin Wave 2 plan (`/pivot/saleDetail`)

---

## Self-review

- Spec Wave 1 goals → Tasks 1–5.
- product-sales untouched → Global Constraints + Task 5.
- datasetId isolation → Task 3–4.
- Review Focus → covered by dataset tests + workspace contract (truncated banner assert in workspace source contract).
