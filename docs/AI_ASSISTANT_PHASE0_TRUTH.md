# AI Assistant — Phase 0 haqiqat jadvali

> **Sana:** 2026-12-18  
> **Manba:** joriy kod (`backend/src/modules/ai/*`, dashboard/tabel/timesheet/stock/reports route’lar). Eski hujjatlar ishonch manbai emas.  
> **Phase 0:** haqiqat jadvali. **Phase 1 (2026-12-18):** quyidagi gap’lar yopildi. **Phase 2 (2026-12-18):** `understand()` jonli yo‘lda. **Phase 3 (2026-12-18):** lokal intent model; tafsilot `docs/AI_ASSISTANT_PHASE3.md`. **Phase 4 (2026-12-18):** javob UX; tafsilot `docs/AI_ASSISTANT_PHASE4.md`. **Phase 5 (2026-12-19):** web UX; tafsilot `docs/AI_ASSISTANT_PHASE5.md`. **Phase 6 (2026-12-19):** rollar / RBAC; tafsilot `docs/AI_ASSISTANT_PHASE6.md`. **Phase 7 (2026-12-19):** ovoz; tafsilot `docs/AI_ASSISTANT_PHASE7.md`. **Phase 8 (2026-12-19):** mobil chat; tafsilot `docs/AI_ASSISTANT_PHASE8.md`. **Phase 9 (2026-12-19):** xavfsizlik / runbook; tafsilot `docs/AI_ASSISTANT_PHASE9.md`. **Phase 10 (2026-12-19):** ixtiyoriy FAQ RAG; tafsilot `docs/AI_ASSISTANT_PHASE10.md`.
> To‘liq yo‘l: `/api/:slug` + quyidagi path. Tool `app.inject` orqali foydalanuvchi JWT bilan chaqiradi.

Jonli so‘rov: `ai.route.ts` → `ai.ask.ts` → `understand()` (`ai.understand.ts`: til + qoidalar; zaif ballda lokal intent model; slotlar) → `planFromQuestion` → ixtiyoriy `proposePlanFromLlm` → `planFromLlmProposal` → `runTool`. Chat API kalitisiz ishlaydi. O‘zbek savol → o‘zbek sarlavha/ustun (`ai.labels.ts`); aniq ruscha savol → ruscha bo‘sh holat/ustunlar.

Registr (Phase 1 dan keyin): **34 read + 10 write = 44 tool**. Katalog: `dashboard.finance` qo‘shildi. Plan: `export.table` hamon `sales.summary`.

---

## 1. Bo‘shliqlar (qisqa)

| Intent / mavzu | Plan | Tool | Haqiqiy HTTP | Gap | Phase 1 |
|----------------|------|------|--------------|-----|---------|
| `branch.stats` | ha | ha | `GET /dashboard/dealers-daily?date=` | yopildi | Tool + `date` slot |
| `tabel.list` | ha | ha | `GET /timesheet?month=YYYY-MM` | yopildi | Tool + `month=YYYY-MM` |
| `inventory.turnover` | ha | ha | `GET /stock/material-report?date_from&date_to` | yopildi | `/reports/inventory` ishlatilmadi |
| `dashboard.finance` | ha | ha | `GET /dashboard/finance/summary` | yopildi | `READ_INTENTS` ga qo‘shildi |
| `tabel.marks` | ha | ha | `GET /tabel/marks?from&to` | yopildi | Query `from`/`to` |
| `write.order_status` | ha | ha | `PATCH /orders/:id/status` | yopildi | Path `/status` |
| `write.set_price` | ha | ha | `PUT /products/:id/prices` | yopildi | `ai.resolve` ask/confirm |
| `export.table` | ha | yo‘q (sales.summary) | katalogda yo‘q | plan-only | Testda hujjatlangan |
| `help.capabilities` / `overview` | ha | alohida tool yo‘q | help = capabilities ro‘yxati | OK | — |

`AI_EXAMPLES` savollari Phase 1 tool’lariga ulangan. Noma’lum tool endi `Tool topilmadi` qaytaradi.

---

## 2. Yo‘q tool uchun tanlangan REAL path

Yangi API o‘ylab topilmagan.

### 2.1 `branch.stats`

| Nomzod | Route | Nima qaytaradi | Qaror |
|--------|-------|----------------|-------|
| `GET /reports/branch-stats` | yo‘q (grep: 0) | — | ishlatilmasin |
| `GET /dashboard/dealers-daily` | `dashboard.routes.dealers-daily.ts:10-19` | filial bo‘yicha kunlik KPI | **asosiy** |
| `GET /dashboard/sales/breakdown` | `dashboard.routes.sales.ts:56-69` | `by_dimension.filial` | zaxira |
| `GET /dashboard/sales-monitoring/tables` | `dashboard.routes.sales-monitoring.ts` | `branch_performance` | zaxira |

Permission (`route-permission-guard.ts:467-474`): `dashboard.view`, `dashboard.supervayzer.view`, `dashboard.supervayzer`, `dashboard.prodazhi.view`, `dashboard.plan_fakt.view`. Query: `date` (YYYY-MM-DD). Phase 1: plan `date` yuboradi; `branch_id` bo‘lsa format qatorlarni filtrlaydi.

### 2.2 `tabel.list`

| Nomzod | Route | Nima | Qaror |
|--------|-------|------|-------|
| `GET /workdays` | `tabel.route.ts:65-72` | `getWorkdaysState` — haftalik grafik, istisno, override | **oylik tabel emas** |
| `GET /tabel/marks` | `tabel.route.hub.ts:103-116` | belgilar jurnali; tool allaqachon bor | `tabel.marks` |
| `GET /tabel/analytics` | `tabel.route.hub.ts:338-343` | oy (`YYYY-MM`) statistika | zaxira |
| `GET /timesheet` | `timesheet.route.ts:85-113` | `listTimesheetMatrix`, `month` majburiy | **asosiy oylik tabel** |

`/timesheet` permission: `staff.tabel.view` (`route-permission-guard.ts:418`). `/workdays`: `staff.rabochie_dni.view`, `staff.tabel.view`. Phase 1: plan `month=YYYY-MM` yuboradi.

### 2.3 `inventory.turnover`

| Nomzod | Route | Nima | Qaror |
|--------|-------|------|-------|
| maxsus `/turnover` | yo‘q | — | — |
| `GET /reports/inventory` | `reports.route.inventory.ts:65-79` | mijoz inventari (`client_equipment`), «По инвентарю» | **ombor aylanishi emas** |
| `GET /reports/inventory/dataset` | `:21-36` | shu hisobot dataset | shu hisobot |
| `GET /stock/material-report` | `stock.route.material-report.ts:64-97` | boshlang‘ich, kirim, `sale_out`, yakuniy qoldiq | **asosiy** (mavjud harakat hisoboti) |
| `GET /reports/product-sales` | mavjud | faqat sotuv | zaxira |

`/reports/inventory` permission: `REPORT_VIEW_ANY_PERMISSIONS` (`reports.po_inventaryu.view` guruhda). Material report: `warehouse.materialnyy_otchet.view` + ombor qoldiq kalitlari. Query: `date_from`, `date_to` majburiy (`stock.route.schemas.ts:43-52`). Phase 1: plan `date_from`/`date_to` yuboradi.

### 2.4 `dashboard.finance`

Tool bor: `ai.tools.read.ts:144-155` → `GET /dashboard/finance/summary`. Route: `dashboard.routes.finance.ts:14-32`. Tool `anyOf`: `dashboard.finansy.view`, `finance.obzor.view`. Guard: `route-permission-guard.ts:458`. Katalogda yo‘q → rules `detectIntent` bu intentni tanlamaydi; LLM `isKnownIntent` (`ai.intent.ts:19-21`) rad etadi.

---

## 3. Katalog + plan intentlari

Ustunlar: **Kat** = katalog, **Plan** = `ai.plan.ts`, **Tool** = registr. Path — tool yoki (tool yo‘q bo‘lsa) tavsiya etilgan real route.

### 3.1 Read

| Intent | Kat | Plan | Tool | HTTP | anyOf | Gap |
|--------|-----|------|------|------|-------|-----|
| overview | ha | ha | kompozit | stats+sales+qarz+kassa | aralash | OK |
| dashboard.stats | ha | ha | ha | GET /dashboard/stats | dashboard.prodazhi.view | OK |
| dashboard.finance | ha | ha | ha | GET /dashboard/finance/summary | dashboard.finansy.view, finance.obzor.view | OK (Phase 1) |
| sales.by_agent | ha | ha | ha | GET /reports/agent-orders | REPORT_VIEW_ANY | OK |
| sales.by_product | ha | ha | ha | GET /reports/product-sales | REPORT_VIEW_ANY | OK |
| sales.by_client | ha | ha | ha | GET /reports/client-sales-2 | REPORT_VIEW_ANY | OK |
| sales.trend | ha | ha | ha | GET /reports/order-trends | REPORT_VIEW_ANY | OK |
| sales.summary | ha | ha | ha | GET /reports/sales | REPORT_VIEW_ANY | OK |
| returns.list | ha | ha | ha | GET /reports/expeditor-returns/orders | REPORT_VIEW_ANY | OK |
| orders.detail | ha | ha | ha | GET /orders/:id | orders.zakaz.view | OK |
| returns.detail | ha | ha | ha | GET /reports/expeditor-returns/orders/:id | reports.vozvrat_ekspeditora.view | OK |
| consignment.list | ha | ha | ha | GET /consignment/agents | staff.konsignatsiya.view, staff.agent.view | OK |
| branch.stats | ha | ha | ha | GET /dashboard/dealers-daily | dealers-daily guard | OK (Phase 1) |
| reports.visits | ha | ha | ha | GET /reports/visits-2 | reports.vizity.view | OK |
| tabel.marks | ha | ha | ha | GET /tabel/marks?from&to | tabel.otmetki.view, staff.tabel.view | OK (Phase 1) |
| tabel.list | ha | ha | ha | GET /timesheet?month= | staff.tabel.view | OK (Phase 1) |
| kpi.plan | ha | ha | ha | GET /reports/agent-kpi | REPORT_VIEW_ANY | OK |
| price.matrix | ha | ha | ha | GET /price-matrix/lookup | settings.tovar.view, settings.tsena.view | OK |
| inventory.turnover | ha | ha | ha | GET /stock/material-report | warehouse.materialnyy_otchet.view + qoldiq | OK (Phase 1) |
| stock.transfer | ha | ha | ha | GET /orders/consignment-transfers | warehouse.ostatki.view, staff.konsignatsiya.view | OK |
| price.as-of | ha | ha | ha | GET /orders/prices-as-of | settings.tovar.view, settings.tsena.view | OK |
| finance.receivables | ha | ha | ha | GET /reports/client-receivables | REPORT_VIEW_ANY | OK |
| finance.cashflow | ha | ha | ha | GET /reports/cash-flow | cash.otchety.view | OK |
| finance.pnl | ha | ha | ha | GET /expenses/pnl | cash.otchety.view + REPORT_VIEW_ANY | OK |
| finance.expenses_summary | ha | ha | ha | GET /expenses/summary | cash.rashody_klienta.view | OK |
| finance.expenses | ha | ha | ha | GET /expenses | cash.rashody_klienta.view | OK |
| finance.cash_desks | ha | ha | ha | GET /cash-desks | cash.kassa.view | OK |
| orders.list | ha | ha | ha | GET /orders | orders.zakaz.view | OK |
| payments.list | ha | ha | ha | GET /payments | cash.oplaty_klientov.view | OK |
| clients.list | ha | ha | ha | GET /clients | clients.klient.view, clients.karta.view, clients.vizity.view | OK |
| products.list | ha | ha | ha | GET /products | settings.tovar.view | OK |
| stock.balances | ha | ha | ha | GET /stock/balances | warehouse.ostatki.view | OK |
| staff.list | ha | ha | ha | GET /agents (va tur path) | staff.*.view | OK |
| tasks.list | ha | ha | ha | GET /tasks | staff.zadachi_spisok.view | OK |
| payroll.list | ha | ha | ha | GET /payroll/records | staff.zarplaty.view | OK |
| help.capabilities | ha | bo‘sh calls | yo‘q | capabilities ro‘yxati | assistant.chat.view | OK |
| export.table | yo‘q | ha | sales.summary | GET /reports/sales | REPORT_VIEW_ANY | missing catalog |

`REPORT_VIEW_ANY` = `reports.view` + sahifa `*.view` + `cash.otchety.view` (`report-permissions.ts:56`).

### 3.2 Write (preview → confirm)

| Intent | Kat | Plan | Tool | HTTP (tool) | anyOf | Gap |
|--------|-----|------|------|-------------|-------|-----|
| write.set_price | ha | ha | ha | PUT /products/:id/prices | settings.tsena.update | OK resolve (Phase 1) |
| write.create_employee | ha | ha | ha | POST /agents (tur) | staff.*.create | OK* |
| write.update_employee | ha | ha | ha | PATCH /agents/:id | staff.*.update | OK resolve (Phase 1) |
| write.create_client | ha | ha | ha | POST /clients | clients.klient.create | plan doim region/lat so‘raydi |
| write.update_client | ha | ha | ha | PATCH /clients/:id | clients.klient.update | OK resolve (Phase 1) |
| write.create_product | ha | ha | ha | POST /products | settings.tovar.create | plan `category_id` so‘raydi |
| write.update_settings | ha | ha | ha | PATCH /settings/profile | settings.profil_kompanii.update, settings.timezone.update | OK |
| write.create_task | ha | ha | ha | POST /tasks | staff.zadachi_spisok.create | OK resolve (Phase 1) |
| write.update_product | ha | ha | ha | PATCH /products/:id | settings.tovar.update | OK resolve (Phase 1) |
| write.order_status | ha | ha | ha | PATCH /orders/:id/status | orders.zakaz.update | OK (Phase 1) |

\*Phase 1: `ai.resolve` ask/confirm da product/client/staff uchun chaqiriladi. Order resolve API yo‘q — yangi API o‘ylab topilmagan.

---

## 4. Boshqa jonli xatolar (file:line)

| # | Fakt | Dalil |
|---|------|-------|
| 1 | `extractSlots` `amount`/`price` | Phase 1: `parseAmount` | ✅ |
| 2 | `parseAmount` ishlatiladi | `ai.intent.ts` | ✅ |
| 3 | `ai.nlu.ts` ask zanjirida yo‘q | Phase 2+ | ochiq |
| 4–6 | resolve / `product_id` | Phase 1: ask/confirm | ✅ |
| 7 | Export token params | Phase 1: haqiqiy call params | ✅ |
| 8 | Confirm tartibi | Phase 1: `gateWrite` keyin `claimOnce` | ✅ |
| 9 | `/ai/ask` rate limit | Phase 1: `AI_CONFIG.askRateMax` | ✅ |
| 10 | ExportButton JWT | Phase 1: fetch + Bearer | ✅ |
| 11 | Chat nishoni | Phase 5: `nlu_source` Lokal/Model/LLM/aralash | ✅ |
| 12 | Mobile da AI chat yo‘q | Phase 2+ | ochiq |
| 13 | Yo‘q tool | Phase 1: `Tool topilmadi` | ✅ |
| 14 | `tabel.marks` query | Phase 1: `from`/`to` | ✅ |
| 15 | Status path | Phase 1: `/orders/:id/status` | ✅ |
| 16 | LLM ulangan | avvalgidek | ✅ |
| 17 | `ai.orchestrator.ts` | Phase 2+ | ochiq |
| 18 | Eski reja belgilari | tegilmagan | ochiq |

---

## 5. Hujjat drift (Phase 0 da tuzatilgan / qolgan)

| Hujjat | Drift | Phase 0 |
|--------|-------|---------|
| `docs/AI_ASSISTANT_CAPABILITIES.md` | 41 tool «hammasi OK»; katalog bo‘shliqlari yo‘q; «noto‘g‘ri path qolmagan» | jadval kodga moslandi; yo‘q tool ❌ |
| `docs/AI_ASSISTANT_LLM_PLAN.md` §1 | LLM «hali implement qilinmagan» | LLM ✅ |
| `docs/AI_ASSISTANT_ARCHITECTURE.md` | 35 intent ro‘yxati eskirgan; finance katalogda yo‘q deb yozilgani yo‘q | faqat holat eslatmasi |
| `.cursor/plans/salec_local_ai_reja.plan.md` | fazalar pending | tegilmagan |

---

## 6. Phase 1 oldidan ko‘rib chiqish

1. `branch.stats` → `GET /dashboard/dealers-daily` ma’qulmi, yoki `sales/breakdown`?
2. `tabel.list` → `GET /timesheet` (oylik matritsa) ma’qulmi, yoki `GET /tabel/analytics`?
3. `inventory.turnover` → `GET /stock/material-report` ma’qulmi? `/reports/inventory` inventar hisoboti, aylanish emas.
4. `dashboard.finance` ni katalogga qo‘shish.
5. `tabel.marks` query va `write.order_status` path.
6. Slot `amount`/`price`, resolve, export params, confirm tartibi, rate limit, ExportButton JWT — Phase 1 da yopildi.

Phase 2: `understand()` ulangan. Phase 3: lokal intent model (`docs/AI_ASSISTANT_PHASE3.md`). Phase 4: javob UX (`docs/AI_ASSISTANT_PHASE4.md`). Phase 5: web UX (`docs/AI_ASSISTANT_PHASE5.md`). Phase 6: rollar (`docs/AI_ASSISTANT_PHASE6.md`). Phase 7: ovoz (`docs/AI_ASSISTANT_PHASE7.md`). Phase 8: mobil chat (`docs/AI_ASSISTANT_PHASE8.md`). Phase 9: xavfsizlik / runbook (`docs/AI_ASSISTANT_PHASE9.md`). Phase 10: ixtiyoriy FAQ RAG (`docs/AI_ASSISTANT_PHASE10.md`). Patch qo‘llanmagan. Commit yo‘q.
