# Kunlik Telegram: 3-chi otchot — ZP / OKTYABR dashboard (Excel)

**Sana:** 2026-12-10  
**Status:** approved (partner 2026-12-10)  
**Shablon:** `РЕС_2026_09 ЗП (3).xlsx` → asosiy list `OKTYABR_2026` (assets ga ko‘chiriladi)

## Intent / why

Har kuni (mavjud kassa + savdo PNG bilan birga) Telegram guruhga **uchinchi** hujjat: shablondagi oylik ZP/KPI dashboard. Ma’lumotlar SalesArena dan; oylik summalar **Zarplata (payroll)** modulidagi tayyor hisobdan olinadi — kunlik fayl formulalarni qayta ixtiro qilmaydi.

## Goals

- Chiqish: **bitta Excel** (faqat oy listi), shablon rang/format saqlanadi.
- Yordamchi listlar chiqishda yo‘q; qiymatlar tizimdan.
- List ichidagi oddiy formulalar (`AJ=SUM(E:AI)` va shu kabi) saqlanishi mumkin; og‘ir oylik shartlari — **payroll**.
- **FARQ** (CC) olib tashlanadi.
- **Konsignatsiya:** faqat **FACT**; **PLAN** va **FACT %** olib tashlanadi.
- Yuqori umumiy (respublika/filial) to‘liq.
- KPI: faol `KpiGroup` nomlari + mahsulot bog‘lanishi; dinamik bloklar.
- Qatorlar: **ТП (agent)** va **SVR** — ikkalasi ham; almashish bir xil qoida.
- SVR qatori: o‘ziga biriktirilgan agentlar **yig‘indisi** (+ o‘zining payroll qatori).
- Almashish: `slot_user_links` — yangi tepada + kod; eski pastda qizil, kod bo‘sh, to‘liq o‘z ma’lumoti.
- PLAN (KPI guruhlari): **to‘liq oylik** (prorata yo‘q).
- Xotira: agregat + yupqa list.

## Non-goals

- Excel ichida payroll formula dvigatelini qayta yozish.
- `SAVDO_PLAN` dump.
- PNG dashboard.
- Yangi sozlamalar UI (v1: mavjud daily-reports).

## Anti-goals

- Og‘ir yordamchi listlar / N+1 so‘rovlar.
- Noto‘g‘ri KPI guruhiga savdo.
- Eski hodimni yo‘qotish yoki kodni eskirga qo‘yish.

## Constraints

- Modullar: `daily-reports` + `payroll` (hisob) + `work-slots` / `slot_user_links` + `kpi_groups`.
- ExcelJS; shablon `backend/assets/daily-reports/` (yoki `assets/zp/`).
- Hisobot oyi (**call**): Toshkent joriy kalendar oyi MTD; list nomi `DEKABR_2026` kabi.
- Yuborish (**call**): savdo bilan bir oqim / `both`.

## Approaches

| | | |
|---|---|---|
| **A (tanlangan)** | Shablon to‘ldirish, yupqa list | Format + yengil |
| B | Noldan Excel | Format xavfi |
| C | Yashirin yordamchi listlar | Og‘ir; rad etilgan |

## Qanday ishlaydi

### 1. Yuborish

Kassa PNG → Savdo PNG → **ZP Excel** (`sendDocument`).

### 2. Workbook

Shablon ochish → boshqa sheetlarni o‘chirish → oy nomi → FARQ olib tashlash → Konsignatsiya PLAN va FACT% olib tashlash (FACT qoladi) → qatorlar → KPI sarlavhalari → buffer → Telegram.

### 3. Qatorlar: agent + SVR + almashish

- **Agent slotlari** (`slot_type=agent`): har slot uchun oy `slot_user_links`.
  - Yangi (oxirgi/ochiq): `A=slot_code`, oddiy rang.
  - Eski (oydagi yopilgan): tagida, `A` bo‘sh, **qizil**, o‘z FACT/davomat/payroll.
- **SVR slotlari:** xuddi shu almashish qoidasi.
  - Savdo/KPI **FACT** va tegishli jamlar: `supervisee_agent_slot_ids` (yoki ekvivalent jamoa) agentlarining **yig‘indisi**.
  - Oylik/FIXSA va shu kabi: SVR userning **payroll** yozuvi.
- Bir nechta eski: yangidan orqaga, hammasi qizil (**call**).

### 4. PLAN

KPI guruh `SalesKpiPlan` (oy) — **to‘liq oy** summasi; almashishda ham prorata qilinmaydi. FACT esa user/link kesimida (agent) yoki jamoa yig‘indisi (SVR).

### 5. Oylik / Zarplata

**Ha — tizimdagi Zarplata moduli.**  
Shartlar, formulalar, KPI bonus, cover kunlari va hokazo payroll da hisoblanadi. Kunlik Excel faqat **tayyor qiymatlarni** (oylik, FIXSA, yo‘l, bonus qatorlari, rasxod bog‘liq maydonlar) o‘qiydi — Excelda qayta hisoblamaydi.

Agar period yopilmagan / record yo‘q: (**call**) bo‘sh yoki oxirgi hisoblangan snapshot; builder payroll API (`payrollRecord` / calc inputs) dan o‘qiydi, kunlik job ichida to‘liq recompute majburiy emas (agar arzon bo‘lsa ixtiyoriy refresh).

### 6. Konsignatsiya ustunlari

- **PLAN** — olib tashlash.
- **FACT** — qoladi (konsignatsiya savdo agregati).
- **FACT %** — olib tashlash.

### 7. KPI guruhlari

Faol guruhlar `sort_order` bo‘yicha; sarlavha = `name`; mahsulot = `kpi_group_products`; deploy bog‘lanishlari bilan tekshiruv; nom mosligi shablon vs tizim — **tizim ustun**.

### 8. Yuqori jami

Filial / respublika jamlar — dinamik qatorlarga mos formula yoki yozilgan agregat.

### 9. Xotira

Agregat SQL; bitta list; buffer tashlash; PNG mustaqil.

## Partner qarorlari

| # | Qaror |
|---|---|
| Format | Excel (A) |
| FARQ | Olib tashlash |
| Almashish | Yangi tepada + kod; eski pastda qizil, kod bo‘sh |
| Manba | `slot_user_links` |
| SVR | Ha — agent kabi almashish; FACT = o‘z agentlari yig‘indisi |
| PLAN | To‘liq oylik (prorata yo‘q) |
| Oylik | Payroll modulidan qiymat; Excel qayta hisoblamaydi |
| Konsignatsiya | Faqat FACT; PLAN va FACT% yo‘q |
| Shablon | Assets ga qo‘yiladi |

## Builder calls (tekshirish uchun)

- Hisobot oyi = joriy Toshkent oyi MTD; list `DEKABR_2026` format.
- Yuborish savdo oqimida; `zpEnabled` alohida emas (v1 = `enabled`).
- Bir nechta eski: yangidan orqaga.
- Payroll yo‘q bo‘lsa: bo‘sh katak / nol; majburiy to‘liq recompute emas.
- FARQ / konsignatsiya ustunlarini o‘chirish texnikasi exceljs da.

## Builder ga qolgan texnika

- Order statuslari Заказ / Возврат.
- Davomat `1` qoidasi.
- SVR jamoa a’zolarini aniqlash (`supervisee_agent_slot_ids`).
- Payroll maydon → Excel ustun mapping.
- KPI blok soni o‘zgaganda column strategiyasi.
- Testlar: pure + kichik fixture.

## Success

2 PNG + 1 Excel; bitta list; FARQ yo‘q; konsignatsiyada faqat FACT; KPI nomlari tizimdan; SVR + agent; almashish qizil qator; oylik = payroll; xotira yupqa.
