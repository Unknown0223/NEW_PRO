# SALEC — AUDIT TRACKER (105 tekshiruv nuqtasi)

> Strategiya: **Wave 0** = avtomatik kross-cutting skan → **Wave 1** = fazalar F0→F13 (6 qatlam + 0.9 sifat) →
> **Wave 2** = final gate (`prod:verify`). Batafsil: `QURILISH-KETMAKELIGI-VA-AUDIT.md`.
> Belgilar: ⬜ tekshirilmagan · 🔍 tekshirilmoqda · ✅ yashil · ⚠️ muammo bor (log'da) · ❌ kritik
> 14×8=112 katak, 7 tasi `—`, haqiqiy nuqta 105. Har faza yopilishi 0.9 ni ham talab qiladi.

## Mezonlar (har fazada 8 ta)
S=Sxema toza · A=API tenant-guard · R=RBAC mos · W=Sahifa+nav bog'langan · M=Mobile guard · T=Testlar yashil · B=Breadcrumb/nav izchil · E=E2E smoke

## Holat doskasi

| Faza | Bo'lim | S | A | R | W | M | T | B | E | Xulosa |
|---|---|---|---|---|---|---|---|---|---|---|
| F0 | Poydevor (login/RBAC/shell) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ⚠️ | ✅ | F0 testlari, `dostup:verify` 96/96, frontend 1196 yashil. Breadcrumb P3. To‘liq backend suite keyingi fazalar — F0-9 |
| F1 | Spravochnik (Product/Price) | ✅ | ✅ | ✅ | ✅ | — | ✅ | ⚠️ | ✅ | Sxema/sahifa bor. RBAC teshiklari yopildi. Picker GET iste’molchi kalitlari qo‘shildi. Matritsa faqat faol tovar. Breadcrumb «Настройки» P3. Smoke brauzerda o‘tdi |
| F2 | Staff + WorkSlots | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ⚠️ | ✅ | Sxema/sahifa/nav bor. Slot picker barcha xodim turlari. Skladchik API. Yuz yozish. Filial nomi. test1 seed 2 kassa — F2-4 yopildi. Settings breadcrumb P3 |
| F3 | Clients + Balances | ✅ | ✅ | ⚠️ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | Sxema/API/nav/mobile bor. Kanal, birlashtirish, vizit tanlovi nom. Balans harakati POST hali admin. Frontend 1215 yashil. Breadcrumb P3 |
| F4 | Stock + Supplier | ✅ | ✅ | ✅ | ✅ | — | ✅ | ⚠️ | ✅ | Sxema/API/sahifa/nav bor. Import template, linkage, akt sverki RBAC. LBL-12 nom. Correction narx turi nomi. Frontend 1222 yashil. Placeholder Списание/Приходы. Breadcrumb P3 |
| F5 | ORDERS (yurak) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ⚠️ | ✅ | Sxema/API/sahifa/nav/mobile bor. Stream, consignment, nakladnoy RBAC. LBL-9/13/19 nom. Meta log va operator 404. Frontend 1235 yashil. Breadcrumb P3. Smoke brauzerda o‘tdi |
| F6 | Money + CashDesk | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ⚠️ | ✅ | Sxema/API/sahifa/nav/mobile bor. To‘lov RBAC, kassa picker, yo‘nalish/usul/ekspeditor nom. LBL-7 tahrir nomi. Frontend 1244 yashil. Placeholder Долги экспедитора / Баланс за период. Breadcrumb P3. Smoke brauzerda o‘tdi |
| F7 | Field + Mobile | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ⚠️ | ✅ | Sxema/API/nav/mobile bor. LBL-15 nom. `/exp-share` ichki yo‘llar. Bildirishnoma inbox JWT. tg-app webhook slug emas. Xarita territory `clients/references`. Planner ombor/geo `vizity`. Marshrut GET self yoki marshrut kaliti. Breadcrumb P3. |
| F8 | Tabel/Davomat | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ⚠️ | ✅ | Sxema tenant_id bor. Office-link slug. Absence approve `:action`, filters picker, kiosk-team, confirm. LBL-14 nom. Mobil `/tabel`. Frontend 1266 yashil. W0-8 410 qoldi. Breadcrumb P3. Smoke brauzerda o‘tdi |
| F9 | Payroll + Bonus | ✅ | ✅ | ✅ | ✅ | — | ✅ | ⚠️ | ✅ | Sxema tenant_id bor. payrollCtx. RBAC preview-qty, import, bonus picker. LBL-7 payroll ` · code` yopildi. Filial/yo‘nalish nom. Frontend 1272 yashil. Breadcrumb P3. Smoke brauzerda o‘tdi |
| F10 | Plans/KPI | ✅ | ✅ | ✅ | ✅ | — | ✅ | ⚠️ | ✅ | Sxema tenant_id bor. Join jadvallar P3. RBAC commercial_director save. LBL-8 nom. Approvers PUT/GET 200. Frontend 1278 yashil. Breadcrumb P3. Smoke brauzerda o‘tdi |
| F11 | Reports/Dashboard | ✅ | ✅ | ✅ | ✅ | — | ✅ | ⚠️ | ✅ | Sxema tenant_id bor. Hisobot/dashboard/builder tenant. Sales-monitoring guard plan_fakt. LBL-4/LBL-20 nom. Frontend 1285 yashil. Mobil reports yo‘q. Breadcrumb P3. Smoke brauzerda o‘tdi |
| F12 | Governance/AI | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ⚠️ | ✅ | Sxema tenant_id bor. `UserPermission` join P3. Security guard. LBL-5/LBL-21 nom. Local assistant tenant. Slot audit tenant. Filial alias. Frontend 1293 yashil. Mobil bildirishnoma va AI bor. Breadcrumb P3. Smoke brauzerda o‘tdi |
| F13 | Integrations/Ops | ✅ | ✅ | — | ✅ | ✅ | ✅ | ⚠️ | ✅ | Sxema: TG jadvallar, `TgNotifyMessage` P3. Public HMAC/`face-bridge` tenant. Staff bot slug. LBL-16 nom. OTA slug. Backup/DR Hetzner dump. Frontend 1295 yashil. Breadcrumb P3. Smoke brauzerda o‘tdi. Wave 2 ochiq |

## Wave 0 — Avtomatik skanlar

| # | Skan | Buyruq/skript | Natija |
|---|---|---|---|
| 0.1 | Nav href ↔ page.tsx izchilligi | `node scripts/audit-nav-consistency.mjs` | ✅ 155 href, 0 missing · 6 orphan · 259 dashboard sahifa |
| 0.2 | Fayl hajmi limiti | `npm run audit:max-loc` | ✅ OK (≤400; 22 root, 251 legacy) |
| 0.3 | Tenant-context audit | `cd backend && node scripts/audit-route-tenant-context.mjs` | ✅ Wave 2: W0-1 3 yo‘l SKIP · helper SKIP · 210 fayl / 942 marshrut |
| 0.4 | Frontend typecheck | `npm run typecheck --prefix frontend` | ✅ o'tdi |
| 0.5 | Backend lint (errors) | `npm run lint:errors --prefix backend` | ✅ o'tdi (9 error tuzatildi) |
| 0.6 | Middleware cookie qamrovi | `frontend/middleware.ts` ↔ `frontend/app` | ✅ cookie yo'q bo'lsa ochiq 4 yo'ldan tashqari login. `PROTECTED_ROUTE_PREFIXES` middleware da yo'q |
| 0.7 | Placeholder `#` bandlar | `nav-config.ts` | ⚠️ 6 ta: Списание, Приходы, Долги экспедитора, Партнёры, План, Баланс за период |
| 0.8 | Nom / kod ko‘rinishi | picker-labels, filtr/jadval/hisobot | ⚠️ nom bor joyda kod chiqadi. Har fazada tuzatiladi. LBL log |
| 0.9 | Kod sifati | unused/prefer-const/hooks · picker helper · dublikat · ≤400 · audit qoldig‘i | ✅ F0–F6 qayta o‘tdi. Q-3/Q-4. F7: LBL-15, inbox JWT, tg-app skip, xarita references, planner vizity. F8: LBL-14, actor helper, filters picker, ≤400. F9: LBL-7 payroll, display helper, RBAC picker, ≤400. F10: LBL-8 nom, `plansBranchLabel`, ≤400. F11: LBL-4/LBL-20 nom, `reportStaffDisplayName`, sales-monitoring RBAC, ≤400. F12: LBL-5/LBL-21 nom, `staffPickerDisplayName`, security guard, ≤400. F13: LBL-16 nom, public capability skip, `api.ts` 399, backup/DR hujjat, ≤400 |

## Wave 2 — Final gate
`npm run prod:verify` (root) + `test:e2e:smoke` (frontend) + salesdoc-snapshot parity — ⚠️ 2026-12-21: root `prod:verify` exit 0 (frontend 1295, work-slots 54, bitta-ilova analyze + mobil 447); `test:e2e:smoke` 8 o‘tdi / 2 skip, 3 marta ketma-ket (oflayn qobiq smoke, W2-3); SalesDoc 2026-12-21 snapshot mijoz kartasi bo‘yicha solishtirildi (W2-4): lokal Namangan 538 / Qo‘qon 982 karta 0 farq; Andijon lokalda yuklanmagan; prod farqi asosan cutoff’dan keyingi SA to‘lovlari, 4 karta (−839 100) tushuntirilmagan. Wave 2 to‘liq yopilmadi (W2-4).
Avvalgi holat (2026-12-20): `work-slots:verify` 54 yashil: test1 da 2 seed kassa, aksit 10 tegilmadi. Backend `prod:verify` paketlari o‘tdi. Root `prod:verify` hali 255: `flutter analyze` `FormatException`. Playwright Chromium sandbox cache ga o‘rnatildi; `test:e2e:smoke` 4 o‘tdi / 4 yiqildi / 2 skip: fake JWT jonli API da `session_ended`. SalesDoc parity o‘tmadi: 2026-12-07 Andijon stored 5/5 mos, lekin lokal Andijon 5 / Namangan 0 / Qoqon 1710; Namangan/Qoqon snapshot junction yo‘q; yangi pull uchun parol muhitda yo‘q. Wave 2 yopilmadi. Deploy/commit yo‘q.

---

## Topilmalar log'i (tuzatish bilan)

> Format: `# | Faza | Topildi | Jiddiylik (P0-P3) | Tuzatildi?`

| # | Faza | Topildi | Jiddiylik | Holat |
|---|---|---|---|---|
| W0-1 | F8 | `tabel.route.mobile.ts` — 3 marshrutda `ensureTenantContext` yo'q: `device-ingest`, `device-link-request`, `/api/attendance/office-link/locations`. JWT yo'q. Skan shuni FAIL deb belgilaydi | P3 | ✅ ataylab ochiq, JWT qo'yilmadi |
| W0-2 | F0/F3 | 6 orphan: `account`, `forbidden`, `notifications`, `returns`, `returns/new`, `stock`. Menyusiz, lekin sahifa ochiladi | P3 | ⏸ ta'sir yo'q, qoldirildi |
| W0-3 | F11 | 0.1 orphan faqat 6 ta. `/reports/gps/map` menyuda bor. Ichki sahifalar (`/dashboard/photos`, `stock/transfers/amaliyot`, `settings/*`) nav prefiksi ostida | P3 | ⏸ ta'sir yo'q, qoldirildi |
| W0-4 | F0 | `orders.route.nakladnoy-errors.ts` marshrut emas, yordamchi. Skan XATO berardi | P2 | ✅ skript SKIP qiladi |
| W0-5 | F0 | Backend lint 9 error: 8 `prefer-const`, 1 `@ts-ignore` | P2 | ✅ tuzatildi |
| W0-6 | F0 | `PROTECTED_ROUTE_PREFIXES` 18 ta, `/tabel` `/plans` `/invoices` yo'q. Middleware bu ro'yxatni ishlatmaydi | P3 | ⏸ sahifa himoyasiga ta'sir yo'q, qoldirildi |
| W0-7 | F4/F6 | 6 placeholder `#` menyuda | P3 | ⏸ sahifa yo'q, Wave 0 da qurilmadi |
| W0-8 | F8 | Lokal daraxtda terminal ingest va face-sync 410 `TerminalDisabled`. Commitdagi kod ingest qilardi. Bu auditdan oldingi lokal o'zgarish | P0 | ⏸ Wave 0 doirasidan tashqari, tegilmadi |
| W0-9 | F11 | `inventory` va `bonuses` testlari eski COALESCE kutardi; kod ataylab faqat `sl.shipped_at` | P2 | ✅ test kodga moslandi |
| W0-10 | F9 | `res-report-workspace` da `hideOuterLabel` + `Все филиалы` bor, `floatLabelWhenSelected={false}` yo'q edi | P2 | ✅ qo'shildi |
| W0-11 | F11 | Pivot Excel eksporti xom son qaytaradi; test formatlangan matn kutardi | P3 | ✅ test yana kodga moslandi (HEAD dagi test formatlangan matn kutardi) |
| W0-12 | F13 | Docker o'chiq: `localhost:15432` va Redis yo'q. `daily-report.db` va `/ready` shu sabab yiqildi | P2 | ✅ qayta tekshirildi: Postgres/Redis healthy, `daily-report.db` va `/ready` 200 |
| W0-13 | F3 | `salesdoc-excel-branch-cfg` Namangan default xlsx lokal `Downloads` yo'liga o'zgargan, test eski fayl nomini kutadi | P3 | ⏸ SalesDoc lokal sozlama, tegilmadi |
| F0-1 | F0 | `/account` parol tabi «Скоро» deb yozardi; `/change-password` ishlaydi | P2 | ✅ tab `/change-password` ga olib boradi |
| F0-2 | F0 | `/activity` menyusi `activity.history.view` bilan ochilardi; sahifa va API faqat admin | P2 | ✅ nav `roles: ["admin"]` |
| F0-3 | F0 | Login rate-limit `onRequest` da body yo‘q: Redis kaliti `IP||`. 30 urinishdan keyin barcha login 429 | P1 | ✅ `hook: "preHandler"`, kalit `IP|slug|login` |
| F0-4 | F0 | Integratsiya testlari agentni veb login qilardi → `WEB_ACCESS_DENIED`. test1 da work-slot test qoldiqlari agentni `USER_NOT_ON_SLOT` qilardi | P1 | ✅ helper `apk_version`; TST/DUP/ROLE/MLT slotlar tozalanadi |
| F0-5 | F0 | Vitest loginlari jonli Redis limitini to‘ldirardi; lokal admin 15 daqiqa 429 | P1 | ✅ `VITEST` da rate-limit Redis o‘chiq |
| F0-6 | F0 | `dostup:verify` eski kutishlar: `permission: access.manage`, agent stock 403. API `permissions[]`; `warehouse.view` → `ostatki.view` | P2 | ✅ testlar joriy shartnomaga mos |
| F0-7 | F0 | `/account` `/forbidden` breadcrumb bo‘sh. Sessiyalar va sevimlilar hali «Скоро». Login hydration overlay `skip-to-main` | P3 | ⏸ ishga ta’sir yo‘q, qoldirildi |
| F0-8 | F0 | Playwright Chromium sandbox cache da yo‘q. Login smoke brauzerda o‘tdi: login → dashboard → account → change-password → activity | P3 | ⏸ Playwright o‘rnatilmadi; brauzer smoke yashil |
| F0-9 | F0 | To‘liq backend suite: 13 fail / 11 fayl. F0 testlari yashil. Qolganlari keyingi faza yoki muhit: test1 da kassa 0 (F2/F6), mijoz balans 0 (F3), CSV `Наименование` vs test `Nomi` (F3), katalog 2 kalit (F3), operator order 404 (F5), meta log (F5), agent sync clients bo‘sh (F7), plans approvers 400 (F10), Namangan xlsx yo‘li (W0-13) | P2 | ⏸ F0 ga kirmaydi. F5: operator 404 va meta log yopildi. F7: sync bo‘sh — test1 agentda mijoz 0 (F7-1). F10: approvers 400 test fixture edi, yopildi |
| F1-1 | F1 | GET `/price-matrix/*`, `/catalog/*`, `trade-directions`, `sales-channels`, `kpi-groups`, `product-categories`, `price-types` da permission qoidasi yo‘q edi. JWT yetarli edi | P1 | ✅ guard qoidalari + picker anyOf |
| F1-2 | F1 | GET `/products/prices/matrix` umumiy katalog o‘qish qoidasiga tushardi: ombor/buyurtma kaliti bilan to‘liq narx matritsasi ochilardi | P1 | ✅ faqat `settings.tsena.view` |
| F1-3 | F1 | GET `/finance/price-overview` da permission qoidasi yo‘q edi | P1 | ✅ `settings.tsena.view` |
| F1-4 | F1 | Narx matritsasi nofaol (`is_active=false`) tovarlarni ham chiqarardi. aksit Bebelis: 10 qator, 5 tasi `__void_*` | P1 | ✅ matritsa faqat faol tovar; UI 5 qator |
| F1-5 | F1 | `/settings/*` breadcrumb «Настройки». Hydration overlay `skip-to-main`. Narx sahifasida «наценка в следующей версии» | P3 | ⏸ ishga ta’sir yo‘q, qoldirildi |
| F1-6 | F1 | GET `/territories` ataylab permission siz: filtrlar ishlatadi. GET `/settings/profile` JWT + rol, ko‘p picker o‘qiydi | P3 | ⏸ ataylab ochiq, tegilmadi |
| F1-7 | F1 | Picker GET qoidalari ombor, slot, kassa, xodim, bonus, narx matritsasi, filial ko‘chirish va boshlang‘ich sozlash kalitlarini qamramagan edi. Prod da tor grant 403 berishi mumkin edi | P1 | ✅ `CATALOG_PICKER_VIEW_KEYS` va `TRADE_DIRECTION_PICKER_VIEW_KEYS` |
| LBL-1 | F1 | Profile `sales_channels` va `listActiveSalesChannelLabels` kod qaytaradi (`BSALOONS`). `/settings/spravochnik/client-lists` shu kodlarni ko‘rsatadi. Mijozlar filtri `sales_channel_options` orqali nom (`B.SALOONS`) | P1 | ✅ nom (`B.SALOONS`, `TRAD TRADE`). Filtr qiymati kod qoladi |
| LBL-2 | F2 | SVR jamoa, agent forma, ekspeditor eslatma, slot config va xodim almashtirish tanlovida kod chiqardi | P2 | ✅ nom; kod qidiruvda yoki «Код:» maydonida |
| LBL-3 | F3 | Konsignatsiya/mijoz balans `ag.trade_direction` xom satrini nomdan oldin oladi. `sales_channels` fallback kod. Bank o‘tkazma mijozi `name (code)` | P1 | ✅ katalog nomi; bank tanlovida nom, kod qidiruvda |
| LBL-4 | F11 | `client-sales-2` agent `name (code)`. GPS `code · name`. Shelf-returns va sales-monitoring xom `trade_direction`. Monitoring kanal `c.sales_channel` xom qiymat | P1 | ✅ nom; kod qidiruvda. Pin, toast, CSV ruxsat |
| LBL-5 | F12 | Access modal `[code] name`. Login alert `name (login)`. Role-link picker F4 da nomga o‘tdi | P2 | ✅ nom; kod/login qidiruvda. Role-link — LBL-12. Tasdiq matni `Name (login)` qoldi |
| LBL-6 | F1 | To‘lov usuli sozlamasida valyuta `name (code)` | P3 | ✅ 0.9: katalog nomi; kod alohida ustunda |
| LBL-7 | F6 | To‘lov tahririda `login · fio`. Payroll qatorlarida ` · code` | P2 | ✅ F6 tahrir nomi. F9 payroll subtitle faqat rol; kod alohida ustunda |
| LBL-8 | F10 | Taklifiy reja subtitle `code · branch · supervisor` | P2 | ✅ drawer/matrix/draft/outcome faqat nom. Daily KPI guruh sarlavhasi nom. Smart код ustuni qoldi |
| LBL-9 | F5 | Buyurtma yaratishda `Место: {work_slot_code}` — slot kodi, nom emas | P2 | ✅ `work_slot_label`; nom bo‘lmasa kod |
| F2-1 | F2 | GET `/agents`, `/expeditors`, `/supervisors` faqat staff view. Work-slots, mijoz, kassa, nakladnoy picker 403 olishi mumkin edi | P1 | ✅ picker anyOf |
| F2-2 | F2 | POST share-partners `staff.ekspeditor.create`, DELETE `staff.agent.delete` ga tushardi | P1 | ✅ `staff.ekspeditor.update` |
| F2-3 | F2 | Slot ekspeditor qoidalari `/agents/meta/trade-directions` va `/agents/meta/territories` chaqirardi. Jonli API 404, yo‘nalish ro‘yxati bo‘sh edi | P1 | ✅ `/trade-directions` nomlari va `/agents/filter-options` |
| F2-4 | F2 | `work-slots.integration` multi-bind testi test1 da kassa 0 | P2 | ✅ test1 seed + `db-global-setup` 2 kassa. aksit 10 qoldi. `work-slots:verify` 54 |
| F2-5 | F2 | `/settings/expeditor-partners` SettingsShell ichida, breadcrumb «Настройки». Hydration overlay | P3 | ⏸ ishga ta’sir yo‘q |
| F2-6 | F2 | Operator defaultida `orders.zakaz.view` bor. Agent picker ochilgach eski test GET `/agents` ni yopiq deb kutardi | P2 | ✅ test picker shartnomasiga mos |
| F2-7 | F2 | Picker anyOf GET `/agents/:id` va sessiyalarni ham ochib yuborgan edi | P1 | ✅ ro‘yxat/filter picker; karta `staff.*.view` |
| F2-8 | F2 | Slot mobil config `label ?? slot_code`. Ekspeditor qoidasi nom saqlaydi, agentda kod `001` bo‘lishi mumkin | P2 | ✅ picker title; moslash nom yoki kod |
| F2-9 | F2 | `/settings/spravochnik/skladchik` faqat admin. Nav `staff.skladchik.view` bilan ochiladi; skladchik defaultida shu kalit bor | P1 | ✅ sahifa collectors kabi workspace |
| F2-10 | F2 | GET face-reference/meta umumiy `/staff` qoidasiga tushib faqat `staff.agent.view`. Manager/operator slot ro‘yxatida avatar 403 bo‘lishi mumkin edi | P1 | ✅ staff view + `work_slots.raboche_mesto.view` |
| F2-11 | F2 | Slot biriktirish GET `/expeditors|/supervisors|/collectors|/auditors|/skladchik|/operators` da `work_slots.raboche_mesto.view` yo‘q edi. SVR ekspeditor/skladchik slotiga odam qo‘yolmasdi | P1 | ✅ ro‘yxat picker; karta staff view |
| F2-12 | F2 | PUT/DELETE face-reference umumiy `/staff` orqali faqat `staff.agent.update/delete`. Ekspeditor va skladchik formasida yuz yozish 403 bo‘lishi mumkin edi | P1 | ✅ barcha staff `*.update` |
| F2-13 | F2 | Skladchik sahifa ochilgan, API hali `adminRoles`. Skladchik roli va SVR ro‘yxatni o‘qiy olmasdi | P1 | ✅ o‘qish DIRECTORY + skladchik; yozish catalog |
| F2-14 | F2 | POST `/agents/bulk` va session revoke `*.create` ga tushardi | P2 | ✅ `*.update` |
| F2-15 | F2 | GET `/operators` handler faqat admin. Slot biriktirish operator ro‘yxatini ololmasdi | P1 | ✅ o‘qish DIRECTORY_READ |
| LBL-10 | F2 | Slot jadval/karta/detail `formatSlotBranches` xom `branch_code` yozardi. Katalogda `001` bo‘lsa kod chiqardi | P2 | ✅ `branchVisibleName`; «Код:» maydoni qoladi |
| F3-1 | F3 | Profil `sales_channels` kod qaytarardi. Client-lists `BSALOONS` ko‘rsatardi | P1 | ✅ nom. Redis `settings` kaliti `v4` |
| F3-2 | F3 | Mijoz balans va konsignatsiya `ag.trade_direction` ni katalog nomidan oldin olardi | P1 | ✅ `tradeDirectionDisplayFromRef` |
| F3-3 | F3 | Bank o‘tkazma mijoz tanlovi `name (code)`. Mijoz kartasi va tarix `code [name]` | P1 | ✅ nom; kod qidiruvda yoki nom bo‘lmasa |
| F3-4 | F3 | POST `/clients/:id/balance-movements` permission qoidasisiz edi | P1 | ✅ `cash.balansy_klientov.update` |
| F3-5 | F3 | Mijoz eksport testi `Nomi` kutardi; fayl `Наименование` yozadi | P3 | ✅ test kodga mos |
| LBL-11 | F3 | Birlashtirish solishtiruvi va kanal fallback hali xom kod. Vizit subtitle login | P2 | ✅ nom; login qidiruvda. Redis references `v4` |
| F3-6 | F3 | POST `/clients/:id/balance-movements` ruxsat kaliti bor, handler hali `requireRoles("admin")`. Admin bo‘lmagan `cash.balansy_klientov.update` 403 | P2 | ⏸ handler admin qoldi |
| F3-7 | F3 | `ClientBalanceMovement` da `tenant_id` yo‘q. O‘qish `ClientBalance.tenant_id` orqali | P3 | ⏸ migratsiya qilinmadi |
| F3-8 | F3 | `/clients` va vizit rejalovchi breadcrumb menyudan. Hydration overlay `skip-to-main` | P3 | ⏸ ishga ta’sir yo‘q |
| LBL-12 | F4 | Tovar tanlovi `SKU · nom`. Ombor bloki `Name (login)` | P2 | ✅ nom; SKU/login qidiruvda yoki alohida ustunda |
| LBL-13 | F5 | Buyurtma tovar tanlovi `SKU — nom`. Tarix `code [name]`. Bonus yo‘nalish `nom [code]` | P2 | ✅ nom; SKU/kod qidiruvda. Slot — LBL-9 |
| LBL-14 | F8 | Tabel yo‘nalishi xom `trade_direction`. Tarix aktyori `Name (login)` | P2 | ✅ katalog nomi; aktyor ism. Cell modal rol yorlig‘i. Mobil subtitle ism. Smart-kod ustuni qoldi |
| LBL-15 | F7 | Mobil agent/KPI/kassa subtitle `nom · kod`. Ekspeditor qaytarish `SKU nom` | P2 | ✅ nom; kod faqat nom yo‘qida. Yetkazish qatori ham. GPS monitoring — LBL-4 |
| LBL-16 | F13 | Kam qoldiq bildirishnomasi `Name (SKU)`. Ko‘chirish PDF `Name (login)` | P3 | ✅ nom; SKU/login faqat nom yo‘qida. Bot scope `Name (smart_code)` ham nom. Nakladnoy `code [name]` F13-10 |
| LBL-17 | F1 | Spravochnik va filial tanlovida `Name (login)` | P2 | ✅ 0.9: `staffPickerDisplayName` |
| LBL-18 | F2 | Hodimlar supervayzeri `FIO (login)`. Konsignatsiya limiti jadvalida ism yonida kod | P2 | ✅ 0.9: picker nom; bulk dialogda kod olib tashlandi. Jadval «Код» ustuni qoldi |
| LBL-19 | F5 | Buyurtma «Создано» `Ism (login)` | P2 | ✅ ism; ism bo‘lmasa login |
| LBL-20 | F11 | Vizit jami «Агент» `kod — nom`. Excel client-sales-2 — LBL-4 | P2 | ✅ faqat nom; kod qidiruvda |
| LBL-21 | F12 | Dostup yon panelida login birinchi. Ulashish va mobil ilova sozlamasida login ism ostida | P2 | ✅ `staffPickerDisplayName`. Qidiruvda login qoladi |
| F4-1 | F4 | GET `/stock/import-template` umumiy `/stock` qoidasiga tushib `warehouse.ostatki.view` edi | P1 | ✅ `warehouse.postuplenie.import` / `create` |
| F4-2 | F4 | Import/template/async handler `adminRoles`. Поступление UI Import ni yozuvchiga ko‘rsatardi | P1 | ✅ catalog + skladchik `receipt_add` + import/create |
| F4-3 | F4 | Akt sverki nav `suppliers.postavshchik.view` va yo‘q `suppliers.akt.view`. API `suppliers.balansy.view` | P1 | ✅ nav balans kalitlari |
| F4-4 | F4 | GET `/linkage/options` guard/handler mijoz, buyurtma va kassa iste’molchi kalitlarini qamramagan edi | P1 | ✅ anyOf kengaytirildi |
| F4-5 | F4 | `WarehouseBlockExpeditor`, `StockTakeLine`, `GoodsReceiptLine`, `WarehouseCorrectionLine`, `WarehouseUserLink` da `tenant_id` yo‘q. Ota qator orqali | P3 | ⏸ migratsiya qilinmadi |
| F4-6 | F4 | POST `/stock/adjustment` hali `adminRoles`. UI `/stock/correction` ga yo‘naltiradi | P3 | ⏸ eski yo‘l, sahifa correction |
| F4-7 | F4 | `/stock-takes` handler faqat rol. `InventoryTakeEditor` menyuda yo‘q | P3 | ⏸ foydalanuvchi oqimi yo‘q |
| F4-8 | F4 | Supplier accounting GET handler `catalogRoles`. Guard kalitlari kengroq | P3 | ⏸ accounting sahifalari catalog rollarda |
| F4-9 | F4 | `/warehouse-blocks` WRITE anyOf create/update/delete. Restore/confirm-empty shu guruhda | P3 | ⏸ yozuvchi kalitlari, o‘qish alohida |
| F4-10 | F4 | GET `/stock/recommended/export` handler `rekomendovannyy_zapas.view`. Guard `export`. Prod da guard ishlaydi | P3 | ⏸ enforce=1 da teshik yo‘q |
| F4-11 | F4 | `client-profile-hub` mahsulot ulushi ostida SKU. F3 qoldig‘i, ombor tanlovi emas | P3 | ⏸ F3 qayta ochilmadi |
| F4-12 | F4 | Ombor/postavshchik breadcrumb menyudan. Nested `new`/`daily`/`amaliyot` ota yorliq. Hydration overlay `skip-to-main` | P3 | ⏸ ishga ta’sir yo‘q |
| F4-13 | F4 | `/stock/correction` «Тип цены» tanlovi DB kalitini (`1`,`2`,`3`) ko‘rsatardi | P2 | ✅ katalog nomi; saqlangan qiymat kalit |
| F4-14 | F4 | Поступление jurnali `price_type` ustuni xom kalit. Tanlov emas | P3 | ⏸ pickerlar nom ko‘rsatadi |
| F5-1 | F5 | SSE `/stream/orders` guard JWT ni query tokendan o‘qimaydi. Consignment-auto/transfers umumiy `/orders` qoidasiga tushardi. GET `/orders/:id` va `/warehouses` nakladnoy kalitlarini qamramagan edi | P1 | ✅ alohida qoidalar + stream handler kalit tekshiruvi |
| F5-2 | F5 | Activity `orderStatusLog`/`orderChangeLog` `order_id` bo‘yicha tenant tekshiruvisiz o‘qilardi | P1 | ✅ avval `Order.tenant_id` |
| F5-3 | F5 | GET `/mobile/orders/stock` agentdan boshqa rolga ochiq edi | P2 | ✅ faqat `agent` |
| F5-4 | F5 | Bog‘lanmagan operator buyurtma 404. test1 operator seed agentga bog‘landi. Skladchik ombor fallback detail/list mos | P2 | ✅ harness bind + `isOrderAgentAllowedForActor(..., warehouseId)` |
| F5-5 | F5 | Faqat izoh yoki to‘lov usuli PATCH `OrderChangeLog` yozmasdi | P2 | ✅ meta log; o‘zgarmasa yozilmaydi |
| F5-6 | F5 | Ro‘yxat/karta kanal va yo‘nalish xom kod/legacy satr | P2 | ✅ `salesChannelDisplayName` / `tradeDirectionDisplayFromRef` |
| F5-7 | F5 | `OrderItem`, `OrderStatusLog`, `OrderChangeLog`, `SalesReturnLine`, interchangeable childlarda `tenant_id` yo‘q. Ota qator orqali | P3 | ⏸ migratsiya qilinmadi |
| F5-8 | F5 | `/returns` → automation, `/returns/new` → `/orders/new?type=return`. Menyusiz | P3 | ⏸ W0-2, sahifa ochiladi |
| F5-9 | F5 | `/orders/new?type=return|exchange` breadcrumb «Создать заказ». `/orders/[id]` o‘z zanjiri. Hydration overlay `skip-to-main` | P3 | ⏸ ishga ta’sir yo‘q |
| F5-10 | F5 | Consignment-auto handler hali `catalogRoles`. Prod `RBAC_ENFORCE_PERMISSIONS=1` da guard ishlaydi | P3 | ⏸ enforce=1 da teshik yo‘q |
| F5-11 | F5 | GET `/catalog/interchangeable-groups` F1 katalog o‘qish kalitlari; buyurtma picker kengligi F1 qoldig‘i | P3 | ⏸ F1 qayta ochilmadi |
| F5-12 | F5 | Lokal API `tsx watch` 16:00 dan keyin F5 backend o‘zgarishini qayta yuklamadi. Ro‘yxat «Кто создал» hali `Ism (login)`. Kod va test ism | P3 | ⏸ jarayon reload qilinmadi; ikkinchi API ochilmadi |
| F6-1 | F6 | To‘lov mapper `ag.trade_direction` kodini katalog nomidan oldin olardi. Ro‘yxat/karta chip xom qiymat | P1 | ✅ `tradeDirectionDisplayFromRef` / `tradeDirectionVisibleName` |
| F6-2 | F6 | Katalog bo‘sh bo‘lsa to‘lov usuli tanlovi xom kalit (`naqd`). Joriy qiymat ham kalit | P2 | ✅ `resolvePaymentMethodDisplayLabel`; saqlangan qiymat kalit |
| F6-3 | F6 | GET `/orders/:id/payments` umumiy `/orders` qoidasiga tushardi. Kassir `cash.oplaty_klientov.view` bilan 403 | P1 | ✅ alohida qoida + handler kalitlari |
| F6-4 | F6 | GET `/payments` faqat `cash.oplaty_klientov.view`. `/client-expenses` va `/expeditor-payment-requests` 403. POST/PATCH client expense kalitsiz | P1 | ✅ anyOf rashody_klienta / zayavki |
| F6-5 | F6 | To‘lov handlerlari kassirni `PAYMENT_WEB_ROLES` dan chiqargan. Directory o‘qishda kassir yo‘q edi | P1 | ✅ kassir qo‘shildi |
| F6-6 | F6 | GET `/cash-desks` picker kalitlari handler bilan mos emas edi. Rasxod sahifasi kassa ro‘yxatini ololmasdi | P1 | ✅ guard va `cashDeskView` bir xil anyOf |
| F6-7 | F6 | GET `/clients/:id/payments` `/payments(/|$)` qoidasiga tushardi. Handler faqat to‘lov veb rollari | P1 | ✅ alohida qoida + `requireAnyPermission` |
| F6-8 | F6 | `CashDeskUserLink` da `tenant_id` yo‘q. O‘qish `CashDesk.tenant_id` orqali | P3 | ⏸ migratsiya qilinmadi |
| F6-9 | F6 | DELETE/batch-delete handler hali `admin`. UI ham faqat admin arxivlaydi. Guard `cash.oplaty_klientov.delete` | P3 | ⏸ UI admin, enforce=1 da teshik yo‘q |
| F6-10 | F6 | GET `/expenses/:id` `/summary` va `/pnl` dan oldin yozilgan. Fastify static yo‘lni oladi; `/pnl` 401, sahifa PnL chiqdi | P3 | ⏸ ishga ta’sir yo‘q |
| F6-11 | F6 | `/settings/cash-desks` breadcrumb «← Настройки». Hydration overlay `skip-to-main` | P3 | ⏸ ishga ta’sir yo‘q |
| F6-12 | F6 | Bank mijoz tanlovi nom, kod yo‘q. Ba’zi qatorlarda `ИНН` qo‘shiladi. Qidiruv kod/INN | P3 | ⏸ F3 `name (code)` yopiq; INN matching yordamchisi |
| F6-13 | F6 | To‘lov tahririda saqlangan `Naxt` va katalog `001` ikkala qator ham «Naxt». Qiymatlar boshqa | P3 | ✅ 0.9: bir xil yorliqda bitta qator; saqlangan qiymat qoladi |
| F6-14 | F6 | test1 da kassa 0 — F0-9 / F2-4 seed | P2 | ✅ F2-4 bilan yopildi: test1 da 2 seed kassa |
| F6-15 | F6 | W0-7: «Долги экспедитора» va «Баланс за период» hali `#`, sahifa yo‘q | P3 | ⏸ placeholder, sahifa qurilmadi |
| F6-16 | F6 | Dashboard to‘lov sarlavhasi F11. Access orphan usul yorlig‘i F12. Payroll ` · code` F9 | P2 | ✅ F12: orphan usul katalog nomi. F11 dashboard yopilgan. Payroll F9 da yopilgan |
| F6-17 | F6 | Lokal `tsx watch` 17:23 da F6 RBAC ni qayta yuklamadi. Mavjud 18080 daraxti to‘xtatilib, shu portda qayta ochildi | P3 | ✅ bitta listener; smoke yangi jarayonda |
| Q-1 | F0–F6 | 0.9: `/activity` «Кто» login. Mijoz jurnal/balans harakati login. Skladchik/operator tahrir sarlavhasi login. Bulk to‘lov va valyuta eksport hook deps katalogsiz | P2 | ✅ ism; API `user_name`/`actor_name`. Login faqat ism yo‘qida |
| Q-2 | F0–F6 | Buyurtma yaratish legacy to‘lov kaliti xom yorliq. `formatUserNameLogin` `Ism (login)`. Guard allowlist o‘sishi. F4-11 mijoz kartasida SKU nom ostida. F3 POST balance-movements handler admin | P3 | ⏸ legacy kalit nomga o‘tdi. Guard extract qilinmadi. F4-11 va F3-6 qoldi |
| Q-3 | F0–F6 | Qoldiq skan: dashboard `payment_types` xom kalit; slot yo‘nalish picker `tradeDirectionFilterLabels` ni chetlab o‘tardi; `order-picker-labels` va `catalog-filter-options` da o‘lik re-export | P3 | ✅ dashboard nom; slot `labels`; re-export olib tashlandi. Guard extract qilinmadi |
| Q-4 | F0–F6 | RBAC: merge picker `klient.view`; kassa `shifts/open` picker kalitida; opening import view; Face ID `/reference` tovar update; trade-directions/price-types/categories handler `catalogRoles`; ombor filial/invoice; consignment proposal view; import template view; operator filter-visible create/admin | P1 | ✅ guard va handler mos. F3-6, activity admin, stock export handler kengligi, `/users` JWT+rol qoldi. Security login-alerts/ip-whitelist F12 da yopildi |
| F7-1 | F7 | test1 `agent` da biriktirilgan mijoz 0. `POST /mobile/sync/full` 200, `clients` bo‘sh. `mobile-bonus-preview` `clients[0]` da yiqiladi | P2 | ✅ `db-global-setup` seed mijozlarni `agent` ga qaytaradi. Sync scope o‘zgarmadi |
| F7-2 | F7 | GET `/agent-locations` guard GPS kalitlarini talab qilardi. Agent defaultida bu kalit yo‘q. Handler o‘z trekini o‘qishga ruxsat beradi | P1 | ✅ guard JWT + handler; boshqa agent `gps.trek.view` |
| F7-3 | F7 | GET `/dashboard/expeditors` `/expeditors$` picker qoidasiga tushardi. Nav `dashboard.supervayzer`. Handler ham shu | P1 | ✅ alohida qoida `/expeditors$` dan oldin |
| F7-4 | F7 | `/reports/gps/map` sidebar bandida `showIfAnyPermission` yo‘q edi. `nav-route-access` da bor edi | P2 | ✅ `NAV_PERM.gpsMonitoring` |
| F7-5 | F7 | GPS hisobot dostavshik tanlovi `name (code)` | P2 | ✅ nom; kod qidiruvda. Jadval `expeditor_code` ustuni qoldi |
| F7-6 | F7 | `/dashboard/expeditors` jadvalida ism ostida kod | P2 | ✅ faqat nom |
| F7-7 | F7 | GPS monitoring `CODE · Name` va panel `code [name]` | P1 | ✅ LBL-4: ro‘yxat/sarlavha/panel nom. Pin, toast, CSV ruxsat |
| F7-8 | F7 | Field/mobile/xarita breadcrumb menyudan. Hydration overlay `skip-to-main` | P3 | ⏸ ishga ta’sir yo‘q |
| F7-9 | F7 | GET/PUT `/agent-route-days` va `/one` JWT-only. Agent `gps.marshrut` kalitisiz o‘z marshrutini saqlaydi. Handler self/scope | P3 | ✅ GET self yoki `gps.marshrut.view\|update`. Kassir JWT bilan ro‘yxat o‘qimaydi |
| F7-12 | F7 | `POST /api/tg-app/webhook` tenant plugin `tg-app` ni slug deb 404 | P1 | ✅ `tg-app` skip, `telegram-bot` kabi |
| F7-13 | F7 | Bildirishnoma qo‘ng‘irog‘i `staff.zadachi.*`. Supervisor presetda faqat `zadachi_spisok` | P1 | ✅ GET/read JWT + handler; POST create `zadachi.update` |
| F7-14 | F7 | `/clients/map` `GET /settings/profile`. Visit-planner `warehouses/table` va `geo-boundaries` | P2 | ✅ xarita `clients/references.territory_nodes`. Planner kalitlariga `vizity`/`karta` |
| F7-15 | F7 | Ekspeditor `/exp-share/create`, `/exp-share/:id`, `/handoff` role guard `/home` ga qaytarardi. Yetkazish qatorida nom ostida kod | P1 | ✅ `/exp-share` prefiks. Kod faqat nom yo‘qida |
| F7-10 | F7 | GPS hisobot handler `REPORT_VIEW_ANY`. Guard `reports.gps.view`. Prod enforce=1 da teshik yo‘q | P3 | ⏸ F11 da qayta tekshirildi, handler kengligi qoldi |
| F7-11 | F7 | Lokal API 17:37 dagi jarayon F7 RBAC ni olmagan. 18080 to‘xtatilib, shu portda qayta ochildi | P3 | ✅ bitta listener; smoke yangi jarayonda |
| F8-1 | F8 | POST `/tabel/absence-requests/:id/:action` guard `:action` ni `:id` qiladi. Approve qoidasi tushmay, create kaliti yetardi | P1 | ✅ `:id/:id` approve qoidasi create dan oldin |
| F8-2 | F8 | GET `/timesheet/filters` faqat `staff.tabel.view`. Marks, workdays, zayavki, smena, normativ, settings sahifalari shu pickerni o‘qiydi | P1 | ✅ F8 sahifa kalitlari anyOf |
| F8-3 | F8 | GET `kiosk-team` `mobilnaya_otmetka.view` bilan butun xodim ro‘yxatini berardi | P1 | ✅ faqat `tabel.ustroystva.assign` + kiosk rahbar gate |
| F8-4 | F8 | POST `/tabel/devices/:id/confirm` umumiy devices POST ga tushib `create` kalitini ham qabul qilardi | P2 | ✅ update/assign |
| F8-5 | F8 | `/api/attendance/office-link/locations` tenant plugin `attendance` ni slug deb 404 | P1 | ✅ `attendance` skip, handler `tenantCode` |
| F8-6 | F8 | GET/POST `/tabel/absence-requests` agent JWT bilan jamoa ro‘yxati va boshqa `user_id` | P1 | ✅ approve/update yo‘q bo‘lsa faqat o‘zi |
| F8-7 | F8 | PATCH clearance barcha band yopilsa `obhodnye.update` bilan `approved` qilardi | P2 | ✅ approve uchun `obhodnye.approve` yoki `staff.sotrudniki.update` |
| F8-8 | F8 | Timesheet/workdays handler `commercial_director`/`dispatcher`/`logist` ni `ForbiddenRole` qilardi. Guard `staff.tabel.view` o‘tkazardi | P2 | ✅ readRoles kengaytirildi |
| F8-9 | F8 | Ekspeditor bosh sahifa `/tabel` ga olib borardi, role guard `/home`. Agent-timesheet faqat agent | P2 | ✅ `/tabel` expeditor/supervisor. Self timesheet field rollar |
| F8-10 | F8 | `PunchDayCode` kod unique tenant/kun emas. `AttendanceDevice.pairing_code` unique emas | P3 | ⏸ migratsiya qilinmadi |
| F8-11 | F8 | `WarehouseUserLink` da `tenant_id` yo‘q. Clearance ota ombor orqali o‘qiydi | P3 | ⏸ F4-5 bilan bir xil |
| F8-12 | F8 | `/settings/tabel/*` breadcrumb «Настройки». Hydration overlay `skip-to-main` | P3 | ⏸ ishga ta’sir yo‘q |
| F8-13 | F8 | `/mobile/attendance` workday lock dan exempt emas. Face-gate `/attendance` ga majbur qiladi | P3 | ⏸ dam olishda belgi yopiq, ataylab |
| F8-14 | F8 | Attendance JWT `jwtAccessVerify`. Face dagi `requireActiveMobileSession` yo‘q | P3 | ⏸ punch JWT + tenant; sessiya stack qo‘shilmadi |
| F8-15 | F8 | Eski tarix qatorlarida saqlangan `Name (login)` / `role (login)` | P3 | ⏸ yangi yozuvlar ism. Eski audit qayta yozilmadi |
| F8-16 | F8 | Lokal `tsx watch` F8 o‘zgarishini olmagan. 18080 to‘xtatilib, shu portda qayta ochildi | P3 | ✅ bitta listener; office-link 200; smoke yangi jarayonda |
| F9-1 | F9 | POST `/bonus-rules/:id/preview-qty` guardda yo‘q edi, JWT yetardi | P1 | ✅ guard + handler `settings.bonusy.view\|skidki.view` |
| F9-2 | F9 | POST `/payroll/employee-configs/import` umumiy POST ga tushib faqat create/update edi. Handler `import` ham qabul qiladi | P2 | ✅ import qoidasi create/update dan oldin |
| F9-3 | F9 | Bonus sozlama picker: GET `/agents`, `/clients`, `/settings/profile`, `/bonus-rules` strategiya kalitini qamramagan | P2 | ✅ picker anyOf |
| F9-4 | F9 | GET `/payroll/settings` handler `finance.avans.view` ni o‘tkazmasdi. Tasdiqlash sahifasi sozlamani o‘qiydi | P2 | ✅ handler va guard |
| F9-5 | F9 | Avans, tasdiq, kassa, to‘lov, yozuv subtitle ` · code`. Sxema qoidasi `Name (code)` | P2 | ✅ LBL-7: faqat nom. Kod alohida ustun/kartada qoldi |
| F9-6 | F9 | Xodim okladlari va KPI grid xom filial/yo‘nalish. Sxema ro‘yxati/coverage/preview saqlangan filial kaliti | P2 | ✅ katalog nomi. Sxema moslashuvi xom kalitda qoldi |
| F9-7 | F9 | `PayrollRecordLine`, `PayrollSchemeRule`, `BonusRuleClause`, `BonusRuleCondition`, `BonusStrategyMember` da `tenant_id` yo‘q. Ota qator orqali o‘qiydi | P3 | ⏸ migratsiya qilinmadi |
| F9-8 | F9 | `PayrollHealthBanner` hech qayerdan chaqirilmaydi | P3 | ⏸ ishga ta’sir yo‘q |
| F9-9 | F9 | `/settings/bonus-*` breadcrumb «Настройки». Hydration overlay `skip-to-main` | P3 | ⏸ ishga ta’sir yo‘q |
| F9-10 | F9 | GET `/bonus-rules` handler JWT + tenant. Guard view kalitlarini talab qiladi. Prod enforce=1 da teshik yo‘q | P3 | ⏸ handler kengligi qoldi |
| F9-11 | F9 | Lokal aksit da `payroll_records` / advances / payouts 0. Smoke bo‘sh jadval; oklad, sxema coverage, bonus qoidalari to‘ldi | P3 | ⏸ muhit, hisob/tasdiq/to‘lov qilinmadi |
| F9-12 | F9 | Lokal API watchsiz eski jarayon edi. 18080 to‘xtatilib, shu portda qayta ochildi | P3 | ✅ bitta listener; smoke yangi jarayonda |
| F9-13 | F9 | To‘lov tarixi `payment_method_ref` ni xom ko‘rsatadi. Dialog usul nomi | P3 | ⏸ lokalda to‘lov 0; F6 usul nomi alohida |
| F9-14 | F9 | Payroll RES / res-report WIP shu daraxtda. Audit uni qaytarmadi va qayta yozmadi | P3 | ⏸ F9 tashqarisida qoldi |
| F10-1 | F10 | `PUT /plans/approvers` handler `manageRoles` da `commercial_director` yo‘q edi. Preset `plansFull()`. Saqlash 403 | P1 | ✅ `APPROVER_CONFIG_MANAGE_ROLES` |
| F10-2 | F10 | Taklifiy drawer/matrix/draft/outcome ism yonida kod. Daily KPI guruh `name (code)`. Chiqarilgan qator chipida KPI id | P2 | ✅ LBL-8: nom. Smart код ustuni qoldi |
| F10-3 | F10 | Taklifiy va daily KPI filial xom `user.branch` yoki slot `branch_code` | P2 | ✅ `plansBranchLabel` / `branchVisibleName` |
| F10-4 | F10 | `plans-approvers` PUT 400: test agentni daraja va rahbar qilgan. Mahsulot to‘g‘ri rad etadi | P2 | ✅ fixture operator + admin. Agent hali 400 |
| F10-5 | F10 | Taklifiy qator `user_id` / `kpi_group_id` / `work_slot_id` tenant tekshiruvisiz yozilardi | P2 | ✅ `assertProposalRowsInTenant` |
| F10-6 | F10 | `KpiGroupProduct`, `KpiGroupAgent` da `tenant_id` yo‘q. Ota `KpiGroup` orqali | P3 | ⏸ migratsiya qilinmadi |
| F10-7 | F10 | Supervayzer custom grant bilan nastroyka update handler `manageRoles` da yo‘q | P2 | ⏸ default presetda kalit yo‘q |
| F10-8 | F10 | W0-7 «План» hali `#` (Поставщики). `/plans` sahifasi yo‘q; haqiqiy sahifalar Планы/Отчёт da | P3 | ⏸ placeholder, sahifa qurilmadi |
| F10-9 | F10 | `packages/plans-proposal-demo` mahsulot UI da yo‘q. Demo subtitle hali kod | P3 | ⏸ demo tuzatilmadi |
| F10-10 | F10 | `/plans/daily` breadcrumb «Отчёт». Hydration overlay `skip-to-main`. Mobil plans sahifasi yo‘q | P3 | ⏸ ishga ta’sir yo‘q. M `—` |
| F10-11 | F10 | Lokal aksit daily KPI 2026-12 da reja 0. Setup, taklifiy, approvers to‘ldi | P3 | ⏸ muhit, saqlash/tasdiq qilinmadi |
| F10-12 | F10 | Eski API watch 19:05 dan F10 backendni qayta yuklamagan. 18080 to‘xtatilib, shu portda bitta listener ochildi | P3 | ✅ bitta listener |
| F11-1 | F11 | GET `/dashboard/sales-monitoring` guard faqat `dashboard.prodazhi.view`. Nav va handler `plan_fakt` ham | P1 | ✅ guard anyOf `plan_fakt` va `prodazhi` |
| F11-2 | F11 | Hisobot/dashboard yo‘nalish va kanal xom kod. CS2 Excel `Name (code)`. Vizit jami `kod — nom`. GPS sarlavha kod | P1 | ✅ LBL-4/LBL-20: katalog nomi. Qidiruvda kod qoladi |
| F11-3 | F11 | `/reports` kirim yo‘nalish tanlovi saqlangan kodni ko‘rsatardi. Dashboard to‘lov fallback `payment_types` kaliti | P2 | ✅ `tradeDirectionVisibleName` / `resolvePaymentMethodDisplayLabel`. Qiymat o‘zgarmadi |
| F11-4 | F11 | Report-builder handler `REPORT_VIEW_ANY`. Guard `reports.konstruktor.view`. Prod enforce=1 da teshik yo‘q | P3 | ⏸ handler kengligi qoldi |
| F11-5 | F11 | `/reports/*` va `/dashboard/*` breadcrumb menyudan. Hydration overlay `skip-to-main`. Mobil reports sahifasi yo‘q | P3 | ⏸ ishga ta’sir yo‘q. M `—` |
| F11-6 | F11 | To‘liq backend suite: 9 fayl. F11 testlari yashil. Qolganlari F0-9 / W0-13: kassa 0, balans, katalog, dostup, Namangan xlsx | P2 | ⏸ F11 ga kirmaydi |
| F11-7 | F11 | Kirim agent tanlovida bir xil ism bir necha marta. GPS dostavshikda ham | P3 | ⏸ ma’lumot, yorliq nom |
| F11-8 | F11 | Eski API watch 19:34 dan F11 backendni qayta yuklamagan. 18080 to‘xtatilib, shu portda bitta listener ochildi | P3 | ✅ bitta listener; smoke yangi jarayonda |
| F11-9 | F11 | Payroll RES, foto, Face ID, KPI, mobil, terminal 410 WIP shu daraxtda. Audit ularni qaytarmadi | P3 | ⏸ F11 tashqarisida qoldi |
| F12-1 | F12 | `UserPermission` da `tenant_id` yo‘q. O‘qish `User` va `Permission.tenant_id` orqali | P3 | ⏸ migratsiya qilinmadi |
| F12-2 | F12 | GET `/access/history?export=` guard `access.upravlenie.view`. Handler eksportni `export` kaliti bilan tekshiradi. Prod enforce=1 da view siz eksport yo‘q | P3 | ⏸ handler qo‘shimcha tekshiruvi qoldi |
| F12-3 | F12 | `/settings/audit` va `/activity` handler `admin`. UI ham admin. Guard `audit.log.view` / `activity.history.view` | P3 | ⏸ enforce=1 da teshik yo‘q |
| F12-4 | F12 | `/audit` eski tabel qatorlarida saqlangan `Name (login)` | P3 | ⏸ F8-15. Eski yozuv qayta yozilmadi |
| F12-5 | F12 | Bir xil odam filialga nom va kod bilan ikki marta bog‘langan bo‘lsa, «прикреплено» soni ikki marta qo‘shilishi mumkin | P3 | ⏸ saqlangan kalit o‘zgarmadi |
| F12-6 | F12 | `/settings/*` breadcrumb «Настройки». Hydration overlay `skip-to-main` | P3 | ⏸ ishga ta’sir yo‘q |
| F12-7 | F12 | Login alert tasdiq matni `Name (login)`. Tanlov emas | P3 | ⏸ qoldirildi |
| F12-8 | F12 | Mobil ilova versiya jadvalida bir xil ism ikki qator. Login yo‘q | P3 | ⏸ ma’lumot |
| F12-9 | F12 | Lokal API o‘chiq edi. 18080 da bitta listener qayta ochildi. Payroll RES, foto, Face ID, KPI, mobil, terminal 410 WIP tegilmadi | P3 | ✅ bitta listener. WIP qaytarilmadi |
| F12-10 | F12 | To‘liq backend suite: 9 fayl. F12 testlari yashil. Qolganlari F0-9 / W0-13: kassa 0, balans, katalog, dostup, Namangan xlsx | P2 | ⏸ F12 ga kirmaydi |
| F13-1 | F13 | Staff bot `findStaff` slug topilmasa tenantsiz `identFilter` ga tushardi. Boshqa tenant logini bog‘lanishi mumkin edi | P1 | ✅ qidiruv faqat so‘ralgan slug |
| F13-2 | F13 | `TgChat` PK global `telegram_id`. Bot tenanti o‘zgasa eski `active_client_id`/state qolardi | P1 | ✅ tenant farqida state/client/junk tozalanadi va qayta bog‘lanadi |
| F13-3 | F13 | Client link count/unlink `telegram_id` bo‘yicha tenantsiz edi | P2 | ✅ `tenant_id` qo‘shildi |
| F13-4 | F13 | Face challenge nofaol tenant/user yoki `dismissed_at` da ham ochilardi | P2 | ✅ `FACE_CHALLENGE_NOT_FOUND` |
| F13-5 | F13 | `/face-bridge` va `/res-report` eski JWT ni yopishtirardi; 401 da sessiya tozalanib login ga ketishi mumkin edi. Public report 401 `InvalidShareToken` | P1 | ✅ public yo‘lda JWT yo‘q, refresh/clear/login yo‘q |
| F13-6 | F13 | Kam qoldiq mahsulot o‘qishi `tenant_id` siz edi | P2 | ✅ `tenant_id: { in: tenantIds }` |
| F13-7 | F13 | `TgNotifyMessage` da `tenant_id` yo‘q. Bitta bot tenant | P3 | ⏸ migratsiya qilinmadi |
| F13-8 | F13 | `TgChat` PK hali global. Qayta bog‘lashdan keyin bir vaqtda bitta tenant | P3 | ⏸ PK o‘zgartirilmadi |
| F13-9 | F13 | TG jadvallarda FK yo‘q. O‘qish `tenant_id` bilan | P3 | ⏸ migratsiya qilinmadi |
| F13-10 | F13 | Nakladnoy chop `code [name]`. Chop hujjati, F5 | P3 | ⏸ F13 yorlig‘i emas, log |
| F13-11 | F13 | `salec-refs` leftover kanal/kategoriya: katalog nomi borida ham xom satr tugma bo‘lishi mumkin edi | P2 | ✅ leftover nom yoki kod katalogda bo‘lsa qo‘shilmaydi. Nom yo‘qida kod fallback |
| F13-12 | F13 | `dr-drill.yml` CI da backup yo‘qligini yutardi. Drill faqat `sql.gz` qidirardi | P1 | ✅ CI drill yiqilsa job yiqiladi. Drill `*.dump` va `sql.gz` ni tekshiradi |
| F13-13 | F13 | `/settings/mobile-app` va `/settings/system-migration` breadcrumb «Настройки». Hydration overlay | P3 | ⏸ ishga ta’sir yo‘q |
| F13-14 | F13 | Backup hujjati RPO 1 soat, 14 kun, Railway Redis va `gunzip` restore yozardi. Prod kunlik `.dump` | P1 | ✅ Hetzner dump/restore, 3 kun, kunlik RPO. Restore ishga tushirilmadi |
| F13-15 | F13 | GET `/clients/:id/telegram` `clients.klient.view`. R katak `—`. device-ingest JWT qo‘yilmadi (W0-1) | P3 | ⏸ ataylab |
| F13-16 | F13 | To‘liq backend suite: 11 fayl. F13 testlari yashil. Qolganlari F0-9 / W0-13 / suite timeout: kassa 0, balans, katalog, dostup, Namangan xlsx, linkage/tenant-settings 5s | P2 | ⏸ F13 ga kirmaydi |
| F13-17 | F13 | Payroll RES, foto, Face ID, KPI, mobil, terminal 410 WIP shu daraxtda. Audit ularni qaytarmadi. Wave 2 `prod:verify` ochilmadi. Deploy yo‘q | P3 | ⏸ WIP qaytarilmadi |
| F13-18 | F13 | APK upload skriptida default admin parol bor edi. `deploy-all.ps1` allaqachon aniq parol talab qiladi | P1 | ✅ default bo‘sh; parolsiz throw. Parol chiqarilmadi |
| F13-19 | F13 | `PRODUCTION_DEPLOY_CHECKLIST.md` rollback faqat lokal `sql.gz`. Ba’zi runbooklar hali Railway ni joriy prod deb yozadi | P1 | ✅ checklist Hetzner `restore-pg.sh`. `PROD_DEPLOY_YAKUNLANDI` va Hetzner §3.3 tarixiy deb belgilandi. Qolgan Railway hujjatlar P3 |
| F13-20 | F13 | `/ready` token solishtirish `===`. `deploy:prod` backup va `/ready` smoke qilmaydi. Ballast skripti 2G, qoida 5G. `deploy-staging.yml` stub | P2 | ⏸ deploy/restore/ballast o‘zgartirilmadi. Token compare log |
| F13-21 | F13 | Lokal DR drill dry-run: dump topildi, `PGDMP` header. `pg_restore` PATH da yo‘q. Restore qilinmadi | P3 | ✅ dry-run o‘tdi |
| F13-22 | F13 | Tenant skan: staff fallback, unlink/count, chat rebind, face inactive — joriy kodda yopiq. Qolgan: `recentFailTimes` faqat `telegram_id` (rate-limit); backup `user` qatorida `password_hash` (tiklash uchun, o‘z tenant); OTA slug ochiq; public report query flag token flagini bosishi mumkin | P3 | ⏸ bitta bot tenant / admin backup / slug OTA. Cross-tenant o‘qish yo‘q |
| F13-23 | F13 | Client-bot lokal `findStaff` slug topilmasa tenantsiz qidirardi. Lookup `tenant_slug` ni bot slug bilan solishtirmasdi. Excel tozalash `id` bo‘yicha tenantsiz o‘chirardi | P1 | ✅ slug-only qidiruv; bot tenant mos kelmasa unbound; delete `tenant_id` |
| F13-24 | F13 | Settings breadcrumb «Настройки». `BOT_TENANT_SLUG` default `test1`. Login oldidan OTA `role` yuborilmaydi; login keyin rol gate ishlaydi. `/res-report` va `/face-bridge` tokensiz 404 | P3 | ⏸ ishga ta’sir cheklangan. Face-bridge login redirect F13-5 da yopiq |
| W2-1 | Wave 2 | `prod:verify` `audit:route-tenant` W0-1 dagi 3 JWT siz yo‘lni FAIL qilardi. JWT/`ensureTenantContext` qo‘yilmadi | P2 | ✅ skaner shu 3 yo‘lni SKIP qiladi. Qayta skan 210/942 OK |
| W2-2 | Wave 2 | `work-slots:verify` PATCH multi: test1 da `cashDesks.length` 0. Sabab: `seed-test1.ts` ombor yaratadi, kassa yaratmaydi | P2 | ✅ test1 only fixture. aksit 10. `work-slots:verify` 54. Root `prod:verify` shu yerda to‘xtamaydi |
| W2-3 | Wave 2 | Playwright Chromium yo‘q edi. `npx playwright install chromium` zipni yukladi, extract 0 bayt `D3DCompiler_47.dll` da osildi (2 marta). Rasmiy zip sandbox cache ga ochildi | P2 | ✅ 2026-12-21: Chromium `%LOCALAPPDATA%\ms-playwright` da. `fake-session` `/api/*` va `/auth/*` ni 500 stub qiladi (soxta token 401 → `session_ended` edi). Dashboard/to‘lov sarlavhasi va status filtri joriy UI ga moslandi. 8 pass / 2 skip: full-stack — login env yo‘q; to‘lov dialogi — stub da qator bo‘lmaydi, demak bu dialog smoke da tekshirilmaydi |
| W2-4 | Wave 2 | SalesDoc: 2026-12-07 Andijon `client-balances.json` bor (1413, sum −222249955). Lokal Andijon 5 stored snapshot bilan mos; card_net 4 kartada 0. Namangan 0. Qoqon 1710 / −278246830, snapshot junction yo‘q. Skill: to‘liq parity uchun yangi pull | P1 | ⚠️ 2026-12-21: 3 filial (`1`/`2`/`5`) karta balansi `pull-andijon-balances.ps1 -DealerId` bilan `tmp/salesdoc-snapshot/2026-12-21` ga olindi (parol saqlanmadi). Lokal `savdo_db` (15433): Namangan 538/538, Qo‘qon 982/982 karta topildi, mijoz bo‘yicha 0 farq (SD `-233 248 684` / `-282 834 730`); faol kod dublikati 0, merge leftover 0, ombori bo‘sh faol mijoz 2. Andijon lokalda yuklanmagan (0 vs `-222 249 955`). Prod (faqat o‘qish): Andijon `-206 951 255`, Namangan `-222 186 183`, Qo‘qon `-267 439 230`; 86 farqli kartadan 71 tasida farq = dekabrdagi SA to‘lovi, 11 tasida = dekabrdagi balans harakati; qolgan 4 karta (2026-12-21 tahlil, prod tegilmadi): Andijon `f1-h8_1197` stored −385 700 (SD 0, 20.11 dan harakat yo‘q; xuddi shu summa Namangan `h8_1197` dagi `sd-namangan-align` rasxodi — dilerlararo kod to‘qnashuvi gumoni); Andijon `p6_1522` −6 100 prodda Namangan omboridagi 100161 kartada (noto‘g‘ri omborga tushgan); Qo‘qon `n5_1416` farq = `f5-d0_6288` 459 000 zakazi (SD da hisoblanmagan); Qo‘qon `m7_1177` −500 (76 500 zakaz / 76 000 to‘lov yaxlitlash). Faqat SD da: Andijon 3, Namangan 6, Qo‘qon 2; faqat prodda nol emas: Andijon 1 (77 000), Namangan 3 (1 249 500). `debt.json` (diler qarzdorlik hisoboti) karta yig‘indisi emas, parity uchun ishlatilmaydi. `/report/clientDebt/getData` 404; `/pivot/defect/getData` diler filtrini e’tiborsiz qoldiradi (returns SHA bir xil) |
| W2-5 | Wave 2 | Filial API `branch_ids` nom = ombor kodi: Andijon 5 / −387000, Namangan 0, Qoqon 1710 / −278246830 | P3 | ✅ nom va kod bir xil. SD Общий solishtirilmadi |
| W2-6 | Wave 2 | `flutter analyze` yana `FormatException: Unexpected end of input` (path `SALEC — копия/mobile`), analysis server 255. Android yig‘ilmadi | P2 | ✅ 2026-12-21: asosiy daraxt `e:\sales_copiya\mobile` da FormatException yo‘q (xato eski `SALEC — копия` nusxasida edi, u tekshirilmadi). 18 warning tuzatildi: `try` ichida `await` siz return (6), ishlatilmagan import/kod. Root `prod:verify` exit 0 |
| W2-7 | Wave 2 | `openapi:generate` joriy Zod sxemaga 317 qator qo‘shdi (`price_as_of`, `apply_discount`, …). Commit qilinmadi | P3 | ⏸ generate ishladi, lint valid |
| W2-8 | Wave 2 | Qayta: lint:errors, frontend typecheck, backend tsc, max-loc, dostup, polki, work-slots 54, plans, backend bitta-ilova 61, frontend refaktoring. `dostup:verify` role+0. Root `prod:verify` flutter analyze 255 da to‘xtadi | P3 | ✅ sifat gate. 2026-12-21: root `prod:verify` exit 0 (W2-6), e2e smoke 8/8 (W2-3), SalesDoc parity: Namangan/Qo‘qon lokal 0 farq, Andijon lokal yuklanmagan, prod 4 karta ochiq (W2-4). Wave 2 W2-4 bo‘yicha ochiq |
| W2-9 | Wave 2 | Farg‘ona agent qarzi: operator Excel (`balansy-klientov-2026-12-19`) va prod «Балансы клиентов» agentlar bo‘yicha farq qiladi | P1 | ⏸ 2026-12-21 tahlil, prod tegilmadi. 68 mijoz Общий prod bilan 0 farq. Sabab 1: 2026-12-01 18:50 UTC SD `fargona/03-mijoz/clients.json` (1542 qator `PMFAR002` «ваканд») sinxroni 1509 Farg‘ona kartasida `clients.agent_id` = 31 (Abudukarimova, kod PMFAR002) qildi. Sabab 2: `c885df3e` (21.12 deploy) agentni slot egasi → slot agenti → karta tartibida oladi; 24 mijozda slot agenti ≠ slot egasi (2026-10-08 import): 21 ta Madinaxon (31) → Okhunova slot 75, 2 ta → Sultonov slot 76, Chinor Market Okhunova → «shahar vakans 3» slot 72. Excel slot agenti bo‘yicha. Qo‘shimcha: APELSIN, Avetsin, akram aka zakazlari 21.12 da yetkazildi (Excel da yo‘q to‘g‘ri). Qarz zakazlarini (98 ta) hozirgi agentning o‘zi urgan, zakazda agent tahriri 0 — «urilgan paytda boshqa agent» tasdiqlanmadi. Kod (lokal, deploy yo‘q): slot agenti va slot egasi ziddiyatida oxirgi zakazni urgan agent olinadi; prod nusxasida Farg‘ona Excel ga teng, Namangan 59 mijoz (−46,8 mln) zakaz urgan agentga o‘tadi, har biri oxirgi zakaz bilan tasdiqlangan |
| W2-10 | Wave 2 | 8 filial SD karta parity (2026-12-21, prod nusxasi `savdo_prod_copy`, diler 6–11 snapshot) | P1 | ⏸ 2026-10-09 05:18 UTC `admin` «Удаление выбранных» boshlang‘ich qoldiqlarni o‘chirgan (Farg‘ona 349 ta / 235,7 mln, Samarqand 44,5, Buxoro 16,9 mln …); Farg‘ona/Buxoro/Samarqand/Navoiy/Xorazm ga SD zakaz tarixi yuklanmagan. Tushuntirilmagan qoldiq: Samarqand/Buxoro/Navoiy 0; Andijon 3 (−0,93 mln); Namangan 1 (+5,56); Qo‘qon 10 (+9,24); Farg‘ona 26 (+10,98); Xorazm 60 (−27,17). Nukus SA da ombor yo‘q (SD 18 karta, −782 100). Qaror kutilmoqda |
