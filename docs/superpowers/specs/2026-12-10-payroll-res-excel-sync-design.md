# Zarplata: RES Excel → tizim sinxron (A)

**Sana:** 2026-12-10  
**Status:** approved (partner 2026-12-10; lokal implement)  
**Manba:** `РЕС_2026_09 ЗП (3).xlsx` (OKTYABR_2026 + SAVDO_PLAN mahsulot xaritasi)  
**Yondashuv:** A (tanlangan)

## Intent / why

Kunlik ZP Excelda oylik bo‘sh chiqmasin: avval Zarplata moduli Exceldagi setka, KPI mahsulotlari va foiz kesishmasi bilan to‘liq hisoblasin; kunlik otchot keyin `payroll_record` dan olsin.

## Goals

- RES formulalar (60.9% / 120%, kunlik prorata FIX/DOROJNIY) tenantda yoqilgan va ishlaydi.
- Mahsulot → KPI guruh bog‘lanishi Excel Andijon ustuniga mos (mavjud `kpi_groups` ustiga map).
- Rol setkalari (ТП/СВР): FIXSA, DOROJNIY, НОЛЛАШ, KPI_1…4 — Excel defaultlari.
- KPI_1…4 slotlari aktiv guruhlarga biriktiriladi; har guruhda bonus formulasi.
- Joriy oy (Toshkent) uchun `recalcPayrollMonth` → `payroll_record` + lines.
- Kunlik ZP Excel: FIXSA / DOROJNIY / OYLIK / KPI bonus qatorlarini shu recorddan to‘ldirish (formula kataklarini tozalab qiymat yozish).

## Non-goals

- Excel yordamchi listlarini (`SAVDO_PLAN`, `PLAN`) kunlik faylga qaytarish.
- Barcha filial uchun alohida mahsulot xarita (v1: Andijon qoidasi / umumiy guruh map).
- Har xodimning oktabr Excel qatorini 1:1 import (v1: rol default + mavjud grid; ixtiyoriy import keyin).
- Davomat E:AI, yuqori jami rebuild.

## Anti-goals

- Prod buyurtmalarni o‘zgartirish.
- Excel formulalarini Telegram faylida qayta hisoblash (manba = tizim).

## Constraints

- Mavjud: `applyResPreset`, `payroll.preset.pure`, `recalcPayrollMonth`, oylik setka grid.
- Tenant: `aksit`.
- Mahsulot map (builder call, Excel Andijon → SA nom):

| Excel KPI | SA `kpi_groups.name` (taxmin / mos) |
|-----------|-------------------------------------|
| Помпи ЛП (kPl-1) | `POMPI LIPUCHKA` |
| ЖС- (kPl-2) | `ZERELLE` (+ kerak bo‘lsa `JENSKIY` mahsulotlari shu guruhga) |
| Бебелис Помпи ТР (kPI3) | `BEBILIS & POMPI` (yoki `BEBELIS` + pompi TR) |
| Чикако | `CHIKAKO` |

Boshqa faol guruhlar (`LIVIAL`, `_B`, …) v1 da KPI_1…4 slotiga kirmaydi yoki 5+ sifatida hisobga olinmaydi (Excel 4 KPI).

## Approaches

| | | |
|---|---|---|
| **A (tanlangan)** | Excel qoida + setka + mahsulot map → preset/recalc → ZP o‘qiydi | To‘liq, tizimdan |
| B | Faqat formula tuzatish | Ma’lumot yo‘q → oylik bo‘sh |
| C | Excel formulalarini kunlikda tiriltirish | Modulni chetlab o‘tadi |

## Qanday ishlaydi

1. `applyResPreset` (items, formulas, role defaults, KPI assign).
2. Mahsulot–KPI sync skript/servis: Excel kodlari ↔ `products` ↔ `kpi_group_products` (idempotent).
3. Kerak bo‘lsa aktiv 4 guruh `sort_order` / assign.
4. `recalcPayrollMonth` joriy oy.
5. ZP query: AM/AN/CS (+ KPI bonus ustunlari CI–CR ekvivalenti) `payroll_record` / lines dan; shablon formulalarini tozalash.

## Builder calls

- Hisob oy: **joriy Toshkent oyi** (hozir dekabr 2026).
- Setka manba v1: **rol default** (Excel ТП 2M/1M/0.6M + KPI summalari; СВР 3M/2M/1M); xodim grid bo‘sh bo‘lsa rol.
- Foiz: `RES_THRESHOLD=60.9`, `RES_CAP=120` — o‘zgarmaydi.
- Lokal `configs=0` / `records=[]` — avval lokal, keyin prod.

## What's left to the builder

- Aniq mahsulot SKU map jadvali (Excel M:W ↔ SA product code).
- NOLASH formulasi: Excelda ba’zi qatorlarda bo‘sh — v1 da setka bor, formula yo‘q (qo‘lda/0) yoki alohida shart topilsa qo‘shiladi.
- ZP excel fill kengaytirish (payroll lines → FX/DOROJNIY/KPI/OYLIK).
