# SALEC — Qurilish ketma-ketligi (0-dan) va Audit rejasi

> **Maqsad:** Agar loyiha 0-dan qurilayotgan bo'lsa, qaysi tartibda qurilishi kerak — va shu
> tartib keyin *audit rejimi* sifatida ishlatiladi: har bosqichni tekshirib, muammolarni
> tuzatib, to'liq mukammal holatga yetkazish.
> Manbalar: 266 web sahifa · 78 mobil route · 155 Prisma modeli · 50+ backend modul.

## 0. Metodologiya — nega aynan shu tartib?

**Oltin qoidalar (senior dependency-driv):

1. **Identitet → ma'lumot → tranzaksiya → hisobot.** Kim (Tenant/User/Role) → nima haqida
   (Product/Client/Spravochnik) → harakat (Order/Payment/Visit) → tahlil (Reports/Dashboard).
2. **Referens hamma narsani FK qiladi.** Order → Product, Client, User'ga bog'langan; demak
   spravochnik'dan keyin order qurilmaydi.
3. **O'qish → yozish → tuzatish.** Ro'yxat (list) → yaratish (create) → detal/tahrir → hisobot.
4. **Maydon qatlami (mobile) — capture.** Mobile offline'da ma'lumot yig'adi; uning uchun
   web'dagi klientlar, buyurtma, vizit tizimi tayyor bo'lishi shart.
5. **Oylik oxirida.** Zарплата = Staff + Табель + Bonus (buyurtma bazasida) → 3 tasi tayyor bo'lgin.
6. **Pivot hisobotlar oxirida.** ~60 ta hisobot faqat ma'lumot to'plangandan keyin ma'noli.
7. **Admin/Apparatchik — cross-cutting, lekin skeleton'da joyi bor.** RBAC engine P0'da,
   lekin admin UI'lar oxirida (nazorat qiladigan narsa bo'lmasin).

**Har bosqich uchun "Definition of Done":** Prisma modellar + migratsiya → backend modul
(route + RBAC permission kalitlari) → web sahifalari (sidebar bandi + NAV_PERM) → testlar
(unit + integration) → nav/breadcrumb bog'lanishi → `audit:route-tenant` va `audit:max-loc` o'tadi
→ **kod sifati** (0.9): unused import/var yo'q, picker faqat nom, dublikat helper yo'q, audit
qoldig'i tozalangan. F0–F6 yopilgan bo'lsa ham F7 yopilishidan oldin 0.9 qayta o'tadi.

---

## 1. FAZALAR (0-dan qurish tartibi)

### FAZA 0 — Poydevor (Foundation & Shell)
**Nima quriladi:** Monorepo, Docker (Postgres+Redis), Fastify skeleton, auth, RBAC engine,
Next.js shell, sidebar karkas, middleware, CI.
**Modellar:** `Tenant, User, Role, Permission, RolePermission, UserPermission, RefreshToken,
AuthLoginEvent, AccessLog, ErrorEvent, JobLog, UserActivityEvent, DeviceToken`
**Modullar:** auth, users, access, security, health, jobs, error-events, activity, audit-events
**Sahifalar:** `/login, /change-password, /system-error, /forbidden, /account` + layout/sidebar karkas
**Nega birinchi:** Har modul tenant-scoped va permission-gated — bu ikki tizimsiz hech narsa
himoyalanmaydi. RBAC engine keyin 50 modulga permission kalitlari berib boradi.

### FAZA 1 — Referens ma'lumotlar (Spravochnik)
**Nima:** Mahsulot katalogni, narxlar, valyuta, sabablar, yo'nalishlar — barchasi "lug'at".
**Modellar:** `Product, ProductCategory, ProductBrand, ProductManufacturer, ProductPackaging,
ProductSegment, ProductPrice, PriceMatrix, ProductPriceSchedule,
ProductCatalogGroup, CurrencyExchangeRate, TradeDirection, SalesChannelRef, KpiGroup,
Territory`
**Modullar:** products, reference, currency-rates, sales-directions, territory, geo-boundaries
**Sahifalar:** `/settings/catalog/[section]/[item]` (universal drayver), `/settings/products*`
(+add/bulk/excel), `/settings/prices*` (matrix, price-list), `/settings/product-categories`,
`/settings/client-categories`, `/settings/client-formats`, `/settings/client-types`,
`/settings/currencies`, `/settings/units`, `/settings/price-types`,
`/settings/reasons/*` (7 ta: task-types, photo-categories, cancel-payment-reasons,
finance-categories, order-notes, refusal-reasons, request-types),
`/settings/sales-directions/*`, `/settings/geo-boundaries`, `/settings/territories`
**Nega:** Order, Client, Stock hammasi shu jadvallarga FK qiladi. Narx matritsasi buyurtma
shartlaridan oldin kerak.

### FAZA 2 — Tashkilot (Staff & WorkSlots)
**Nima:** Kim ishlaydi — agent, ekspeditor, supervayzer, skladchik, inkassator, auditor.
**Modellar:** `UserStaffLink, UserRole, WorkSlot, SlotUserLink, SlotAuditEntry, AgentSvrCover,
UserBranchLink, TelegramStaffLink, WarehouseUserLink`
**Modullar:** staff, work-slots, tasks, field (link)
**Sahifalar:** `/settings/spravochnik/agents|expeditors|supervisors` (+new),
`/settings/spravochnik/skladchik|collectors|auditors|operators` (`/new` yo'q),
`/work-slots` (+`/[id]`), `/settings/expeditor-partners`,
`/users/tasks, /users/task-types`
**Nega:** Buyurtmada "kim sotdi", vizitda "kim bor-di", oylikda "kimga to'landi" — hammasi
shu Fazadagi actor'larga tayanadi. Mobile login ham shu User'lardan oladi.

### FAZA 3 — Mijozlar (Clients & Balances)
**Nima:** Klient kartotekasi + boshlang'ich qарздолiklar + uskunalar.
**Modellar:** `Client, ClientTag, ClientTagLink, ClientBalance, ClientBalanceMovement,
ClientOpeningBalanceEntry, ClientAuditLog, ClientMergeLog, ClientSavedDuplicateGroup,
ClientEquipment, RetailOutletStock, ConsignmentLimitMonthly, AgentConsignmentMonthStatus,
UserConsignmentLog`
**Modullar:** clients, client-balances, opening-balances, consignment
**Sahifalar (17+):** `/clients` (+new, `[id]` → balances/details/edit/history), `/clients/map`,
`/clients/merge, /clients/equipment` (+history), `/clients/retail-stock`, `/clients/group-processing`,
`/client-balances` (+consignment), `/initial-client-balances`, `settings/spravochnik/client-lists`
**Nega:** Order → Client FK. Qарzdorlik tarixi `ClientBalanceMovement` ledgeridan yuradi —
buyurtmadan OLDIN tiziladi, chunki order yaratilganda balans darhol o'zgaradi.

### FAZA 4 — Ombor yadro (Stock Core)
**Nima:** Omborlar, bloklar, kelib tushish, qoldiqlar, korreksiyalar, yetkazib beruvchilar.
**Modellar:** `Warehouse, WarehouseBlock, WarehouseBlockExpeditor, Stock, StockTake,
StockTakeLine, StockUpload, GoodsReceipt, GoodsReceiptLine, WarehouseCorrection,
WarehouseCorrectionLine, Supplier, SupplierPayment`
**Modullar:** stock, linkage
**Sahifalar:** `/stock/warehouses, /stock/blocks, /stock/balances, /stock/recommended,
/stock/by-date, /stock/receipts` (+new), `/stock/receipts-report` (+daily), `/stock/transfers`
(+amaliyot), `/stock/correction`, `/stock/material-report`; `/suppliers` (+payments/balances/
reconciliation)
**Nega:** Buyurtma qoldiqdan "yeyiladi" — `/orders/new` ochilganda mahsulot qoldig'i ko'rinishi
shart. Ta'minot ham shu yerda: kirim → ombor → sotuv.
### FAZA 5 — Buyurtmalar va hujjatlar (Orders & Documents) — YURAK
**Nima:** Zakaz tizimi (4 rejim), qaytimlar, nakladnye, automatizatsiya, ombor harakatlari.
**Modellar:** `Order, OrderItem, OrderStatusLog, OrderChangeLog, OrderRestrictionRule,
OrderAutoConfirmRule, OrderAutoConfirmSchedule, SalesReturn, SalesReturnLine, ClientRefusal,
InterchangeableGroupPriceType, InterchangeableProductGroup, InterchangeableGroupProduct`
**Modullar:** orders, returns, refusals, order-automation, linkage, document-edit-lock
**Sahifalar:** `/orders` (list), `/orders/new` (type=order|return|return_by_order|exchange),
`/orders/[id]` (+history), `/orders/refusals`, `/orders/automation`, `/invoices/assembly,
/invoices/shipment, /invoices/returns`, `/returns` (+new)
**Nega:** Asosiy tranzaksiya. Shu fazadan keyin har bir keyingi modul (pul, yetkazish, bonus,
hisobot) Order'dan ma'lumot oladi. Worker (BullMQ) avto-confirm shu yerda ishga tushadi.

### FAZA 6 — Pul va kassa (Money & Cash)
**Nima:** To'lovlar, bank o'tkazmalari, kassa, xarajatlar, qarzdorlik yopilishi.
**Modellar:** `Payment, PaymentAllocation, PaymentEditGrant, CashDesk, CashDeskShift,
CashDeskUserLink, BankTransferInbox, BankTransferInboxEvent, Expense`
**Modullar:** payments, cash-desks, bank-transfer-inbox, expenses
**Sahifalar:** `/payments` (+new, `[id]`, edit-grants), `/bank-transfers`, `/expenses`,
`/client-expenses`, `/expeditor-payment-requests` (+confirm), `/settings/cash-desks`,
`/finance/cashier-queue`, `/currency-rates`
**Nega:** Balans = Order − Payment. `PaymentAllocation` orderlarni yopadi — Order (F5) va
ClientBalance (F3) bo'lmasa imkonsiz. Qарzdsiz "pul qabul qilish" ma'nosi yo'q.

### FAZA 7 — Maydon qatlami (Field & Mobile)
**Nima:** Vizitlar, GPS, marshrutlar, foto-hisobotlar, cover, Telegram bot — va butun mobile.
**Modellar:** `AgentVisit, AgentLocationPing, AgentRouteDay, ClientPhotoReport,
AgentSvrCover, ExpeditorShareRequest, ExpeditorShareOrder, ExpeditorSharePartner,
ExpeditorShareHandoff, ClientAgentAssignment`
**Modullar:** field, gps-monitoring, mobile, tg-app, telegram-bot, notifications
**Sahifalar (web):** `/clients/map`, `/clients/visit-planner`, `/clients/agent-route`,
`/reports/gps` (+map), `/dashboard/expeditors`
**Mobile:** 78 `GoRoute` — Agent, Expeditor/TezYuk, Supervisor, Cashier; umumiy `/attendance` va `/exp-debtor-client/:id` ham bor. Rol ro'yxatlari kesishadi, yig'indi 78 emas;
offline SQLite sync, face-gate, PIN
**Nega:** Capture qatlami. Mobile web'dagi Client/Order/Staff ma'lumotlarini nusxa oladi va
maydonda yangisini qaytaradi — shuning uchun 0–6 tayyor bo'lishi shart.

### FAZA 8 — Davomat (Attendance & Tabel)
**Nima:** Kiosk/punch, face-antifraud, smenalar, arizalar, obhodniy list.
**Modellar:** `AttendanceDayRecord, AttendancePunch, AttendanceShift, AttendanceDevice,
AttendanceLocation, PunchDayCode, StaffAbsenceRequest, StaffClearanceSheet,
FaceLoginChallenge, FaceVerificationLog, FaceVerificationDailyState`
**Modullar:** tabel, timesheet, security (face), tg-app (telegram-attendance)
**Sahifalar:** `/tabel/*` (13: timesheet, marks, problems, corrections, workdays, shifts,
agent-norm, absence-requests, overtime-requests, clearance-sheets, analytics, visits, devices),
`settings/tabel/*` (8), `/day-off`, `/face-bridge/[token]`
**Nega:** Oylikning bir oyogi. Zарplatadan oldin bo'lishi shart. Face-antifraud mobile
attendance-gate bilan bog'liq.

### FAZA 9 — Oylik va bonuslar (Payroll & Bonuses)
**Nima:** 11 bosqichli oylik zanjiri + bonus qoidalari + avanslar.
**Modellar:** `PayrollSettings, PayrollPeriod, PayrollRecord, PayrollRecordLine, PayrollItem,
PayrollGridMonth, PayrollPayout, PayrollAdvance, PayrollAdvanceLimit, PayrollEmployeeConfig,
PayrollFormula, PayrollRoleConfig, PayrollScheme, PayrollSchemeRule, PayrollSchemeOverride,
PayrollBonusAssignment, PayrollCompareBatch, BonusRule, BonusRuleClause, BonusRuleCondition,
BonusStrategy, BonusStrategyMember`
**Modullar:** payroll, bonus-rules, bonus-strategies, orders (bonus apply)
**Sahifalar:** oylik zanjiri 1–7 (`settings/payroll/adjustments → users/salary/formulas →
bonus-and-salary-settings → salary/schemes → salary/role-salaries → users/salary (+compare) →
settings/payroll → users/advances → finance/advances/approval → finance/cashier-queue`),
`settings/bonus-*`, `settings/discount-rules/*`
**Nega:** Uch manba bilan yopiladi: Staff (F2) + Табель (F8) + Order/Bonus (F5). Shuning uchun
eng oxirgi "hisob-kitob" fazalaridan biri.
### FAZA 10 — Planlar va KPI (Plans)
**Nima:** Kunlik KPI planlar, taklifiy reja (AI tahlil), approver zanjiri.
**Modellar:** `SalesKpiPlan, SalesKpiPlanTarget, SalesPlanProposal, SalesPlanProposalRow,
PlanApproverConfig, PlanApproverLevel, PlanApproverLeader, KpiResult, KpiGroupAgent,
KpiGroupProduct`
**Modullar:** plans, bonus-strategies (natijalar)
**Paketlar:** `@salec/plans-proposal` (+demo), `packages/pivot-engine`
**Sahifalar:** `/plans/setup`, `/plans/daily` (+groups), `/plans/taklifiy-reja` (+natijalar,
draft, analiz), `/plans/approvers`
**Nega:** Taklifiy reja historical savdo + vizit ma'lumotlarini tahlil qiladi — F5+F7+Pivot
engine'dan keyin. Approver workflow esa organizatsiya (F2) ga tayanadi.

### FAZA 11 — Analitika va hisobotlar (Analytics) — TOJ
**Nima:** 59 ta `reports` sahifasi, Pivot-konstruktor, 6 ta dashboard.
**Modellar:** `ReportBuilderSavedConfig` (+ barcha modullar agregatlari)
**Modullar:** reports, report-builder, dashboard, daily-reports
**Paketlar:** `@salec/pivot-engine` (vendored), `@salec/pivot-ui`, `design-tokens`
**Sahifalar:** `/reports/*` (59: index, builder, soon, gps/map bilan), `/dashboard/*` (6, `/dashboard/photos` ham)
**Nega:** Hisobot — o'qish qatlami. Barcha yozuv fazalari (F1–F10) tugagandan keyingina
to'liq ma'noli. `salesdoc-snapshot` skilli ham shu qatlamni tekshiradi.

### FAZA 12 — Admin, xavfsizlik va AI (Governance)
**Nima:** RBAC boshqaruvi, audit, shubhali loginlar, AI yordamchi, bildirishnomalar.
**Modellar:** `TenantAuditEvent, SecurityIpWhitelist, SecurityLoginAlert, InAppNotification,
UserPermission (admin UI), SlotAuditEntry`
**Modullar:** access (UI), audit, audit-events, assistant, ai, notifications,
system-migration, tenant-settings
**Sahifalar:** `/audit`, `/suspicious-logins`, `/diagnostics/errors`, `/access` (+history,
role-defaults), `/activity`, `/assistant`, `/notifications`, `/settings` (company, appearance,
ai-assistant, mobile-app, knowledge-base/*, document-edit-lock, initial-setup, period/*,
returns/filter, inventory/*, equipment/*, system-migration, daily-reports)
**Nega:** Apparatchik qatlami — nazorat qiladigan tizim bo'lmasa, boshqarib bo'lmaydi.

### FAZA 13 — Integratsiyalar va Ops (Integrations & Operations)
**Nima:** Mijoz Telegram boti, public hisobot havolalari, OTA, backup/DR.
**Modellar:** `TgChat, TgClientLink, TgLinkCode, TgNotifyMessage, TgAuthAttempt`
**Modullar:** telegram-bot (client), mobile (OTA), system-migration
**Sahifalar/endpointlar:** `/res-report/[token]` (public hisobot), `/face-bridge/[token]`,
`telegram-client-bot/` (aloheida loyiha), `docs/BACKUP_AND_DR.md`
**CI/CD:** `deploy:prod` (Hetzner), `deploy:mobile:prod` (Hetzner APK), uptime-monitor,
dr-drill workflow'lar
**Nega:** Tashqri olam bilan ulanish — ichkarida hammasi ishlab bo'lgandan keyin.

---

## 2. Bog'liqlik grafi (bitta qarashda)

```
F0 Poydevor (Tenant/User/RBAC/shell)
 ├─> F1 Spravochnik (Product/Price/Currency) ──┐
 ├─> F2 Staff (Actor'lar) ─────────────────────┤
 │      │                                      ▼
 │      │              F3 Clients (+Opening Balances)
 │      │                    │
 │      └────────────> F4 Stock (Warehouse/Receipts/Balances)
 │                            │
 │                            ▼
 │              F5 ORDERS (Order/Return/Invoice/Automation)  ◄── YURAK
 │                    │            │
 │                    ▼            ▼
 │              F6 Money      F7 Field/Mobile (Visit/GPS/Sync)
 │           (Payment/         (78 route, offline)
 │            CashDesk)             │
 │                    │             │
 │                    ▼             ▼
 │              F8 Tabel ──────> (vizit+attestatsiya)
 │                    │
 │                    ▼
 │              F9 Payroll (+Bonus) ◄── F2 Staff + F8 Tabel + F5 Bonus
 │                    │
 │                    ▼
 │              F10 Plans/KPI ◄── F5+F7 tarixi + pivot-engine
 │                    │
 │                    ▼
 │              F11 Reports/Dashboard ◄── barcha F1–F10
 │                    │
 │                    ▼
 │              F12 Governance (Audit/Access UI/AI)
 │                    │
 │                    ▼
 └──────────────> F13 Integrations & Ops (Bot/OTA/DR)
```
## 3. AUDIT REJASI — shu ketma-ketlik bilan tekshirish

**Prinsip:** Faza bo'yicha tepadan pastga 6 qatlam, har birida "topdi → tuzatdi → regression":

1. **Sxema** — Prisma model/FK/index/migration izchilligi; `db:deploy` toza DB'da ishlaydi
2. **API** — backend modul route'lari; `audit:route-tenant` (tenant context), OpenAPI lint
3. **RBAC** — `Permission` seed ↔ `NAV_PERM` ↔ sidebar `showIfAnyPermission` mosligi
4. **Web** — sahifa bormi (nav vs `page.tsx`), breadcrumb, placeholder bandlar, `[id]` oqimlari
5. **Mobile** — route guard, roleRedirect, sync sxemasi web API bilan mosmi
6. **Testlar** — unit → integration → e2e smoke; oxirida `prod:verify` to'liq gate

**7. Kod sifati (har faza, 0.9):** yopishdan oldin shu fazada o'zgargan fayllar.
- unused import/var yo'q, `prefer-const`, hooks qoidalari
- picker yorlig'i faqat nom (`catalogPickerTitle`, `staffPickerDisplayName`, `branchVisibleName`,
  `tradeDirectionDisplayFromRef`, `tradeDirectionVisibleName`, `salesChannelDisplayName`)
- mavjud helper ishni qilsa, yangi dublikat yozilmaydi
- yangi fayl ≤400 satr; legacy allowlist faylini helper yetarli bo'lsa o'stirmaslik
- audit qoldig'i: ishlatilmagan export, dublikat option builder, kodga zid izoh
- butun repo rewrite/reformat qilinmaydi
F0–F6 yopilganidan keyin F7 yopilishidan oldin shu 0.9 qayta tekshiriladi.

**Fazalar bo'yicha audit tartibi:**

| # | Faza | Asosiy buyruq |
|---|---|---|
| F0 | Poydevor | `audit:route-tenant` · login e2e · `dostup:verify` |
| F1 | Spravochnik | catalog CRUD testlari · price-matrix parity |
| F2 | Staff | `agents:config` · import skriptlari (xlsx) |
| F3 | Clients | merge/duplikat testlari · balance ledger testlari |
| F4 | Stock | `perf:bench-order-debts` · qoldiq parity |
| F5 | Orders | `refaktoring:verify` · `smoke:order-automation` · e2e order-create |
| F6 | Money | bank-transfer-inbox UAT/SOP (`docs/`) · payment-allocate e2e |
| F7 | Mobile | `bitta-ilova:verify` · `test:mobile-update` · sync testlari · 0.9 (F0–F6 qayta) |
| F8 | Tabel | tabel integratsiya testi · face-gate |
| F9 | Payroll | `PAYROLL_ANALYSIS.md` parity · `salary/compare` Excel |
| F10 | Plans | `plans:verify` (backend+frontend) · approver testlari |
| F11 | Reports | `test:report-builder` · pivot parity · salesdoc-snapshot |
| F12 | Governance | access-workspace-split · `reports/user-access` |
| F13 | Ops | `prod:verify` · `deploy-all` · DR drill · uptime |

**Kross-cutting tekshiruvlar (har fazada):**
- Sidebar band ↔ mavjud `page.tsx` (orphan sahifalar: menyudasiz boradigan)
- `frontend/middleware.ts` ochiq yo'llardan tashqari cookie talab qiladimi
  (`PROTECTED_ROUTE_PREFIXES` middleware da ishlatilmaydi, faqat testda)
- Placeholder bandlar (`#`) hali bormi → real sahifaga aylantirish
- `audit:max-loc` — fayl hajmi limiti
- Duplikat hisobotlar (client-sales 1–4, visits/visits-2) → birlashtirish imkoniyati
- **Nom / kod ko‘rinishi** (`picker-labels`): filtr, tanlov, jadval, chip, subtitle, hisobotda
  nom bor bo‘lsa faqat nom. `Name (code)`, `[code] name`, xom kod (`001`, `BSALOONS`) taqiqlangan.
  Qidiruvda kod qoladi. Alohida «Код» ustuni, sozlama kod maydoni, fayl nomi, xarita pin — ruxsat.
  Har faza o‘z ekranlarini tuzatadi; umumiy helper: `catalogPickerTitle`, `staffPickerDisplayName`,
  `branchVisibleName`, `tradeDirectionDisplayFromRef`.
- **Kod sifati (0.9):** unused import/var, dublikat helper, audit qoldig'i, RBAC guard ↔ handler.
  Qolgan har faza (F7–F13) yopilishidan oldin shu tekshiruvdan o'tadi. F0–F6 F7 dan oldin qayta.

## 4. Yakuniy holat ta'rifi ("mukammal loyiha")

Har faza uchun: ✅ Sxema toza ✅ API tenant-guard ✅ RBAC mos ✅ Sahifa+nav bog'langan
✅ Testlar yashil ✅ Breadcrumb ishlaydi ✅ Placeholder yo'q yoki real ✅ E2E smoke o'tadi
✅ Kod sifati (0.9) shu faza o'zgarishlarida o'tgan.
14 faza × 8 mezon = 112 katak. Trackerda 7 tasi `—` (mobil yoki RBAC qo'llanmaydi),
haqiqiy tekshiruv nuqtasi **105**. 0.9 kross-cutting: har faza yopilishiga qo'shimcha shart.
Hammasi yashil bo'lsa, loyiha "shu darajaga yetgan".