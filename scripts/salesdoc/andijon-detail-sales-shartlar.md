# Andijon batafsil savdo — ma’lumot yig‘ish shartlari

Manba: Sales Doctor **«Детальный отчёт по продажам»** Excel  
Namuna: `Детальный отчёт по продажам (08-12-2026) (2).xlsx`  
Maqsad: lokal Andijon bazasiga zakaz, qator, bonus, tip/sena va (alohida fayldan) to‘lovlarni aralashtirmasdan yozish.

**To‘liq yo‘riqnoma** (snapshot + import + ledger sanalari + POMPI + repair):  
`scripts/salesdoc/YORIQNOMA.md`

Bu hujjat **Excel shartlari**. Import shu shartlarga qarab yoziladi.

---

## 0. Tayyorgarlik (bajarilgan bo‘lishi shart)

1. Lokal DB: `savdo_postgres18`, port `15433`, `savdo_db`. Prodga yozilmaydi.
2. Andijon ombori (`001`) bor.
3. Mijoz kartotekasi Exceldagi Andijon mijozlari bilan to‘ldirilgan (masalan `UpdateExport …xlsx`). Kartalar o‘chirilmaydi.
4. Zakaz va to‘lov jadvallari bo‘sh (yoki shu import oldidan tozalangan). Eski hujjat yangisi bilan aralashmasin.
5. Mahsulot katalogi bor; Sales Doctor `d0_*` mahsulot ID si lokal `products.sell_code` ga bog‘langan (yoki import paytida bog‘lanadi).
6. Uch faol tip/sena lokalda:
   - `1` / Naxt
   - `D0_3` / Terminal
   - `D0_2` / Qarzdorlik 2025 → to‘lov **Перечисление**, izoh **Qarzdorlik 2025**, zakaz **konsignatsiya**
7. Parol faylga yozilmaydi.

---

## 1. Manba fayllar

| Fayl | Nima beradi | Majburiy ID |
|---|---|---|
| Детальный отчёт по продажам | Zakaz qatorlari, vozvrat, bonus, tip/sena, agent, status, summa | `ИД заявки`, `ИД клиента`, `ИД Продукта` |
| To‘lov Excel `Data export (6).xlsx` | Kassa to‘lovlari / «Возврат с полки» pul qatorlari | `ИД оплаты`, `ИД Клиента` |
| Mijoz Excel (UpdateExport) | Kartoteka (allaqachon yuklangan) | `ИД клиента` |

Batafsil savdo Excelida birinchi qator — filter izohi (sana, diler Andijon, statuslar). Ikkinchi qator — ustun nomlari. Ma’lumot 3-qatordan.

To‘lov Excel (`Data export (6).xlsx`): 1-qator sarlavha, 2-qatordan ma’lumot. Ustunlar: `ИД оплаты`, `Дата оплаты`, `ИД Клиента`, `ИД Заказа`, `Тип`, `Способ оплаты`, `Нап. торг.`, `Сумма`, `Агент`, `Код агента`, `Экспедитор`, `Касса`, `Комментарий`.

---

## 2. Filter va qamrov

Faqat quyidagilar olinadi:

- Diler: **Andijon**
- `Тип заказа`: **Заказ** va **Возврат с полки**
- Status: Excelda kelgan statuslar saqlanadi (Доставлен, Возвраты, Отменён, Новый, …). Lokalga yozishda:
  - Доставлен → `delivered`
  - Отменён → `cancelled`
  - Новый / Отгружен → mos lokal status (kelishilgan mapping)
  - Возвраты / tip «Возврат с полки» → `order_type=return` (balans qoidasi alohida, §7)
- **Zakaz sanasi (ledger / `orders.created_at`):** `Дата доставки` → yo‘q bo‘lsa `Дата отгрузки` → so‘ng `Дата заявки` (`resolveDetailOrderAt`). SD mijoz balansidagi zakaz sanasi yetkazish kuniga teng (masalan `d0_9222`: ariza 10.11, yetkazish 12.11 → **12.11**).

Excel filterida boshqa diler bo‘lsa — qator tashlanadi.

---

## 3. Kalitlar (aralashmaslik)

### 3.1 Zakaz

- Sales Doctor `ИД заявки` = lokal `orders.number` (Andijon: `d0_*`, prefikssiz).
- Bir `ИД заявки` = bitta lokal zakaz.
- Qayta import: shu `number` bo‘lsa qator yangilanadi yoki o‘tkazib yuboriladi (qoida: **idempotent**, ikki marta qo‘shilmasin).

### 3.0 Dublikat taqiqlanadi

1. **Zakaz:** bir xil `orders.number` (`d0_*`) ikki marta yaratilmaydi. Qayta yuklashda mavjud bo‘lsa yangilanadi yoki skip.
2. **Zakaz qatori:** bir zakaz + bir mahsulot + bir xil bonus/pullik turi bo‘yicha keraksiz ikkinchi qator yozilmaydi (Exceldagi haqiqiy satrlar saqlanadi; bir xil mahsulotning pullik va bonus satrlari alohida — bu dublikat emas).
3. **To‘lov:** bir xil `client_payments.number` (`ИД оплаты`) ikki marta yaratilmaydi.
4. **Mijoz:** yangi karta yaratilmaydi; `client_code` bo‘yicha faqat mavjud kartaga bog‘lanadi (juft kartochka yo‘q).
5. **Ishchi o‘rin:** bir agentga bir vaqtda ikkita faol `slot_user_links` ochilmaydi; bitta faol o‘rin.
6. **Mijoz–agent:** `client_agent_assignments` da asosiy slot=1 bitta; parallel bo‘sh slotlar ochilmaydi.
7. Import oldidan: Andijon bo‘yicha takroriy `orders.number` / `client_payments.number` / faol slot juftligi bo‘lsa — to‘xtatiladi yoki hisobotda xato.

### 3.2 Mijoz

- Exceldagi `ИД клиента` ko‘pincha `f1-u3_1312` ko‘rinishida.
- Lokal kartada `client_code` odatda `u3_1312` (yoki `f1-` siz kod).
- Moslash: avval to‘liq kod, topilmasa `f1-` / `f\d+-` prefiksini olib tashlab qidirish.
- Kartada yo‘q mijoz → **qator tashlanadi**, yangi mijoz yaratilmaydi.

### 3.3 Mahsulot

- `ИД Продукта` (`d0_*`) → `products.sell_code`.
- Topilmasa: mahsulot yaratish faqat agar katalogda SKU/nom aniq mos kelsa; aks holda qator logga yoziladi va tashlanadi (sukut: tashlash).

### 3.4 To‘lov (`Data export (6).xlsx`) — savdo bilan moslik

Tahlil (shu fayl + batafsil savdo):

| Ko‘rsatkich | Qiymat |
|---|---|
| To‘lov qatorlari | 10797 |
| Оплата / Возврат с полки | 10154 / 643 |
| `ИД Заказа` to‘ldirilgan | 1011 — **hammasi** savdo `ИД заявки` da bor |
| `ИД Заказа` = `-` | qolganlari (zakazga bog‘lanmagan kassa) |
| Mijoz savdo bilan (bare kod) | 10797 / 10797 |
| Kartotekada yo‘q mijoz | ~99 qator — **tashlanadi** |
| Summa ≤ 0 | 1 — tashlanadi |

#### Moslash qoidalari

1. **Kalit:** `ИД оплаты` → `client_payments.number` (dublikat yo‘q, §3.0).
2. **Mijoz:** `ИД Клиента` → `clients.client_code` (§3.2, `f1-` strip). Kartada yo‘q → to‘lov yozilmaydi.
3. **Zakaz bog‘lash:**
   - `ИД Заказа` = `d0_*` va lokal/savdoda shu zakaz bor → `order_id` qo‘yiladi.
   - `ИД Заказа` = `-` yoki bo‘sh → `order_id` null (mijoz kartasidagi erkin to‘lov).
   - `ИД Заказа` berilgan lekin zakaz yo‘q → to‘lov yoziladi, `order_id` null, logga ogohlantirish (hozirgi faylda 0 ta).
4. **Tip:**
   - `Оплата` → `entry_kind=payment`, oddiy to‘lov.
   - `Возврат с полки` → `entry_kind=payment`, `note=Возврат с полки` (tur ekranda vozvrat).
5. **Способ оплаты** (saqlanadi, Перечисление ga majburan yoyilmaydi):
   - `Qarzdorlik 2025` → `payment_type=Qarzdorlik 2025` (katalogda Перечисление bilan bog‘langan tip/sena zakaz tomonda).
   - `Naxt` / `Naxt B` / `Terminal` / `Консигнация` → xuddi shu nom.
6. **Нап. торг.** (Подгузник, Женский, …): faqat izoh/audit; lokal `trade_direction` = **POMPI** (§9.2).
7. **Agent / ekspeditor:** `Код агента` → `ledger_agent_id`; ekspeditor ismi → topilsa creator/izoh (zakazdagi ekspeditor alohida).
8. **Sana:** `Дата оплаты` **kuni** + `Дата создания записи` **soati** → `paid_at` / `created_at` (`resolveDetailPaymentAt`). Faqat yaratilgan kun ishlatilmaydi.
9. **Kassa:** Andijon kassa (`Andijon Kassa` / Основная касса mosligi).
10. Savdo importidan **keyin** yoziladi (avval zakazlar, keyin to‘lovlar) — `order_id` topilsin.

#### Tekshiruv (to‘lov)

- Exceldagi `ИД оплаты` ∩ kartadagi mijoz ≈ yozilgan to‘lovlar.
- `ИД Заказа` to‘ldirilgan 1011 tadan lokal `order_id` to‘ldirilganlari shu to‘plam.
- «Возврат с полки» note soni ≈ Excel 643 (mijozsizlar ayirilgan holda).
- Dublikat `number` yo‘q.

---

## 4. Zakaz qatorlari

Har bir Excel qatori — bitta `order_items` (yoki bonus qatori, §5).

| Excel | Lokal |
|---|---|
| Количество > 0 | Pullik qator: `qty`, `total` = Сумма, `is_bonus` = false |
| Кол-во бонусов > 0 va Количество = 0 | Bonus qator: `qty` = Кол-во бонусов, `total` = 0, `is_bonus` = true |
| Количество > 0 va bonus > 0 bir qatorda | Bu faylda kuzatilmadi; agar chiqsa — pullik va bonusni ikki qator qilib yozish |

Zakaz `total_sum` = shu zakazdagi pullik qatorlar yig‘indisi (bonus summasiz).

---

## 5. Bonus

1. Bonus **natija** sifatida yoziladi (qaysi zakaz, qaysi mahsulot, nechta).
2. Bonus **qoida katalogi** shu Exceldan yaratilmaydi (qoida nomi/ID yo‘q).
3. «Наименование скидок»: `Без скидки` / `Ручная скидка` — izoh uchun saqlash mumkin; bonus qoidasi deb olinmaydi.
4. Kelajakda qoida kerak bo‘lsa — alohida Sales Doctor bonus API / `07-bonus/bonus.json`.

---

## 6. Tip/sena va narx

### 6.1 Mapping (Excel `Тип цены` → lokal)

| Excel tip/sena | Lokal `price_type` | Eslatma |
|---|---|---|
| NAXT | `1` (Naxt) | |
| Naxt_B | `1` (Naxt) yoki alohida Naxt_B — **sukut: Naxt** | Katalogda Naxt_B o‘chiq bo‘lsa Naxt |
| Terminal | `D0_3` (Terminal) | |
| Консигнация_4 / _E / _BE / Консигнация | `1` (Naxt) | SD da konsignatsiya yozuvi bor; SA Andijon importida **Naxt** |
| Eski qarz / Qarzdorlik* | `1` (Naxt) | Shu siyosat |
| ruchnoy | `1` (Naxt) | |

### 6.2 Tarixiy birlik narx

- Qatordagi narx: `Сумма / Количество` (pullik qatorlarda).
- Bu narx **shu zakaz qatoriga** yoziladi (`order_items.price` / `total`).
- Joriy prays katalogi (`product_prices`) **o‘zgartirilmaydi** bu import bilan, agar alohida buyruq bo‘lmasa.
- Eski tip nomlari (`Консигнация_4`, `Eski qarz`, …) audit/izohda saqlanishi mumkin; yangi katalogga majburan qo‘shilmaydi.

### 6.3 To‘lov usuli (`Способ оплаты`)

- Qarzdorlik 2025 → Перечисление + izoh «Qarzdorlik 2025»
- Naxt → Naxt
- Terminal → Terminal
- Консигнация → Перечисление / konsignatsiya yo‘li (bir xil §7)

---

## 7. Qarzdorlik / konsignatsiya (Andijon import siyosati)

Sales Doctor Excelda ko‘p qatorlar `Консигнация*` tip/senada. **Andijon detail import** ularni ham lokalda **Naxt** (`price_type=1`, `pm-naxt`, `is_consignment=false`) qilib yozadi — ekranda «Qarzdorlik 2025» chalkashmasin.

Mavjud bazani tuzatish: `npx tsx scripts/repair-andijon-force-naxt.ts --apply`  
(Prod: `--allow-prod` + `ANDIJON_PROD_APPLY=1`). To‘lov `payment_type` Qarzdorlik/Консигнация → `Naxt`; `trade_direction_id` null → POMPI.

Balans: SalesDoc `d0_*` return qoidalari saqlanadi — `importedSalesDocReturnIsBalanceNeutral`.

---

## 8. Vozvrat

1. `Тип заказа` = «Возврат с полки» → `order_type = return`, status mos mapping.
2. To‘lov Excelidagi «Возврат с полки» qatorlari → `client_payments` da `note = Возврат с полки`, `payment_type` = Exceldagi способ оплаты (Qarzdorlik 2025 / Naxt / Консигнация).
3. Bir xil summa + bog‘langan zakaz bo‘lsa — mirror qoidalari mavjud ledger filtrlari bilan mos keladi (ikki marta kredit yo‘q).

---

## 9. Agent, dastavchi (ekspeditor), yo‘nalish, ishchi o‘rin

### 9.1 Exceldan bog‘lash — mumkin

| Excel | Lokal |
|---|---|
| `Код агента` (`PMAND002`…) | `users.code` → `orders.agent_id` |
| `Агент` (ism) | faqat tekshiruv; kalit — kod |
| `Экспедитор` (ism) | `users.name` (Andijon ekspeditor) → `orders.expeditor_user_id` |

Excelda Andijon agent kodlari: PMAND002–PMAND009. Dastavchilar: G'ulomov Xayotbek, Sotvoldiyev Ismoiljon, Sotvoldiyev Foziljon, Kamolov Ismoiljon.

Eslatma: bir kod tarixda turli ismlarga yozilgan bo‘lishi mumkin. Import **joriy** `users.code` egasiga bog‘laydi.

### 9.2 Yo‘nalish — hozirgi POMPI

1. Exceldagi `Направление торговли` (Подгузник, Женский, …) **lokal yo‘nalishga ko‘chirilmaydi**.
2. Barcha agentlarning `trade_direction_id` = **POMPI** (id=1).
3. Faol agent ishchi o‘rinlari va Andijon slotlarining `direction_id` = **POMPI**.
4. Zakaz `trade_direction_id` ham POMPI (ishchi o‘rindan).

### 9.3 Ishchi o‘rin sharti

1. Har bir PMAND agentga **bitta** faol `slot_user_links` (ended_at null).
2. Slot: `slot_code` = agent kodi (`PMAND…`), `warehouse_id` = Andijon (2), `direction_id` = POMPI, `slot_type` = agent.
3. Mijoz kartasi: `client.agent_id` + `client_agent_assignments.slot=1` + `work_slot_id` shu o‘rin.
4. Zakaz: `agent_id`, `work_slot_id`, `trade_direction_id` shu o‘rindan; ekspeditor alohida ism bilan.
5. Topilmasa — log; yangi odamni ommaviy yaratish faqat aniq ruxsat bilan.

---

## 10. Nima yozilmaydi / taqiqlanadi

1. Prod DB.
2. Yangi mijoz kartasi — sukut: faqat mavjud `client_code`. **To‘liq (haqiqiy) rejim:** UpdateExportda yo‘q, lekin detail/to‘lov Excelda bor bare ID lar `complete-andijon-detail-import.ts` orqali yaratiladi (nom/agent Exceldan).
3. Bonus qoida katalogini Exceldan «o‘ylab» yaratish.
4. Boshqa filial (`f2-`, `f5-`) hujjatlari.
5. Parolni repo / skript / commit ga yozish.
6. Mijozsiz to‘lov / zakaz (mijoz topilmasa tashlash).
7. Joriy praysni tarixiy satr narxlari bilan ommaviy almashtirish (alohida ruxsatsiz).
8. Dublikat: bir xil zakaz raqami, to‘lov raqami, mijoz kodi yoki agentning ikkinchi faol ishchi o‘rini (§3.0).

---

## 11. Tekshiruv (import oxirida)

1. Exceldagi noyob `ИД заявки` soni ≈ lokal Andijon `orders` (tashlangan mijozsizlar farqi bilan hisobot).
2. Har bir zakaz uchun pullik qatorlar yig‘indisi = `total_sum`.
3. Bonus: Excel `Кол-во бонусов` yig‘indisi ≈ lokal `order_items` where `is_bonus`.
4. Qarzdorlik 2025 zakazlarida `is_consignment = true` va to‘lov usuli Перечисление.
5. To‘lov Excel: `ИД оплаты` mosligi; «Возврат с полки» note to‘g‘ri.
6. Mijozlar soni o‘zgarmagan (kartoteka).
7. Namuna: 3–5 ta `d0_*` zakazni Excel vs lokal qatorma-qator solishtirish (mahsulot, qty, bonus, summa).
8. Dublikat yo‘q: Andijon `orders.number` va `client_payments.number` unique; har PMAND da bitta faol slot.

---

## 12. Hisobot maydonlari (log)

Import oxirida chiqariladi:

- olingan / yozilgan / tashlangan zakazlar
- tashlash sabablari: mijoz yo‘q, mahsulot yo‘q, diler/filter
- bonus qatorlari soni
- konsignatsiya zakazlari soni
- to‘lov: yozilgan / mijoz yo‘q / summa 0

---

## 13. Ish tartibi (ketma-ketlik)

**To‘liq jadval:** `YORIQNOMA.md` §A (SD yig‘ish + lokal yozish).

### 13.1 SD dan yig‘ish (tartib)

1. UpdateExport — mijozlar (Andijon).
2. Prays / mahsulot + tip/sena.
3. Детальный отчёт по продажам — diler Andijon, Заказ + Возврат с полки, sana oralig‘i.
4. Data export (to‘lov) — `Дата оплаты` + `Дата создания записи` ustunlari bilan.
5. (Ixtiyoriy) JSON snapshot — audit uchun.

### 13.2 Lokalga yozish (tartib)

1. §0 tayyorligini tekshirish (DB, ombor, tip/sena).
2. Mijoz kartotekasi (UpdateExport) — kartalar o‘chirilmaydi.
3. Mahsulot/prays.
4. Agent slot + POMPI.
5. Dry-run: `complete-andijon-detail-import.ts … --dry`.
6. **Avval savdo, keyin to‘lov** (bir skript ichida ham shu tartib).
7. Alloc + order/payment sana repair (`YORIQNOMA.md` §6).
8. API restart + §11 + §3.4 + UI (mijoz kartasi, POMPI).

---

## 14. Hozirgi holat (2026-12-08)

- Mijozlar: Andijon kartotekasi yuklangan (2301).
- Mahsulot + 3 tip narx: Excel praysdan yozilgan.
- Qarzdorlik 2025 → Перечисление + konsignatsiya UI/qoida bog‘langan.
- To‘liq rejim bajarilgan (`npx tsx scripts/complete-andijon-detail-import.ts`):
  - zakaz: **9320 / 9320** (`d0_*` Excel ID)
  - to‘lov: **10796 / 10796** (`ИД оплаты`)
  - mijoz: UpdateExport + detaildan yetishgan bare ID (29); boshqa ombordagi kod ham bog‘lanadi
  - to‘lov sanalari: `paid_at` = `confirmed_at` = `created_at` = `received_at` (keyin §15 repair: paid day + creation clock)
  - `payment_allocations`: bog‘langan + FIFO; vozvrat abs qty/sum
- Skriptlar: `complete-andijon-detail-import.ts`, `import-andijon-detail-sales.ts`, `repair-andijon-detail-allocations.ts`, `repair-andijon-detail-order-dates.ts`, `repair-andijon-detail-payment-dates.ts`, `lib/andijon-detail-sales*.ts`

---

## 15. Ledger / mijoz kartasi (SD parity) — shartlar

Batafsil: `YORIQNOMA.md` §5–§9.

1. **Zakaz sanasi** = yetkazish (yoki otgruzka / ariza) — §2 va `repair-andijon-detail-order-dates.ts`.
2. **To‘lov sanasi** = to‘lov kuni + yaratish soati — §3.4.8 va `repair-andijon-detail-payment-dates.ts`.
3. **Doc ID** ekranda SalesDoc `ИД` (`d0_*`, `i4_*`); tip yorlig‘iga kod yopishtirilmaydi.
4. **Yo‘nalish kartasi:** POMPI fold + to‘liq order totals; soxta «Наличные = net» yo‘q; FE da net = Общий bo‘lsa ham POMPI **ko‘rinadi**.
5. Bir xil summali to‘lovlar — alohida `ИД оплаты` bo‘lsa dublikat emas.
6. Import/repair dan keyin API ni qayta ishga tushirish (bitta instance, `18080` / `savdo_db`).
7. Tekshiruv: NASIBA OPA YAYMA — Общий/POMPI ≈ -664900; `d0_9222` yetkazish sanasi; `i4_18568` 300k.
