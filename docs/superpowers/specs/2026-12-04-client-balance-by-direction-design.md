# Design: mijoz balansi va to‘lov/полка — направление bo‘yicha

**Status:** approved (reja yozildi; implement kutilyapti)  
**Date:** 2026-12-04  
**Plan:** `docs/superpowers/plans/2026-12-04-client-balance-by-direction.md`

## Intent / nima uchun

Ish o‘rnida agent almashtirilganda tepadagi kartochkalar «ikki odam» bo‘lib ko‘rinmasin: qarz/to‘lov **bir savdo yo‘nalishi (направление)** ichida yig‘ilsin. Pastdagi jurnalda kim qilgani (agent) saqlansin. To‘lov va «возврат с полки» ham shu yo‘nalishni tanlab, mavjud qarz-yopish tartibiga mos tushsin.

## Goals

1. Mijoz kartasi tepasida kartochkalar: **Общий** + **по направлениям** (agent emas).
2. Pastdagi jadval: agent ustuni o‘zgarishsiz.
3. «Балансы клиентов» da yangi tab: **По направлениям** («По агентам» saqlanadi).
4. **Оплата** va **возврат с полки** formalarda **направление** tanlovi.
5. Tanlangan направление ichida avtomatik yopish tartibi (hozirgi tizim bilan bir xil):
   1. avval **konsignatsiya bo‘lmagan** (naqd) ochiq qarzlar;
   2. ular bo‘lmasa — **konsignatsiya** qarzlari;
   3. bir nechta bo‘lsa — **eng eski muddat** (`consignment_due_date`, yo‘q bo‘lsa `created_at`) avval.

## Non-goals

- Mobil agent ilovasidagi balans kartochkalarini o‘zgartirish (1-bosqichda yo‘q).
- «По агентам» ni o‘chirish.
- Mahsulot → направление orqali qarz kesimi (faqat agent/slot yo‘nalishi).

## Anti-goals

- Направление tanlanmasa ham «barcha agentlar» bo‘ylab chalkash yopish.
- Kartochkalar yig‘indisi «Общий» bilan kelishmasligi.
- Snapshot yo‘qligi sababli agent направлениеsi o‘zgarganda tarixiy qarzning «siljishi» (to‘liq rejimda oldini olish).

## Approaches

| | Variant | Pros | Cons |
|---|---------|------|------|
| A | Faqat UI guruhlash (joriy agent `trade_direction_id`) | Tez | Agent yo‘nalishi o‘zgasa tarix siljiydi |
| **B (tanlov)** | Zakaz/to‘lov/полка ga **`trade_direction_id` snapshot** + UI | Tarix barqaror; to‘lov filtri aniq | Migratsiya + forma o‘zgarishi |
| C | Faqat work_slot.direction_id zanjiri | Vorislikga yaqin | Slot yo‘q yozuvlar / bo‘sh направление |

**Tanlov:** **B** — to‘lov va полка allaqachon «yo‘nalish tanlash» talab qiladi; snapshot shu tanlovni saqlaydi.

## Qoidalar (aniq)

### Направление qayerdan?

1. **Asosiy:** agentning `users.trade_direction_id` (yoki ish o‘rni `work_slots.direction_id` → agentga mirror).
2. **Ko‘p link** (`UserTradeDirectionLink`): kartochka/default uchun faqat **asosiy** `trade_direction_id`; to‘lov/полка da foydalanuvchi **ro‘yxatdan tanlaydi**.
3. Bo‘sh bo‘lsa: **«Без направления»** (id = null kalit).

### Kartochkalar (mijoz ochilganda)

- Yig‘ish kaliti: qatorning snapshot `trade_direction_id` (migratsiyadan keyin; eski qatorlar — o‘sha paytdagi agent yo‘nalishi yoki joriy fallback bir marta to‘ldiriladi).
- «Общий» = barcha направлениеlar yig‘indisi.
- Kartochka bosilsa: jadval shu направление bo‘yicha filtrlanadi; agent ustuni ko‘rinadi.

### Оплата / возврат с полки

1. Forma: **Направление** majburiy (yoki aniq «Без направления»).
2. Server: kandidat zakazlar = mijoz + **shu `trade_direction_id`** (+ ixtiyoriy agent filtri saqlanishi mumkin).
3. Mode `none` (avtomatik): avval `cash` (not consignment), keyin `consignment` — mavjud `allocatePaymentInTransaction` tartibi.
4. Tartib: `ORDER BY COALESCE(consignment_due_date, created_at) ASC` — eng eski muddat birinchi.
5. To‘lovda `ledger_agent_id` + **`trade_direction_id` snapshot** yoziladi; allocation shu kesimda.

### «Балансы клиентов»

- Tab **По направлениям**: guruhlash kaliti направление; filtr `trade_direction` bilan mos.
- Tab **По агентам** o‘zgarishsiz.

### Mobil

- 1-bosqich: o‘zgarmaydi.

## Real misol

Mijoz Фарангиз, направление «Сут»:

| Sana | Amal | Agent | Tip |
|------|------|-------|-----|
| okt | Zakaz 356k | Bomuratov | naqd qarz |
| noy | To‘lov 356k | Yaxshimov | направление = Сут |

- Tepada: **Сут ≈ 0**, Общий = 0 (ikkita agent kartochkasi yo‘q).
- Pastda: Bomuratov / Yaxshimov qatorlari.
- Yaxshimov to‘lov qilganda «Сут» ni tanlaydi → avval Сут dagi naqd qarz (Bomuratov zakazi) yopiladi.

Agar Bomuratov «Сут», Yaxshimov to‘lovni «Non» deb tanlasa — Сут qarz ochiq qoladi, Non da ortiqcha to‘lov: bu **noto‘g‘ri tanlov**, UI ogohlantirishi mumkin («бу направлениида qarz yo‘q»).

## O‘zgaradigan joylar (quruvchi uchun)

- DB: `orders.trade_direction_id`, `payments.trade_direction_id` (va полка return yozuvi qayerda saqlansa — xuddi shu); migratsiya + indeks.
- `payment-allocations.open` / `allocate`: `trade_direction_id` filter.
- Client balance ledger: `buildLedgerAgentCards` → direction cards (yoki parallel).
- Client balances report: `view=directions`.
- Frontend: mijoz kartasi kartochkalari; оплата / полка formalarida направление select.
- Excel / filtrlar mosligi.

## Konfliktlar (qisqa)

| Masala | Qoida |
|--------|--------|
| Ko‘p направление | Asosiy id + formadan tanlov |
| Bo‘sh | Без направления |
| Qarz agent A, to‘lov agent B | Bir направление tanlansa — yopiladi |
| По агентам vs направлениям | Ikkalasi ham |
| Konsignatsiya tartibi | Avval naqd, keyin konsignatsiya, eng eski muddat |
| Performance | Snapshot ustun + indeks |
| Mobil | Keyingi bosqich |

## Builder calls (mening qarorim)

- Snapshot maydon nomi: `trade_direction_id` (TradeDirection FK).
- Default allocation mode to‘lovda: mavjuddek `none` → cash keyin consignment, lekin **direction bilan cheklangan**.
- «Без направления» to‘lovi faqat snapshot null bo‘lgan ochiq qarzlarga yopiladi.

## Approval

Tasdiqlangandan keyin: `writing-plans` → implement (TDD).
