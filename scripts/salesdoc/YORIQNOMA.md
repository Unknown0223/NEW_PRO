# Sales Doctor → lokal baza — to‘liq yo‘riqnoma

Kelajakda Andijon (va keyin Namangan/Qoqon) tarixini Sales Doctor dan olish, SalesArena (SA) ga yozish va **mijoz kartasi / balans** ni SD bilan solishtirish uchun. Parol hech qachon faylga, skillga yoki commitga yozilmaydi — faqat `$env:SALESDOC_PASSWORD`.

**Prod ga yozish faqat aniq «prod ga yoz» ruxsati bilan.** `DATABASE_URL` prodga qaratilmaydi. `deploy.ps1` tugallanmagan ishdan ishlatilmaydi.

---

## 0. Qaysi yo‘l?

| Vazifa | Yo‘l | Asosiy hujjat |
|---|---|---|
| JSON nusxa (sale-lines, kassa, tovar, mijoz) | `pull-andijon.ps1` + `tmp/salesdoc-snapshot/` | `docs/superpowers/specs/2026-12-07-salesdoc-snapshot-design.md` |
| Andijon **batafsil savdo + to‘lov Excel** → zakaz/to‘lov | `complete-andijon-detail-import.ts` | `scripts/salesdoc/andijon-detail-sales-shartlar.md` |
| Eski «marked» Excel tarix | `load-andijon-history.ps1` | `scripts/salesdoc/andijon-history.md` |
| SA mijoz kartasi SD bilan farq | ledger sanalari, yo‘nalish kartasi, doc ID | **shu yo‘riqnoma §6–§9** |
| Cutoff wipe + qayta yuklash (Andijon/Namangan) | §13–§14 + **§15 (tozalash shartlari / muammolar)** | skill: `salesdoc-snapshot` |
| Filial balans SD dan farq / dublikat / «API eski» | §15 | `client-balances` ombor filtri |

Amaliy Andijon to‘ldirish (2026-12): asosan **batafsil savdo Excel** + **Data export to‘lov**. JSON snapshot — solishtirish / boshqa filial / ombor audit uchun.

---

## A. Ma’lumot yig‘ish ketma-ketligi (majburiy tartib)

**Tartibni buzmang.** Keyingi bosqich oldingisiz yozilsa: mijozsiz qatorlar tashlanadi, `order_id` bog‘lanmaydi, sana/balans SD dan farq qiladi.

### A1. Sales Doctor dan **yig‘ish** (eksport tartibi)

Har safar **bitta diler** (Andijon = 1). Filtrda boshqa filial aralashmasin.

| № | Nima | SD dan qayerdan / qanday | Fayl (namuna) | Nima uchun shu navbat |
|---|---|---|---|---|
| 1 | Mijoz kartotekasi | Mijozlar / UpdateExport (Andijon) | `UpdateExport….xlsx` | Zakaz/to‘lov `ИД клиента` shu kartalarga yopishadi |
| 2 | Mahsulot + tip/sena prays | Prays / tovar eksport (Andijon tip: Naxt, Terminal, Qarzdorlik) | prays Excel | `ИД Продукта` → `sell_code`; konsignatsiya tiplari |
| 3 | Batafsil savdo | **Детальный отчёт по продажам** — diler Andijon; tip Заказ + Возврат с полки; kerakli sana oralig‘i | `Детальный отчёт по продажам (….xlsx)` | Zakaz, qator, bonus, agent, status, **yetkazish sanasi** |
| 4 | To‘lovlar | Kassa / to‘lovlar **Data export** — Andijon; `Дата оплаты` + `Дата создания записи` ustunlari bo‘lsin | `Data export (6).xlsx` | `ИД оплаты`, summa, способ; savdodan **keyin** yoziladi |
| 5 | (Ixtiyoriy) JSON nusxa | `pull-andijon.ps1` — sale-lines, returns, cash, clients | `tmp/salesdoc-snapshot/YYYY-MM-DD/andijon/` | Audit / solishtirish; Excel import o‘rniga emas |

**SD filter eslatmalari (3-bosqich):**

- Diler: faqat **Andijon**.
- Tip: **Заказ**, **Возврат с полки**.
- Sana oralig‘i: to‘lov Excel bilan bir xil davr (yoki to‘lov kengroq bo‘lmasin).
- Eksport qatorida filter izohi 1-qatorda qolishi mumkin — import buni kutadi.

**SD filter eslatmalari (4-bosqich):**

- Ustunlar majburiy: `ИД оплаты`, `Дата оплаты`, `Дата создания записи` (soat), `ИД Клиента`, `ИД Заказа`, `Тип`, `Способ оплаты`, `Сумма`, agent/ekspeditor.
- Bir xil summali qatorlar alohida `ИД` — «dublikat» deb o‘chirmang.

Bir nechta filial kerak bo‘lsa: **to‘liq A1 ni diler bo‘yicha alohida** takrorlang (Andijon → Namangan → Qoqon). Bitta Excelga uch diler aralashtirilmaydi.

### A2. Lokalga **yozish** ketma-ketligi

| № | Qadam | Buyruq / ish | Shart |
|---|---|---|---|
| 0 | Muhit | DB `savdo_db:15433`, API `18080`, prodga yozilmasin | §1 |
| 1 | Ombor + tip/sena | Andijon `001`; faol `1`, `D0_3`, `D0_2` | §0 shartlar |
| 2 | Mijozlar | UpdateExport → lokal kartalar | Kartalar o‘chirilmaydi; yangi sukut yo‘q |
| 3 | Mahsulot/prays | Prays → `products` / narx | Joriy praysni ommaviy buzmang (alohida ruxsat) |
| 4 | Agent / slot / POMPI | PMAND… bitta faol slot, `direction_id=POMPI` | Ikkinchi faol slot ochilmasin |
| 5 | Zakaz/to‘lov tozalash | Faqat **aniq ruxsat** — eski `d0_*` / to‘lov aralashmasin | Aks holda skip/dublikat |
| 6 | Dry-run | `complete-andijon-detail-import.ts … --dry` | Tashlash soni, kalit mosligi |
| 7 | **Avval savdo**, **keyin to‘lov** | `complete-andijon-detail-import.ts` (ichida shu tartib) | To‘lovdagi `ИД Заказа` → `order_id` |
| 8 | Allocation | `repair-andijon-detail-allocations.ts` | FIFO / bog‘lash |
| 9 | Sana repair | `repair-andijon-detail-order-dates.ts` → `repair-andijon-detail-payment-dates.ts` | Yetkazish; paid day+clock |
| 10 | API qayta | Bitta `npm run dev`, hard refresh | Eski watch «eski baza» bermasin |
| 11 | Tekshiruv | §7 checklist + 1–2 mijoz SD kartasi | POMPI kartasi, `d0_9222` sanasi, to‘lov ID |

```text
SD:  mijoz → prays → batafsil savdo → to‘lov  (+ ixtiyoriy JSON)
SA:  ombor/tip → mijoz → mahsulot → slot → dry → savdo → to‘lov → alloc → sanalar → API → UI
```

### A3. Nima uchun shu ketma-ketlik

| Agar oldinga o‘tsangiz | Natija |
|---|---|
| Mijozsiz savdo/to‘lov | Qatorlar tashlanadi yoki noto‘g‘ri karta |
| To‘lov savdodan oldin | `order_id` bo‘sh; balans/alloc chalkash |
| Prays/mah sulotsiz savdo | `ИД Продукта` tashlanadi |
| Sana repair siz eski import | Ledger kuni SD dan farq (10.11 vs 12.11) |
| API restart siz | UI eski javob / yo‘nalish kartasi yo‘qdek |

---

## 1. Muhit

| Nima | Qiymat |
|---|---|
| Sales Doctor | `https://aksitgroupcs.salesdoc.io` (login odatda `admin`) |
| Lokal Postgres | Docker `savdo_postgres18`, DB `savdo_db`, host port **15433** |
| API | `127.0.0.1:18080` (`backend/.env` → shu DB) |
| Frontend | `127.0.0.1:3000` |
| Tenant slug | `aksit` |
| Andijon ombor | kod `001` |
| Yo‘nalish (hozir) | **POMPI** (`trade_direction_id = 1`) — Excel `Нап. торг.` lokalga ko‘chirilmaydi |

```powershell
# Parol faqat joriy terminal
$env:SALESDOC_USER = "admin"
$env:SALESDOC_PASSWORD = "..."
```

Bir nechta eski `tsx watch src/index.ts` ochiq qolsa API «eski baza»dek javob berishi mumkin. Tozalab bitta `npm run dev` (backend) qoldiring; port **18080**, logda `savdo_db` / `15433`.

---

## 2. Filial kalitlari (aralashmaslik)

| Diler | Filial | Ombor | Zakaz / to‘lov / mijoz ID |
|---|---|---|---|
| 1 | Andijon | `001` | `d0_*` / bare `client_code` (prefikssiz) |
| 2 | Namangan | `f2-WH` | **`nm_`** + SD ID (`nm_d0_*`, `nm_i4_*`, `nm_e6_*`) — Andijon bilan chalkashmasin |
| 5 | Qoqon | `f5-WH` | **`qq_`** + SD ID (`qq_d0_*`, `qq_a0_*`) — eski `f5-` o‘rniga. SD ekranda `d0_5747`, SA lokalda `qq_d0_5747` — bu farq ataylab. Nol-summali zakaz import qilinmaydi. |

Yalang `d0_*` uch filialda takrorlanadi — shuning uchun Namangan lokalda **`nm_`**, Qoqon lokalda **`qq_` majburiy**. Mahsulot `sell_code` (`d0_30`…) prefikslanmaydi (umumiy katalog).

Mijoz: Excel `f2-e6_7651` → bare `e6_7651` → lokal `nm_e6_7651`. Qoqon: `a0_1228` → `qq_a0_1228` (Exceldagi `f5-…` olib tashlanadi). Kartada yo‘q → hujjat **tashlanadi** (sukut); to‘liq rejimda `ensure*` yaratadi.

To‘lov: `ИД оплаты` → `nm_` / `qq_` + ID (masalan `nm_b2_3422`, `qq_k1_100`).

**Namangan qayta yuklash (2026-12):**

1. `npx tsx scripts/wipe-local-keep-products.ts --apply --wh 001 --wh f2-WH` — Andijon savdo/mijoz o‘chadi; mahsulot/narx qoladi.
2. `npx tsx scripts/import-namangan-updateexport-clients.ts "…UpdateExport….xlsx"`
3. `npx tsx scripts/complete-namangan-detail-import.ts "…Детальный…(3).xlsx" "…Data export (7).xlsx"`
4. API restart (`18080`) + UI hard refresh.

**Qoqon yuklash (2026-12, lokal `qq_`):**

1. `npx tsx scripts/wipe-local-keep-products.ts --apply --wh f2-WH --wh f5-WH` — Namangan (+ eski Qoqon) ledger/mijoz tozalanadi; mahsulot/narx qoladi.
2. `npx tsx scripts/ensure-qoqon-detail-products.ts "…Детальный…Qoqon….xlsx"` — kategoriya/nom/narx (Naxt `1`).
3. `npx tsx scripts/import-qoqon-updateexport-clients.ts "…UpdateExport….xlsx"`
4. `npx tsx scripts/complete-qoqon-detail-import.ts "…Детальный….xlsx" "…Data export….xlsx"`
5. `npx tsx scripts/apply-qoqon-qarzdorlik-from-balances-excel.ts "…Балансы клиентов….xlsx" --apply` — Excel **Qarzdorlik 2025** + **Консигнация** summalarini Перечисление + `is_consignment` + izoh `Qarzdorlik 2025` (faqat Общий ≈ card_net).
6. API restart (`18080`) + UI hard refresh.

---

## 3. JSON nusxa (snapshot)

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/salesdoc/pull-andijon.ps1
# yoki DealerId / OutDir parametrlari — skript ichida
```

- Chiqish: `tmp/salesdoc-snapshot/YYYY-MM-DD/andijon/` (git ignore).
- Uch filial returns SHA **har xil** bo‘lishi shart. Bir xil → diler filtri buzilgan, papkani tashlang (`classify-salesdoc-snapshot.mjs`).
- Skill: `.agents/skills/salesdoc-snapshot/SKILL.md`.

**Ko‘chirmang / o‘chirmang:** `sd-*-align-*`, manfiy Приход, faqat prod dagi sonli to‘lovlar, 2026-12-02 yopilgan/ochilgan to‘lovlar, begona ombor `SD-d0_*`.

---

## 4. Batafsil savdo + to‘lov Excel (asosiy Andijon yuklash)

### 4.1 Manba fayllar

| Fayl | Vazifa |
|---|---|
| `Детальный отчёт по продажам (….xlsx)` | Zakaz, qator, bonus, tip/sena, agent, status |
| `Data export (6).xlsx` (to‘lov) | Kassa to‘lovlari, «Возврат с полки» pul |
| UpdateExport (mijoz) | Kartoteka — oldindan |

Filter: diler **Andijon**; tip **Заказ** / **Возврат с полки**. Batafsil shartlar: `andijon-detail-sales-shartlar.md`.

### 4.2 Buyruqlar (`backend/`)

```powershell
cd backend

# To‘liq import (zakaz + to‘lov + mijoz yetishmovchiligi — complete rejim)
npx tsx scripts/complete-andijon-detail-import.ts `
  "C:\Users\...\Downloads\Детальный отчёт по продажам (08-12-2026) (2).xlsx" `
  "C:\Users\...\Downloads\Data export (6).xlsx"

# Faqat dry-run
npx tsx scripts/complete-andijon-detail-import.ts ... --dry

# Alloc / FIFO qayta
npx tsx scripts/repair-andijon-detail-allocations.ts [sales.xlsx]
```

Kod: `scripts/lib/andijon-detail-sales*.ts`, `import-andijon-detail-sales.ts`, `complete-andijon-detail-import.ts`.

### 4.3 Tip/sena (qisqa)

| Excel | Lokal | Qo‘shimcha |
|---|---|---|
| NAXT / Naxt_B | `1` | Naxt |
| Terminal | `D0_3` | |
| Консигнация* / Eski qarz / Qarzdorlik | `D0_2` | `is_consignment`, Перечисление, izoh Qarzdorlik 2025 |

### 4.4 Agent / slot / yo‘nalish

- Agent: `Код агента` (`PMAND…`) → `users.code` → `orders.agent_id` + bitta faol `slot_user_links`.
- Ekspeditor: ism → Andijon ekspeditor user.
- Barcha zakaz/slot `trade_direction_id` = **POMPI**. Excel yo‘nalish nomi (Подгузник, …) faqat audit.

---

## 5. Balans qoidalari (card_net)

- Yetkazilgan `order_type=order` → **qarz** (to‘liq `total_sum`, allocation qoldig‘i emas).
- Musbat jonli to‘lov → **to‘lov**.
- Manfiy `card_net` = mijoz qarzdor.
- `order_type=return` va raqam `^(f[0-9]-)?d0_` → balansga **kirmaydi** (`importedSalesDocReturnIsBalanceNeutral`).
- Oddiy sonli vozvrat / `return_by_order` — kiradi.
- Prodda holat-4 ni `order_type=return` qilmang (filtrsiz kod kredit qiladi): `order` + `status=returned`.

**Yo‘nalish kartasi (POMPI):**

- Backend: to‘liq zakaz yig‘indisi + yo‘nalishsiz to‘lovlarni POMPI ga **fold**.
- Soxta «Наличные = net» qatori **yozilmaydi** (asosiyni takrorlaydi).
- Frontend: `direction_cards` da bog‘langan yo‘nalish bo‘lsa agent kartasi o‘rniga yo‘nalish; net = Общий bo‘lsa ham **POMPI yashirilmaydi**.
- Kod: `client-balance-ledger.directions*.ts`, `frontend/lib/client-balance-detail/map.ts`.

---

## 6. Ledger sanasi — SD mijoz jadvali bilan moslik (majburiy)

SD «Балансы клиентов» jadvalidagi sana/ketma-ketlik SA da shu qoidalarga bog‘liq.

### 6.1 Zakaz sanasi

**Prioritet:** `Дата доставки` → yo‘q bo‘lsa `Дата отгрузки` → so‘ng `Дата заявки`.

- Namuna: `d0_9222` — ariza 10.11, yetkazish **12.11** → ledgerda **12.11** (ariza emas).
- Funksiya: `resolveDetailOrderAt` (`andijon-detail-sales.pure.ts`).
- Lokal `orders.created_at` shu qiymat (Tashkent offset bilan).

Eski import faqat ariza sanasini yozgan bo‘lsa:

```powershell
cd backend
npx tsx scripts/repair-andijon-detail-order-dates.ts [sales.xlsx]
npx tsx scripts/repair-andijon-detail-order-dates.ts ... --dry
```

### 6.2 To‘lov sanasi

**`Дата оплаты` kuni + `Дата создания записи` soati** → `paid_at` / `created_at` / bog‘liq timestamplar.

- Yaratilgan kunni to‘lov kuni sifatida ishlatmang — SD jadvali buziladi.
- Funksiya: `resolveDetailPaymentAt`.
- Repair:

```powershell
cd backend
npx tsx scripts/repair-andijon-detail-payment-dates.ts [payments.xlsx]
```

### 6.3 Hujjat ID ekranda

- Ledger `order_number` / to‘lov `number` = SalesDoc `ИД` (`d0_*`, `i4_*`, …).
- UI tip yorlig‘ida kod qo‘shilmaydi (faqat «Заказ» / «Оплата»); raqam alohida ustun/linkda.

### 6.4 «Ikki marta 300k» kabi qatorlar

Ko‘pincha **ikkita haqiqiy** SD to‘lov (`i4_18568`, `n1_18646`, …). Bir xil summa ≠ dublikat. O‘chirishdan oldin `ИД оплаты` ni SD da tekshiring.

---

## 7. Importdan keyin tekshiruv (checklist)

1. Excel noyob `ИД заявки` ≈ lokal Andijon `orders.number` (tashlangan mijozsiz farq bilan).
2. Har zakaz pullik qator yig‘indisi = `total_sum`; bonus alohida `is_bonus`.
3. To‘lov: `ИД оплаты` soni; dublikat `number` yo‘q.
4. Konsignatsiya: `price_type=D0_2`, `is_consignment`, Перечисление.
5. PMAND: har agentda **bitta** faol slot, yo‘nalish POMPI.
6. **API restart** + UI hard refresh.
7. Namuna mijoz (masalan **NASIBA OPA YAYMA**, `client_id` lokalda):
   - `account_balance` / `ledger_net` ≈ SD Общий;
   - `direction_cards` da **POMPI** ko‘rinadi (net = Общий bo‘lsa ham);
   - belgilangan qatorlar: sana, tip, summa, doc ID (masalan `d0_9222`, `i4_18568`).
8. Testlar:

```powershell
cd backend
npx vitest run tests/andijon-detail-sales.pure.test.ts tests/client-balance-ledger.directions.pure.test.ts
npm run test --prefix ../frontend -- tests/client-balance-detail-map-direction.test.ts
```

---

## 8. Tipik xatolar va tuzatish

| Belgi | Sabab | Nima qilish |
|---|---|---|
| Zakaz sanasi SD dan 1–2 kun oldin | Ariza sanasi yozilgan | `repair-andijon-detail-order-dates.ts` |
| To‘lov kuni/soati SD dan farq | Faqat `Дата создания` | `repair-andijon-detail-payment-dates.ts` |
| Yo‘nalish kartasi bo‘sh, faqat Общий | Eski API / FE yashirish / fold yo‘q | API bitta instance + `direction_cards` + `mapBalanceCards` |
| «Oldindan to‘lov» 8M+ soxta | Remaining-after-allocation qarz | To‘liq order totals + null-dir fold POMPI |
| O‘zgarish UI da yo‘q | Bir nechta eski `tsx watch` | Port 18080 dagi jarayonlarni tozalab qayta `npm run dev` |
| Returns SHA bir xil | Snapshot diler filtri | Qayta pull, papkani tashlash |
| Kartada yo‘q mijoz | `client_code` mos emas | UpdateExport / bare kod; yangi karta sukut yo‘q |
| Filial Общий SD dan katta | `agent.branch` OR ombor — boshqa ombor kartalari | Filial filtri **faqat** `warehouse_id` (§15.4); deploy backend |
| Filial ≠ oblast summa | `region` Andijon omborda, yoki aksincha | `repair-namangan-oblast-wh-mismatch.ts` |
| Общий SD dan kichik; merge qilinganlarda qarz | Soft-merge ledger ko‘chirmagan | `repair-namangan-merged-ledger-reattach.ts --apply` |
| Cross-WH zakaz (001 hujjat, f2 mijoz) | Kod to‘qnashuvi / noto‘g‘ri client_id | `repair-namangan-cross-wh-orders.ts` |
| Inactive + zakaz bor, UI da yo‘q | `is_active=false`, `merged_into` NULL | `repair-branch-inactive-ledger-clients.ts`; `ensure*` qayta yoqadi |
| Mijoz soni «oshib ketdi» | Soft-merge dublikat + bo‘sh spravochnik | Faol unique kod solishtir; merge survivor ledgerini tekshir (§15.3) |
| Prod UI o‘zgarmagan | Redis / eski jarayon / hard refresh yo‘q | Redis FLUSH (auth), backend restart, Ctrl+F5 |

---

## 9. Namuna: NASIBA OPA YAYMA (2026-12-08)

SD vs SA tekshiruvdan keyin kutilgan holat (lokal yil siljishi bo‘lishi mumkin — **kun/oy va summa** muhim):

- Общий / POMPI net ≈ **-664 900**.
- `d0_9222` qarz **364 500**, sana **yetkazish kuni** (12.11…), ariza 10.11 emas.
- `i4_18568` to‘lov **300 000** — alohida hujjat; boshqa 300k qatorlar boshqa `ИД`.
- API: `GET /api/aksit/clients/{id}/balance-ledger` → `direction_cards[0].direction_name = POMPI`.

---

## 10. Skriptlar ro‘yxati

| Skript | Vazifa |
|---|---|
| `scripts/salesdoc/pull-andijon.ps1` | SD JSON nusxa |
| `scripts/salesdoc/load-andijon-history.ps1` | Eski marked Excel yo‘li |
| `backend/scripts/complete-andijon-detail-import.ts` | To‘liq Excel import |
| `backend/scripts/import-andijon-detail-sales.ts` | Savdo/to‘lov import |
| `backend/scripts/repair-andijon-detail-allocations.ts` | Allocation / FIFO |
| `backend/scripts/repair-andijon-detail-order-dates.ts` | Zakaz → yetkazish sanasi |
| `backend/scripts/repair-andijon-detail-payment-dates.ts` | To‘lov → paid day + clock |
| `backend/scripts/lib/andijon-detail-sales*.ts` | Parse / pure / apply |
| `backend/scripts/wipe-*-before-cutoff.ts` | Cutoff dan oldingi ledger wipe |
| `backend/scripts/complete-*-detail-import.ts` | Excel import (+ `--before-cutoff`) |
| `backend/scripts/repair-namangan-merged-ledger-reattach.ts` | Merge qilinganlardan ledger → survivor |
| `backend/scripts/repair-namangan-cross-wh-orders.ts` | Andijon WH zakazini f2 mijozdan ajratish |
| `backend/scripts/repair-namangan-oblast-wh-mismatch.ts` | Region Namangan, ombor 001 → f2-WH |
| `backend/scripts/repair-branch-inactive-ledger-clients.ts` | Inactive+ledger ni qayta yoqish (001/f2) |

Repair skriptlar: **sukut dry-run**, yozish `--apply`. Prod: `--allow-prod` + `NAMANGAN_PROD_APPLY=1` (yoki Andijon uchun `ANDIJON_PROD_APPLY=1`).

---

## 11. Qayta yuklash tartibi (qisqa)

To‘liq ketma-ketlik: **§A**. Qisqa eslatma:

1. SD dan yana §A1 tartibida yig‘ing (mijoz → prays → savdo → to‘lov).
2. Lokal DB `savdo_db:15433` (`backend/.env`).
3. §A2: mijoz/mahsulot/slot tayyor; kerak bo‘lsa tozalash — **aniq ruxsat**.
4. Dry → `complete-andijon-detail-import.ts` (savdo, keyin to‘lov).
5. Alloc + `repair-*-dates.ts`.
6. API qayta + §7 checklist.

---

## 13. Prod Andijon: 1-dekabrgacha tozalash + SD qo‘yish (jonli dekabr saqlanadi)

**Cutoff:** `2026-12-01` (kun **≥** cutoff — saqlanadi; **&lt;** — o‘chiriladi va Exceldan qayta yoziladi).

| Saqlanadi | O‘chiriladi / almashtiriladi |
|---|---|
| Andijon zakaz `created_at` ≥ 1-dek (ilova sonli, masalan `95946`) | `created_at` &lt; 1-dek |
| To‘lov `paid_at` ≥ 1-dek | `paid_at` &lt; 1-dek |
| Login / `password_hash` | — |

**Skriptlar:**

```bash
# lokal dry (backend/)
npx tsx scripts/wipe-andijon-before-cutoff.ts --cutoff 2026-12-01
npx tsx scripts/align-andijon-staff-slots-no-password.ts [sales.xlsx]

# prod: skriptlarni konteynerga nusxa qiling (image da TS src yo‘q), keyin:
#   ANDIJON_PROD_APPLY=1
npx tsx scripts/wipe-andijon-before-cutoff.ts --cutoff 2026-12-01 --apply --allow-prod
npx tsx scripts/complete-andijon-detail-import.ts sales.xlsx pay.xlsx --before-cutoff 2026-12-01 --allow-prod
npx tsx scripts/align-andijon-staff-slots-no-password.ts sales.xlsx --apply --allow-prod
# yordamchi: scripts/salesdoc/prod-andijon-cutoff-reload.sh (hostda docker cp bilan)
```

Hodim: faqat Exceldagi agent kodlari + roster (PMAND/ANDEX/ANDSV); SD-And orphan slot yopiladi; **parol/login yozilmaydi**.

Pure qoida: `backend/scripts/lib/andijon-live-cutoff.pure.ts`.

---

## 14a. Prod Qoqon: 1-dekabrgacha tozalash + yig‘ilgan Excel (jonli dekabr saqlanadi)

**Cutoff:** `2026-12-01`. Ombor `f5-WH`. Prodda **`qq_` prefiks yo‘q**. Lokalda `qq_` qolishi mumkin.

| Saqlanadi | O‘chiriladi / almashtiriladi |
|---|---|
| Qoqon zakaz `created_at` ≥ 1-dek | `created_at` &lt; 1-dek |
| To‘lov `paid_at` ≥ 1-dek | `paid_at` &lt; 1-dek |
| Login / `password_hash` | — |

```bash
# lokal dry
npx tsx scripts/wipe-qoqon-before-cutoff.ts --cutoff 2026-12-01
npx tsx scripts/align-qoqon-staff-slots-no-password.ts sales.xlsx

# prod (konteyner): QOQON_PROD_APPLY=1 + Excel yo‘llari
#   bash scripts/salesdoc/prod-qoqon-cutoff-reload.sh
# yoki qo‘lda:
npx tsx scripts/wipe-qoqon-before-cutoff.ts --cutoff 2026-12-01 --apply --allow-prod
npx tsx scripts/import-qoqon-updateexport-clients.ts clients.xlsx --allow-prod --no-doc-prefix
npx tsx scripts/complete-qoqon-detail-import.ts sales.xlsx pay.xlsx --before-cutoff 2026-12-01 --no-doc-prefix --allow-prod
npx tsx scripts/apply-qoqon-qarzdorlik-from-balances-excel.ts balances.xlsx --apply --allow-prod --no-doc-prefix
npx tsx scripts/import-qoqon-simple-debt-export.ts data-export-9.xlsx --apply --allow-prod --no-doc-prefix --client y2_2300
npx tsx scripts/align-qoqon-staff-slots-no-password.ts sales.xlsx --apply --allow-prod
```

Hodim: faqat roster PMQQ/QQEX + Excel agentlari; SD-Qoq/f5 orphan yopiladi; **parol/login yozilmaydi**.

---

## 14. Prod Namangan: 1-dekabrgacha tozalash + SD qo‘yish (jonli dekabr saqlanadi)

**Cutoff:** `2026-12-01`. Ombor `f2-WH`. Prodda **`nm_` prefiks yo‘q** (ombor Andijon `d0_*` dan ajratadi; mavjud mijoz kodlari bilan bog‘lanadi). Lokalda `nm_` qolishi mumkin.

| Saqlanadi | O‘chiriladi / almashtiriladi |
|---|---|
| Namangan zakaz `created_at` ≥ 1-dek | `created_at` &lt; 1-dek |
| To‘lov `paid_at` ≥ 1-dek | `paid_at` &lt; 1-dek |
| Login / `password_hash` | — |

```bash
# lokal dry
npx tsx scripts/wipe-namangan-before-cutoff.ts --cutoff 2026-12-01
npx tsx scripts/align-namangan-staff-slots-no-password.ts [sales.xlsx]

# prod (konteyner):
#   NAMANGAN_PROD_APPLY=1
npx tsx scripts/wipe-namangan-before-cutoff.ts --cutoff 2026-12-01 --apply --allow-prod
npx tsx scripts/complete-namangan-detail-import.ts sales.xlsx pay.xlsx --before-cutoff 2026-12-01 --no-doc-prefix --allow-prod
npx tsx scripts/align-namangan-staff-slots-no-password.ts sales.xlsx --apply --allow-prod
# yordamchi: scripts/salesdoc/prod-namangan-cutoff-reload.sh
```

Hodim: Exceldagi PMNAM + roster NAMEX/NAMSV; SD-Nam orphan yopiladi; **parol/login yozilmaydi**.

**Importdan keyin majburiy (§15):** merge leftover = 0; filial card_net = SD Общий; filial filtri ombor-only; oblast mismatch yo‘q yoki ongli.

---

## 15. Bazani tozalash shartlari, tekshiruv va uchragan muammolar (2026-12)

### 15.1 Wipe / cutoff — nima o‘chadi, nima qoladi

| Qoida | Andijon (`001`) | Namangan (`f2-WH`) |
|---|---|---|
| Cutoff kun | `2026-12-01` (Tashkent) | xuddi shu |
| O‘chadi | `created_at` / `paid_at` **&lt;** cutoff (shu ombor) | xuddi |
| Qoladi | ≥ cutoff jonli zakaz/to‘lov; login/parol | xuddi |
| Hujjat ID | bare `d0_*` | **Prod:** prefikssiz. **Lokal:** `nm_` |
| Prod gate | `--allow-prod` + `ANDIJON_PROD_APPLY=1` | `--allow-prod` + `NAMANGAN_PROD_APPLY=1` |
| Mahsulot | wipe qilmaydi (keep products) | xuddi |
| Soft-merge | wipe `merged_into` ni «toza» qilmaydi — keyin §15.3 | xuddi |

**Ketma-ketlik (buzilmasin):** dry wipe → apply wipe → detail import (`--before-cutoff`) → staff align (parolsiz) → **§15.2 audit** → kerak bo‘lsa repair → API restart + UI hard refresh.

### 15.2 Importdan keyin audit (SQL / probe)

Ombor `WH` (`2`=Andijon, `3`=Namangan):

1. **Faol unique kod** — `is_active AND merged_into IS NULL` bo‘yicha `client_code` dublikati **0**.
2. **Merge leftover** — `merged_into IS NOT NULL` da zakaz/to‘lov/balans **0** (aks holda reattach).
3. **card_net ≈ stored** — faol unmerged uchun `loadLedgerCardNet` yig‘indisi ≈ `sum(client_balances.balance)`.
4. **SD Общий** — ombor card_net (yoki faol stored) = SD filial Общий (masalan Namangan **−233 248 684**; oblastda +6 100 kabi farq bo‘lsa §15.5).
5. **Filial API** — `branch_ids=<FilialNomi>` va `branch_ids=<ombor_kodi>` **bir xil** total/balans.
6. **Inactive+ledger** — `is_active=false AND merged_into IS NULL` va zakaz/to‘lov bor → 0 qator (yoki ongli).

### 15.3 Dublikat / soft-merge (ledger yo‘qolmasin)

**Belgi:** bir `client_code` da eski faol (ko‘pincha bo‘sh) + yangi `merged_into` → eski; yangida zakaz/to‘lov.

**Sabab:** unique faqat *faol* kodga; soft-merge flag qo‘yilgan, lekin `mergeClientsIntoOne` chaqirilmagan (ledger ko‘chmagan).

**Yechim:**

1. `repair-namangan-merged-ledger-reattach.ts --apply` — orders/payments/returns/balans survivor ga.
2. Qayta `card_net` upsert.
3. Import `ensure*`: merge survivorini «bor» deb hisobla; inactive+ledger ni **qayta yoq**; yangi bo‘sh karta ochma.
4. Apply client map: **unmerged → active → kerakli ombor** (`buildDetailClientCodeMap`).

**E’tibor:** faol mijoz soni «oshishi» ko‘pincha bo‘sh spravochnik (SD katalog), na faol kod dublikati. Solishtirish: faol unique kod + nonzero bal / with_orders.

### 15.4 Filial filtri vs oblast (UI Общий)

| Filtr | Nima kesadi | SD bilan |
|---|---|---|
| Filial (ombor) | `clients.warehouse_id` | **Asosiy** solishtirish |
| Oblast | `region` / `city` ILIKE | Qo‘shimcha; boshqa ombordagi «NAMANGAN VILOYATI» aralashishi mumkin |

**Xato (tuzatilgan):** filialda `warehouse_id OR agent.branch` — Namangan agentli **Qoqon** kartalari card_net ga qo‘shilib Общий shishadi (~15M). Endi: ombor topilsa **faqat** `warehouse_id` (`clientBalancesBranchScope`).

Agar region Namangan lekin ombor `001`: `repair-namangan-oblast-wh-mismatch.ts` (zakazda `(tenant, warehouse, number)` unique — to‘qnashuvni skip).

### 15.5 Cross-warehouse zakaz

**Belgi:** mijoz `f2-WH`, zakaz `warehouse_id=001` (yoki aksincha) — card_net ombor yig‘indisidan farq.

**Yechim:** `repair-namangan-cross-wh-orders.ts` — Andijon kartasiga ko‘chirish (`f1-` prefiks, agar bare band bo‘lsa); keyin balans qayta.

### 15.6 «API eski qaytardi» deb o‘ylash

1. Avval DB audit (§15.2) — ma’lumot to‘g‘rimi?
2. Filial API ni `branch_ids=Namangan` **va** `branch_ids=f2-WH` bilan solishtir.
3. Redis FLUSH (parol bilan) + `salec-backend-1` restart + Ctrl+F5.
4. Lokalda bir nechta `tsx watch` / noto‘g‘ri `DATABASE_URL` bo‘lmasin.

### 15.7 Qisqa «qizil chiziqlar»

- Prod wipe/import — aniq ruxsat + env gate; sukut **dry**.
- Parol/login rewrite qilinmaydi.
- Yangi import ledgerini «dublikat» deb o‘chirmang — avval survivor ga ko‘chiring.
- SD Общий ni **filial/ombor** bilan solishtiring, oblast bilan emas (ongli farq bo‘lmasa).
- Qoqon inactive+ledger (§15.3 kabi) — alohida filial vazifasi; Andijon/Namangan auditiga aralashtirmang.

---

## 12. Tegishli hujjatlar

- Shartlar (batafsil Excel): `scripts/salesdoc/andijon-detail-sales-shartlar.md`
- Eski history Excel: `scripts/salesdoc/andijon-history.md`
- Snapshot dizayn: `docs/superpowers/specs/2026-12-07-salesdoc-snapshot-design.md`
- Snapshot plan: `docs/superpowers/plans/2026-12-07-salesdoc-snapshot.md`
- Agent skill: `.agents/skills/salesdoc-snapshot/SKILL.md`  
  Lokal pull oldidan: `.agents/skills/salesdoc-snapshot.local-before-pull/SKILL.md`
