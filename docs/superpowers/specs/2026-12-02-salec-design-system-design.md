# Sales Arena Design System — yakuniy dizayn speki (v2, qarorlar qabul qilingan)

**Sana:** 2026-12-02  
**Status:** Spek tasdiqlangan qarorlar bilan yozilgan. **Implementatsiya boshlanmagan** — alohida ruxsatsiz kod yozilmaydi.  
**Yondashuv:** A — Token-first strangler.  
**Asos:** UI/UX audit + Web Interface Guidelines + foydalanuvchi qarorlari (2026-12-02).

---

## 1. Intent

Web (Next.js) va Flutter (mobil) uchun **yagona professional dizayn tili**: bitta token manbasi, semantic komponentlar, WCAG AA, before/after vizual nazorat. Mavjud mahsulot funksiyalari, rollar va 16 ta raqamlangan theme (+ `classic`) saqlanadi.

### Goals

- Semantic color/typography/spacing tokenlari Web + Flutter da bir xil manbadan.
- Asosiy harakat elementlari (tugma, havola, focus) AA kontrastga mos.
- Theme skinlari (dekor) saqlanadi; action tokenlari AA semantic qatlamdan.
- Har bosqich: ishlar, fayllar, testlar, qabul mezonlari; tugagach — demo + keyingi bosqich uchun tasdiq.
- Faqat bepul / open-source vositalar.

### Non-goals / anti-goals

- API, DB, biznes logika, autentifikatsiya, ruxsat hisoblash, rol huquqlari o‘zgarmaydi.
- ScopeSummary UI — **hozircha yo‘q** (keyingi alohida qaror).
- Pullik visual xizmatlar (Chromatic va hokazo) yo‘q.
- Big-bang UI rewrite yo‘q.
- Implementatsiyani spek yozilishi bilan avtomatik boshlash — **taqiqlangan**.

---

## 2. Qabul qilingan qarorlar

| # | Qaror | Qiymat |
|---|--------|--------|
| 1 | Primary | `#0f766e` (asosiy nomzod; quyida WCAG jadvali) |
| 2 | Ochiq theme skinlari | **B:** dekor saqlanadi; tugma/havola/action = AA semantic tokenlar; barcha theme ID saqlanadi |
| 3 | Tezyuk yashili | Faqat expeditor/cover **role accent**; global primary emas |
| 4 | ScopeSummary | Keyingi bosqichga qoldiriladi |
| 5 | Visual regressiya | Playwright (web); Flutter golden ko‘rib chiqiladi; pullik xizmat yo‘q |
| 6 | Token generator | `packages/design-tokens`; `tokens.json` yagona manba → CSS + TS + Dart |
| 7 | Muddat | Bitta dasturchi; har bosqich alohida baho; shoshilinch deadline yo‘q |
| 8 | Gate | Har bosqich oxirida natija ko‘rsatiladi; keyingisi uchun tasdiq kutiladi |
| 9 | Implement | Alohida ruxsatsiz boshlanmaydi |

---

## 3. Approaches

| | A Token-first strangler | B CSS-only, Flutter qo‘lda | C Big-bang rewrite |
|---|-------------------------|----------------------------|--------------------|
| | **Tanlangan** | Rad (drift) | Rad (xavf) |

---

## 4. Constraints

- Bitta dasturchi.
- `APP_THEME_IDS` dagi barcha ID’lar o‘zgarmaydi (`classic` + 16 variant = **17 ID**; foydalanuvchi tilida “16 theme” — raqamlangan variantlar; `classic` ham saqlanadi).
- Barcha mavjud Web sahifalar (~259 `page.tsx`) va Flutter rollari qamrovda (migratsiya strangler: bosqichma-bosqich).
- Vositalar: Node generator, Playwright, Flutter test/golden, repo CI — pullik emas.
- Picker-labels va boshqa workspace qoidalari saqlanadi.

---

## 5. WCAG AA — `#0f766e` tekshiruvi

Primary: `#0f766e`. On-primary matn: `#ffffff`.

| Holat | Fg / Bg | Nisbat | Talab | Natija |
|-------|---------|--------|-------|--------|
| Button label (oddiy matn) | `#fff` on `#0f766e` | **5.47** | ≥4.5 | PASS |
| Katta CTA | `#fff` on `#0f766e` | 5.47 | ≥3.0 | PASS |
| Link / primary text on white | `#0f766e` on `#fff` | 5.47 | ≥4.5 | PASS |
| Primary text on canvas `#f4f6f8` | | 5.05 | ≥4.5 | PASS |
| Primary text on muted `#f1f5f9` | | 5.00 | ≥4.5 | PASS |
| Primary text on skin tint `#f0fdfa` | | 5.25 | ≥4.5 | PASS |
| Primary text on `#ecfdf5` | | 5.20 | ≥4.5 | PASS |
| Icon / focus ring / border (UI) on white | | 5.47 | ≥3.0 | PASS |
| Hover taxmin `#0d6660` + oq matn | | ~6.80 | ≥4.5 | PASS |
| Pressed taxmin `#0b5c56` + oq matn | | ~7.84 | ≥4.5 | PASS |
| Soft container `#E6F4F2` + primary text | | 4.84 | ≥4.5 | PASS |
| Soft container `#D8EFEC` + primary text | | 4.56 | ≥4.5 | PASS |
| Soft container `#CCE9E5` + primary text | | **4.26** | ≥4.5 | **FAIL** |
| Primary fill on dark `#13202B` (invert badge) | | **3.02** | ≥4.5 | **FAIL** |
| Muted `#64748B` on `#f4f6f8` | | **4.39** | ≥4.5 | **FAIL** |
| Secondary `#475569` on canvas/white | | ≥6.99 | ≥4.5 | PASS |

### Kontrast yetarli bo‘lmaganda — majburiy variantlar

| Muammo | Qoida / taklif |
|--------|----------------|
| Primary matn `#CCE9E5` (va undan quyuqroq soft) da | Soft container eng ochiq rangi: **`#D8EFEC` yoki ochiroq**; yoki matn sifatida `color.text.primary` (qora/slate), primary faqat border/icon |
| Primary fill + qorong‘i matn (`#13202B`) | **Taqiqlanadi.** Primary fill ustida faqat `on-primary` (`#fff`) |
| `#64748B` canvasda secondary text | Secondary text token: **`#475569`** (yoki canvasda alohida AA muted) |
| Theme swatch’dagi ochiq dekor (`#14b8a6` va hokazo) | Faqat fon/chip/dekor; **action.primary / link / button** har doim semantic AA (`#0f766e` ladder) |

**Xulosa:** `#0f766e` asosiy primary sifatida **qabul qilinadi**, yuqoridagi cheklovlar token qoidalariga yoziladi.

### Taklif etiladigan primary ladder (implement paytida tokens.json)

| Token | HEX (taklif) | Izoh |
|-------|----------------|------|
| `color.action.primary` | `#0f766e` | Default |
| `color.action.primaryHover` | `#0d6660` | AA oq matn |
| `color.action.primaryPressed` | `#0b5c56` | AA oq matn |
| `color.action.onPrimary` | `#ffffff` | |
| `color.action.primarySoft` | `#E6F4F2` yoki `#D8EFEC` | Matn primary bo‘lsa ≥4.5 |

Role accents (primary emas):

| Rol | Accent (mavjud yo‘nalish) |
|-----|---------------------------|
| agent | primary bilan bir xil yoki yaqin |
| expeditor / Tezyuk cover | Tezyuk yashil oilasi (`#0A6B3D` / `#0E8A4F`) — **alohida** |
| supervisor | mavjud yashil accent |
| cashier | `#0f766e` ga yaqin — primary bilan bir xil bo‘lishi mumkin; alohida token saqlanadi |

---

## 6. Arxitektura

```
packages/design-tokens/
  tokens.json                 ← yagona manba
  scripts/build.mjs           ← generator (Node, OSS)
  → frontend/app/generated/salec-tokens.css
  → frontend/lib/generated/salec-tokens.ts
  → mobile/lib/core/theme/generated/salec_tokens.dart
```

- Komponentlar faqat **semantic** tokenlar (`color.action.primary`, `color.text.secondary`, …).
- Har bir `APP_THEME_ID` uchun `themes.<id>`: **dekor** (canvas tint, swatch, chart accent). Action semantic qatlam theme ID o‘zgarganda ham AA primary ladder’dan (B variant).
- CI: `npm run tokens:build -- --check` (generated dirty → fail).
- Flutter: `SalecTheme` + `SalecRoleAccent`; Tezyuk ranglari role/cover map.

---

## 7. Qamrov

### Web

Barcha dashboard/auth/settings/reports/tabel/… sahifalar strangler bilan; yangi DS avval primitive’larda, keyin og‘ir ekranlarda.

### Flutter rollari

- Agent  
- Expeditor / Tezyuk cover  
- Supervisor  
- Cashier  
- Attendance (va web tabel bilan bog‘liq UI)  
- Shared profile / sync chrome  

Rol **huquqlari** o‘zgarmaydi — faqat vizual kit.

---

## 8. Bosqichlar rejasi (bitta dasturchi)

**Umumiy muddat belgilanmagan.** Har qator — taxminiy **kishilik kun**; kalendar sprint deadline emas. Bosqich tugagach: demo → tasdiq → keyingisi.

### Bosqich 0 — Foundation (tokenlar + generator)

**Baho:** ~6–10 kishilik kun  

**Ishlar**
- `packages/design-tokens` + `tokens.json` (color, type, space, role, theme decor overlays).
- Generator: CSS variables, TS const, Dart const.
- CI `--check`.
- Theme B: har ID uchun decor map; `color.action.*` global AA.
- Primary ladder + soft-container qoidalari.
- Swatch/debug sahifa yoki story emas — minimal token preview (ixtiyoriy oddiy HTML/route, biznes logikasiz).

**Fayllar (kutiladigan)**
- Create: `packages/design-tokens/**`
- Create: `frontend/app/generated/salec-tokens.css`, `frontend/lib/generated/salec-tokens.ts`
- Create: `mobile/lib/core/theme/generated/salec_tokens.dart`
- Modify (keyinroq, shu bosqichda minimal): `frontend/app/globals.css` (import generated), package scripts / CI config
- **O‘zgarmaydi:** API, DB, auth, access modules

**Testlar**
- Generator unit: known HEX → output snippet.
- `--check` clean tree.
- WCAG jadvalidagi primary holatlar uchun oddiy assert script (OSS).
- Visual: token swatch before/after (Playwright bitta sahifa, agar preview bo‘lsa).

**Qabul mezonlari**
- Web CSS va Flutter Dart dagi `action.primary` == `#0f766e`.
- 17 theme ID tokens.json da mavjud; ID rename yo‘q.
- Generated fayllar qo‘lda tahrirlanmasligi hujjatlangan.
- Demo ko‘rsatilgan; keyingi bosqich uchun og‘zaki/yozma tasdiq.

---

### Bosqich 1 — Primitives (Button, Field, Badge, States, Modal)

**Baho:** ~8–12 kishilik kun  

**Ishlar**
- Button variants faqat semantic; `transition-all` → aniq property list; focus-visible ring.
- Badge / status semantic.
- FormField: label + inline error.
- Empty / Loading / Error / Forbidden (permission **copy only**; 403 logikasi o‘zgarmaydi).
- Dialog/Drawer kontrakti: focus trap, sticky CTA (mavjud dialog ustida).
- Login/face raw `bg-teal-*` CTA → DS Button (faqat stil).

**Fayllar**
- Modify: `frontend/components/ui/button.tsx`, `button-variants.ts`, `badge.tsx`, `input.tsx`, `dialog*.tsx`, `empty-state.tsx`
- Create (ixtiyoriy): `frontend/components/design-system/**` wrappers
- Modify: `frontend/components/login/face-login-challenge-panel.tsx` va o‘xshash CTA’lar
- Flutter (boshlang‘ich): `mobile/lib/core/widgets/salec_button.dart` (yoki Bosqich 4 ga siljitish mumkin — tasdiqda aniqlanadi)

**Testlar**
- Component/unit: button variants class tokens; empty-state role=status.
- Playwright before/after: `V-Login` (1280 + 390), classic + bitta ochiq skin (action hali AA primary).
- A11y smoke: focus ring visible; icon button aria-label qoidasi hujjatda.

**Qabul**
- Primary button oq matn + `#0f766e` AA.
- Ochiq skin fonida ham primary button semantic (dekor bg saqlangan).
- Demo + tasdiq.

---

### Bosqich 2 — Data surfaces (DataTable, PivotToolbar)

**Baho:** ~12–18 kishilik kun (monolit balances tufayli yuqori)  

**Ishlar**
- `DataTable` standard: sticky header, tabular-nums, empty/loading, column align.
- `PivotToolbar` — reports `*-pivot-saved-chrome` birlashtirish (presentation).
- Migratsiya: kamida 2 og‘ir yuza (masalan client-balances qisman, payroll yoki 1–2 report chrome) — **logika o‘zgarmaydi**.
- Responsive: &lt;md card yoki sticky first column qoidasi.

**Fayllar**
- Create: `frontend/components/design-system/data-table/**`, `pivot-toolbar*`
- Modify: `client-balances-workspace.tsx` (presentation), `payroll-sheet-table.tsx`, `components/reports/**/*-pivot-saved-chrome.tsx`
- ScopeSummary — **qilinmaydi**

**Testlar**
- Playwright: `V-Table` 1280 + 390 before/after.
- `V-Empty` empty vs forbidden copy.
- Unit: pivot toolbar notice/token class.

**Qabul**
- Bir xil jadval qoidalari migratsiya qilingan ekranlarda.
- Biznes hisob-kitob / API javoblari o‘zgarishsiz (smoke).
- Demo + tasdiq.

---

### Bosqich 3 — Shell + modul sweep (Web)

**Baho:** ~10–15 kishilik kun  

**Ishlar**
- App-shell nav / mobile drawer parity (UI).
- Orders/payments/tabel status → StatusBadge.
- Report stub menyu: yashirish yoki aniq “Tez orada” UI (routing huquqi o‘zgarmaydi).
- Skip link; `transition: all` / scrollbar qoidalari globals’da.
- `lang` / locale — faqat agar xavfsiz presentation; i18n backend o‘zgarmaydi.

**Fayllar**
- `app-shell*`, orders/payments/tabel presentation, reports menu/stub pages, `globals.css`

**Testlar**
- Playwright: `V-Shell`, bitta orders/payments ekran, classic + 1 skin.
- Grep gate (soft): yangi fayllarda `bg-teal-600` yo‘q.

**Qabul**
- Shell + tanlangan modullar DS tokenlari bilan.
- Demo + tasdiq.

---

### Bosqich 4 — Flutter shared widget system

**Baho:** ~12–18 kishilik kun  

**Ishlar**
- Generated tokens ulash; `SalecTheme`.
- Shared: Button, Field, Badge, AppBar, StateView, list/table patterns, modal/sheet.
- Agent → Cashier → Supervisor → Expeditor/Tezyuk (accent) → Attendance tartibida chrome migratsiya.
- Tezyuk yashili faqat role/cover; global primary `#0f766e`.
- Golden testlar: **ko‘rib chiqiladi** — agar barqaror chiqsa, asosiy shell’lar uchun yoqiladi; yo‘qsa Playwright-ga o‘xshash qo‘lda screenshot checklist (OSS).

**Fayllar**
- `mobile/lib/core/theme/**`, `mobile/lib/core/widgets/**`
- Feature chrome: agent, cashier, supervisor, expeditor/tezyuk, attendance
- Bridge/deprecate: `app_colors.dart`, `tezyuk_colors.dart` (qiymatlar generated’dan)

**Testlar**
- Dart analyze; widget testlar.
- Golden (agar yoqilsa) yoki fixed checklist screenshot.
- Rol smoke: har rol home + 1 asosiy ro‘yxat.

**Qabul**
- Barcha rollarda shared CTA primary AA; Tezyuk accent aralashmagan.
- Demo har rol uchun + tasdiq.

---

### Bosqich 5 — Hardcode purge + visual suite + audit gate

**Baho:** ~5–8 kishilik kun  

**Ishlar**
- `teal-*` / `emerald-*` allowlist + CI grep.
- To‘liq Playwright before/after to‘plami (quyidagi matritsa).
- Qayta Web Interface Guidelines tekshiruv (tanlangan fayllar).
- Hujjat: q whycarishgan ekranlar ro‘yxati / qolgan backlog.

**Fayllar**
- CI scripts, qolgan presentation hardcode’lar, visual baselines (`docs` yoki `frontend/e2e/__screenshots__` — pullik emas)

**Testlar**
- CI: tokens check + screenshot diff (threshold).
- Flutter golden yoki checklist imzolangan.

**Qabul**
- Gate yashil; backlog aniq; **DS “v1 foundation done”** deb yopish uchun alohida tasdiq.

---

### Baholash jadvali (bitta dasturchi)

| Bosqich | Kishilik kun (diapazon) |
|---------|-------------------------|
| 0 | 6–10 |
| 1 | 8–12 |
| 2 | 12–18 |
| 3 | 10–15 |
| 4 | 12–18 |
| 5 | 5–8 |
| **Jami** | **~53–81 kishilik kun** |

Bu **deadline emas** — faqat hajm. Parallel yo‘q (bitta odam). Har bosqich oralig‘ida tasdiq kutish vaqti qo‘shiladi.

---

## 9. Vizual regressiya matritsasi (Playwright)

Bir xil: ekran + viewport + theme. Before baseline bosqich boshida; after — oxirida.

| ID | Ekran | Viewport | Theme | Rol |
|----|-------|----------|-------|-----|
| V-Login | Login | 1280, 390 | classic | — |
| V-Shell | Shell + nav | 1280, 768 | classic + bitta ochiq skin | admin |
| V-Table | Orders yoki balances list | 1280, 390 | classic | operator |
| V-Form | Settings forma | 1280 | classic | admin |
| V-Empty | Bo‘sh / forbidden copy | 1280 | classic | cheklangan |
| V-Agent … V-Attendance | Mobil shell’lar | phone size | — | tegishli rol |

Flutter: golden ixtiyoriy; yo‘qsa xuddi shu ID’lar bo‘yicha qo‘lda OSS screenshot.

---

## 10. Rol qabul mezonlari (huquq o‘zgarmaydi)

- **Web admin:** theme ID switch; action AA; skip/focus.
- **Web operator:** table/empty qoidalari; CTA semantic.
- **Web cheklangan:** Forbidden copy; menu visibility logikasi o‘zgarishsiz.
- **Agent / Cashier / Supervisor:** shared kit; primary `#0f766e`.
- **Expeditor/Tezyuk:** yashil accent; primary aralashmagan.
- **Attendance/Tabel:** empty izohlari; `tabel.*` huquqlari o‘zgarishsiz.

---

## 11. Implementatsiya tartibi (gate)

```
[Spek] → foydalanuvchi: "Bosqich 0 ni implement qil" 
    → ish → demo → tasdiq 
    → "Bosqich 1" → … → Bosqich 5 → yakuniy tasdiq
```

**Alohida ruxsatsiz hech qanday bosqich kodi yozilmaydi.**

---

## 12. Ochiq savollar (spekdan keyin)

1. Bosqich 1 da Flutter `SalecButton` erta boshlansinmi, yoki Flutter butunlay Bosqich 4 da qolsinmi?  
2. Playwright baseline’lar git’ga qo‘yilsinmi (LFS?) yoki faqat CI artifact?  
3. Token preview uchun alohida `/dev/tokens` route kerakmi (faqat dev), yoki CLI swatch yetarlimi?  
4. Forbidden state matnlari qaysi tilda default (`ru` / `uz`)?  
5. Bosqich 0 ni implement qilishga **hozir ruxsat** bormi, yoki spek faqat arxiv?

---

## 13. Builder / executor uchun qisqa

- Semantic tokenlar + generator majburiy.  
- Theme B: decor ≠ action.  
- Primary `#0f766e` + jadvaldagi FAIL holatlar uchun qoidalar.  
- ScopeSummary yo‘q.  
- Biznes/API/DB/ACL tegilmaydi.  
- Har bosqich: demo + tasdiq.  
- Pullik xizmat yo‘q.
