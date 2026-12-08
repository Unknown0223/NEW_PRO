---
name: salesdoc-snapshot
description: Use when pulling or copying a Sales Doctor snapshot, re-importing Andijon Namangan or Qoqon, or when a client card balance differs from Sales Doctor after a SalesDoc load.
---

# Sales Doctor nusxasi

O‘qish nusxasi. SalesArena ga yozish alohida ruxsat. **To‘liq yo‘riqnoma:** `scripts/salesdoc/YORIQNOMA.md`. Qoidalar spekda: `docs/superpowers/specs/2026-12-07-salesdoc-snapshot-design.md`. Qadamlar: `docs/superpowers/plans/2026-12-07-salesdoc-snapshot.md`.

## Qachon

Sales Doctor dan yuklash, uch filialni solishtirish, yoki kartadagi qarz Sales Doctor dagi qatorlar bilan mos kelmay qolsa.

Ishlatilmaydi: ilovada yangi urilgan zakaz yoki sonli to‘lovni tuzatish, boshqa diler (6–11) omborini o‘zgartirish, `deploy.ps1`.

## Joy

| Nima | Qayerda |
|---|---|
| Nusxa | `tmp/salesdoc-snapshot/YYYY-MM-DD/` — git ga kirmaydi |
| Yuklash | `scripts/salesdoc/pull-andijon.ps1` |
| O‘qish | `backend/scripts/lib/salesdoc-andijon-load.ts` |
| Hudud | `boundFilialTerritory` — `backend/scripts/lib/salesdoc-filial-territory.pure.ts` |
| Balansdan tashqari vozvrat | `importedSalesDocReturnIsBalanceNeutral` — `backend/src/modules/clients/imported-sale-return.pure.ts` |
| Lokal DB | `savdo_postgres18`, `savdo_db`, port 15433 |
| Prod DB | `salec-postgres-1`, `savdo_db`. `DATABASE_URL` ni prod ga qaratmang |

Parolni faylga, skill ga yoki commit ga yozmang.

## Filial

Diler 1 Andijon `001` raqam `d0_*`. Diler 2 Namangan `f2-WH` raqam `f2-d0_*`. Diler 5 Qoqon `f5-WH` raqam `f5-d0_*`. Kalit ombor + to‘liq raqam. Yalang `d0_*` uch filialda takrorlanadi.

## Balans

Yetkazilgan `order_type=order` — qarz. Jonli musbat to‘lov — haqiqiy pul. Manfiy `card_net` — mijoz qarzdor.

Holat 4 va manfiy sale-line yig‘indisi qarz ham emas, to‘lov ham emas. `d0_` / `f2-d0_` / `f5-d0_` va `order_type=return` balansga kirmaydi. Oddiy sonli vozvrat va `return_by_order` kiradi.

Prod kodi bu filtrsiz ekan, holat 4 ni `order_type=return` qilmang: karta shu summani kredit qiladi. `order_type=order` qoldiring, `status=returned` qo‘ying. Summa, mijoz, ombor qo‘zg‘almaydi.

## Tegmang

- Manfiy Приход. Bu to‘lov emas.
- `sd-*-align-*` qatorlari. Lokal va prod har xil. Ko‘chirish Excel qoldig‘ini buzadi.
- Faqat prod da turgan sonli ilova to‘lovlari. Lokalda yo‘qligi o‘chirish uchun sabab emas.
- 2026-12-02 da yopilgan yoki ochilgan to‘lovlar. Qayta yopilmaydi, qayta ochilmaydi.
- Prod da `cancelled` va izohi sale-lines da yo‘q deb turgan zakaz. Lokalda ochiq bo‘lsa ham qayta ochilmaydi.
- `SD-d0_*` va bo‘sh kodli ombor. Uch filial vazifasi ularga yozmaydi.
- `deploy.ps1`, agar ishchi nusxada begona o‘zgarish bo‘lsa.

## Tekshiruv

Yuklashdan keyin uch returns faylining xeshi har xil bo‘lishi kerak. Bir xil bo‘lsa diler filtri ishlamagan, papkani tashlang.

Yozuvdan oldin va keyin: ombor bo‘yicha zakaz soni va summasi, `client_payments` soni va summasi, `sales_returns` soni va summasi. Vazifa to‘lov bo‘lmasa oxirgi ikkisi o‘zgarmaydi. Umumiy zakaz summasi ham o‘zgarmaydi.

Namuna: Xushidbek Market `p0_2417`. Zakaz 351 000 + 210 600 + 185 600 = 747 200. To‘lov 396 200 + 351 000 = 747 200. Qoldiq 0. `d0_6688` (8 748 000) va `d0_6689` (7 939 800) kartada yo‘q.

Prod SQL bitta tranzaksiya. `WHERE` ombor, to‘liq raqam, mijoz kodi va summani birga tutadi. Soni kutilgan bo‘lmasa `ROLLBACK`. Serverda fayl `docker cp` bilan `salec-postgres-1` ichiga kiradi. PowerShell qatorida `$()` ishlatilmaydi.
