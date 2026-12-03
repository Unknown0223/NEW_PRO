# Nakladnoy systematize — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (bajarilgan: inline). Steps use checkbox syntax.

**Goal:** «Накладные» modulidagi o‘lik UI, RBAC bo‘shliqlari, ro‘yxat noto‘g‘riliklari va eksport xato xabarlarini tuzatish.

**Architecture:** Mavjud Order/SalesReturn hujjatlari saqlanadi. Har fazada kichik pure modul (frontend `lib/invoices-list.ts`, `lib/nakladnoy-api-error.ts`; backend `orders.route.nakladnoy-errors.ts`, `returns-daily-waybills.pure.ts`) + Vitest, so‘ng routelar/sahifalar ularni ishlatadi.

**Tech Stack:** Next.js (React Query), Fastify + Prisma, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-03-nakladnoy-systematize-design.md`

## Global Constraints
- Tanlovlarda faqat nom (picker-labels). Yangi fayl ≤ 400 satr. Commit: faqat o‘z fayllar (`git commit -- paths`). Push yo‘q.

## Review Focus
- Ekspeditor filtri bo‘lmagan foydalanuvchi (`/expeditors` 403) — sahifa yiqilmasligi kerak (`?? []`, saqlanadi).
- Faqat `cancelled` qaytarishlardan iborat kun — hisob 0 emas, status `cancelled` va qatorlar ko‘rinadi (Task 4 testi).
- `total=0` yoki `limit` noldan katta emas — `invoicePageCount` ≥ 1 (Task 2 testi).
- PDF + expeditor layout kombinatsiyasi 500 emas, 400 (Task 5 testi).
- Noma’lum xato kodi — xom kod emas, `message` yoki umumiy matn (Task 5 testi).

---

### Task 1: Nav — placeholder yashirish + kalitlar (A2, B5)
**Files:** Modify `frontend/components/dashboard/nav-config.ts` (dashboardInvoicesNav), `frontend/components/dashboard/nav-permission-keys.ts`; Test `frontend/tests/invoices-nav.test.ts`
**Interfaces:** Produces `NAV_PERM.invoicesAssembly|Shipment|Returns` — structured `*.view` + haqiqiy legacy `*_spisok`.
- [ ] Test: `dashboardInvoicesNav.items` — hech biri `href==="#"` yoki `placeholder`; aniq 3 ta href (`/invoices/assembly|shipment|returns`); har biri `showIfAnyPermission` da structured `invoices.<sec>.view`; legacy leaf mavjud.
- [ ] Run → FAIL (placeholder bor). Implement: element olib tashlanadi + izoh. Run → PASS.

### Task 2: Ro‘yxat pure moduli + sahifalar (A1, A4, A5, D1, D2)
**Files:** Create `frontend/lib/invoices-list.ts`, `frontend/components/invoices/invoices-pager.tsx`; Modify `frontend/app/(dashboard)/invoices/assembly/page.tsx`, `.../shipment/page.tsx`; Test `frontend/tests/invoices-list.test.ts`
**Interfaces (produces):**
- `INVOICE_ORDER_TYPES: "order,exchange,partial_return"`
- `invoiceStatusLabel(status: string): string` (ruscha; noma’lum → o‘zi)
- `buildInvoiceOrdersQuery(f: { status; warehouse; expeditor; search; dateFrom; dateTo; page; limit }): URLSearchParams` — `"all"`/bo‘sh qiymatlar yuborilmaydi, `order_type` doim.
- `invoicePageCount(total: number, limit: number): number` (≥1)
- [ ] Testlar: status yorliqlari (`picking`→«В ожидании сборки», `delivering`→«Отгружен»), query (all e’tiborsiz, order_type bor, page/limit), `invoicePageCount(0,50)===1`, `(101,50)===3`.
- [ ] FAIL → implement → PASS.
- [ ] Sahifalar: o‘lik tugmalar olib tashlanadi; `total`, pager; «Клиент» ustuni; soxta ustunlar yo‘q; ruscha status.

### Task 3: RBAC (B1–B4)
**Files:** Modify `backend/src/modules/access/route-permission-guard.ts`, `legacy-key-map.ts`; Test `backend/tests/permission-crud-model.pure.test.ts` (217 kutilmasi o‘zgaradi + yangilari)
- [ ] Testlar: `matchRule("GET","/api/:slug/orders").anyOf` ⊇ `invoices.sborochnye.view`, `invoices.otgruzochnye.view` (`/warehouses` ga qo‘shilmaydi — operator preseti siyosati); `mapLegacyKeyToStructured` — pechat_nakladnyh/217/520/sborochnyy skachat_excel → `orders.zakaz.copy`; vozvrat podtverzhdenie → `invoices.vozvratnye.approve`; hamma maqsad kalit katalogda mavjud.
- [ ] FAIL → implement → PASS.

### Task 4: Kunlik qaytarish nakladnoyi (D3–D5)
**Files:** Create `backend/src/modules/returns/returns-daily-waybills.pure.ts`; Modify `returns-daily-waybills.ts`, `sales-returns.route.read.ts`, `sales-returns.route.write.ts`, `frontend/app/(dashboard)/invoices/returns/page.tsx`; Test `backend/tests/returns-daily-waybills.pure.test.ts`
**Interfaces:** `countableReturns<T extends { status: string }>(list: T[]): T[]` — aralash guruhda `cancelled` chiqariladi; hammasi `cancelled` bo‘lsa — hammasi qoladi.
- [ ] Test: aralash → cancelled yo‘q; faqat cancelled → o‘zgarishsiz; bo‘sh → bo‘sh.
- [ ] FAIL → implement → PASS. `buildDayWhere` detal/qabul uchun umumiy (linkage-scope ACL emas → qo‘llanmaydi). Frontend: `expeditor_id` serverga.

### Task 5: Eksport xatolari (C1, C2)
**Files:** Create `backend/src/modules/orders/orders.route.nakladnoy-errors.ts`, `frontend/lib/nakladnoy-api-error.ts`; Modify `orders.route.bulk.ts`, `frontend/lib/order-nakladnoy.ts`, `frontend/lib/expeditor-loading-download.ts`; Tests `backend/tests/nakladnoy-export-errors.pure.test.ts`, `frontend/tests/nakladnoy-api-error.test.ts`
**Interfaces:**
- `mapNakladnoyExportError(e: unknown, mode: "export" | "preview"): { status: number; code: string; message?: string; extras?: Record<string, unknown> } | null`
- `nakladnoyApiErrorMessage(j: { error?: string; message?: string } | null, fallback?: string): string`
- [ ] Testlar (backend): `EXPEDITOR_LOADING_LAYOUT_XLSX_ONLY`→400, `TEMPLATE_ASSET_MISSING:x`→500 `NakladnoyTemplateMissing`, `ORDERS_NOT_FOUND` extras `missing_ids`, preview `PREVIEW_PDF_NOT_SUPPORTED`→400 `PreviewNotSupported`, noma’lum → `null`.
- [ ] Testlar (frontend): `NakladnoyTemplateMissing`→ruscha matn, `OrdersNotFound`, noma’lum kod + message → message, noma’lum kod message’siz → fallback.
- [ ] FAIL → implement → PASS; routelar mapperga o‘tadi.

### Task 6: Orphan o‘chirish (A3)
- [ ] `return-waybill-print.tsx` va `return-waybill-print-view.tsx` o‘chiriladi (grep: boshqa import yo‘q); typecheck.

### Task 7: Mobil audit (E) — o‘qish; o‘zgarish faqat aniq xato bo‘lsa.

### Task 8: Gates + code-review + commit
- [ ] `lint:errors`, `typecheck` (FE), `tsc --noEmit` (BE), `audit:max-loc`, fokusli vitest.
- [ ] code-review (Standards + Spec) — topilmalar tuzatiladi. Commit (faqat o‘z fayllar).
