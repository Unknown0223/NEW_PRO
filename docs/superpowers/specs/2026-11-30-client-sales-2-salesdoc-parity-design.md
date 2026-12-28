# Продажи по клиентам 2 — SalesDoc parity (A)

**Date:** 2026-11-30  
**Status:** Approved (approach A)  
**SALEC:** `/reports/client-sales-2`  
**SalesDoc:** `/report/customer/minimum` (title: Продажи по клиентам 2.0)  
**Probe:** `tmp/salesdoc-probe-client-sales-2/SPEC-client-sales-2.md`

## Intent

SALEC CS2 ni SalesDoc 2.0 ga yaqinlashtirish: tabli workspace, AKB kartalar, xarita tanlovi, yetishmagan filtrlar va mijoz jadvali ustunlari.

## Why

Hozirgi CS2 ikki doimiy jadval + qisman filtrlar; SD esa tablar + getAkb/getClients/getAgent + min/max va qo‘shimcha filtrlar.

## Goals

1. **Chrome:** tablar `Список клиентов` | `По агентам`; ochiq ko‘k **Показать на карте** (galochka → `/clients/map?ids=`); AKB summary kartalar (SD `getAkb` o‘rniga mavjud `category_summary` yoki yangi BE agregat).
2. **Filtrlar (1-wave):** min/max summa; Производитель (brand); Теги клиента (agar domen bor); float-label; Фильтр/Сбросить; bydate radio/select (DATE / DATE_LOAD / DATE_DELIVERED ↔ mavjud date_type).
3. **Jadval mijoz:** SD asosiy ustunlar — ID, Название, (firma agar bor), Телефон, Адрес + savdo metrikalar (summa/qty/volume/agent/territory); checkbox.
4. **Jadval agent:** mavjud agents_summary saqlanadi (AKB/OKB/%).
5. **Split fayllar ≤400 satr** (SDC pattern).

## Non-goals (1-wave)

- **НКБ (report_type=2, ikki davr)** — 2-wave.
- MML / to‘lov turi (currency) agar SALEC domenida yo‘q bo‘lsa — stub yoki yashirish.
- Pixel-perfect SD CSS; «По территории» tab (SD HTML da yo‘q).
- SDC (`/reports/client-sales`) bilan merge.

## Anti-goals

- CS2 ni SDC slugiga aralashtirish.
- Pickerda kod/SKU ko‘rsatish.

## Approaches

| | |
|---|---|
| **A (tanlangan)** | CS2 ni SD 2.0 ga qayta qurish |
| B | Faqat UI chrome |
| C | SDC ga birlashtirish |

## Builder calls

- Territory: SALEC cascade (Зона/Область/Город) saqlanadi — SD bitta city[] dan qulayroq.
- AKB cards: BE `category_summary` (allaqachon CS2 reportda SDC uchun bor) yoki alohida endpoint; FE da SD dagi «Продажи по клиентам АКБ / Не АКБ» o‘rniga kategoriya kartalar.
- Firma (`Название фирмы`): clients jadvalidagi maydon bo‘lsa chiqariladi; yo‘q bo‘lsa ustun yashiriladi.
- Address: `clients.address` (yoki zone/region/city concat).
- Phone filter / MML: domen yo‘q bo‘lsa 1-wave skip + ledger.

## Constraints

- picker-labels; audit ≤400; commit/deploy so‘ralganda.
- Map: mavjud `?ids=` focus.
- Parol/probe artefaktlari repoga kirmaydi (`tmp/`).
