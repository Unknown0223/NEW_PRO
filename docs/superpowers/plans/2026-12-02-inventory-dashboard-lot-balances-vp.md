# Inventory dashboard + lot balances VP — Implementation Plan

> **For agentic workers:** Native execute in-session (`/implement`). TDD at dataset seams.

**Goal:** Ship Virtual Pivot reports for SalesDoc inventory dashboard and lot/batch stock balances.

**Architecture:** Same pattern as wave VP reports — dedicated BE `…/dataset` + FE `*-virtual-pivot-workspace.tsx` shell, saved `datasetId` isolation, cap 5000.

**Tech Stack:** Fastify + Prisma raw SQL, Next.js report chrome, `@salec/pivot-engine`, Vitest contracts.

**Spec:** `docs/superpowers/specs/2026-12-02-inventory-dashboard-lot-balances-vp-design.md`

## Global Constraints

- File ≤400 LOC; picker labels = human names only; no WDR; no deploy/push unless asked.
- Do not stage unrelated dirty tree (client-balances, `.claude-flow`, pivot-ui dist).

## Review Focus

- Empty equipment / no batch_no → empty rows + truncated false (not 500).
- Warehouse scope on lot balances respects actor warehouse ids.
- Status/agent filter options use names only.
- DatasetId strings do not collide with `inventory` / `stock_balances`.
- Stubs `feedback`/`nr`/`tare` remain with documented domain gaps.

---

### Task 1: Inventory dashboard BE + FE

**Files:**
- Create: `backend/src/modules/reports/inventory-dashboard-report.dataset.ts`
- Create: `backend/src/modules/reports/reports.route.inventory-dashboard.ts`
- Create: `backend/tests/inventory-dashboard-report.dataset.pure.test.ts`
- Create: `backend/tests/inventory-dashboard.route.contract.test.ts`
- Create: `frontend/components/reports/inventory-dashboard/*` (VP shell)
- Create: `frontend/app/(dashboard)/reports/inventory-dashboard/page.tsx`
- Create: `frontend/tests/inventory-dashboard-virtual-pivot.contract.test.ts`
- Modify: `reports.route.specialized.ts`, `nav-config.ts`, `pivot-bridge.ts`, wave design non-goals, `vp-date-param-keys.contract.test.ts`

**Interfaces:**
- Produces: `getInventoryDashboardDataset(tenantId, filters)`, `INVENTORY_DASHBOARD_PIVOT_DATASET_ID = "inventory_dashboard"`

- [ ] Step 1: Failing pure test for field ids + empty aggregation shape
- [ ] Step 2: Implement dataset + route; register
- [ ] Step 3: FE VP (copy equipment-pivot pattern); nav + datasetId
- [ ] Step 4: Contract tests; gates

### Task 2: Lot balances BE + FE

**Files:**
- Create: `backend/src/modules/reports/lot-balances-report.dataset.ts` (+ parse/filters as needed)
- Create: `backend/src/modules/reports/reports.route.lot-balances.ts`
- Create: `backend/tests/lot-balances-report.dataset.pure.test.ts`
- Create: `backend/tests/lot-balances.route.contract.test.ts`
- Create: `frontend/components/reports/lot-balances/*`
- Create: `frontend/app/(dashboard)/reports/lot-balances/page.tsx`
- Create: `frontend/tests/lot-balances-virtual-pivot.contract.test.ts`
- Modify: specialized routes, nav, pivot-bridge, vp-date contracts

**Interfaces:**
- Produces: `getLotBalancesReportDataset(tenantId, filters, allowedWarehouseIds)`, `LOT_BALANCES_PIVOT_DATASET_ID = "lot_balances"`

- [ ] Step 1: Failing pure test for field meta + net-qty helper
- [ ] Step 2: Dataset SQL + stock-scoped route
- [ ] Step 3: FE VP (stock-balances chrome pattern)
- [ ] Step 4: Gates

### Task 3: Stubs assessment

- [ ] Confirm `feedback` / `nr` / `tare` lack domain → keep stubs; enrich reasons if needed in `report-menu-stubs.ts` + design note
- [ ] Commit related files only
