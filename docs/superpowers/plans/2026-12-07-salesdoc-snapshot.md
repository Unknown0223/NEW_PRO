# Sales Doctor nusxasi — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Andijon, Namangan va Qoqon uchun Sales Doctor dan o‘qish nusxasini olish, SalesArena bilan mijozma-mijoz solishtirish va o‘tgan xatolar qaytmasligi.

**Architecture:** Nusxa faqat JSON, `tmp/salesdoc-snapshot/YYYY-MM-DD/`. Qoidalar allaqachon yozilgan pure funksiyalarda. Yangi importer yozilmaydi. Prod ga yozish shu rejadagi alohida qadam va alohida ruxsat.

**Tech Stack:** Mavjud `scripts/salesdoc/pull-andijon.ps1`, `backend/scripts/lib/salesdoc-*.ts`, Vitest. Lokal DB `savdo_postgres18` / `savdo_db` port 15433. Prod `salec-postgres-1` / `savdo_db`.

**Spec:** `docs/superpowers/specs/2026-12-07-salesdoc-snapshot-design.md`

**Skill:** `.agents/skills/salesdoc-snapshot/SKILL.md` — keyingi safar shu ish so‘ralganda shu skill ochiladi.

## Global Constraints

- Parol va SQL dump repoga yozilmaydi. Nusxa faqat `tmp/salesdoc-snapshot/`.
- Diler 1 → `001` / `d0_*`, diler 2 → `f2-WH` / lokal `nm_` (yoki `f2-`), diler 5 → `f5-WH` / lokal `qq_`.
- Holat 4 va manfiy qator yig‘indisi balansga kirmaydi: na qarz, na to‘lov.
- Manfiy Приход yuklanmaydi. `sd-*-align-*` va sonli ilova to‘lovlari ko‘chirilmaydi va o‘chirilmaydi.
- Boshqa filial omborlari (`SD-d0_*`, bo‘sh kod) o‘zgarmaydi.
- `deploy.ps1` tugallanmagan ishchi nusxadan ishlatilmaydi. `DATABASE_URL` prod ga qaratilmaydi.

## Review Focus

- Uch filialning returns fayli bir xil bayt bo‘lsa, diler filtri yiqilgan. Kutish: fayllar har xil, aks holda nusxa tashlanadi.
- Holat 4 hujjat `delivered` zakaz yoki balans krediti bo‘lib qolmasin. Kutish: karta summasi o‘zgarmaydi.
- Manfiy kassa qatori to‘lov bo‘lib tushmasin. Kutish: `sum <= 0` tashlanadi.
- Namangan mijoziga Qoqon yoki Andijon tumani yozilmasin. Kutish: `boundFilialTerritory` `null` qaytaradi, summa o‘zgarmaydi.
- Prod dagi sonli to‘lov lokalda yo‘qligi uchun o‘chirilmasin. Kutish: to‘lov soni va summasi, agar vazifa to‘lov bo‘lmasa, o‘sha-o‘sha qoladi.

---

### Task 1: Nusxani o‘qib olish

**Files:**
- Read: `scripts/salesdoc/pull-andijon.ps1`
- Create: `tmp/salesdoc-snapshot/YYYY-MM-DD/` (git ga kirmaydi)

**Interfaces:**
- Consumes: diler 1, 2, 5
- Produces: har filial papkasida `sale-lines`, `returns`, `cash`. Mijozlar `03-mijoz/clients.json` (pull guruh 3).

- [ ] **Step 1: Uch filialni alohida papkaga yuklash**

Har bir diler o‘z papkasiga. Parolni faylga yozmang.

- [ ] **Step 2: Returns fayllari bir xil emasligini tekshirish**

Uch papkadagi returns faylining xeshi har xil bo‘lishi kerak. Bir xil bo‘lsa diler filtri ishlamagan, papkani tashlang va qayta yuklang.

- [ ] **Step 3: Bo‘sh zakazlarni qarz deb olmaslik**

Yig‘indisi 0 bo‘lgan «yo‘qolgan» zakaz qarz emas. Hisobga kirmaydi.

### Task 2: Mavjud qoidalarni yurgizish

**Files:**
- Test: `backend/tests/imported-sale-return.pure.test.ts`
- Test: `backend/tests/salesdoc-filial-territory.pure.test.ts`
- Read: `backend/src/modules/clients/imported-sale-return.pure.ts`
- Read: `backend/scripts/lib/salesdoc-filial-territory.pure.ts`
- Read: `backend/scripts/lib/salesdoc-marked-order-agg.ts`

**Interfaces:**
- Consumes: Task 1 papkasi
- Produces: holat 4 hujjatlar balansdan tashqari; hudud `boundFilialTerritory` natijasi

- [ ] **Step 1: Testlarni ishga tushirish**

Run: `npx vitest run tests/imported-sale-return.pure.test.ts tests/salesdoc-filial-territory.pure.test.ts` (`backend` papkasida)

Expected: PASS. `d0_6688` va `f2-d0_*` / `f5-d0_*` balansga kirmaydi. `YANGIQORGON` Namanganda qoladi, Qoqonda tushadi.

- [ ] **Step 2: Yuklangan qatorlarni shu funksiyalardan o‘tkazish**

Yangi tasnif yozilmaydi. Manfiy yig‘indi va to‘liq vozvrat `forceReturn` bo‘ladi, lekin balans formulasi ularni to‘lov qilib qo‘shmaydi.

### Task 3: Lokal solishtirish

**Files:**
- Read: `backend/src/modules/client-balances/client-balances.ledger.ts`

**Interfaces:**
- Consumes: Task 2 tasnifi, lokal `savdo_db`
- Produces: mijoz kodi bo‘yicha farq ro‘yxati. Prod ga hali yozilmaydi.

- [ ] **Step 1: Kartani hisoblash**

Yetkazilgan `order_type=order` — qarz. Jonli musbat to‘lov va refund — to‘lov. `client_expense` — qarz. Sales Doctor `d0_` vozvrati — nol. Manfiy `card_net` qarz.

- [ ] **Step 2: Har bir mijozni filial ichida solishtirish**

Kalit: ombor + to‘liq zakaz raqami + mijoz kodi. Summa teng, mijoz boshqa bo‘lsa yozilmaydi.

- [ ] **Step 3: Farqni sinflarga ajratish**

Qoladigan farq odatda shu: prod da ataylab `cancelled` (sale-lines da yo‘q), `sd-*-align-*`, faqat prod dagi sonli to‘lov. Ularni «xato» deb yopish yoki o‘chirish mumkin emas.

### Task 4: Prod, faqat ruxsatdan keyin

**Files:**
- Modify: faqat Task 3 da aniq topilgan qatorlar, ombor `001` / `f2-WH` / `f5-WH`

**Interfaces:**
- Consumes: Task 3 ro‘yxati va foydalanuvchining aniq «prod ga yoz» degani
- Produces: o‘zgargan qatorlar soni, ombor yig‘indisi oldin/keyin

- [ ] **Step 1: Yozuvdan oldin yig‘indi**

Har ombor: zakaz soni, zakaz summasi, yetkazilgan `order` summasi. Alohida: `client_payments` soni va summasi, `sales_returns` soni va summasi.

- [ ] **Step 2: Faqat mos qatorni yangilash**

`WHERE` ombor, to‘liq raqam, mijoz kodi va summa bo‘yicha. Boshqa ombor, boshqa mijoz, boshqa summa tushmasin. Tranzaksiya. Soni kutilgan bo‘lmasa `ROLLBACK`.

Holat 4 ni joriy prod kodida kredit qilmaslik: `order_type` ni `return` qilmang. `status='returned'` qo‘ying, summani qo‘ymang.

- [ ] **Step 3: Yozuvdan keyin yana shu yig‘indi**

`SD-d0_*`, bo‘sh ombor, to‘lov va `sales_returns` yig‘indisi o‘zgarmagan bo‘lishi kerak. Uch omborning umumiy zakaz summasi ham o‘zgarmaydi, faqat yetkazilgan qarz yig‘indisi tushadi.

- [ ] **Step 4: Mijozni qayta solishtirish**

Kamida bitta ma’lum mijoz (Xushidbek Market `p0_2417`: zakaz 747 200, to‘lov 747 200, qoldiq 0) va Task 3 dagi farqlar. Qolgan farq Task 3 ning 3-qadamidagi sinflarda qoladi.
