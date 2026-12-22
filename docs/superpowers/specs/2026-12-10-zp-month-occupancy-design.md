# ZP Excel — oy kesimidagi occupancy (A)

**Sana:** 2026-12-10  
**Status:** approved (partner: A tanlandi + implement)  
**Asos:** mavjud ZP dashboard Excel

## Intent

Har oy faylida faqat shu oyga tegishli hodimlar/almashishlar; oylar aralashmasin. Bo‘sh ish o‘rni qoladi (to‘liq PLAN uchun); negativ slot chiqmaydi.

## Goals

- Link overlap: faqat hisobot oyi ∩ `slot_user_links`.
- Oy ichida almashish: yangi tepada + kod; eski qizil, kod yo‘q.
- Ketgan (oydan oldin yopilgan) keyingi oyda yo‘q; davom etuvchi oxirgi odam bilan ochiladi.
- Aktiv slot, hodimsiz: kodli bo‘sh qator; PLAN to‘liq (`work_slot_id`); FACT/oylik bo‘sh.
- FACT: link ∩ oy oralig‘iga qirqiladi.
- PLAN: slot rejasi (prorata yo‘q); asosiy (qizil emas) qatorda.
- Agent `ТП`, SVR `СВР`; SVR FACT = jamoa; oylik = SVRning o‘zi.

## Non-goals

- Davomat E:AI, yuqori jami rebuild, KPI >4 blok (alohida).

## Approaches

| | | |
|---|---|---|
| **A (tanlangan)** | Qat’iy oy kesimi + slot qatorlari + PLAN slotdan | To‘liq |
| B | Faqat filtr | Chala |
| C | Qo‘lda shablon | Avtomatik emas |

## Builder calls

- Vacant: `userId=null`, `showSlotCode=true`.
- Plan match: `slotId`; double-count oldini olish: PLAN faqat non-red qatorda.
