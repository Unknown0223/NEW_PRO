# Audit Wave 0: xarita va skan

Sana: 2026-12-20
Holat: tasdiqlangan. Qo'shimcha: haqiqiy xato tuzatiladi, ta'sirsiz narsa qoladi.

## Nima va nima uchun

Loyiha qo‘pol boshlangan. Maqsad: noldan qurish tartibini audit qoidasiga aylantirish, har qatlamdagi xatoni topish va keyin tuzatish. Hozirgi ikki hujjat (`docs/QURILISH-KETMAKELIGI-VA-AUDIT.md`, `docs/AUDIT-TRACKER.md`) shu ishning xaritasi. Xarita kodga to‘liq mos kelmasa, keyingi tuzatish noto‘g‘ri joydan ketadi.

Bu hujjat faqat birinchi bo‘lakni belgilaydi: xaritani to‘g‘rilash va Wave 0 skanlarini yopish. Mahsulot kodi bu bo‘lakda o‘zgarmaydi.

## Hajm

Kichik o‘zgarish. Hujjatlar va skan natijalari. F0–F13 audit va tuzatish alohida ish, shu tasdiqdan keyin boshlanadi.

## Maqsadlar

- Qurilish hujjatidagi faktlar kodga mos: sahifa, model, mobil marshrut, sabablar soni, model nomlari, xodim `/new` sahifalari, tekshiruv nuqtalari soni.
- Tracker Wave 0 dagi 0.1–0.7 qatorlari haqiqiy buyruq natijasi bilan to‘ldiriladi.
- Topilmalar logiga faqat skan tasdiqlagan narsa yoziladi. Ataylab ochiq qolgan yo‘l “xato” deb belgilanmaydi.
- Keyingi ish (F0 audit) shu yangilangan tracker dan boshlanadi.

## Maqsad emas

- F0–F13 bo‘yicha kod tuzatish, sahifa qo‘shish, placeholder ni real sahifaga aylantirish.
- `device-ingest` ga JWT yoki `ensureTenantContext` qo‘shish. Terminal JWT siz yuboradi.
- Deploy, commit, bog‘liq bo‘lmagan lokal ishlar (oylik, foto, Face ID, KPI, mobil).
- Butun loyihani noldan qayta yozish.

## Muvaffaqiyatsizlik

- Hujjatda yana noto‘g‘ri model nomi yoki sahifa soni qolishi.
- Wave 0 qatori “yashil” bo‘lib, buyruq ishga tushmagan yoki chiqishi yozilmagan bo‘lishi.
- Middleware himoyasini `PROTECTED_ROUTE_PREFIXES` bilan aralashtirib, `/tabel` ochiq deb yozish.
- Skan paytida mahsulot kodini “tuzatib” qo‘yish.

## Cheklovlar

- Javob oddiy o‘zbekcha.
- Commit faqat so‘ralsa.
- Sifat darvozasi: bu bo‘lakda mahsulot kodi o‘zgarmasa, lint/typecheck skan natijasi sifatida yoziladi, tuzatish keyingi bo‘lakka qoladi.
- Tanlov yorlig‘i qoidasi va davomat terminali xotirasi o‘zgarmaydi.

## Yo‘llar

1. **Xarita, keyin dalil.** Avval hujjat faktlari, keyin Wave 0 skan, keyin tracker. Kod tegilmaydi. Tanlangan yo‘l: keyingi tuzatish aniq ro‘yxatdan ketadi.
2. **Darhol kod.** Prefix va tenant-context dan tuzatish. Tezroq, lekin xarita chala qoladi va ba’zi “xato” ataylab qilingan.
3. **Noldan qayta yozish.** Ishlayotgan savdoni sindiradi.

## Qaror qilingan ish

Foydalanuvchi 1-yo‘lni tanladi.

Bajariladi:

1. `docs/QURILISH-KETMAKELIGI-VA-AUDIT.md` faktlarini kodga moslash.
2. `docs/AUDIT-TRACKER.md` ni shu faktlar va Wave 0 natijasi bilan yangilash.
3. `docs/SAHIFALAR-XARITASI.md` dagi shu xaritaga bog‘liq xatolarni ham to‘g‘rilash (builder chaqiruvi: uchinchi xarita ham manba).
4. Wave 0 skanlarini ishga tushirish va chiqishni tracker ga yozish.

Kodda hozir tasdiqlangan faktlar (dizayn yozilayotganda):

- Web `page.tsx`: 266. `(dashboard)` ichida 259.
- Prisma `model`: 155.
- Mobil `GoRoute(`: 78. Hujjatdagi 77 eskirgan. `/attendance` va `/exp-debtor-client/:id` rol ro‘yxatida yo‘q.
- Sabablar sahifasi: 7, 8 emas.
- `ProductPriceType` modeli yo‘q. `InterchangeableGroupPrice` o‘rniga `InterchangeableGroupPriceType`.
- Xodim `/new`: faqat agents, expeditors, supervisors.
- `/tabel` ostida 13 sahifa, `settings/tabel` ostida 8, `reports` ostida 59, `dashboard` ostida 6.
- Tracker da 7 ta `—` bor. 14×8=112 emas, haqiqiy katak 105.
- Placeholder `#`: Списание, Приходы, Долги экспедитора, Партнёры, План, Баланс за период.
- `frontend/middleware.ts` `PROTECTED_ROUTE_PREFIXES` ni ishlatmaydi. Cookie yo‘q bo‘lsa, ochiq ro‘yxatdan tashqari barcha sahifa login ga ketadi. Prefix ro‘yxati faqat testda. Wave 0.6 shuni yozadi: middleware qamrovi va eskirgan prefix ro‘yxati alohida.
- Wave 0.3 dagi 3 ta tabel marshruti: `device-ingest` JWT siz. Ularni “tuzatish” shu bo‘lakda yo‘q; logda “ataylab ochiq / tekshirildi” deb yoziladi, agar skan shuni tasdiqlasa.

Wave 0 buyruqlari:

- 0.1 `node scripts/audit-nav-consistency.mjs`
- 0.2 `npm run audit:max-loc`
- 0.3 `cd backend && node scripts/audit-route-tenant-context.mjs`
- 0.4 `npm run typecheck --prefix frontend`
- 0.5 `npm run lint:errors --prefix backend`
- 0.6 middleware ochiq yo‘llari ↔ `frontend/app` public sahifalar; `PROTECTED_ROUTE_PREFIXES` alohida, eskirgan ro‘yxat sifatida
- 0.7 `nav-config.ts` dagi `href: "#"` ro‘yxati

## Builderga qolgani

- Hujjatdagi jumla uslubi, mavjud o‘zbekcha matn saqlanadi.
- Skan chiqishi uzun bo‘lsa, tracker ga qisqa xulosa, to‘liq ro‘yxat topilmalar logida.
- Typecheck yoki lint yiqilsa va ishga ta’sir qilsa, shu bo‘lakda tuzatiladi. Ta’sirsiz narsa qoladi.
- F0–F13 audit tartibi o‘zgarmaydi; faqat faktlar to‘g‘rilanadi.
