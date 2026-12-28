# Dastavchik qarzdorligi: kartadan keyin ish joyi sharti — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dastavchik qarzdorlarida avval mijoz kartasidagi bog‘lanish qolsin, kartada yo‘q mijoz esa ish joyidagi «Условия привязки к заявке» uning o‘z maydonlariga mos kelsa va kartadagi saldo manfiy bo‘lsa qo‘shilsin.

**Architecture:** Moslik yangi pure funksiyada: blok ichida OR, bloklar orasida AND (`expeditorRulesMatch`). Kartada dastavchik yo‘q mijozni qoida bo‘yicha bitta dastavchik oladi — mos kelganlar ichida ko‘proq bloki to‘la qoida. Bloklar soni teng bo‘lsa, eng kichik `users.id`. Buyurtma avto-yozuvi o‘zgarmaydi. `listMobileExpeditorDebtors` avval aniq id larni oladi, keyin shu g‘olibning qoida id larini qo‘shadi. Saldo filtri `pickMobileDebtorsByBalance` va `client_balances.balance` o‘zgarmaydi.

**Tech Stack:** Fastify, Prisma, Vitest. Mobil ilova o‘zgarmaydi.

**Spec:** `docs/superpowers/specs/2026-12-07-expeditor-debt-rule-fallback-design.md`

## Oddiy tushuntirish

Dastavchik qarzdorlarni ikki qadamda topadi.

1. Avval mijoz kartasiga qaraydi. Kartada «bu dastavchikniki» deb yozilgan bo‘lsa, qarz shu odamda turadi. Boshqa odamning sharti bu yerga aralashmaydi.
2. Kartada hech kim yozilmagan bo‘lsa, ish joyidagi «Условия привязки к заявке» belgilariga qaraydi: narx turi, agent, ombor, yo‘nalish, hudud, hafta kuni. Bo‘sh qator hisobga olinmaydi. To‘ldirilgan qatorlarning hammasi mijozga mos kelishi kerak. Bir qatorda bir nechta belgi bo‘lsa, bittasi mos bo‘lsa yetadi.

Ikki dastavchikning belgilari to‘liq bir xil bo‘lmaydi. Ba’zi qatorlari bir xil bo‘lishi mumkin. Shunda bitta mijoz ikkalasiga ham o‘xshab qolishi mumkin. Ko‘proq qatorini to‘ldirgan dastavchik oladi. To‘ldirilgan qatorlar soni teng bo‘lsa, ro‘yxatda oldinroq turgani, ya’ni kichik `users.id`, oladi.

Qarzning o‘zi mijoz kartasidagi saldo. Manfiy bo‘lsa ro‘yxatda chiqadi.

## Qayerda ishlaydi

- Endpoint: `GET /api/:slug/mobile/expeditor/debtors`.
- Funksiya: `listMobileExpeditorDebtors` (`backend/src/modules/mobile/mobile.expeditor.workflow.deliver.ts`).
- Hozir mijoz ikki joydan olinadi: bekor qilinmagan buyurtmadagi `orders.expeditor_user_id`, yoki jamoa qatoridagi `client_agent_assignments.expeditor_user_id`. Keyin `client_balances.balance < -0.01`.
- Ish joyidagi qoida hozir faqat yangi buyurtmani yozishda ishlatiladi (`resolveAutoExpeditorUserId`). Qarzdorlikka hali ulanmagan. Shu reja shu ulanishni qo‘shadi.
- Mobil ekran o‘zgarmaydi. Yangi APK kerak emas. O‘zgarish server javobidagi mijozlar ro‘yxatida.

## 1-navbat: aniq bog‘lanish

Mijoz shu dastavchikning ro‘yxatida qoladi, agar:

- jamoa qatorlaridan birida `expeditor_user_id` shu odam bo‘lsa, yoki
- uning bekor qilinmagan, turi `order` bo‘lgan buyurtmasida `expeditor_user_id` shu odam bo‘lsa.

Bu mijoz qoidaga mos kelmasa ham qoladi. Qoida uni olib tashlamaydi.

Kartada bir nechta jamoa qatori bo‘lishi mumkin. Har birida o‘z dastavchigi bo‘lsa, o‘sha dastavchiklarning hammasi bu mijozni ko‘radi. Bu konflikt emas.

## 2-navbat: ish joyi sharti

2-navbat faqat kartada birorta `expeditor_user_id > 0` bo‘lmagan mijoz uchun. `clientHasNamedExpeditor` true bo‘lsa, qoida bu mijozni hech kimga qo‘shmaydi.

Qoida qayerdan olinadi:

- Avval faol ish joyidagi `expeditor_assignment_rules`.
- Ish joyida birorta blok to‘la bo‘lsa, foydalanuvchi nusxasi qaralmaydi (`pickExpeditorAssignmentRules`).
- Ish joyi bo‘sh bo‘lsa, foydalanuvchi kartasidagi nusxa olinadi.
- Kompaniyada dastavchik ish joyi yoniq va bu odamning faol joyi yo‘q bo‘lsa, u tanlovga kirmaydi (`expeditorEligibleForAutoAssign`).
- Oltita blokning hammasi bo‘sh bo‘lsa, bu dastavchik hech kimni qo‘shmaydi. Butun kompaniya qarzdorlari chiqib ketmaydi.

### Bloklar va mijoz maydoni

| Ish joyidagi blok | Saqlash | Mijozdan olinadi | Bir nechta belgi |
| --- | --- | --- | --- |
| Типы цен | `price_types` | `clients.price_type`, bitta | Ro‘yxatdan bittasi mijoz narxiga teng bo‘lsa o‘tadi. Registr farqi yo‘q |
| Агенты | `agent_ids` | `clients.agent_id` va jamoa qatoridagi `agent_id` | Mijozdagi agentlardan bittasi ro‘yxatda bo‘lsa o‘tadi |
| Склады | `warehouse_ids` | `clients.warehouse_id`, bitta | Ro‘yxatdan bittasi shu omborga teng bo‘lsa o‘tadi |
| Направление | `trade_directions` | tanlangan agentning `users.trade_direction` | Shu agentning yo‘nalishi ro‘yxatdagi bittasiga teng bo‘lsa o‘tadi |
| Территории | `territories` | `region`, `city`, `district`, `zone`, `neighborhood`, `address` bitta satrga yig‘iladi | Satrdan biror hudud nomi topilsa o‘tadi. «Andijon» «Andijon shahar» ichida ham topiladi |
| Дни недели | `weekdays`, 1=dushanba … 7=yakshanba | jamoa qatorlaridagi `visit_weekdays` | Mijoz kunlaridan bittasi ro‘yxatda bo‘lsa o‘tadi. Bugungi kun qaralmaydi |

Bo‘sh blok yo‘q hisoblanadi. To‘ldirilgan bloklarning hammasi o‘tishi shart. Bitta blok yiqilsa, mijoz bu dastavchikka tushmaydi.

Maydon bo‘sh, blok esa to‘la bo‘lsa, mijoz tushmaydi. Masalan, narx turlari belgilangan, mijozning `price_type` i bo‘sh.

Agent va yo‘nalish bir odamda tekshiriladi. Agentlar ro‘yxati to‘la bo‘lsa, faqat shu ro‘yxatdagi agentning yo‘nalishi qaraladi. Boshqa agentning yo‘nalishi bu blokni o‘tkazmaydi. Agentlar ro‘yxati bo‘sh, yo‘nalish to‘la bo‘lsa, mijozdagi istalgan agentning yo‘nalishi yetadi.

Hafta kunlari `expeditorRulesMatch` ga bitta kun sifatida beriladi. Kesishmadagi birinchi kun shu argument bo‘ladi. Hafta bloki bo‘sh bo‘lsa, argument `1` va bu o‘q natijaga tegmaydi.

### Misollar

To‘liq mijoz: narx `retail`, ombor `8`, hudud Andijon, agent `5` yo‘nalishi POMPI, tashrif kunlari dushanba va chorshanba.

- Qoida shu oltita qiymatni o‘z ichiga olsa, mos.
- Faqat hudud Andijon belgilangan, qolgani bo‘sh bo‘lsa, ham mos. Bo‘sh qatorlar so‘ralmaydi.
- Hudud Qo‘qon qilib qo‘yilsa, qolgani mos bo‘lsa ham, mos emas.
- Narx turlari `opt` va `retail`, hududlar Qo‘qon va Andijon, agentlar `9` va `5`, omborlar `1` va `8`, yo‘nalishlar JENSKIY va POMPI, kunlar seshanba va chorshanba bo‘lsa, mos. Hududni Namangan qilsangiz, mos emas.
- Agent `5` ning yo‘nalishi JENSKIY, agent `9` niki POMPI. Qoida agent `5` va yo‘nalish POMPI bo‘lsa, mos emas. Agentlar ro‘yxati bo‘sh, faqat POMPI belgilangan bo‘lsa, mos, chunki agent `9` POMPI.

## Ikki dastavchik

Qoidalar 100% bir xil bo‘lmasa ham, mijoz ikkalasiga alohida mos kelishi mumkin. Tenglik hujjatlar orasida emas, mijozda tekshiriladi.

Konflikt chiqmaydi, agar farq qilgan blok ikkalasida ham to‘la va mijozda shu maydon bitta bo‘lsa. Ikkalasida hudud Andijon, narx turlari esa chakana va opt. Mijozning narxi bitta, shuning uchun faqat bittasiga tushadi.

Konflikt qoladi:

- Biri faqat Andijon. Ikkinchisi Andijon va POMPI. POMPI agentli andijonlik mijoz ikkalasiga ham mos. G‘olib ikkinchisi, chunki ikkita bloki to‘la, birinchisida bitta.
- Ikkalasida ham Andijon bor, yonida boshqa hududlar turadi, boshqa bloklar soni teng. Andijonlik mijoz ikkalasiga mos. G‘olib kichik `id`.
- Mijozning tashrif kunlari yoki agentlari ikkala ro‘yxatga tegsa va bloklar soni teng bo‘lsa, yana kichik `id`.

G‘olibni `winningExpeditorIdForDebtRules` tanlaydi:

1. `eligible: false`, qoidasi bo‘sh, yoki mijozga mos kelmagan dastavchik tashlanadi.
2. Qolganlar to‘ldirilgan bloklar soni bo‘yicha kamayish tartibida turadi.
3. Son teng bo‘lsa, `expeditorUserId` o‘sish tartibida.
4. Birinchisi g‘olib. Hech kim qolmasa, mijoz qoida navbatidan chiqmaydi.

Blok soni oltita ro‘yxatdan uzunligi borlarining soni. Ro‘yxat ichidagi belgilar soni blok soniga qo‘shilmaydi. Andijon va Qo‘qon bitta hudud bloki.

| Holat | Kim ko‘radi |
| --- | --- |
| Qisqa va uzun qoida bir mijozga mos | Ko‘proq bloki to‘la dastavchik |
| Bloklar soni teng, ikkalasi ham mos | Kichik `users.id` |
| Biri qoidasi bo‘sh yoki faol ish joyi yo‘q | U tanlovga kirmaydi |
| Kartada bitta dastavchik yozilgan | Faqat kartadagi |
| Kartada ikkita jamoa qatorida ikkita dastavchik | Ikkalasi ham, 1-navbatdan |
| Kartada hech kim yo‘q, buyurtma biriga yozilgan, qoida boshqasini yutadi | Buyurtma egasi ham, qoida g‘olibi ham |

Yangi buyurtma avto-yozuvi o‘zgarmaydi. U hali ham mos kelgan birinchi kichik `id` ni oladi (`resolveAutoExpeditorUserId`). Qarzdorlikdagi «ko‘proq blok yutadi» tartibi shu yozuvdan farq qiladi. Eski buyurtma egasi ro‘yxatdan olib tashlanmaydi.

## Qarz va ruxsat

- Summa faqat `client_balances.balance`. `mergeLedgerWithUnpaidDelivered` ishlatilmaydi. Yetkazilmagan buyurtma qarzga qo‘shilmaydi.
- Ro‘yxatga `balance < -0.01` kiradi (`pickMobileDebtorsByBalance`). Nol va oldindan to‘lov chiqmaydi. Eng katta qarz yuqorida. Chegara 500, so‘rov chegarasi 1000 dan oshmaydi.
- `accept_payment_from_debtors === false` va `accept_payment_on_delivery === false` bo‘lsa, funksiya darhol `[]`. Qoida bu tekshiruvdan keyin.
- «Yetkazishda to‘lov» sukut bo‘yicha yoniq (`!== false`). «Qarzdordan to‘lov» alohida `true` bo‘lishi kerak. Ikkalasidan bittasi yoniq bo‘lsa, ro‘yxat ochiq.
- Mijoz `is_active: true` va `merged_into_client_id` bo‘sh.
- Faol emas yoki boshqa mijozga qo‘shilgan yozuv qoida navbatidan chiqmaydi.

## Nima o‘zgarmaydi

Tashriflar, yangi buyurtmani avtomatik yozish, mobil ekran, to‘lov ruxsati bayroqlari, agent va supervayzer qarzdorligi. APK yig‘ilmaydi. Deploy shu rejaning taskiga kirmaydi.

## Global Constraints

- Yangi fayl ≤ 400 satr (`npm run audit:max-loc`). `mobile.expeditor.workflow.deliver.ts` legacy allowlistda; unga faqat chaqiruv qo‘shiladi, qoida matni yangi modulda.
- Qarz summasi `client_balances.balance`. `mergeLedgerWithUnpaidDelivered` ishlatilmaydi.
- To‘ldirilgan qoida bloklari AND. Blok ichidagi bir nechta qiymat OR. Bo‘sh blok e’tiborsiz. Butun qoida bo‘sh bo‘lsa hech kim qo‘shilmaydi.
- Qoida navbati mijozni bitta dastavchikka beradi: mos, faol va qoidasi borlarning ichida eng ko‘p to‘ldirilgan blok. Teng bo‘lsa eng kichik `users.id`. Qoidalar 100% bir xil bo‘lmasa ham, mijoz ikkalasiga mos kelishi mumkin.
- Mijoz kartasida birorta `expeditor_user_id` bo‘lsa, qoida navbati uni hech kimga qo‘shmaydi. Kartadagi bir nechta dastavchikning hammasi aniq bog‘lanish orqali ko‘radi.
- Picker yorlig‘i bu ishda yo‘q. APK yig‘ilmaydi va deploy qilinmaydi.
- Backend tekshiruv: `cd backend && npx tsc -p tsconfig.json --noEmit` va shu plandagi vitest fayli.

## Review Focus

- Bo‘sh qoida butun tenant qarzdorlarini qo‘shib yubormasin — Task 1 `empty rules match nobody`.
- Kartada ekspeditori yozilgan mijoz qoidaga mos kelmasa ham qolsin — Task 2 `explicit link survives a failing rule`.
- Qoida bloki to‘la, mijoz maydoni bo‘sh bo‘lsa mijoz tushmasin — Task 1 `missing price type fails a filled price block`.
- Agentlar ro‘yxati to‘la bo‘lsa, yo‘nalish boshqa agentniki bilan o‘tmasin — Task 1 `direction is read from the agent that matched`.
- Ish joyida cheklov bor bo‘lsa, foydalanuvchi nusxasidagi kengroq qoida ishlatilmasin — Task 1 `slot rules override the user copy`.
- Bir blokdagi bir nechta qiymatdan bittasi mos bo‘lsa, blok o‘tadi — Task 1 `any selected value in a block is enough`.
- Ikkita qoida bir mijozga mos bo‘lsa, ko‘proq bloki to‘la qoida oladi; bloklar soni teng bo‘lsa kichik `id` — Task 1 `more filled blocks win a shared client`.
- Kartada dastavchik yozilgan mijoz qoida tanloviga kirmaydi — Task 1 `named card expeditor blocks the rule contest`.

## File map

| Fayl | Vazifa |
| --- | --- |
| Create `backend/src/modules/mobile/expeditor-debtor-rule-match.pure.ts` | Mijoz maydonlarini `expeditorRulesMatch` ga qo‘yish |
| Create `backend/tests/expeditor-debtor-rule-match.pure.test.ts` | Shu qarorlarning testi |
| Create `backend/src/modules/mobile/expeditor-debtor-rule-clients.ts` | Qoidani yuklash, nomzodlarni so‘rash, pure filtr |
| Modify `backend/src/modules/mobile/mobile.expeditor.workflow.deliver.ts` | `expeditorClientIds` ga qoida id larini qo‘shish |
| Test `backend/tests/expeditor-debtor-clients.pure.test.ts` | Aniq id lar qoida rad etsa ham qolishi |

---

### Task 1: Mijoz maydonlarini qoidaga solishtirish

**Files:**
- Create: `backend/src/modules/mobile/expeditor-debtor-rule-match.pure.ts`
- Test: `backend/tests/expeditor-debtor-rule-match.pure.test.ts`

**Interfaces:**
- Consumes: `expeditorRulesMatch`, `pickExpeditorAssignmentRules`, `ExpeditorAssignmentRules`. Hudud satri `clientTerritoryBlob` (`backend/src/modules/orders/expeditor-auto-assign.ts`). U hozir modul ichida yopiq: Task 1 uni `export` qiladi, nusxa yozilmaydi.
- Produces:
  - `export type ExpeditorDebtRuleClient = { priceType: string | null; warehouseId: number | null; territory: { region: string | null; city: string | null; district: string | null; zone: string | null; neighborhood: string | null; address: string | null }; agents: Array<{ id: number; tradeDirection: string | null }>; visitWeekdays: number[] }`
  - `export function clientMatchesExpeditorDebtRules(rules: ExpeditorAssignmentRules, client: ExpeditorDebtRuleClient): boolean`
  - `export function selectExpeditorRuleDebtClientIds(rules: ExpeditorAssignmentRules, clients: Array<ExpeditorDebtRuleClient & { id: number }>): number[]`
  - `export type ExpeditorDebtRuleContestant = { expeditorUserId: number; eligible: boolean; rules: ExpeditorAssignmentRules }`
  - `export function winningExpeditorIdForDebtRules(client: ExpeditorDebtRuleClient, contestants: ExpeditorDebtRuleContestant[]): number | null`
  - `export function clientHasNamedExpeditor(expeditorUserIds: Array<number | null | undefined>): boolean`

- [ ] **Step 1: Yiqiladigan testlarni yozing**

`backend/tests/expeditor-debtor-rule-match.pure.test.ts` ichida bitta to‘liq mijoz: `priceType: "retail"`, `warehouseId: 8`, hudud `region: "Andijon"`, agent `{ id: 5, tradeDirection: "POMPI" }`, `visitWeekdays: [1, 3]`. Qoida shu qiymatlarning hammasi bilan `true`.

Qo‘shimcha nomlar va kutishlar:

- `empty rules match nobody` — `{}` uchun `false`.
- `empty blocks are ignored` — faqat `territories: ["andijon"]` shu mijozda `true`.
- `missing price type fails a filled price block` — `priceType: null`, qoida `price_types: ["retail"]` bo‘lsa `false`.
- `direction is read from the agent that matched` — agentlar `[{ id: 5, tradeDirection: "JENSKIY" }, { id: 9, tradeDirection: "POMPI" }]`, qoida `agent_ids: [5]`, `trade_directions: ["POMPI"]` bo‘lsa `false`. `agent_ids` bo‘sh, faqat `trade_directions: ["POMPI"]` bo‘lsa `true`.
- `visit weekdays gate the list` — qoida `weekdays: [6]`, mijoz kunlari `[1, 3]` bo‘lsa `false`; `[1]` bo‘lsa `true`.
- `all filled blocks must pass` — hudud `territories: ["qoqon"]`, qolgan o‘qlar mos bo‘lsa `false`.
- `slot rules override the user copy` — mijoz hududi Andijon. `pickExpeditorAssignmentRules({ territories: ["qoqon"] }, { territories: ["andijon"] })` natijasida `selectExpeditorRuleDebtClientIds` bo‘sh. Slot `{}` bo‘lsa, foydalanuvchi nusxasi Andijonni qoldiradi va id qaytadi.
- `any selected value in a block is enough` — qoida `price_types: ["opt", "retail"]`, `territories: ["qoqon", "andijon"]`, `agent_ids: [9, 5]`, `warehouse_ids: [1, 8]`, `trade_directions: ["JENSKIY", "POMPI"]`, `weekdays: [2, 3]`. To‘liq mijoz `true`. Hududni «Namangan» qilsangiz `false`.
- `more filled blocks win a shared client` — mijoz Andijon, narx `retail`. `7` faqat `territories: ["andijon"]`, `20` esa `territories: ["andijon"]` va `price_types: ["retail"]`. Massivda `7` oldin tursa ham g‘olib `20`. Ikkala qoida ham faqat hudud bo‘lsa, g‘olib `7`. `7` ning qoidasi bo‘sh yoki `eligible: false` bo‘lsa g‘olib `20`. Narx turlari chakana va opt bo‘lib, qolgani bir xil bo‘lsa, chakana mijoz faqat chakana qoidaga mos: ikkinchi dastavchik tanlovga kirmaydi.
- `named card expeditor blocks the rule contest` — `clientHasNamedExpeditor([null, 4])` `true`, `clientHasNamedExpeditor([null, 0])` `false`, `clientHasNamedExpeditor([])` `false`.

- [ ] **Step 2: Test yiqilishini ko‘ring**

Run: `cd backend && npx vitest run tests/expeditor-debtor-rule-match.pure.test.ts`

Expected: FAIL, `clientMatchesExpeditorDebtRules` yo‘q.

- [ ] **Step 3: `clientMatchesExpeditorDebtRules` ni yozing**

`clientTerritoryBlob` ni `expeditor-auto-assign.ts` dan eksport qiling. `hasExpeditorAssignmentConstraints(rules)` false bo‘lsa `clientMatchesExpeditorDebtRules` darhol `false`. `selectExpeditorRuleDebtClientIds` mos id larni mijozlar ketma-ketligida, takrorsiz qaytaradi.

`rules.weekdays` to‘la bo‘lsa, `client.visitWeekdays` bilan kesishma bo‘lmasa `false`. Kesishma bo‘lsa, `expeditorRulesMatch` ga shu kesishmadagi bitta kun beriladi. Hafta bloki bo‘sh bo‘lsa, kun argumenti `1` (o‘q o‘chiq, natijaga tegmaydi).

Agentlar bo‘yicha alohida chaqiruv. `rules.agent_ids` to‘la bo‘lsa, faqat shu id dagi agentlar sinanadi. Bo‘sh bo‘lsa, hamma agent. Agentlar ro‘yxati bo‘sh bo‘lsa, bitta chaqiruv: `orderAgentId: null`, `agentTradeDirection: null`. Narx: `priceType` bo‘sh bo‘lmasa `[priceType]`, bo‘lsa `[]`. Ombor: `warehouseId`. Hudud: `clientTerritoryBlob(client.territory)`. Birorta chaqiruv `true` qaytarsa, natija `true`. Blok ichidagi ro‘yxatni o‘zingiz qayta yozmang: OR ni `expeditorRulesMatch` bajaradi.

`winningExpeditorIdForDebtRules` avval `eligible` false, qoidasi bo‘sh yoki `clientMatchesExpeditorDebtRules` false bo‘lganini tashlaydi. Qolganlarni to‘ldirilgan bloklar soni bo‘yicha kamayish, son teng bo‘lsa `expeditorUserId` o‘sish tartibida saralaydi. Birinchisini qaytaradi, hech kim qolmasa `null`. Blok soni oltita ro‘yxatdan uzunligi borlarining soni: narx, agent, ombor, yo‘nalish, hudud, hafta kuni. `clientHasNamedExpeditor` ichida `id > 0` bo‘lgan bitta qiymat bo‘lsa `true`.

- [ ] **Step 4: Test o‘tishini ko‘ring**

Run: `cd backend && npx vitest run tests/expeditor-debtor-rule-match.pure.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/src/modules/mobile/expeditor-debtor-rule-match.pure.ts backend/tests/expeditor-debtor-rule-match.pure.test.ts
git commit -m "test(mobile): match expeditor debt rules against the client card"
```

---

### Task 2: Qarzdor id lariga qoida navbatini qo‘shish

**Files:**
- Create: `backend/src/modules/mobile/expeditor-debtor-rule-clients.ts`
- Modify: `backend/src/modules/mobile/mobile.expeditor.workflow.deliver.ts` (`expeditorClientIds`)
- Test: `backend/tests/expeditor-debtor-clients.pure.test.ts`

**Interfaces:**
- Consumes: `selectExpeditorRuleDebtClientIds`, `winningExpeditorIdForDebtRules`, `clientHasNamedExpeditor`, `ExpeditorDebtRuleClient`, `ExpeditorDebtRuleContestant`, `mergeExpeditorClientIds`, `pickExpeditorAssignmentRules`, `expeditorEligibleForAutoAssign`, `hasExpeditorAssignmentConstraints`. Aniq id lar qoida tanlovidan o‘tkazilmaydi.
- Produces: `export async function loadExpeditorRuleDebtClientIds(tenantId: number, expeditorUserId: number): Promise<number[]>`. Qaytgan id lar faqat shu dastavchik g‘olib bo‘lgan va kartada dastavchigi yo‘q mijozlar. `expeditorClientIds` aniq id lar bilan shu ro‘yxatni birlashtiradi.

- [ ] **Step 1: Aniq bog‘lanish saqlanishi uchun test qo‘ying**

`backend/tests/expeditor-debtor-clients.pure.test.ts` ga bitta test: `mergeExpeditorClientIds([11], [22])` natijasida `11` va `22` bor, tartibda aniq id oldin. Qoida rad etgan mijoz bu funksiyaga umuman kirmaydi; shu test aniq id ning qoida ro‘yxatida yo‘qligida ham tushmasligini ushlaydi (`mergeExpeditorClientIds([11], [])` → `[11]`).

- [ ] **Step 2: Testni ishga tushiring**

Run: `cd backend && npx vitest run tests/expeditor-debtor-clients.pure.test.ts`

Expected: PASS (mavjud birlashtirish shu xatti-harakatni allaqachon beradi). Yangi test yiqilsa, birlashtirish tartibini buzmang, testni mavjud tartibga moslang.

- [ ] **Step 3: `loadExpeditorRuleDebtClientIds` ni yozing va `expeditorClientIds` ga ulang**

Yuklash: shu tenantning faol `role: "expeditor"` foydalanuvchilari, har birining faol slot qoidasi va foydalanuvchi nusxasi. Har biri uchun `pickExpeditorAssignmentRules` va `expeditorEligibleForAutoAssign`. Joriy dastavchik `eligible` emas yoki uning qoidasi bo‘sh bo‘lsa `[]`.

Nomzod so‘rovi joriy dastavchik qoidasining ust to‘plami. So‘rovdan kartada dastavchigi bor mijoz chiqariladi: `agent_assignments` ichida `expeditor_user_id > 0` bo‘lgan qator yo‘q. Yakuniy filtr: `clientHasNamedExpeditor` false va `winningExpeditorIdForDebtRules` joriy id ga teng. G‘olibni hisoblash uchun barcha dastavchiklarning contestant ro‘yxati kerak, faqat joriy qoida emas. Shartlar AND, faqat to‘la o‘qlar:

- narx: `price_type`, registr farqisiz;
- agent: `agent_id` yoki `agent_assignments.agent_id`;
- ombor: `warehouse_id`;
- yo‘nalish: shu agentning `trade_direction`, registr farqisiz;
- hudud: `region`, `city`, `district`, `zone`, `neighborhood`, `address` ustunlarida `contains`;
- hafta kuni SQL ga kirmaydi, pure filtrda qoladi.

Mijoz `tenant_id`, `is_active: true`, `merged_into_client_id: null`. Agent qatori `client.agent_id` ni ham o‘z ichiga olsin, jamoa qatoridagi agentlardan alohida. `visitWeekdays` barcha jamoa qatorlaridan yig‘ilsin. `selectExpeditorRuleDebtClientIds` bu yerda yakuniy emas: u faqat bitta qoida uchun. Ikki dastavchik konfliktida qaror `winningExpeditorIdForDebtRules`.

`expeditorClientIds` hozirgi zakaz va `expeditor_user_id` so‘rovlarini saqlaydi. Uchinchi manba shu funksiya. Ulanish: `mergeExpeditorClientIds(aniqIdlar, qoidaIdlar)`. To‘lov bayroqlari `listMobileExpeditorDebtors` boshidagi `return []` da qoladi. Balans hisobi o‘zgarmaydi.

- [ ] **Step 4: Tekshiruv**

Run: `cd backend && npx vitest run tests/expeditor-debtor-rule-match.pure.test.ts tests/expeditor-debtor-clients.pure.test.ts && npx tsc -p tsconfig.json --noEmit`

Expected: ikkala vitest PASS, `tsc` xatosiz. Keyin ildizdan `npm run audit:max-loc`. Expected: yangi fayl 400 dan oshmaydi.

- [ ] **Step 5: Commit**

```bash
git add backend/src/modules/mobile/expeditor-debtor-rule-clients.ts backend/src/modules/mobile/mobile.expeditor.workflow.deliver.ts backend/tests/expeditor-debtor-clients.pure.test.ts
git commit -m "fix(mobile): add clients who match the expeditor workplace rules to debts"
```
