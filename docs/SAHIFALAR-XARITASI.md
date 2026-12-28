# SALEC — Sahifalar xaritasi va bog'lanish strukturasi

> Avtomatik tahlil: `frontend/app` (Next.js App Router), `mobile/lib/routing/app_router.dart` (go_router),
> `frontend/components/dashboard/nav-config.ts` (sidebar), `frontend/middleware.ts` (cookie himoyasi).
> Manba: 2026-12 tahlili.

## 1. Umumiy hisob

| Qatlam | Soni | Izoh |
|---|---|---|
| **Web sahifalari (`page.tsx`)** | **266** | unique route, dynamic `[id]` lar bilan |
| — dashboard ichida | 259 | `(dashboard)` route group; cookie middleware bilan himoyalangan |
| — tashqarida | 7 | login, change-password, day-off, face-bridge, res-report, system-error, root `/` |
| **Flutter mobil route** | **78** | `GoRoute(` soni `app_router.dart` da |
| **API proxy** | 3 | `api/[[...path]]`, `auth/[[...path]]`, `api/attendance/office-link/locations` |

## 2. Bog'lanish mexanizmlari

1. **Sidebar** — `nav-config.ts`: `dashboardSidebarLayout` 13 bo'lim + 6 ta alohida link (tartib: Дашборды → Заявки → Клиенты → Накладные → Касса → Склад → Поставщики → Планы → Отчёт → Пользователи → Табель → Зарплата → Аудит → … → Настройки).
2. **Permission-gate** — har NavItem'da `showIfAnyPermission` (`NAV_PERM` kalitlari) va ba'zida `roles`; ko'rinadigan band = kamida bitta permission bor.
3. **Middleware** — `frontend/middleware.ts`: cookie `sd_auth=1` yo'q bo'lsa, `/login`, `/system-error`, `/face-bridge/*`, `/res-report/*` dan tashqari barcha sahifa login ga ketadi. `/change-password` va `/day-off` ham cookie talab qiladi. `lib/routes.ts` dagi `PROTECTED_ROUTE_PREFIXES` (18 prefix) middleware da ishlatilmaydi, faqat testda.
4. **Breadcrumb** — `resolvePageBreadcrumb(pathname)`: eng uzun prefiksli nav-band yutadi; sidebar-active ham shu.
5. **Detal sahifalar** — ro'yxatdan `[id]`/`new` ga `router.push` bilan; menyuda faqat ro'yxat bandi ko'rinadi.
6. **Placeholder** — `href: "#"` + `placeholder: true` (Списание, Приходы, Долги экспедитора, Партнёры, План/Баланс за период у поставщиков) — hali qurilmagan bo'limlar.

## 3. WEB — bo'limlar va sahifalar

### 3.1 Дашборды (6 sahifa)
`/dashboard` (supervayzer) · `/dashboard/expeditors` (доставка заказов) · `/dashboard/finance` · `/dashboard/sales` · `/dashboard/sales-monitoring` (план-факт) · `/dashboard/photos` (menyuda yo'q, dashboard'dan kiriladi).

### 3.2 Заявки (7 sahifa)
ДЕЙСТВИЯ: `/orders/new?type=order|return|return_by_order|exchange` (bitta `/orders/new` sahifasi, type query bilan 4 rejim)
УПРАВЛЕНИЕ: `/orders` · `/orders/[id]` · `/orders/[id]/history` · `/orders/refusals` · `/orders/automation`

### 3.3 Клиенты (17 sahifa)
`/clients` · `/clients/new` · `/clients/[id]` (+ `/balances` `/details` `/edit` `/history`) · `/clients/map` · `/clients/visit-planner` · `/clients/agent-route` · `/clients/merge` · `/clients/equipment` (+`/history`) · `/clients/retail-stock` · `/clients/group-processing` (+`/[action]`)

### 3.4 Накладные (3 sahifa)
`/invoices/assembly` · `/invoices/shipment` · `/invoices/returns` (Списания накладные — placeholder, sahifa yo'q)

### 3.5 Касса (12 sahifa)
РАСЧЕТЫ: `/payments` (+`/new` `/[id]` `/edit-grants`) · `/bank-transfers` · `/client-expenses` · `/initial-client-balances` · `/client-balances` (+`/consignment`)
ОТЧЁТЫ: `/reports` (отчёт по приходам) · `/reports/cash-flow` · `/reports/client-reconciliation` · `/reports/order-debts`
ПРОЧИЕ: `/settings/cash-desks` · `/currency-rates` · `/expenses` · `/expeditor-payment-requests` (+`/confirm`) · placeholder: Приходы, Долги экспедитора
### 3.6 Склад (13 sahifa)
`/stock/warehouses` · `/stock/blocks` · `/stock/balances` · `/stock/recommended` · `/stock/by-date` · `/stock/receipts` (+`/new`) · `/stock/receipts-report` (+`/daily`) · `/stock/transfers` (+`?scope=branch`, `/amaliyot`) · `/stock/correction` (admin) · `/stock/material-report` · placeholder: Списание

### 3.7 Поставщики (4+2 sahifa)
`/suppliers` · `/suppliers/payments` · `/suppliers/balances` · `/suppliers/reconciliation` · placeholder: План, Баланс за период

### 3.8 Планы (7 sahifa)
`/plans/setup` · `/plans/taklifiy-reja` (+`/natijalar` `/draft` `/analiz`) · `/plans/approvers` · `/plans/daily` · `/plans/daily/groups`

### 3.9 Отчёт (59 sahifa — eng katta modul)
- **Savdo:** client-sales 1–4, product-sales, sales-compare, sales-detail, sku-3, p1, nr, rfm, prices, outlet-class
- **Заказы/возвраты:** agent-orders, order-qty, order-debts, expeditor-returns, shelf-returns, universal-returns
- **Визиты:** visits, visits-2, visit-totals, daily-visits, universal-visits, expeditor-visits, staff-attendance
- **Склад/остатки (Pivot):** stock-balances, lot-balances, stock-receipts, inventory, inventory-dashboard, expenses-pivot, cash-transactions
- **Бонусы:** bonuses, universal-bonuses, cumulative-bonus, universal-discounts, discount-detail
- **Kassa:** cash-flow, client-reconciliation, order-debts
- **Pivot-konstruktor:** `/reports/builder` + `/reports/builder/pivot` (Virtual Pivot engine)
- **Boshqa:** gps, gps/map, photo, tasks, plan-agents, equipment-pivot, user-access, excel-export, tare, feedback, soon/[slug]

### 3.10 Пользователи (11 sahifa)
`/settings/spravochnik/` → agents (+new) · expeditors (+new) · supervisors (+new) · skladchik · collectors · auditors · operators · consignment · client-lists
`/work-slots` (+`/[id]`) · `/settings/expeditor-partners` · `/users/tasks` · `/users/task-types`

### 3.11 Табель и посещаемость (13 sahifa)
ТАБЕЛЬ: `/tabel/timesheet` · `/tabel/marks` · `/tabel/problems` · `/tabel/corrections`
ГРАФИКИ: `/tabel/workdays` · `/tabel/shifts` · `/tabel/agent-norm`
ЗАЯВКИ: `/tabel/absence-requests` · `/tabel/overtime-requests` · `/tabel/clearance-sheets`
АНАЛИТИКА: `/tabel/analytics` · `/tabel/visits` · `/tabel/devices` (бригадный киоск)

### 3.12 Зарплата (11 bosqichli zanjir)
1. `/settings/payroll/adjustments` → 2. `/users/salary/formulas` → 2б. `/users/bonus-and-salary-settings` → 2в. `/users/salary/schemes` → 3. `/users/salary/role-salaries` → 4. `/users/salary` (+`/compare`) → 4б. `/settings/payroll` → 5. `/users/advances` → 6. `/finance/advances/approval` → 7. `/finance/cashier-queue`
(Menyudagi raqamlangan tartib = ish oqimi ketma-ketligi!)

### 3.13 Axtarish/tizim bandlari
`/audit` · `/suspicious-logins` · `/assistant` (AI) · `/activity` · `/diagnostics/errors` · `/access` (+`/history` `/role-defaults`) · `/settings` (asosiy) · `/account` · `/notifications` · `/returns` (+`/new`) · `/forbidden`

### 3.14 Настройки (~60 sahifa)
- **Katalog (universal drayver `settings/catalog/[section]/[item]`):** products (+add/bulk/excel), product-categories, client-categories/formats/types, currencies, units, price-types, prices (+matrix/price-list), reasons/* (7 ta), sales-directions/* (kpi-groups, sales-channels, trade), inventory/* (type, box-type), knowledge-base/* (base, type), equipment/* (printers, tare)
- **Bonus/skidka:** bonus-rules (+new/active/inactive/[id]/edit), bonus-stack, bonus-strategies (+new/[id]), discount-rules (+new/active/inactive/[id]/edit)
- **Tabel:** dictionaries, face-antifraud, lateness-rules, locations, punch-modes, punch-video, retention, telegram-attendance
- **HR/payroll:** payroll (+adjustments, advance-limits), web-staff-position-presets
- **Boshqa:** company, branches, territories, timezone, appearance, audit, ai-assistant, mobile-app, payment-methods, daily-reports, document-edit-lock, geo-boundaries, initial-setup, period/orders-consignment, returns/filter, system-migration, spravochnik (+client-lists), expeditor-partners, cash-desks

### 3.15 Public / maxsus (dashboard tashqarisi)
Cookie siz ochiq: `/login` · `/system-error` · `/face-bridge/[token]` · `/res-report/[token]` · root `/` (redirect).
Cookie talab qiladi, lekin `(dashboard)` tashqarisida: `/change-password` · `/day-off`.
`/forbidden` `(dashboard)` ichida.
Proxy: `/api/[[...path]]` · `/auth/[[...path]]` · `/api/attendance/office-link/locations`.
## 4. MOBILE (Flutter) — 78 route, 4 roll

**Auth-oqimi:** `/splash` → (`/login` | `/bootstrap` | `/pin-setup` | `/unlock`) → face-gate → `/attendance` → role home.
Umumiy marshrutlar (rol ro'yxatidan tashqari): `/attendance`, `/exp-debtor-client/:id`.
Redirect mantiqi: `authStateProvider` + `productAllowsRole` (TezYuk flavor: faqat ekspeditor) + `roleRedirect` (role-block).

### Agent (default shell)
Shell: `/home /profile /clients /orders /notifications /visits /kpi /report /debtors /debtors-by-orders /sync-success /warehouse-stock /kpi/route`
Fullscreen: `/clients/new` `/clients/:id` `/client-location` `/orders/create` `/orders/detail/:orderId` `/orders/special?mode=exchange` `/draft` `/visits/start` `/visits/active/:clientId` `/route` `/map` `/search` `/settings` `/assistant` `/tabel` `/cover` `/cover/:id` `/manual-sync` `/kpi/calc` `/kpi/route/days`

### Expeditor (TezYuk, yashil #0A6B3D)
BottomNav: `/home /visits /debtors /invoices`
Qolganlari: `/deliveries` `/deliveries/:id` `/payments` `/payments-info` `/returns` `/my-returns` `/exp-return-by-order(/:id)` `/exp-client/:id` `/exp-debtor-client/:id` `/exp-client-orders/:id` `/exp-client-ledger/:id` `/exp-client-map` `/exp-visits-map` `/exp-unfinished` `/exp-queue` `/exp-share` `/exp-share/create` `/exp-share/:id` `/exp-share/:id/handoff` `/invoices/:docId` `/exp-settings` `/exp-manual-sync`

### Supervisor (CACTUS shell)
`/dashboard` `/sv-visits` `/sv-report` `/sv-outlets` `/sv-menu` `/sv-gps` `/sv-kpi` `/sv-kpi/route` `/sv-settings` `/sv-clients` `/sv-clients/:id` `/sv-notifications` `/agents`

### Cashier/Operator
`/home` `/bank-transfers` `/bank-transfers/:id` `/profile`

## 5. Bog'lanish grafi (yadro)

```
/login ──> /dashboard (admin/supervisor)
   sidebar: dashboard│orders│clients│invoices│kassa│stock│suppliers│plans│reports│users│tabel│payroll│audit│access│settings
   orders/new ──> orders/[id] ──> payments/new ──> payments/[id] ──> reports/client-reconciliation
   clients ──> clients/[id] ──> balances/history/details/edit
   clients/map ──> visit-planner ──> agent-route (web) ══ parallel ══ mobile /route
   stock/receipts ──> stock/transfers ──> stock/balances ──> reports/stock-balances (pivot)
   payroll zanjiri: adjustments → formulas → schemes → role-salaries → salary → advances → approval → cashier-queue
   reports/builder (pivot) <── barcha pivot hisobotlar (@salec/pivot-engine)
   settings/spravochnik/* ──> /work-slots ──> /tabel/* ──> /users/salary
```

## 6. Mobil↔Web simmetriyasi

| Vazifa | Web | Mobile |
|---|---|---|
| Buyurtma yaratish | `/orders/new` | `/orders/create` |
| Vizit boshlash | `/clients/visit-planner` | `/visits/start` |
| Qarzdorlar | `/client-balances` | `/debtors`, `/exp-client-ledger/:id` |
| Bank o'tkazmalar | `/bank-transfers` | `/bank-transfers` (cashier) |
| AI yordamchi | `/assistant` | `/assistant` |
| Davomat | `/tabel/timesheet` | `/attendance` + `/tabel` |