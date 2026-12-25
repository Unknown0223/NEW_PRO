# Xodimni boshqa rolga o‘tkazish — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Holat: savollar yopildi (2026-12-25).** Reja tasdiqlangach 2-vazifadan kod boshlanadi.

**Goal:** HR so‘rovi va ierarxiya tasdig‘i bilan xodim rolini xavfsiz o‘zgartirish; eski ishlar tarixda qoladi.

**Architecture:** Alohida kadr o‘tkazish moduli. Plan tasdiqlovchilariga tegilmaydi.
Ierarxiya zanjiri, HR tanlagan `all`/`any` tasdiq turi, majburiy izoh, yuqoridan
qaytarish. Kuchga kirishda mavjud ish o‘rni, dostup reset va sessiya yopish.

**Tech Stack:** Fastify, Prisma, Postgres, Zod, Vitest; Next.js.

**Spec:** `docs/superpowers/specs/2026-12-25-staff-role-transfer-design.md`

## Global Constraints

- Har bir fayl ≤ 400 satr (`npm run audit:max-loc`).
- Raw SQL faqat `Prisma.sql`, har doim tenant bo‘yicha filtr.
- Yozuvchi API larda `writeApiRateLimitRouteOpts`.
- Tanlov yorliqlarida faqat nom (kod / login qo‘shilmaydi).
- Admin roli so‘rov orqali berilmaydi.
- Plan/zakaz tasdiqlovchilari (`/plans/approvers`) o‘zgartirilmaydi.
- Ochiq savol yopilmaguncha shu savolga bog‘liq kod yozilmaydi.

## Review Focus

- Rahbari yo‘q xodimga so‘rov yuborilsa, aniq xato chiqishi kerak.
- Izohsiz tasdiq yoki qaytarish o‘tmasligi kerak.
- Ro‘yxatdan tashqari odam tasdiqlay olmasligi kerak.
- `any` da birinchi tasdiqdan keyin ikkinchi tasdiq holatni buzmasligi kerak.
- Kuchga kirish yarim qolmasligi kerak: rol o‘zgarsa dostup ham yangilanishi shart.

---

## Kelishilgan qarorlar

- [x] Alohida kadr oqimi, 1-yo‘l
- [x] Yangi HR roli
- [x] HR so‘rov yozadi
- [x] So‘rov ierarxiya bo‘yicha tepadagi hammaga boradi
- [x] HR tasdiq turini belgilaydi: hamma yoki bittasi yetadi
- [x] Izoh majburiy
- [x] Yuqoridagi qaytarish oldingi tasdiqlarni bekor qiladi
- [x] Tasdiqlovchilar sozlamada; HR ro‘yxatida shular chiqadi
- [x] To‘liq tizim, bosqichma-bosqich, testlar bilan

## Savollarga javoblar (2026-12-25 yopildi)

1. «Hamma tasdiqlasin» da tartib qanday?
   - Javob: **ketma-ket, pastdan yuqoriga.** Bevosita rahbar birinchi; yuqoridagi
     odam pastdagi tasdiqlamaguncha tasdiqlay olmaydi.
2. Tasdiqlash zanjiri filiallarda qanday?
   - Javob: **hamma filialda bir xil qoida** (tenant darajasidagi sozlama).
3. Sinov muddatidagi oylik?
   - Javob: **to‘liq yangi stavka.** Foiz yo‘q.
4. Standart sinov muddati?
   - Javob: **har rol uchun alohida sozlamada** (kun). So‘rovda o‘zgartirish mumkin.
5. Eslatmalar?
   - Javob: **faqat tizim ichida** (`InAppNotification`). Telegram yo‘q.
6. Pastga tushganda oylik?
   - Javob: **keyingi oy boshidan.**
7. Ishga qabul va bo‘shatish?
   - Javob: **hozir yo‘q.** Avvalgidek admin qo‘shadi/bo‘shatadi; keyingi bosqich.
8. Bevosita rahbar?
   - Javob: **barcha xodimlar uchun majburiy** (direktor / eng yuqori rahbardan tashqari).
     Agentda mavjud `supervisor_user_id` bilan mos keladi.
9. HR tasdiqlovchi bo‘la oladimi?
   - Javob: **yo‘q.** HR faqat so‘rov yozadi va bekor qiladi.
10. Kassirga o‘tkazilganda?
    - Javob: **so‘rovda kassa tanlanadi**, kuchga kirganda avtomatik ulanadi;
      kassirdan chiqishda kassa bog‘lanishi uziladi.
11. Oy o‘rtasida oylik bo‘linishi?
    - Javob: **keyingi bosqich.** Birinchi relizda bo‘linmaydi.

---

### Task 1: Ochiq savollarni yopish

**Files:**
- Modify: `docs/superpowers/specs/2026-12-25-staff-role-transfer-design.md`
- Modify: `docs/superpowers/plans/2026-12-25-staff-role-transfer.md`

- [x] **Step 1:** 1–11 savollarga javob yoziladi
- [x] **Step 2:** Spec dagi «taklif» va «ochiq» qatorlari yangilanadi
- [x] **Step 3:** Keyingi vazifalar aniq fayl va testlar bilan to‘ldiriladi
- [x] **Step 4:** Foydalanuvchi rejani tasdiqlaydi (2026-12-25, Task 2 dan boshlash)

Kod yozilmaydi.

---

## Kod xaritasidan chiqqan cheklovlar

- `User.role` — oddiy `String`, Prisma enum yo‘q: `hr` uchun migratsiya shart emas,
  lekin ~8 ta ro‘yxatga qo‘lda qo‘shiladi.
- `cashier` ish o‘rni (`WorkSlot`) turi emas. `hr` esa **buxgalter kabi ofis roli**
  (`DISTRIBUTION_WEB_STAFF_ROLES`) qilindi: yaratish, ro‘yxat, sessiya, import va ish o‘rni
  shu ro‘yxat orqali ishlaydi; alohida tarmoq ~10 faylni o‘zgartirishni talab qilardi.
  Ish o‘rni prefiksi `H`.
- `assignUserToSlot` / `unassignUserFromSlot` o‘z `prisma.$transaction` ini ochadi —
  umumiy tranzaksiya uchun `*Tx(tx, …)` variantlari ajratiladi (xatti-harakat o‘zgarmaydi).
- `revokeAllRefreshTokensForUser` va `createNotification` global `prisma` ishlatadi:
  sessiya yopish tranzaksiya ichida `tx.refreshToken.updateMany` bilan; bildirishnoma
  commit dan keyin.
- Kassir kassaga `CashDeskUserLink` orqali ulanadi (`link_role: "cashier"`).
- Tenant sozlamasi: `Tenant.settings` JSON, yozish `withLockedTenantSettings`.
- Ierarxiya: `User.supervisor_user_id` faqat agent → supervisor jamoasi uchun ishlatiladi.
  Uni boshqa rollarga yoyish jamoa sinxronini buzadi, shuning uchun yangi
  `User.manager_user_id` qo‘shiladi; agent uchun `manager_user_id ?? supervisor_user_id`.

---

### Task 2: HR roli va ruxsatlar

**Files (bajarildi):**
- `backend/src/lib/tenant-user-roles.ts` — `hr` → `DISTRIBUTION_WEB_STAFF_ROLES`
- `backend/src/modules/access/rbac.roles.ts` — `ROLE_DEFAULT_RU_NAMES.hr` (export)
- `backend/src/modules/access/permission-staff-transfer-sections.ts` (yangi) +
  `permission-model.ts` — `staff.perevody.{view,create,update,approve}`,
  `staff.perevody_nastroyki.{view,update}` (yangi modul ochilmadi, «Пользователи» guruhi)
- `backend/src/modules/access/role-permission-presets.ts` — `hr` preset,
  `staffTransferApprover()` → director, sales_director, regional_manager,
  commercial_director, supervisor, manager
- `backend/src/modules/access/route-permission-guard.staff-transfer.ts` (yangi) + spread
- `backend/src/modules/staff/position-catalog.roles.ts`, `staff.route.schemas.parsers.ts`
- `backend/src/modules/work-slots/work-slots.constants.ts` — prefiks `H`
- Frontend ko‘zgular: `lib/distribution-roles.ts`, `lib/position-catalog-roles.ts`,
  `lib/work-slots-types.ts`, `components/work-slots/work-slots-utils.ts`,
  `components/access/access-user-detail/access-user-detail.types.ts`,
  `components/timesheet/timesheet-shared.ts`, `lib/payroll/payroll-api.ts`
- Test: `backend/tests/staff-role-transfer-hr.pure.test.ts`

- [x] `hr` preset: `staff.sotrudniki.view` + `staff.perevody.view|create|update` + sozlama
      ko‘rish; `approve` YO‘Q (9-savol)
- [x] Test: HR tasdiqlay olmaydi; rahbar rollar tasdiqlay oladi
- [x] Test: `hr` ofis roli, ish o‘rni prefiksi bor
- [x] Test: route guard `staff-transfers` yo‘llari
- [ ] Menyu: «Пользователи → Перевод сотрудника» — sahifa bilan birga Task 5 da
- [x] Commit

---

### Task 3: Ierarxiya (bevosita rahbar)

**Files:**
- Modify: `backend/prisma/models/group-01.prisma` — `User.manager_user_id Int?` +
  `"UserManager"` relation, indeks `(tenant_id, manager_user_id)`
- Create: `backend/prisma/migrations/2026122510xxxx_user_manager/migration.sql`
- Create: `backend/src/modules/staff-transfer/staff-hierarchy.pure.ts` —
  `directManagerId(u)`, `buildManagerChain(userId, byId, maxDepth=10)`
- Create: `backend/src/modules/staff-transfer/staff-hierarchy.service.ts` — tenant bo‘yicha
  zanjirni yuklash; rahbarni o‘rnatish (o‘zini/aylanani rad etadi)
- Modify: xodim tahrirlash formasi — «Bevosita rahbar» tanlovi (faqat nom)
- Test: `backend/tests/staff-hierarchy.pure.test.ts`

- [ ] Test: zanjir pastdan yuqoriga (bevosita rahbar birinchi)
- [ ] Test: agentda `manager_user_id` bo‘lmasa `supervisor_user_id` ishlatiladi
- [ ] Test: rahbarsiz xodim → bo‘sh zanjir
- [ ] Test: o‘zini rahbar qilish va aylana (A→B→A) rad etiladi; chuqurlik chegarasi
- [ ] Commit

---

### Task 4: Sozlamalar (tenant darajasida, 2-savol)

**Files:**
- Create: `backend/src/modules/staff-transfer/staff-transfer-settings.pure.ts` —
  `readStaffTransferSettings(settings)`, `patchStaffTransferSettings(...)`.
  Shakl: `{ allowed_transitions: {from,to}[], approver_roles: string[],
  approver_user_ids: number[], probation_days_by_role: Record<role, number> }`
- Create: `backend/src/modules/staff-transfer/staff-transfer-settings.route.ts`
  (GET/PUT, `withLockedTenantSettings`, `writeApiRateLimitRouteOpts`)
- Create: `frontend/app/(dashboard)/settings/staff-transfers/page.tsx` +
  `frontend/components/settings/staff-transfer-settings.tsx`
- Test: `backend/tests/staff-transfer-settings.pure.test.ts`

- [ ] Test: `admin` hech qachon `to` bo‘la olmaydi (patch rad etadi)
- [ ] Test: `hr` tasdiqlovchi rollarga qo‘shilmaydi (9-savol)
- [ ] Test: sinov kunlari 0–365, rol bo‘yicha (4-savol)
- [ ] Test: ruxsatsiz o‘tish `isTransitionAllowed` → false
- [ ] Commit

---

### Task 5: So‘rov va «Nima o‘zgaradi»

**Files:**
- Modify: `backend/prisma/models/` — yangi fayl `group-staff-transfer.prisma`:
  `StaffTransferRequest` (tenant, user, from_role, to_role, to_slot_id?, to_cash_desk_id?,
  to_manager_user_id?, effective_date, approval_mode `all|any`, reason, status
  `draft|pending|approved|returned|cancelled|applied`, probation_days, created_by) va
  `StaffTransferApproval` (request, step, approver_user_id, decision, comment, decided_at,
  voided_at)
- Create: migratsiya `..._staff_transfer_requests`
- Create: `backend/src/modules/staff-transfer/staff-transfer.schema.ts` (zod)
- Create: `backend/src/modules/staff-transfer/staff-transfer.create.ts`,
  `staff-transfer.preview.ts`, `staff-transfer.route.ts`; `route-registry.ts` ga qo‘shish
- Create: `frontend/components/staff-transfer/*` (ro‘yxat, HR forma, preview)
- Test: `backend/tests/staff-transfer-create.pure.test.ts`,
  `backend/tests/staff-transfer.integration.test.ts`

- [ ] Forma: xodim, yangi rol, joy (yoki kassirda kassa — 10-savol), sana, sabab,
      `all|any`, sinov kunlari (standart rol sozlamasidan)
- [ ] Zanjir yuborishda snapshot qilinadi: ierarxiya ∩ sozlamadagi tasdiqlovchilar
- [ ] Test: sababsiz → 400; rahbarsiz xodim → 400 `NoManager`; ruxsatsiz o‘tish → 400
- [ ] Test: shu xodimda ochiq so‘rov bor → 409
- [ ] Test: `admin` ga so‘rov → 400
- [ ] Preview: yangi dostup kalitlari farqi, eski/yangi joy, jamoa, ochiq zakaz/qarz soni
- [ ] Commit

---

### Task 6: Tasdiq, izoh, qaytarish

**Files:**
- Create: `backend/src/modules/staff-transfer/staff-transfer-approval.pure.ts` —
  `canDecide(request, approvals, actorId)`, `applyDecision(...)` (sof holat mashinasi)
- Create: `backend/src/modules/staff-transfer/staff-transfer-approval.service.ts`,
  route `POST /staff-transfers/:id/approve|return`
- Bildirishnoma: `createNotification` commit dan keyin (5-savol: faqat tizim ichida)
- Test: `backend/tests/staff-transfer-approval.pure.test.ts`

- [ ] Test: izohsiz tasdiq/qaytarish → 400
- [ ] Test: zanjirdan tashqari odam → 403; HR → 403 (9-savol)
- [ ] Test: `all` — ketma-ket: 2-bosqich 1-bosqichdan oldin tasdiqlay olmaydi (1-savol)
- [ ] Test: `any` — birinchi tasdiq so‘rovni `approved` qiladi; keyingi tasdiq holatni
      o‘zgartirmaydi
- [ ] Test: yuqoridagi qaytarish pastdagi tasdiqlarni `voided_at` bilan bekor qiladi,
      status `returned`
- [ ] Commit

---

### Task 7: Kuchga kirish

**Files:**
- Modify: `backend/src/modules/work-slots/work-slots.assign.ts` — `assignUserToSlotTx`,
  `unassignUserFromSlotTx` ajratiladi; eski funksiyalar ularni o‘raydi (xatti-harakat bir xil)
- Create: `backend/src/modules/staff-transfer/staff-transfer.apply.ts` — bitta
  `withTransaction`: rol, `applyAccessResetToRoleDefaultTx`, eski joydan chiqarish,
  yangi joyga biriktirish yoki kassa (`CashDeskUserLink`) ulash/uzish, rahbar,
  `tx.refreshToken.updateMany` (sessiya), tarix yozuvi
- Modify: `backend/src/worker/` — kunlik job: `approved` va `effective_date <= bugun`
  bo‘lganlarni qo‘llash
- Test: `backend/tests/staff-transfer-apply.integration.test.ts`,
  `backend/tests/work-slots-assign-tx.pure.test.ts`

- [ ] Test: hammasi bitta tranzaksiyada; xato bo‘lsa rol ham eski qoladi
- [ ] Test: sessiya yopiladi (refresh tokenlar `revoked_at`)
- [ ] Test: eski joy yopilmaydi, `SlotUserLink.ended_at` to‘ldiriladi
- [ ] Test: kassirga o‘tishda kassa ulanadi; kassirdan chiqishda uziladi (10-savol)
- [ ] Test: sana kelmaguncha rol o‘zgarmaydi
- [ ] Test: eski zakazlar `agent_id` / `expeditor_user_id` o‘zgarmaydi
- [ ] Commit

---

### Task 8: Tarix, sinov, oylik, hisobot

**Files:**
- Create: `StaffRoleHistory` (Task 5 prisma faylida): user, from_role, to_role,
  effective_at, request_id
- Create: `backend/src/modules/staff-transfer/staff-transfer-payroll.pure.ts` —
  `payrollEffectiveMonth(effectiveDate, isDemotion)` (6-savol: pastga → keyingi oy)
- Oylik: `PayrollSchemeOverride` / `PayrollEmployeeConfig` orqali yangi stavka;
  sinovda to‘liq yangi stavka (3-savol); `markPayrollDirty`
- Sinov: `probation_ends_at`; tugashidan 7 kun oldin va tugaganda tizim ichida eslatma
  (5-savol), worker job
- Frontend: xodim kartasida «Rol tarixi» lentasi; «Kadrlar harakati» hisoboti
- Oy o‘rtasida bo‘linish — **qilinmaydi** (11-savol, keyingi bosqich)
- Test: `backend/tests/staff-transfer-payroll.pure.test.ts`,
  `backend/tests/staff-probation.pure.test.ts`

- [ ] Test: yuqoriga o‘tish — oylik shu oydan; pastga — keyingi oy 1-sanasidan
- [ ] Test: sinov tugash sanasi rol sozlamasidagi kun bo‘yicha
- [ ] Test: eslatma bir marta yuboriladi (takror emas)
- [ ] Commit

---

### Task 9: To‘liq test va sifat

- [ ] `npm run lint:errors --prefix frontend`
- [ ] `npm run typecheck --prefix frontend`
- [ ] `cd backend && npx tsc -p tsconfig.json --noEmit`
- [ ] `npm run audit:max-loc`
- [ ] `npm run test:ci --prefix backend`
- [ ] Code review
- [ ] Commit

---

## Keyingi bosqichga qoldirilgan

- Ishga qabul va bo‘shatish shu so‘rov orqali (7-savol).
- Oy o‘rtasida oylikni ikki qatorga bo‘lish (11-savol).
- Telegram eslatmalar (5-savol).

## Hozirgi holat

- Savollar yopildi, reja aniq fayl va testlar bilan to‘ldirildi.
- Kod yo‘q.
- Keyingi qadam: foydalanuvchi rejani tasdiqlaydi → Task 2.
