# SalesDoc Pivot to‘lqini — Virtual Pivot (A)

**Date:** 2026-11-30  
**Status:** approved — **waves 1–15 done** (`feat/salesdoc-pivot-waves`, 2026-11-30)  
**Approach:** A — har otchotga alohida VP sahifa, bitta `@salec/pivot-engine`  
**Already done:** konstruktor (`/reports/builder`), tasks, universal-bonuses; waves **1–15** VP on `feat/salesdoc-pivot-waves`

## Intent / why

SalesDoc’dagi Pivot otchotlar SALECda Flat/Custom/ombor sifatida bor yoki mos emas. Foydalanuvchi: **bitta o‘z pivot kutubxonasi** bilan SD Pivotlarni 1:1 moslashtirish; tashqi WDR yo‘q. Navbat to‘liq, multi-task ruxsat.

## Goals

- Quyidagi **15 ta** otchotni navbat tartibida **dedicated Virtual Pivot** ga o‘tkazish (yoki yangi VP sahifa ochish).
- Har to‘lqin: SD probe → dataset API → VP workspace (tasks/universal-bonuses shell) → saved `datasetId` → contract + smoke.
- Shared chrome: `usePivot`, `PivotTable`, Опции/Формат/Поля/export/Отчёты — mavjud `virtual-pivot-*` + tasks oilasi.
- Eski Flat/Custom UI shu slugda **olib tashlanadi** (yoki faqat BE agregat saqlanadi, UI VP).
- Multi-task: bitta to‘lqin ichida probe / BE / FE parallel; **to‘lqinlar ketma-ket** (navbat buzilmasin).

## Non-goals

- ~~инвентарь дашборд, остатки по партиям~~ — **shipped 2026-12-02** (`inventory_dashboard`, `lot_balances`; see `2026-12-02-inventory-dashboard-lot-balances-vp-design.md`).
- SalesDoc HTML pixel 1:1.
- WDR qayta yoqish.
- Commit/deploy — faqat so‘ralganda.
- Konstruktor `orders_sales_lines` ni barcha grainlarga majburlash (har otchot o‘z dataset).

## Anti-goals

- FlatReportni CSS bilan «pivot» qilish.
- Faqat konstruktor deep-link (B) — rad etilgan.
- Bitta to‘lqinda 15 otchotni yarim-tayyor qoldirish.

## Constraints

- Fayl ≤400 LOC; `lint:errors` / BE `tsc --noEmit` / `audit:max-loc`.
- Picker labels: faqat nom.
- Agent scope dataset where’da.
- Permission: mavjud `reports.*` section; yangi slug bo‘lsa Доступ sync.
- Dataset cap ~5000 + `truncated` (tasks pattern).

## Approaches

| | Variant | Trade-off |
|---|---------|-----------|
| **A (tanlangan)** | Dedicated VP + dataset har otchot | Menyu 1:1; isbotlangan |
| B | Faqat konstruktor preset | Menyu yo‘qoladi |
| C | Aralash | Ikki UX |

**Pick:** A (user «A» 2026-11-30). Navbat: user «to‘liq shu tartibda» 2026-11-30.

## Navbat (majburiy tartib) — implementation status

| # | SalesDoc | SD URL | SALEC VP slug | `datasetId` | Status |
|---|----------|--------|---------------|-------------|--------|
| 1 | Отчет по продажам (Pivot) | `/pivot/sale` | `/reports/universal-sales` | `universal_sales` | **Done** |
| 2 | Детальный отчёт по продажам | `/pivot/saleDetail` | `/reports/sales-detail` | `sales_detail` | **Done** |
| 3 | Отчёт по скидкам | `/pivot/discount` | `/reports/universal-discounts` | `universal_discounts` | **Done** |
| 4 | Отчет по возвратам | `/pivot/defect` | `/reports/shelf-returns` | `shelf_returns` | **Done** |
| 5 | RFM (pivot) | `/pivot/rfm` | `/reports/rfm` | `rfm` | **Done** |
| 6 | Посещение по агентам | `/pivot/planVisit` | `/reports/universal-visits` | `universal_visits` | **Done** |
| 7 | Посещение по экспедиторам | `/pivot/expeditor` | `/reports/expeditor-visits` | `expeditor_visits` | **Done** |
| 8 | Отчет по инвентарю | `/report/pivotInventory` | `/reports/inventory` | `inventory` | **Done** |
| 9 | Отчёт по остаткам | `/stock/stockReport/pivotDetail` | `/reports/stock-balances` | `stock_balances` | **Done** |
| 10 | Отчет по поступлениям | `/pivot/purchase` | `/reports/stock-receipts` | `stock_receipts` | **Done** |
| 11 | Отчет по кассе | `/pivot/transactions` | `/reports/cash-transactions` | `cash_transactions` | **Done** |
| 12 | Отчет по расходам | `/pivot/consumption` | `/reports/expenses-pivot` | `expenses` | **Done** |
| 13 | План по агентам | `/report/planning` | `/reports/plan-agents` | `plan_agents` | **Done** |
| 14 | Список (оборудование) | `/directory/inventory` | `/reports/equipment-pivot` | `equipment` | **Done** |
| 15 | Доступ пользователей | `/pivot/userAccess` | `/reports/user-access` | `user_access` | **Done** (AccessLog grain; bo‘sh bo‘lsa banner + Ruling) |

## Shared how (har to‘lqin)

1. **Probe** SalesDoc sahifa (filtr/ustun/ajax) → qisqa SPEC `tmp/` (gitignore).
2. **BE** `…/dataset` (+ filter-options qayta ishlatish yoki yangi); `datasetId` string konstanta.
3. **FE** `components/reports/<slug>/*` workspace (tasks nusxa); `page.tsx` → VP only.
4. **Saved/share** `datasetId` izolyatsiya (sales aralashmasin).
5. **Gate:** focused Vitest + lint:errors + BE tsc + audit:max-loc; smoke 200.
6. **Finishing:** merge/PR faqat so‘ralganda; keyingi # ga o‘tish to‘lqin yashil bo‘lgach.

## Wave 13–15 notes

- **#13** `plan_agents`: `getDailyKpiOverview` agent grain (plans / daily KPI).
- **#14** `equipment`: `listTenantEquipmentPaged` (clients equipment list), cap 5000.
- **#15** `user_access`: `AccessLog` via `listAccessHistory`; yangi event-store **yo‘q**; bo‘sh dataset + workspace banner.

## Success

- **15/15 VP yashil**; menyuda ochiladi; konstruktor kutubxonasi yagona.
- tasks / universal-bonuses / builder regress yo‘q.