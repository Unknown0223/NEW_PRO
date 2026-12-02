# Inventory dashboard + lot balances VP

**Date:** 2026-12-02 (lot model update 2026-12-03)  
**Status:** shipped  
**Parent:** `2026-11-30-salesdoc-pivot-wave-virtual-pivot-design.md`

## Intent

| # | SalesDoc | SD URL(s) | SALEC slug | `datasetId` |
|---|----------|-----------|------------|-------------|
| 16 | Отчет по инвентарю (Дашборд) | `/report/pivotInventory/dashboard` | `/reports/inventory-dashboard` | `inventory_dashboard` |
| 17 | Остатки по партиям | `/pivot/lotReport`, `/stock/lotReport` | `/reports/lot-balances` | `lot_balances` |

## Grain (ruling)

### inventory_dashboard
Aggregate of **active** `ClientEquipment` (+ client agent / territory):  
`inventory_type × equipment_kind × agent × zone/region/city` with measures `equipment_count`, `client_count`.

### lot_balances (2026-12-03)
**Lot stock model in SALEC** = net of `warehouse_transfer_lines.batch_no` moves:

- Inbound: destination warehouse, `status = received`, `+COALESCE(received_qty, qty)`
- Outbound: source warehouse, started transfers (`in_transit` / `received` / `pending_confirm`); for `received` use `-COALESCE(received_qty, qty)`, else `-qty`
- Grain: `warehouse × product × batch_no` → `qty` (остаток партии)
- Cross-check: `stock_qty` from `stock` at warehouse×product (product-level; not lot-keyed)
- Empty `batch_no` excluded. Cap 5000 + `truncated`.

No other table carries `batch_no` (receipts/corrections/orders are product-level only).

## Former stubs (cleared 2026-12-03)

| Slug | Ship | Source |
|------|------|--------|
| `feedback` | Flat `/reports/feedback` | Empty domain shell (columns + нет данных) until bot store |
| `nr` | Flat `/reports/nr` | Empty domain shell |
| `tare` | Flat `/reports/tare` | `client_equipment` × `equipment_tare_entries` / «тар» |

`REPORT_MENU_STUBS` is **empty**.

## Permissions

- Dashboard: `reports.po_inventaryu.view` via `reportViewPreHandler`.
- Lot balances: `stock_balance_list` / `warehouse.ostatki*.view`.
- Tare / feedback / nr: `reports.po_taram.*`, `reports.obratnoy_svyazi.*`, `reports.nr.*`.

## Success

VP + Flat pages in nav, dataset APIs green, contract tests, gates (`lint:errors`, FE typecheck, BE `tsc --noEmit`, `audit:max-loc`).
