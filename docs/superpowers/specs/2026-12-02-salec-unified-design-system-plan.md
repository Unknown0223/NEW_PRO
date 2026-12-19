# Sales Arena — Unified Design System Implementation Plan

**Sana:** 2026-12-02  
**Holat:** Yakuniy reja; implementatsiya boshlanmagan  
**Qamrov:** Web (Next.js) + Mobile (Flutter)  
**Yondashuv:** Token-first strangler, bosqichma-bosqich migratsiya  
**Taxminiy mehnat:** 58–88 ish kuni (bitta dasturchi uchun; kafolatlangan muddat emas)

---

## 1. Maqsad

Sales Arena loyihasidagi Web va Flutter interfeyslarini yagona, izchil Design System asosida rivojlantirish. Mavjud sahifalarni birdaniga qayta yozmasdan, amaldagi UI bilan yangi komponentlarni yonma-yon ishlatib, bosqichma-bosqich migratsiya qilish.

### Asosiy natijalar

- Rang, tipografiya, spacing, radius, border, focus va holat tokenlari uchun yagona manba.
- Web va Flutter uchun sinxron generatsiya qilinadigan tokenlar.
- Qayta ishlatiladigan UI primitives va data-surface komponentlari.
- Navigatsiya, formalar, jadvallar, empty/loading/error/forbidden holatlarida izchillik.
- Accessibility, responsive xulq va vizual regressiya nazorati.
- Biznes logikasi, API, DB, autentifikatsiya va ruxsatlar o‘zgarmasligi.

---

## 2. Qarorlar ustuvorligi

Qarama-qarshilik yuzaga kelsa, quyidagi tartib amal qiladi:

1. Foydalanuvchi tomonidan oxirgi tasdiqlangan qarorlar.
2. Ushbu yakuniy, repo bilan solishtirilgan reja.
3. Oldingi Design System speki.
4. Dastlabki UI/UX audit tavsiyalari.

Eski `docs/superpowers/specs/2026-12-02-salec-design-system.md` fayli tarixiy hujjat sifatida saqlanadi. Ushbu reja uni o‘chirib yubormaydi yoki o‘zgartirmaydi.

---

## 3. Qulflangan dizayn qarorlari

### 3.1 Arxitektura va tokenlar

- Arxitektura: **A — token-first strangler**.
- Yagona manba: `packages/design-tokens/tokens.json`.
- Paket nomi: `@salec/design-tokens`.
- Generatsiya qilinadigan fayllar:
  - `frontend/app/generated/salec-tokens.css`
  - `frontend/lib/generated/salec-tokens.ts`
  - `mobile/lib/core/theme/generated/salec_tokens.dart`
- Generator: `packages/design-tokens/scripts/build.mjs`.
- WCAG tekshiruvi: `assert-wcag.mjs`.
- Root skriptlar: `tokens:build`, `tokens:check`, `tokens:wcag`.
- Generatsiya qilingan fayllar Git’ga commit qilinadi.
- HEX qiymatlar kichik harflarda chiqariladi.
- CI `tokens:check` va `tokens:wcag` tekshiruvlarini bajaradi.

### 3.2 Ranglar

- Action primary: `#0f766e`.
- Disabled background: `#f1f5f9`.
- Disabled foreground: `#475569`.
- Primary hover/pressed ranglari WCAG AA tekshiruvidan o‘tishi shart.
- Oq matn bilan kontrasti yetarli bo‘lmagan och primary ranglar action sifatida ishlatilmaydi.
- `classic` theme swatch ichidagi `#0d9488` dekorativ rang sifatida qolishi mumkin.
- Theme dekor ranglari va semantic action ranglari qat’iy alohida tushunchalar.
- Tezyuk yashil rangi global primary emas, role/cover accent sifatida qoladi.

### 3.3 Theme identifikatorlari

- Mavjud **17** ta theme ID saqlanadi: `classic` + 16 ta mavjud ID.
- Theme ID’larni rename qilish, o‘chirish yoki almashtirish ushbu ish doirasiga kirmaydi.
- Stage 0 theme dekor qismi faqat mavjud `appThemeSwatches` ichidagi `bg`, `primary`, `muted` qiymatlari va 17 ID parity’sini qamrab oladi.

### 3.4 Stage 0 runtime wire

- Stage 0 uchun **Wire A — generate only**.
- Stage 0 `globals.css` fayliga import qo‘shmaydi.
- Stage 0 mavjud `--primary` qiymatini o‘zgartirmaydi.
- Stage 0 `app-theme.ts`, Flutter theme fayllari yoki UI komponentlariga tegmaydi.
- Tokenlarning runtime ulanishi Stage 1 doirasida, alohida qaror va tasdiqdan keyin ko‘rib chiqiladi.

### 3.5 Preview va ScopeSummary

- Stage 0 preview faqat CLI orqali.
- Dev route yoki vaqtinchalik preview sahifasi yaratilmaydi.
- ScopeSummary («visible N / permitted M») ushbu reja bosqichlaridan chiqarilgan; keyingi alohida spek va tasdiq talab qiladi.

---

## 4. Repo holatidan kelib chiqqan cheklovlar

Audit va repo tekshiruvida qayd etilgan holatlar:

- `packages/design-tokens` hali mavjud emas.
- Workspace ichida `packages/*` va `@salec/*` paket namunalari mavjud.
- Web’da taxminan 260 ta `page.tsx` bor.
- `frontend/components/ui` ichida button, badge, input, select, label, table, dialog, empty-state, skeleton va loader kabi komponentlar mavjud.
- Checkbox, Switch, Textarea va Drawer/Sheet uchun mavjud maxsus komponentlarni tekshirib, kerak bo‘lsa wrapper yoki kengaytma qilish lozim; mavjudlarini ko‘rmasdan takror yaratmaslik kerak.
- `frontend/components/dashboard/app-shell.tsx` mavjud.
- Playwright E2E va `@axe-core/playwright` mavjud.
- Client Balances UI taxminan 2179 qatorli monolit; refaktor regressiya xavfi yuqori.
- Pivot/saved chrome 20 dan ortiq faylda uchraydi; hammasini bir bosqichda migratsiya qilish realistik emas.
- Flutter’da `app_colors`, `tezyuk_colors`, `app_theme`, `tezyuk_theme`, typography kabi parallel theme fayllari mavjud.
- Flutter Golden Tests hozircha ishlatilmagan; ularni yangi test infratuzilmasi sifatida kiritish kerak.
- Flutter qamroviga Agent, Cashier, Supervisor, Expeditor/Tezyuk, Attendance va **Cover** kiradi.
- Reports modulida ko‘p pivot mavjud; shell va umumiy chrome’ni ustuvor qilib, pivotlarni bosqichma-bosqich ko‘chirish kerak.

Bu faktlar implementatsiya oldidan repo ichida qayta tekshiriladi. Fayl yo‘llari va komponent nomlari o‘zgargan bo‘lsa, avvalgi auditga ko‘r-ko‘rona tayanilmaydi.

---

## 5. Bosqichlar

### Bosqich 0 — Foundation: token paketi va CI

**Maqsad:** Tokenlarni runtime UI’ga ulamasdan, ishonchli generatsiya infratuzilmasini yaratish.

**Ishlar:**

- `packages/design-tokens/` paketini yaratish.
- `tokens.json` schema va token qiymatlarini kiritish.
- CSS, TypeScript va Dart generatorlarini yaratish.
- Uchta generated output’ni chiqarish.
- `tokens:build`, `tokens:check`, `tokens:wcag` root skriptlarini qo‘shish.
- CI’da check va WCAG tekshiruvlarini ulash.
- CLI preview imkoniyatini berish.
- Theme ID parity va output sync testlarini qo‘shish.

**Tegilmaydi:**

- `globals.css`, `app-theme.ts` va Flutter runtime theme fayllari.
- UI komponentlari va sahifalar.
- API, DB, auth, ACL va biznes logikasi.

**Testlar:**

- T0: generator fixture unit test.
- T1: `--check` clean/dirty holatlari.
- T2: WCAG assertion.
- T3: `APP_THEME_IDS` bilan 17 theme ID parity.
- T4: CSS/TS/Dart output sync.
- T5: Playwright swatch preview — **skip**; preview route yo‘q va yaratilmaydi.

**Qabul mezonlari:**

- Uchta generated fayl mavjud va bir-biriga mos.
- `tokens:check` va `tokens:wcag` muvaffaqiyatli.
- `action.primary` uchala platformada `#0f766e`.
- Disabled ranglari qulflangan qiymatlarga mos.
- 17 theme ID parity tekshiruvi o‘tadi.
- CLI preview ishlaydi.
- UI runtime ko‘rinishi va xulqi o‘zgarmagan.

**Asosiy xavf:** Tokenlar hozircha runtime’da ishlatilmaydigan («dead tokens») bo‘lib turadi. Bu Stage 0 uchun ataylab qabul qilingan holat.

**Taxmin:** 5–8 ish kuni.

---

### Bosqich 1 — Web primitives va token wire

**Maqsad:** Web uchun izchil bazaviy komponentlar va holat kontraktlarini shakllantirish.

**Ishlar:**

- Mavjud `components/ui` komponentlarini audit qilib kengaytirish.
- Button, Badge, Field, form error, Loading, Empty, Error va Forbidden state kontraktlarini belgilash.
- Input/Select mavjudlarini qayta ishlatish; Checkbox/Switch/Textarea/Drawer kerak bo‘lsa mavjud komponentlar ustida wrapper yoki kengaytma qilish.
- Modal/Drawer xulqini mavjud app-shell va dialog arxitekturasiga moslashtirish.
- Keyboard focus, focus-visible, disabled, loading, validation va reduced-motion holatlarini standartlashtirish.
- Face login, bonus va payment header kabi cheklangan namuna yuzalarda migratsiya.
- Generated CSS tokenlarini ulash strategiyasini tayyorlash.

**Alohida qaror talab qiladi: `--primary` mapping**

- Variant A: yangi tokenlarni ulash, mavjud `--primary`ni o‘zgartirmaslik.
- Variant B: semantic action primary’ni mavjud `--primary`ga map qilish.
- Ushbu mapping bo‘yicha qaror Stage 1 boshlanishidan oldin alohida tasdiqlanadi. Stage 0 tasdig‘i buni avtomatik tasdiqlamaydi.

**Testlar:**

- Web component/unit testlari.
- Playwright orqali login va form holatlari.
- Axe accessibility tekshiruvlari.
- Keyboard navigation, focus, disabled va inline error holatlari.

**Qabul mezonlari:**

- Komponentlar mavjud UI bilan orqaga mos ishlaydi.
- Focus aniq ko‘rinadi.
- Disabled ranglar WCAG talablariga mos.
- Form xatolari faqat toast bilan cheklanmaydi; tegishli maydon yonida ko‘rsatiladi.
- Namuna sahifalarda vizual va funksional regressiya yo‘q.
- API va biznes xulqi o‘zgarmagan.

**Asosiy xavf:** `--primary` mapping noto‘g‘ri tanlansa, migratsiya paytida ranglar keskin o‘zgarishi mumkin.

**Taxmin:** 10–14 ish kuni.

---

### Bosqich 2 — Data surfaces

**Maqsad:** Jadval, pivot toolbar va raqamli ma’lumot ko‘rinishlarini izchil qilish.

**Ishlar:**

- DataTable kontraktini yaratish yoki mavjud table komponentini kengaytirish.
- PivotToolbar va umumiy filter/action chrome’ni ajratish.
- NumericCell va StatusBadge ko‘rinishlarini standartlashtirish.
- Kichik ekranlarda jadvaldan card/list ko‘rinishiga o‘tish strategiyasi.
- Client Balances UI’ni ehtiyotkorlik bilan kichik qismlarga ajratish; biznes hisob-kitoblariga tegmaslik.
- Payroll, bitta Supervisor table va 2–3 pivot consumer’ni namuna sifatida migratsiya qilish.
- Qolgan pivotlarni backlog’ga ajratish; 20+ faylni birdaniga ko‘chirmaslik.

**ScopeSummary:** Ushbu bosqichga kirmaydi.

**Testlar:**

- Sorting/filtering/pagination UI testlari.
- Empty state va forbidden state farqini tekshirish.
- Balances uchun mavjud hisob-kitob natijalarini regression test qilish.
- API request/response o‘zgarmaganini tekshirish.
- Responsive Playwright testlari.

**Qabul mezonlari:**

- Hisob-kitoblar va API xulqi o‘zgarmagan.
- Empty va forbidden holatlar chalkashmaydi.
- Jadvalning asosiy amallari desktop va mobile viewportlarda ishlaydi.
- Migratsiya qilingan consumer’lar umumiy komponentlardan foydalanadi.
- Qolgan pivotlar bo‘yicha aniq backlog mavjud.

**Asosiy xavf:** Balances monoliti va ko‘p pivot consumer sababli regressiya hamda scope creep.

**Taxmin:** 14–22 ish kuni.

---

### Bosqich 3 — Web shell va ustuvor modullar migratsiyasi

**Maqsad:** Web navigatsiyasi va sahifa karkasini izchil qilish, muhim modullarni strangler usulida ko‘chirish.

**Ishlar:**

- App shell, sidebar/drawer, page header va content spacing parity.
- Status chip/badge va umumiy sahifa holatlari.
- Report stub sahifalarining tushunarli UX’i.
- Skip link, keyboard navigation va locale/lang atributlarini tekshirish.
- Forbidden/permission UX matnlarini izchil qilish; ACL’ni o‘zgartirmaslik.
- Barcha modullar bo‘yicha smoke review.
- Chuqur migratsiya ustuvorligi: Orders, Payments, Tabel, Clients, Kassa, Access va Reports shell.
- Reports pivotlarini umumiy chrome orqali bosqichma-bosqich ko‘chirish.

**Muhim cheklov:** «Barcha modullarni ko‘rish» barcha 260 sahifani pixel-perfect qayta ishlash degani emas. Qabul mezoni — ustuvorlik ro‘yxati, smoke tekshiruv va tanlangan muhim sahifalarning migratsiyasi. Qolgan sahifalar backlog’da qayd etiladi.

**Testlar:**

- Playwright navigation/shell smoke.
- Role-based visual/smoke coverage.
- Responsive testlar.
- Locale/lang, skip link, focus, forbidden state accessibility testlari.

**Qabul mezonlari:**

- Navigatsiya va shell izchil.
- Mavjud role/ACL qarorlari o‘zgarmagan.
- Ustuvor modullar tekshirilgan va migratsiya holati qayd etilgan.
- Barcha modullar bo‘yicha smoke natijalari mavjud.
- Pixel-perfect migratsiya qilinmagan sahifalar backlog’da ochiq ko‘rsatilgan.

**Asosiy xavf:** «Hamma modul» talabi chegaralanmasa, scope nazoratsiz kengayadi.

**Taxmin:** 12–18 ish kuni.

---

### Bosqich 4 — Flutter shared Design System va rollar

**Maqsad:** Flutter theme’larini birlashtirish va umumiy widgetlar orqali rollararo izchillik yaratish.

**Ishlar:**

- SalecTheme va umumiy text theme.
- Semantic ranglar va role accent’larni ajratish.
- Mavjud `app_colors`, `tezyuk_colors`, `app_theme`, `tezyuk_theme`, typography fayllarini audit qilib, bosqichma-bosqich yagona theme qatlamiga o‘tkazish.
- Umumiy Button, Field, Status, Loading, Empty, Error va dialog/widget kontraktlari.
- Rol migratsiyasi tartibi:
  1. Agent
  2. Cashier
  3. Supervisor
  4. Expeditor/Tezyuk
  5. Attendance
  6. Cover
- Tezyuk yashil rangini global primary emas, role/cover accent sifatida saqlash.
- Flutter Golden Test infratuzilmasini yangi joriy etish.

**Testlar:**

- `flutter analyze`.
- Widget testlari.
- Golden testlar: umumiy komponentlar va migratsiya qilingan muhim ekranlar.
- Har bir rol uchun smoke test.
- Theme parity va accessibility tekshiruvlari.

**Qabul mezonlari:**

- Parallel theme’lar nazorat ostida yagona theme qatlamiga ko‘chgan.
- Barcha ko‘rsatilgan rollar bo‘yicha migratsiya holati qayd etilgan.
- Golden testlar barqaror ishlaydi.
- `flutter analyze` va widget testlari muvaffaqiyatli.
- Role accent global action primary bilan chalkashmaydi.

**Asosiy xavf:** Golden testlarning platforma/font farqlari sababli beqarorligi va Tezyuk accent chalkashuvi.

**Taxmin:** 12–18 ish kuni.

---

### Bosqich 5 — Hardcode cleanup va yakuniy audit gate

**Maqsad:** Yangi Design System qoidalarini mustahkamlash va migratsiya natijasini tekshirish.

**Ishlar:**

- `teal-*` / `emerald-*` va hardcoded ranglarni qidirish.
- Ruxsat etilgan istisnolar uchun allowlist.
- Yangi hardcode’larni cheklovchi lint/CI qoidalari.
- `transition: all`, yashirin scrollbar, focus va icon-only action muammolarini qayta tekshirish.
- Web va Flutter accessibility/responsive audit.
- Hujjatlar va komponent foydalanish qo‘llanmasini yakunlash.

**Testlar:**

- CI allowlist/grep tekshiruvi.
- Web E2E + axe.
- Flutter analyze + widget/golden.
- Ustuvor sahifalar bo‘yicha regression smoke.

**Qabul mezonlari:**

- Hardcode istisnolari hujjatlashtirilgan.
- CI yangi taqiqlangan rang hardcode’larini aniqlaydi.
- Accessibility va responsive audit natijalari qayd etilgan.
- Ochiq qolgan ishlar backlog’da aniq ko‘rsatilgan.

**Asosiy xavf:** Grep/lint false positive’lari; allowlist qoidalari aniq bo‘lishi kerak.

**Taxmin:** 5–8 ish kuni.

---

## 6. Umumiy baholash

| Bosqich | Taxmin |
|---------|--------|
| 0 — Foundation | 5–8 kun |
| 1 — Web primitives | 10–14 kun |
| 2 — Data surfaces | 14–22 kun |
| 3 — Web shell/modullar | 12–18 kun |
| 4 — Flutter | 12–18 kun |
| 5 — Cleanup/audit | 5–8 kun |
| **Jami** | **58–88 ish kuni** |

Bu taxmin bitta dasturchi uchun. Repo holati, testlarni tuzatish, kutilmagan integratsiya muammolari va tasdiq jarayonlari muddatni o‘zgartirishi mumkin. Bu deadline yoki kafolat emas.

---

## 7. Qat’iy non-goals

Barcha bosqichlarda quyidagilar o‘zgartirilmaydi:

- API contract va backend business logic.
- Database schema va migration.
- Authentication.
- Authorization/ACL va role permission qoidalari.
- Role calculation.
- Cash-desk merge.
- Pricing, bonus va discount hisob-kitoblari.
- Orders/payments business flow.
- Data ingest.
- Mavjud theme ID’larni rename/delete qilish.

Agar UI ishini bajarish uchun bularni o‘zgartirish zarur bo‘lib qolsa, ish to‘xtatiladi va alohida taklif hamda tasdiq so‘raladi.

---

## 8. Bosqichlararo tasdiq va ish tartibi

Har bir bosqich quyidagi gate orqali bajariladi:

1. Bosqich oldidan aniq task/file/test/AC rejasi ko‘rsatiladi.
2. Foydalanuvchi shu bosqichni alohida tasdiqlaydi.
3. Faqat tasdiqlangan scope doirasida kod o‘zgartiriladi.
4. Belgilangan testlar bajariladi.
5. Natija, test loglari, o‘zgargan fayllar va qolgan risklar ko‘rsatiladi.
6. Demo yoki tekshirish natijasi taqdim etiladi.
7. Keyingi bosqich uchun yangi, alohida tasdiq olinadi.

Bosqich 0 tasdig‘i Bosqich 1 yoki keyingi bosqichlarga ruxsat bermaydi.

---

## 9. Hozirgi holat va keyingi qadam

- Ushbu hujjat — yakuniy reja.
- Kod implementatsiyasi boshlanmagan.
- Stage 0 uchun alohida **«Bosqich 0 ni implement qil»** tasdig‘i talab qilinadi.
- `--primary` mapping bo‘yicha qaror Stage 1 oldidan alohida olinadi.
- Eski `2026-12-02-salec-design-system.md` fayli o‘zgartirilmaydi.
- Ushbu reja fayli:

`docs/superpowers/specs/2026-12-02-salec-unified-design-system-plan.md`
