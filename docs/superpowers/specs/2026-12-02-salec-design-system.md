# Sales Arena Design System v2 — yakuniy reja

**Sana:** 2026-12-02  
**Status:** Yakuniy spek. **Implementatsiya boshlanmagan.** Alohida ruxsatsiz kod yozilmaydi.  
**Yondashuv:** A — Token-first strangler (ketma-ket, bitta dasturchi).  
**Asos:** UI/UX audit, Web Interface Guidelines, 2026-12-02 yakuniy qarorlar.

> Har bosqich tugagach natija ko‘rsatiladi va **keyingi bosqich uchun tasdiq** kutiladi.  
> AI yordami ruxsat etiladi; **test va tekshiruvlar tashlab ketilmaydi**.

---

## 1. Maqsad

Web (Next.js) va Flutter uchun **yagona professional dizayn tili**:

- bitta token manbasi (`tokens.json`);
- semantic komponentlar;
- WCAG AA;
- Playwright (web) + Flutter Golden Tests;
- mavjud funksiyalar, rollar va theme ID’lar saqlanadi.

### Goals

- Web ↔ Flutter ranglari avtomatik sinxron.
- Tugma, havola, focus — AA semantic `action.*`.
- 16 raqamlangan theme + `classic` saqlanadi (dekor ≠ action).
- Strangler: sahifa/modul bo‘yicha migratsiya, big-bang yo‘q.
- Faqat bepul / open-source vositalar.

### Non-goals

- API, DB, biznes logika, autentifikatsiya, ruxsat hisoblash, rol huquqlari — **o‘zgarmaydi**.
- ScopeSummary — **hozircha yo‘q**.
- Chromatic va boshqa pullik visual xizmatlar — **yo‘q**.
- Spek yozilishi ≠ implementatsiya ruxsati.

---

## 2. Yakuniy qarorlar (qulflangan)

| # | Mavzu | Qaror |
|---|--------|--------|
| 1 | Primary | `#0f766e`. AA o‘tmagan kombinatsiyalar **ishlatilmaydi**. |
| 2 | Theme skinlari | **(b):** dekor saqlanadi; action = semantic AA `action.primary`. Barcha theme ID saqlanadi. |
| 3 | Tezyuk yashili | Expeditor/Tezyuk **role/cover accent** only; global primary emas. |
| 4 | ScopeSummary | Keyingi bosqichga qoldiriladi. |
| 5 | Visual | Web: **Playwright**. Flutter: **`flutter_test` Golden Tests**. Pullik xizmat yo‘q. |
| 6 | Tokens | `packages/design-tokens` + `tokens.json` → CSS + TypeScript + Dart. |
| 7 | Muddat | Bitta dasturchi; **ketma-ket**; parallel 11–13 hafta jadvali **qabul qilinmagan**; har bosqich alohida baho. |
| 8 | Gate | Bosqich demo → tasdiq → keyingi. Implement — alohida ruxsat bilan. |

---

## 3. Approaches

| | A Token-first strangler | B CSS-only / Flutter qo‘lda | C Big-bang |
|---|-------------------------|-----------------------------|------------|
| | **Tanlangan** | Rad (drift) | Rad (xavf) |

---

## 4. Chegaralar va qamrov

- Bitta dasturchi; AI yordam ok; testlar majburiy.
- Theme ID’lar: `APP_THEME_IDS` dagi **hammasi** saqlanadi — `classic` + 16 variant (**17 ID**). Foydalanuvchi tilida “16 theme” = raqamlangan skinlar; `classic` ham o‘chirilmaydi.
- Web: barcha mavjud sahifalar (~259 `page.tsx`) — strangler qamrov.
- Flutter rollari: Agent, Expeditor/Tezyuk cover, Supervisor, Cashier, Attendance (+ shared chrome).
- Mavjud fayllarni spek jarayonida o‘chirish/qayta yozish yo‘q; implement faqat ruxsatdan keyin.
- Workspace qoidalari (picker-labels va hokazo) saqlanadi.

---

## 5. WCAG AA — `#0f766e` (default / hover / pressed / disabled / fonlar)

### 5.1 Tasdiqlangan ladder

| Token | HEX | Oq matn kontrasti | AA normal (≥4.5) |
|-------|-----|-------------------|------------------|
| `action.primary` | `#0f766e` | **5.47** | PASS |
| `action.primaryHover` | `#0d6660` | **6.80** | PASS |
| `action.primaryPressed` | `#0b5c56` | **7.84** | PASS |
| `action.onPrimary` | `#ffffff` | — | (fill ustida) |

### 5.2 Primary matn / link turli fonlarda

| Fon | Nisbat | AA text | Qoida |
|-----|--------|---------|--------|
| `#ffffff` | 5.47 | PASS | OK |
| `#f4f6f8` canvas | 5.05 | PASS | OK |
| `#f1f5f9` | 5.00 | PASS | OK |
| `#f0fdfa` / `#ecfdf5` (ochiq skin tint) | 5.25 / 5.20 | PASS | OK |
| `#e6f4f2` soft | 4.84 | PASS | OK — soft max qorong‘ilik chegara yaqin |
| `#d8efec` soft | 4.56 | PASS | OK — **eng quyuq ruxsat etilgan** soft + primary text |
| `#cce9e5` | **4.26** | **FAIL** | **Ishlatilmasin** primary text bilan |
| `#13202b` / `#0f172a` | ~3.0 | **FAIL** | Primary fill/text invert **taqiqlangan**; dark ustida `onPrimary` emas, alohida dark token kerak bo‘lsa keyin |

### 5.3 Hover / pressed matn sifatida (outline/link)

`#0d6660` va `#0b5c56` oq va soft `#e6f4f2` / `#f0fdfa` da ≥6.0 — PASS.

### 5.4 Disabled — FAOL qoidalar (yuvilgan primary TAQIQLANADI)

Tekshiruv:

| Pattern | Natija |
|---------|--------|
| Oq matn + yuvilgan primary fill (`~#93c1be`) | **~1.98 FAIL** — ishlatilmasin |
| Primary 50% mix matn oqda | **FAIL** |
| `#94a3b8` matn ochiq fonda | **FAIL** (~2.5) |
| Disabled fill `#e2e8f0` + matn `#64748b` | **3.86 FAIL** |
| Disabled fill `#e2e8f0` + matn `#475569` | **6.15 PASS** |
| Disabled fill `#f1f5f9` + matn `#475569` | **6.92 PASS** |
| Transparent/ghost disabled + matn `#64748b` on `#ffffff` | **4.76 PASS** |
| Transparent + `#64748b` on `#f8fafc` | **4.55 PASS** |

**Majburiy disabled tokenlar (taklif, implement paytida `tokens.json`):**

| Token | Qiymat | Izoh |
|-------|--------|------|
| `action.disabledBg` | `#f1f5f9` | Neutral; primary tint emas |
| `action.disabledFg` | `#475569` | AA ≥4.5 |
| `action.disabledBorder` | `#e2e8f0` | Ixtiyoriy |

Disabled filled primary **ko‘rinishi** primary yuvish bilan emas — neutral disabled. `opacity` faqat butun control uchun qo‘shimcha bo‘lishi mumkin, lekin yakuniy computed contrast AA dan past bo‘lmasligi kerak.

### 5.5 Soft / ghost hover fon

| Soft bg + primary text | AA |
|------------------------|-----|
| `#E6F4F2` | PASS (4.84) |
| `#D8EFEC` | PASS (4.56) — soft pastki chegara |
| `#CCE9E5` | **FAIL** — taqiqlanadi |

### 5.6 Secondary / muted matn

| Token | HEX | Canvas `#f4f6f8` | Qoida |
|-------|-----|------------------|--------|
| `text.secondary` | `#475569` | PASS | Default secondary |
| `text.muted` (eski `#64748B`) | — | canvasda **4.39 FAIL** | Canvasda `#64748B` **ishlatilmasin**; oqda OK lekin bir xil token uchun `#475569` afzal |
| `#94A3B8` | — | FAIL | Secondary/disabled matn sifatida taqiqlanadi |

### 5.7 Theme (b) qoidasi

- `themes.<id>.decor.*` — fon tint, swatch, chart, marketing chip (masalan `#14b8a6`) saqlanishi mumkin.
- `Button` / `Link` / `focus ring` / asosiy CTA — **har doim** global `action.primary` ladder (`#0f766e`…), theme decor primary emas.
- Theme ID rename/delete yo‘q.

### 5.8 Role accents

| Rol | Accent | Primary bilan |
|-----|--------|----------------|
| agent | `role.agent` (primary yaqin) | Aralashtirilmaydi — alohida token |
| expeditor / Tezyuk cover | Tezyuk yashil (`#0A6B3D` / `#0E8A4F` oilasi) | **Global primary emas** |
| supervisor | `role.supervisor` | Alohida |
| cashier | `role.cashier` (qiymat primary ga yaqin bo‘lishi mumkin) | Alohida token nomi |

---

## 6. Arxitektura

```
packages/design-tokens/
  tokens.json              ← yagona manba
  scripts/build.mjs        ← Node generator (OSS)
       │
       ├─► frontend/app/generated/salec-tokens.css
       ├─► frontend/lib/generated/salec-tokens.ts
       └─► mobile/lib/core/theme/generated/salec_tokens.dart
```

- CI: `tokens:build --check` (generated dirty → fail).
- Komponentlar faqat semantic tokenlar.
- Flutter: `SalecTheme` + `SalecRoleAccent`.

### Asosiy DS bloklari

1. Color tokens (+ theme decor + role)  
2. Typography scale  
3. Spacing / sizing / touch (≥44 mobil)  
4. Button variants  
5. Input / FormField  
6. DataTable + PivotToolbar  
7. Status badges  
8. Modal / Drawer  
9. Empty / Loading / Error / Forbidden (copy only; ACL o‘zgarmaydi)  
10. Responsive qoidalar  
11. Accessibility checklist  
12. Flutter shared widgets + golden  

ScopeSummary — reja ichida emas.

---

## 7. Vizual regressiya

### Web — Playwright (OSS)

Bir xil ekran + viewport + theme; Before baseline → After diff.

| ID | Ekran | Viewport | Theme | Rol |
|----|-------|----------|-------|-----|
| V-Login | Login | 1280, 390 | classic | — |
| V-Shell | Shell + nav | 1280, 768 | classic + 1 ochiq skin | admin |
| V-Table | List/table | 1280, 390 | classic | operator |
| V-Form | Settings form | 1280 | classic | admin |
| V-Empty | Empty / Forbidden copy | 1280 | classic | cheklangan |

### Flutter — Golden Tests (`flutter_test`)

| ID | Ekran | Qurilma o‘lchami | Rol |
|----|-------|------------------|-----|
| G-Agent | Home / AppBar | phone | agent |
| G-Expeditor | Tezyuk/expeditor chrome | phone | expeditor |
| G-Supervisor | Home | phone | supervisor |
| G-Cashier | Home | phone | cashier |
| G-Attendance | Attendance shell | phone | attendance |

Pullik xizmat yo‘q. Baseline’lar repo yoki CI artifact — implement oldidan aniqlashtiriladi (ochiq savol §12).

---

## 8. Rol qabul mezonlari (huquq o‘zgarmaydi)

- **Web admin:** 17 theme ID ishlaydi; action AA; focus/skip.
- **Web operator:** jadval/empty DS; CTA semantic.
- **Web cheklangan:** Forbidden copy; menu visibility logikasi o‘zgarishsiz.
- **Agent / Cashier / Supervisor:** shared kit; primary `#0f766e`.
- **Expeditor/Tezyuk:** yashil accent; primary aralashmagan.
- **Attendance:** empty izohlari; `tabel.*` huquqlari o‘zgarishsiz.

Har rol: tegishli V/G test + qisqa smoke (nav, 1 ro‘yxat, 1 CTA).

---

## 9. Bosqichlar (ketma-ket, bitta dasturchi)

**Umumiy kalendar deadline yo‘q.** Qiymatlar — taxminiy **kishilik kun**.  
Tartib: 0 → 1 → 2 → 3 → 4 → 5. Keyingisi faqat tasdiqdan keyin.

---

### Bosqich 0 — Foundation (tokenlar + generator)

**Baho:** 6–10 kishilik kun  

**Vazifalar**
1. `packages/design-tokens` yaratish; `tokens.json` (color ladder, disabled, soft limits, typography, space, role accents, 17 theme decor).
2. Generator: CSS + TS + Dart.
3. CI `--check`.
4. Theme (b) map: decor vs `action.*`.
5. WCAG assert script (OSS) — §5 jadvalidagi PASS/FAIL qoidalari.
6. Minimal token preview (dev-only yoki CLI) — ixtiyoriy.

**Fayllar (kutiladigan, ruxsatdan keyin)**
- Create: `packages/design-tokens/**`
- Create: `frontend/app/generated/salec-tokens.css`
- Create: `frontend/lib/generated/salec-tokens.ts`
- Create: `mobile/lib/core/theme/generated/salec_tokens.dart`
- Modify: root/frontend/mobile package scripts, CI; `globals.css` import (minimal)
- **Tegilmaydi:** API, DB, auth, access, business modules

**Testlar**
- Generator unit (HEX → output).
- `tokens:build --check`.
- WCAG script: primary/hover/pressed/disabled/soft qoidalari.
- Playwright: token preview bo‘lsa V-swatch before/after.

**Qabul**
- Web va Dart da `action.primary == #0f766e`.
- Disabled tokenlar §5.4 ga mos.
- 17 theme ID mavjud; rename yo‘q.
- Demo → **tasdiq**.

---

### Bosqich 1 — Primitives

**Baho:** 8–12 kishilik kun  

**Vazifalar**
1. Button: primary/secondary/outline/ghost/danger/link; hover/pressed/disabled AA tokenlardan.
2. Focus-visible; `transition` aniq property (no `all`).
3. Badge / status semantic.
4. FormField: label + inline error.
5. Empty / Loading / Error / Forbidden (faqat UI copy).
6. Dialog/Drawer kontrakti (focus trap, sticky CTA).
7. Login/face raw teal CTA → DS Button (faqat stil).
8. Flutter primitive’lar **shu bosqichda emas** — Bosqich 4 (ketma-ket yukni ushlab turish).

**Fayllar**
- `frontend/components/ui/button.tsx`, `button-variants.ts`, `badge.tsx`, `input.tsx`, `dialog*.tsx`, `empty-state.tsx`
- Login CTA panellar
- Ixtiyoriy: `frontend/components/design-system/**`

**Testlar**
- Unit: variants / empty-state.
- Playwright: V-Login, V-Form — classic + 1 ochiq skin (action baribir `#0f766e`).
- Disabled + hover state screenshot yoki contrast check.

**Qabul**
- Barcha button holatlari §5 ga mos.
- Ochiq skin fonida ham action semantic.
- Demo → **tasdiq**.

---

### Bosqich 2 — Data surfaces

**Baho:** 12–18 kishilik kun  

**Vazifalar**
1. DataTable standard (sticky, tabular-nums, empty/loading, align).
2. PivotToolbar — report chrome birlashtirish (presentation).
3. Kamida 2 og‘ir yuza migratsiyasi (masalan balances qisman + payroll yoki report chrome) — logika o‘zgarmaydi.
4. Responsive &lt;md qoida.
5. ScopeSummary — **qilinmaydi**.

**Fayllar**
- `frontend/components/design-system/data-table/**`, pivot toolbar
- `client-balances-workspace.tsx` (presentation), `payroll-sheet-table.tsx`, `components/reports/**/*-pivot-saved-chrome.tsx`

**Testlar**
- Playwright V-Table, V-Empty.
- Smoke: API javob / hisob o‘zgarishsiz.

**Qabul**
- Migratsiya qilingan ekranlar DS jadval qoidalarida.
- Demo → **tasdiq**.

---

### Bosqich 3 — Shell + Web modul sweep

**Baho:** 10–15 kishilik kun  

**Vazifalar**
1. App-shell / drawer parity (UI).
2. Orders/payments/tabel status → StatusBadge.
3. Report stub UI (yashirish yoki “Tez orada”) — routing huquqi o‘zgarmaydi.
4. Globals: scrollbar/transition/focus qoidalari.
5. Hardcode `bg-teal-*` yangi kodda taqiqlash (soft grep).

**Fayllar**
- `app-shell*`, orders/payments/tabel presentation, reports menu/stub, `globals.css`

**Testlar**
- Playwright V-Shell + 1 modul.
- Grep: yangi fayllarda raw teal CTA yo‘q.

**Qabul**
- Shell + tanlangan modullar token-based.
- Demo → **tasdiq**.

---

### Bosqich 4 — Flutter shared + rollar

**Baho:** 12–18 kishilik kun  

**Vazifalar**
1. Generated tokens + `SalecTheme`.
2. Shared widgets: Button, Field, Badge, AppBar, StateView, list, sheet.
3. Migratsiya tartibi: Agent → Cashier → Supervisor → Expeditor/Tezyuk → Attendance.
4. Tezyuk accent alohida; primary `#0f766e`.
5. Golden tests: G-Agent … G-Attendance.

**Fayllar**
- `mobile/lib/core/theme/**`, `mobile/lib/core/widgets/**`
- Feature chrome (agent, cashier, supervisor, expeditor, attendance)
- `app_colors.dart` / `tezyuk_colors.dart` — bridge/deprecate (qiymat generated’dan)

**Testlar**
- `flutter test` + golden.
- Rol smoke checklist.

**Qabul**
- Barcha rollar shared kit; Tezyuk aralashmagan; golden yashil.
- Demo → **tasdiq**.

---

### Bosqich 5 — Purge + to‘liq suite + audit gate

**Baho:** 5–8 kishilik kun  

**Vazifalar**
1. `teal-*` / `emerald-*` allowlist + CI grep.
2. To‘liq Playwright + Flutter golden suite.
3. Tanlangan fayllarda Web Interface Guidelines qayta tekshiruv.
4. Qolgan backlog ro‘yxati.

**Fayllar**
- CI scripts, qolgan presentation hardcode’lar, screenshot/golden baselines

**Testlar**
- CI: tokens check + Playwright + `flutter test`.
- Guidelines review qaydları.

**Qabul**
- Gate yashil; yakuniy demo → **DS foundation yopish tasdig‘i**.

---

### Hajm jadvali (deadline emas)

| Bosqich | Kishilik kun |
|---------|----------------|
| 0 | 6–10 |
| 1 | 8–12 |
| 2 | 12–18 |
| 3 | 10–15 |
| 4 | 12–18 |
| 5 | 5–8 |
| **Jami** | **~53–81 kishilik kun** |

Tasdiq kutish vaqti qo‘shiladi. Parallel reja yo‘q.

---

## 10. Implementatsiya gate

```
Spek (shu hujjat)
  → foydalanuvchi: "Bosqich N ni implement qil"
  → ish + testlar
  → demo
  → tasdiq
  → keyingi bosqich
```

**Alohida ruxsatsiz hech qanday bosqich kodi yozilmaydi.**

---

## 11. Builder uchun qisqa qoidalar

- Semantic tokenlar + generator majburiy.
- Theme (b): decor ≠ action.
- Primary `#0f766e` + §5 FAIL kombinatsiyalar taqiqlangan.
- Disabled = neutral `#f1f5f9` / `#475569`, yuvilgan primary emas.
- Tezyuk = role accent only.
- ScopeSummary yo‘q.
- Playwright + Flutter golden; pullik yo‘q.
- ACL/API/DB/auth tegilmaydi.
- Har bosqich: testlar + demo + tasdiq.

---

## 12. Ochiq savollar (implement oldidan ixtiyoriy)

1. Playwright/golden baseline’lar git’da saqlansinmi yoki faqat CI artifact?  
2. Token preview uchun dev-only route kerakmi?  
3. Forbidden / empty default matn tili: `ru` yoki `uz`?  
4. **Bosqich 0 ga implement ruxsati** — alohida buyruq bilan beriladi.

---

## 13. Hujjat holati

- **Yakuniy reja fayli:** `docs/superpowers/specs/2026-12-02-salec-design-system.md`  
- Oldingi draft (`…-design-system-design.md`) arxiv sifatida qolishi mumkin; **ishchi manba — shu fayl**.  
- Implementatsiya: **kutilmoqda / ruxsat yo‘q**.
