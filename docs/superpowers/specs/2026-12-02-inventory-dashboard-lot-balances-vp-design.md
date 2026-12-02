# Inventory dashboard + lot balances VP

**Date:** 2026-12-02  
**Status:** approved for implement (user «to‘liq tugallab ber» / `/implement`)  
**Parent:** `2026-11-30-salesdoc-pivot-wave-virtual-pivot-design.md` Non-goals → now in scope

## Intent

Ship the two SalesDoc Pivot leftovers that were deferred from the 15-wave:

| # | SalesDoc | SD URL(s) | SALEC slug | `datasetId` |
|---|----------|-----------|------------|-------------|
| 16 | Отчет по инвентарю (Дашборд) | `/report/pivotInventory/dashboard` | `/reports/inventory-dashboard` | `inventory_dashboard` |
| 17 | Остатки по партиям | `/pivot/lotReport`, `/stock/lotReport` | `/reports/lot-balances` | `lot_balances` |

## Grain (ruling)

### inventory_dashboard
Aggregate of **active** `ClientEquipment` (+ client agent / territory):  
`inventory_type × equipment_kind × agent × zone/region/city` with measures `equipment_count`, `client_count`.  
Distinct from `/reports/inventory` (client + period sales) and `/reports/equipment-pivot` (unit rows).

### lot_balances
Best-effort **warehouse × product × batch_no** qty from received / in-transit warehouse transfer lines (`warehouse_transfer_lines.batch_no`).  
SALEC has no perpetual lot ledger on `stock` (unique tenant×warehouse×product); this is movement-derived net by batch. Empty `batch_no` excluded. Cap 5000 + `truncated`.

## Non-goals

- SalesDoc HTML pixel parity / live SD probe HTML.
- New lot ledger schema / migrations.
- Shipping `feedback` / `nr` / `tare` without domain (keep stubs; document).

## Stubs (2026-12-02 assessment)

| Slug | Ship real report? | Why |
|------|-------------------|-----|
| `feedback` | **No** | No ratings/feedback bot domain or tables. |
| `nr` | **No** | Not in SD menu dump; no SALEC NR domain. |
| `tare` | **No** | Needs `taradoc`; equipment type «Тара» ≠ tara documents. |

## Permissions

- Dashboard: same family as inventory — `reports.po_inventaryu.view` via `reportViewPreHandler`.
- Lot balances: same as stock balances — `stock_balance_list` / `warehouse.ostatki*.view`.

## Success

Both VP pages in nav, dataset APIs green, contract tests, gates (`lint:errors`, FE typecheck on touched, BE `tsc --noEmit`, `audit:max-loc`).
