# Xodimni boshqa rolga o‘tkazish — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Holat: savollar ochiq.** 1-vazifa yopilmaguncha kod yozilmaydi.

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

## Ochiq savollar (reja bilan birga saqlanadi)

Suhbatda javob berilmagan. Javob shu yerga yoziladi.

1. «Hamma tasdiqlasin» da navbat pastdan yuqoriga ketma-ketmi, yoki yuqoridagi
   odam pastdagi tasdiqlamasa ham tasdiqlay oladimi?
   - Javob: _ochiq_
2. Tasdiqlash zanjiri hamma filialda bir xilmi, yoki har filial o‘zi sozlaydimi?
   - Javob: _ochiq_
3. Sinov muddatidagi oylik to‘liq yangi stavkadami, yoki foiz bilanmi?
   - Javob: _ochiq_
4. Standart sinov muddati 30, 60 yoki 90 kunmi? Har rol uchun alohidami?
   - Javob: _ochiq_
5. Eslatmalar faqat tizim ichidami, yoki Telegramga ham yuborilsinmi?
   - Javob: _ochiq_
6. Pastga tushganda oylik o‘sha kundanmi, yoki keyingi oy boshidanmi?
   - Javob: _ochiq_
7. Ishga qabul va bo‘shatish ham shu so‘rov tartibiga o‘tkazilsinmi?
   - Javob: _ochiq_
8. Ierarxiya faqat agent → supervisor mi, yoki barcha rollarda bevosita rahbar
   majburiymi?
   - Javob: _ochiq_
9. HR o‘zi ham tasdiqlovchi bo‘la oladimi?
   - Javob: _ochiq_
10. Kassir o‘tkazilganda ish o‘rni o‘rniga nima yoziladi?
    - Javob: _ochiq_ (taklif: kassa bog‘lanishi)
11. Oy o‘rtasida o‘tganda oylik birinchi relizda bo‘linadimi?
    - Javob: _ochiq_ (taklif: keyingi bosqich)

---

### Task 1: Ochiq savollarni yopish

**Files:**
- Modify: `docs/superpowers/specs/2026-12-25-staff-role-transfer-design.md`
- Modify: `docs/superpowers/plans/2026-12-25-staff-role-transfer.md`

- [ ] **Step 1:** 1–11 savollarga javob yoziladi
- [ ] **Step 2:** Spec dagi «taklif» va «ochiq» qatorlari yangilanadi
- [ ] **Step 3:** Keyingi vazifalar aniq fayl va testlar bilan to‘ldiriladi
- [ ] **Step 4:** Foydalanuvchi rejani tasdiqlaydi

Kod yozilmaydi.

---

### Task 2: HR roli va ruxsatlar

**Files (savollar yopilgach aniqlanadi):**
- Modify: `backend/src/lib/tenant-user-roles.ts`
- Modify: `backend/src/modules/access/role-permission-presets.ts`
- Modify: `backend/src/modules/staff/position-catalog.roles.ts`
- Modify: `frontend/components/dashboard/nav-config.ts`
- Test: `backend/tests/staff-role-transfer-hr.pure.test.ts`

**Produces:** `hr` roli; ruxsatlar: so‘rov yaratish, ko‘rish, sozlama.

- [ ] HR roli va preset
- [ ] Menyuda HR sahifalari
- [ ] Test: HR siz foydalanuvchi so‘rov yarata olmaydi
- [ ] Commit

---

### Task 3: Ierarxiya

**Files:**
- Modify: `backend/prisma/models/group-01.prisma` (`User` rahbar maydoni — 8-savol)
- Create: migratsiya
- Test: `backend/tests/staff-hierarchy.pure.test.ts`

**Produces:** xodim → bevosita rahbar → … zanjirini qaytaruvchi funksiya.

- [ ] Rahbarsiz xodim zanjiri bo‘sh
- [ ] Agent uchun mavjud `supervisor_user_id` bilan moslik (8-savol)
- [ ] Test: zanjir tepaga chiqadi, o‘zini o‘zi rahbar qila olmaydi
- [ ] Commit

---

### Task 4: Sozlamalar

**Files:**
- Create: o‘tish jadvali va tasdiqlovchilar sozlamasi (API + sahifa)
- Test: ruxsat etilmagan o‘tish rad etiladi; HR ro‘yxatida faqat sozlanganlar

- [ ] O‘tish jadvali
- [ ] Tasdiqlovchilar ro‘yxati
- [ ] Admin roli jadvalda yo‘q
- [ ] Commit

---

### Task 5: So‘rov va «Nima o‘zgaradi»

**Files:**
- Create: so‘rov jadvali, HR forma, preview
- Test: sababsiz so‘rov yo‘q; ochiq so‘rov ustiga ikkinchisi yo‘q

- [ ] HR forma: xodim, yangi rol, joy, sana, sabab, tasdiq turi `all` | `any`
- [ ] Preview: dostup, joy, jamoa, ochiq zakaz/qarz
- [ ] Commit

---

### Task 6: Tasdiq, izoh, qaytarish

**Depends on:** 1-savol javobi

**Test:**
- izohsiz tasdiq 400
- `any` da birinchi tasdiq yopadi
- `all` da kelishilgan tartib
- yuqoridagi qaytarish oldingi tasdiqlarni bekor qiladi
- zanjirdan tashqari odam 403

- [ ] Tasdiq API
- [ ] Bildirishnoma
- [ ] Commit

---

### Task 7: Kuchga kirish

**Files:**
- Mavjud: `work-slots.assign.ts`, `access.reset.service.ts`, `app-access.service.ts`
- Test: bitta tranzaksiya; sessiya yopiladi; eski joy bo‘sh qoladi; eski zakaz o‘zgarmaydi

- [ ] Rol + dostup + joy + rahbar + sessiya + tarix
- [ ] Sana kelmaguncha rol o‘zgarmaydi
- [ ] Commit

---

### Task 8: Tarix, sinov, oylik, hisobot

**Depends on:** 3–7 va 11-savollar

Asl reja 2–5 bosqichlari. Savollar yopilgach alohida vazifalarga bo‘linadi.

- [ ] Xodim tarixi lentasi
- [ ] Ish o‘rni tarixi
- [ ] Sinov muddati va eslatma
- [ ] Oylik (bo‘linish — 11-savol)
- [ ] Kadrlar harakati hisoboti
- [ ] Commit

---

### Task 9: To‘liq test va sifat

- [ ] `npm run lint:errors --prefix frontend`
- [ ] `npm run typecheck --prefix frontend`
- [ ] `cd backend && npx tsc -p tsconfig.json --noEmit`
- [ ] `npm run audit:max-loc`
- [ ] Yangi backend va frontend testlari
- [ ] Commit

---

## Hozirgi holat

- Spec va reja yozildi.
- Kod yo‘q.
- Keyingi qadam: ochiq savollarga javob.
