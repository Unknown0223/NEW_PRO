# Продажи по клиентам (SDC) — parity design

**Date:** 2026-11-30  
**Status:** Approved (approach A)  
**Page:** `/reports/client-sales` → `ClientSalesSdcWorkspace`  
**API:** existing `GET /reports/client-sales-2` (+ filter-options)

## Intent

SalesDoc «Продажа по клиентам» bilan yaqinlashish: filtr label UX, jadval ustunlari, galochka tanlov va belgilanganlarni xaritada ko‘rsatish.

## Why

Hozir filtr nomlari ikki marta chiqadi; jadval SD ustunlaridan orqada; «Показать на карте» tanlovsiz butun xaritani ochadi.

## Goals

- Filtr: tanlanmaganda nom ichida; tanlanganda nom tepaga «suzadi».
- Jadval: SD ustunlari — checkbox, Активный, Супервайзер, Дни посещения, Последний закуп (+ mavjudlar).
- Galochka + «Показать на карте» → `/clients/map?ids=…` (mavjud `focusIds`).
- Territory tab: OKB ≠ AKB xatosini tuzatish (to‘g‘ri agregat yoki aniq %).

## Non-goals

- FlatReport / client-sales-3/4 to‘liq CustomReport rewrite.
- Yangi map sahifasi.
- Sariq stublar (tare/feedback/nr).
- Column visibility «Показ./Скр. столбцы» (keyingi to‘lqin; default ustunlar to‘liq ko‘rinadi).

## Anti-goals

- Belgilamasdan xaritaga «hamma filtr natijasi»ni yuborish (bo‘sh tanlovda toast).
- Picker labelga kod/SKU qo‘shish.

## Constraints

- Picker labels: faqat nom (`picker-labels`).
- Fayl ≤400 satr; `client-sales-sdc-workspace.tsx` (~385) split qilinadi.
- Map: `parseFocusIds` max 5000.
- Commit/deploy faqat so‘ralganda.

## Approaches

| | Trade-off |
|---|-----------|
| **A (tanlangan)** | Panelga `floatLabelWhenSelected`; SDC jadval+map; FlatReport `Все` saqlanadi |
| B | Faqat SDC Multi hack — boshqa joylar eski |
| C | Global float + FlatReport placeholder o‘zgarishi — kengroq regressiya |

## Builder calls

- Bo‘sh galochka: toast, xarita ochilmaydi.
- `is_active` / visit days / last purchase / supervisor: CS3 dagi SQL patternlarni CS2 list queryga qo‘shish.
- Territory OKB: sahifa kesimidan emas — alohida to‘g‘ri agregat yoki OKB ustunini AKB bilan chalkashtirmaslik.
