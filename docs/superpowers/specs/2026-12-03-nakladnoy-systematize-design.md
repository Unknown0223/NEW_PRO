# «Накладные» (nakladnoy) — tizimlashtirish dizayni

Sana: 2026-12-03 · Branch: `feat/tezyuk-expeditor-wave0-1` · Holat: **tasdiqlangan** (foydalanuvchi «tavsiyang bilan to‘liq qilib ber» dedi — savollardan voz kechdi).

## Intent
«Накладные» moduli bugun ishlaydigan, lekin yarim-tayyor: o‘lik tugmalar, soxta ustunlar, bo‘sh nav-placeholder, backend rad etadigan UI, legacy ruxsatlar yo‘qolishi, chop etish xatolari foydalanuvchiga xom kod bo‘lib ko‘rinishi. Maqsad — mavjud yo‘llarni **audit qilib haqiqiy xatolarni tuzatish** (yangi jadval/ekran emas).

## Goals
- A: O‘lik/soxta UI olib tashlanadi yoki haqiqiy qilinadi; nav faqat mavjud sahifalarni ko‘rsatadi.
- B: Legacy invoice/print kalitlari ↔ strukturali kalitlar ↔ backend guard mos.
- C: Chop/eksport xatolari to‘g‘ri HTTP status + tushunarli matn bilan.
- D: `/invoices/assembly|shipment|returns` ro‘yxati statusga, turga, ruxsatga va sahifalashga mos.
- E: Mobil TezYuk `shipment-documents` — faqat audit; buzilgan joy bo‘lsa tuzatiladi.

## Non-goals / anti-goals
- Yangi `Nakladnoy` Prisma modeli YO‘Q (Order + SalesReturn hujjat bo‘lib qoladi).
- PDF preview (`PREVIEW_PDF_NOT_SUPPORTED` — ataylab). Barcha Excel layoutlarni qayta yozish YO‘Q (failing test/repro bo‘lmasa).
- Soxta UI bilan «to‘ldirish» YO‘Q (anti-goal: yolg‘on ma’lumot ko‘rsatish).
- Push/deploy YO‘Q.

## Constraints
- Picker-labels qoidasi: tanlovlarda faqat nom.
- `audit:max-loc` ≤ 400 satr (yangi fayllar kichik, pure modul).
- Fayl formati: Prettier uslubi, 2 bo‘sh joy, qo‘sh tirnoq.
- Worktree iflos (boshqa agentlar staged o‘zgarishlari) → commit faqat o‘z fayllarimiz bilan (`git commit -- <paths>`).

## Approaches
1. **Phased audit + fix (tanlangan)** — A→E, har fazada pure seam + TDD. Kam xavf, bugun ishlaydigan narsani buzmaydi.
2. Yangi Nakladnoy domen modeli — katta migratsiya, Order/SalesReturn bilan ikki haqiqat manbai. Rad etildi.
3. Faqat UI kosmetika — RBAC va eksport xatolari qolib ketadi. Rad etildi.

## Audit topilmalari → qaror
| # | Topilma | Qaror |
|---|---|---|
| A1 | Assembly «Отменить несколько накладных», «Excel»; Shipment «Скачать»; filtr-ikonka, ‹ › davr tugmalari, 10/25/50 select — onClick yo‘q | **Olib tashlanadi** (ommaviy bekor `/orders` bulk toolbar'da bor; per-page select haqiqiy sahifalashga aylanadi) |
| A2 | Nav «Списания накладные» placeholder | **Yashiriladi** (izoh bilan); sahifa paydo bo‘lganda qaytariladi |
| A3 | `return-waybill-print(.view).tsx` hech qayerda ishlatilmaydi; kunlik modal to‘liq almashtirgan | **O‘chiriladi** |
| A4 | Assembly «Сборщик» ustuni aslida mijoz nomi; «Дата сбора» = created_at dublikat; status xom kod (`picking`) | Ustun «Клиент», dublikat olib tashlanadi, ruscha status yorliqlari |
| A5 | Shipment: «Отложенные задачи: Нет», «Подтверждение экспедитора: Да» — qat’iy yozilgan soxta qiymatlar | Soxta ustunlar olib tashlanadi; «Клиент», «Дата доставки» (haqiqiy `delivered_at`) |
| B1 | `GET /orders` faqat `orders.zakaz.view`… → faqat `invoices.sborochnye/otgruzochnye.view` bor foydalanuvchi navni ko‘radi, ro‘yxat 403 | Guard `GET /orders` ga `invoices.sborochnye.view` + `invoices.otgruzochnye.view` qo‘shiladi. `GET /warehouses` ga **qo‘shilmadi**: operator preseti ataylab «ombor yo‘q» (test `web-staff-dostup`), invoice view orqali ombor ro‘yxatini ochish siyosatni buzadi → «Склад» filtri shu rollarda bo‘sh (deferred) |
| B2 | Legacy «Печать накладных» (`orders.drugie_operytsii.pechat_nakladnyh`) → mavjud bo‘lmagan `orders.drugie_operacii.copy`; backend `orders.zakaz.copy` talab qiladi | `EXPLICIT_MAP` → `orders.zakaz.copy` |
| B3 | Legacy «Скачать Excel 217/520/сборочный» → mavjud bo‘lmagan `invoices.*.copy` | → `orders.zakaz.copy` (bulk nakladnoy shu kalit bilan himoyalangan) |
| B4 | Legacy «Возврат накладной — Подтверждение» → mavjud bo‘lmagan `invoices.vozvratnye.status`; accept route `…approve` talab qiladi | → `invoices.vozvratnye.approve` |
| B5 | NAV_PERM invoices ichidagi `*_nakladnye.view` legacy kalit mavjud emas | Haqiqiy legacy leaf kalitlar (`…_spisok`) bilan almashtiriladi |
| C1 | `POST /orders/bulk/nakladnoy`: `INVALID_EXPEDITOR_LOADING_LAYOUT`, `EXPEDITOR_LOADING_LAYOUT_XLSX_ONLY` → 500 | Markaziy `mapNakladnoyExportError` → 400 |
| C2 | Frontend (`order-nakladnoy.ts`) xato JSON'dan xom kod («NakladnoyTemplateMissing») ko‘rsatadi, `message` ni tashlab ketadi | Pure `nakladnoyApiErrorMessage` (kod → ruscha matn, `message` ustuvor emas-bo‘lsa fallback) |
| D1 | Shipment/Assembly ro‘yxatida `return`/`return_by_order` turdagi hujjatlar aralashadi (ular «Возвратные накладные»ga tegishli) | `order_type=order,exchange,partial_return` |
| D2 | `limit=100`, sahifalash yo‘q, «Всего» = yuklangan qatorlar soni; qidiruv ikki marta (server + mijoz) | Haqiqiy `total` + sahifalash; mijoz filtri olib tashlanadi |
| D3 | Returns: ekspeditor filtri FIO bo‘yicha mijozda (nom ≠ login bo‘lsa tushib qoladi); backend `expeditor_id` qo‘llaydi | `expeditor_id` serverga |
| D4 | ~~Detail/accept `scope`ni e’tiborsiz qoldiradi~~ — **tuzatildi (xato taxmin):** `resolveConstraintScope` ACL emas, foydalanuvchi tanlagan linkage-kontekst filtri; o‘zgartirilmadi | Faqat detal/qabul uchun bir xil `buildDayWhere` (DRY) |
| D5 | Kunlik nakladnoy yig‘indisi `cancelled` qaytarishlar miqdorini ham qo‘shadi (omborga hech qachon kirmaydi) | Pure `countableReturns`: aralash guruhda cancelled hisobdan chiqadi |
| E1 | Mobil shipment-documents | Audit natijasi: list/detail/confirm (picking→delivering, `updateOrderStatus`) izchil, o‘zgarishsiz. Eslatma: mobil «shipping» faqat `order_type="order"`, web ro‘yxat `order,exchange,partial_return` — `exchange` ekspeditor ilovasida ko‘rinmaydi (niyat noaniq → deferred) |

## Deferred (ataylab)
- Legacy `sozdat/sborka/proverka/otmenit/sformirovat/spisanie_dolga` — backendda mos funksiya yo‘q; strukturali kalit qo‘shilmaydi.
- `/expeditors` ro‘yxati `requireRoles` bilan cheklangan (invoice-only rollar uchun ekspeditor filtri bo‘sh) — alohida RBAC qaror kerak.
- Fayl nomidagi sana UTC (Toshkent 00:00–05:00 oralig‘ida bir kun ortda).
- Shipment-documents share/GPS.

## Left to builder
Aniq nomlar, test fayl joylari va status yorliqlari rejada (`docs/superpowers/plans/2026-12-03-nakladnoy-systematize.md`).
