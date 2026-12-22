# AI yordamchi — boshqaruv (governance) bo‘yicha to‘liq reja

Bu hujjat **nima allaqachon qilingan** va **keyingi ishlar qanday tartibda
bajariladi** — fayllar, API, DB, UI, testlar va qabul mezonlari bilan.

Manba hujjatlar: `AI_ASSISTANT_ARCHITECTURE.md` (texnik), `AI_ASSISTANT_CAPABILITIES.md`
(imkoniyatlar), `AI_ASSISTANT_QOIDALAR_SODDA.md` (oddiy tilda), `AI_ASSISTANT_PROPOSALS.md`
(takliflar ro‘yxati).

> **Eslatma (loyihaga moslashtirish, `feat/ai-limits-roadmap`):** quyidagilar bu
> repoda haqiqatan amalga oshirildi — tenant kunlik chegaralari (`ai.limits.ts`,
> `ai.limits.store.ts`, `ai.quota.ts`, `ai.quota.gate.ts`), `/ai/settings` da `limits`
> bloki, «Kunlik chegaralar» kartasi, `GET /ai/history` + `assistant.history.view`
> kaliti, 429 (`AiQuotaExceeded`) va audit yozuvi. **Ovoz chegarasi (`voice`)** hozircha
> faqat sozlanadi: bu repoda `/ai/voice` marshruti yo‘q, shuning uchun hisob olinmaydi.
> Quyidagi «Faza 0 (bajarildi)» ro‘yxati — Arena branchidagi holat; bu repoda
> ovoz, grafik va follow-up qismlari kiritilmagan.

---

## 1. Maqsad

1. Har bir AI amali **akkauntga bog‘langan** bo‘lsin (kim so‘radi, kim tasdiqladi).
2. **Barcha tasdiqlangan amallar va butun tarix** yozib borilsin va ko‘rinsin.
3. Har bir xodim **o‘z chegarasi** doirasida ishlasin (kunlik, rolga qarab,
   adminga sozlanadigan).
4. Hamma narsa **mavjud loyiha infratuzilmasiga** mos bo‘lsin: tenant sozlamalari,
   Access ruxsatlari, audit jurnali, mavjud UI komponentlari.

---

## 2. Hozirgi holat (bajarilgan — Faza 0)

| #   | Ish                                                                     | Qayerda                                                                                                               | Holat |
| --- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ----- |
| 1   | Kunlik chegara siyosati (4 tur, rol koeffitsiyenti)                     | `backend/src/modules/ai/ai.limits.ts`                                                                                 | ✅    |
| 2   | Redis hisob (`INCR` + TTL), Map fallback, fail-open                     | `ai.quota.ts`                                                                                                         | ✅    |
| 3   | **Tenant chegaralari** («Sozlamalar → AI yordamchi») — DB + 30 s kesh   | `ai.limits.store.ts`                                                                                                  | ✅    |
| 4   | Tarix: audit → UI ro‘yxati (savol, tool, qator, kim)                    | `ai.history.ts`, `ai.history.map.ts`                                                                                  | ✅    |
| 5   | `GET /api/:slug/ai/history` (o‘z / jamoa)                               | `ai.route.governance.ts`                                                                                              | ✅    |
| 6   | `capabilities` → `limits` + `usage`                                     | `ai.route.ts`                                                                                                         | ✅    |
| 7   | 429 `AiQuotaExceeded` + `X-AI-Quota-*` (ask/voice/confirm/export)       | `ai.route.context.ts`                                                                                                 | ✅    |
| 8   | Chegaraga urilish ham tarixga yoziladi (`ai.denied`, `status: "quota"`) | `ai.route.context.ts`                                                                                                 | ✅    |
| 9   | Ovozli buyruq alohida chegaradan (`voice: true`)                        | `ai.route.ts`, `use-assistant-chat.ts`                                                                                | ✅    |
| 10  | Access ruxsati `assistant.history.view` + route guard                   | `permission-assistant-sections.ts`, `route-permission-guard.ts`                                                       | ✅    |
| 11  | Sozlamalar API: `GET/PUT /ai/settings` → `limits` bloki                 | `ai.providers.route.ts`                                                                                               | ✅    |
| 12  | Sozlamalar UI: «Kunlik chegaralar» kartasi                              | `components/settings/ai-assistant-limits-card.tsx`                                                                    | ✅    |
| 13  | Assistant rail: sarf indikatori + tarix ro‘yxati                        | `components/assistant/governance-panel.tsx`                                                                           | ✅    |
| 14  | Audit jurnalida AI yozuvlari tushunarli ko‘rinadi                       | `lib/history-labels.ts`                                                                                               | ✅    |
| 15  | Env namunasi va hujjatlar                                               | `.env.example`, `docs/*`                                                                                              | ✅    |
| 16  | Testlar                                                                 | `tests/ai-governance.pure.test.ts` (21), `tests/ai-limits-form.test.ts` (9), `tests/assistant-governance.test.ts` (2) | ✅    |

**Qabul mezoni (Faza 0).** `agent` 151-savolda 429 oladi va bu tarixda
`ai.denied` bo‘lib qoladi; admin `GET /ai/history?mine=0` da jamoa yozuvlarini
ko‘radi; «Sozlamalar → AI yordamchi» da `ask = 400` qo‘yilsa, agent 200 ta
savol oladi; env `AI_DAILY_ASK_LIMIT=100` bu qiymatni 100 ga tushiradi.

---

## 3. Chegaralar qanday hisoblanadi (aniq formula)

```
base     = tenantSozlamasi[kind] ?? DEFAULT[kind]          // 300 / 60 / 200 / 40
if env[kind] > 0: base = min(base, env[kind])              // env faqat toraytiradi
limit    = clamp(round(base × rolKoeffitsiyenti), 5, 100000)
```

Rol koeffitsiyenti: `admin ×30`, `operator|supervisor|manager|access_manager ×2`,
`agent|expeditor|collector|auditor|skladchik ×0.5`, qolganlar `×1`.

Hisob: `salec:ai:q:{tenant}:{user}:{kind}:{YYYY-MM-DD}` (Asia/Tashkent),
TTL — mahalliy yarim tungacha (kamida 60 s). Redis xatosi → fail-open.

---

## 4. Yo‘l xaritasi

> **Holat (2026-12-21).** `feat/ai-roadmap-impl` tarmog‘ida Faza 0.5, 1, 2 va 3
> ishlari bajarildi — quyidagi jadvallarda «bajarildi» belgisi qo‘yilgan.
> Batafsil izoh: `docs/AI_ASSISTANT_GOVERNANCE.md`.

### Faza 0.5 — «yakuniy sayqal» (1–3 kun, P0)

| #     | Ish                                                                      | Fayllar                               | Qabul mezoni                                        |
| ----- | ------------------------------------------------------------------------ | ------------------------------------- | --------------------------------------------------- |
| 0.5.1 | ✅ bajarildi — Sozlamalar sahifasida sarf tarixi (oxirgi 10 yozuv, admin) | `ai-assistant-usage-card.tsx` | admin sahifada «Oxirgi foydalanish» bloki ko‘rinadi |
| 0.5.2 | ✅ bajarildi — Rail’dan «AI jurnali»/«Sozlamalar» ga havola (ruxsat bo‘lsa) | `quota-panel.tsx` | havola faqat ruxsatli foydalanuvchida |
| 0.5.3 | ✅ bajarildi — Chegara ≥80% da ogohlantirish (javob + panel + sarlavha) | `ai.quota.pure.ts`, `ai.quota.gate.ts` | javobda «Kunlik chegara yaqin» qatori chiqadi |
| 0.5.4 | ✅ bajarildi — uz/ru yorliqlar va matnlar (chegara paneli, so‘rovlar) | `quota-format.pure.ts`, `ai.quota.pure.ts` | uz/ru (matnlarda en ham) qo‘llab-quvvatlanadi |
| 0.5.5 | ✅ bajarildi — Rail bloklari mobilda pastda (`2xl:hidden` blok) | `assistant-workspace.tsx` | 360px ekranda buzilmaydi |

### Faza 1 — «to‘liq jurnal va suhbat tarixi» (1–2 hafta, P0)

| #   | Ish                                          | Tafsilot                                                                                                                                                                                                                                                                                                                                                 |
| --- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.1 | ✅ **Suhbat tarixi DB’da**            | Yangi jadval `ai_conversations` (`id, tenant_id, user_id, title, created_at, updated_at`) va `ai_messages` (`conversation_id, role, text, answer_json, tokens, created_at`). API: `GET/POST /api/:slug/ai/conversations`, `GET /ai/conversations/:id`, `DELETE` (soft). UI: chap paneldagi suhbatlar endi serverdan. Migratsiya + backfill yo‘q (yangi). |
| 1.2 | ✅ **Admin uchun «AI jurnali» sahifasi**        | `frontend/app/(dashboard)/settings/ai-history/page.tsx` — filtr: xodim, amal turi, sana; eksport xlsx (`/ai/history/export`). Ruxsat: `assistant.history.view`.                                                                                                                                                                                          |
| 1.3 | ✅ **Tasdiqlash kartasida diff** (eski → yangi) | `ai.tools.write*.preview` ga `changes: [{field, from, to}]`; UI `assistant-message.tsx` da ko‘rsatish.                                                                                                                                                                                                                                                   |
| 1.4 | ✅ **Tarixni eksport qilish** (o‘z tarixi)      | `GET /ai/history/export?format=xlsx` (o‘z yozuvlari, ≤5000 qator).                                                                                                                                                                                                                                                                                       |
| 1.5 | ✅ **Anomaliya ogohlantirishi**                 | Kunlik cron: bir akkauntda keskin ko‘p savol / tungi faollik → `notifications` + audit `ai.anomaly`.                                                                                                                                                                                                                                                     |

> Izoh: «AI jurnali» sahifasi amalda `/settings/ai-history` da; anomaliya
> cron o‘rniga jurnal so‘rovida (so‘nggi 30 kun) hisoblanadi — bu real vaqtda
> ko‘rinadi va alohida cron talab qilmaydi.

**Qabul mezoni (Faza 1).** Suhbat sahifa yangilanganda yo‘qolmaydi; admin
jurnalda xodim bo‘yicha filtrlab, Excel’ga chiqaradi; diff’siz tasdiqlash
kartasi qolmaydi.

### Faza 2 — «tarif va ikki kishilik tasdiqlash» (3–4 hafta, P1)

| #   | Ish                                                    | Tafsilot                                                                                                                                |
| --- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| 2.1 | ✅ **Oylik/plan kvota**                                   | `tenant.settings.ai_assistant.plan = {monthly: {...}, resetDay: 1}`; hisob `salec:ai:m:...`. Kunlik + oylik ikkalasi tekshiriladi.      |
| 2.2 | ✅ **Kvotani ko‘tarish so‘rovi**                          | `POST /ai/quota-requests` → admin tasdiqlaydi (`PATCH`), natija tarixga yoziladi; UI: rail’da «Chegara ko‘tarish» tugmasi.              |
| 2.3 | ✅ **Ikki kishilik tasdiqlash** (narx / rol / sozlama) | Token ichida `requires_second_approver: true`; ikkinchi akkaunt `POST /ai/confirm` bilan tasdiqlaydi; `ai.confirm.second` audit yozuvi. |
| 2.4 | ✅ **Tarixni qidirish**                                   | `GET /ai/history?q=&action=&from=&to=` — `payload->>'question'` bo‘yicha `ILIKE` (indeks: GIN yoki `entity_type, created_at`).          |
| 2.5 | ✅ **Metrikalar**                                         | Prometheus: `ai_quota_denied_total{kind}`, `ai_ask_duration_seconds`, `ai_history_rows_total`. Dashboard paneli.                        |

### Faza 3 — «qulaylik» (P2)

| #   | Ish                                                         |
| --- | ----------------------------------------------------------- |
| 3.1 | ✅ Jamoa sarfi dashboard’i (top foydalanuvchilar, kunlik trend) |
| 3.2 | ✅ Sevimli so‘rovlar (foydalanuvchi saqlaydi)   |
| 3.3 | ✅ Javobni A4 chop etish ko‘rinishi                            |
| 3.4 | ✅ Javob keshi (bir xil savol + davr → 5 daqiqa)                   |
| 3.5 | ✅ Mobil ko‘rinish (360px, rail pastda, jadval skroll)                         |

---

## 5. Har bir ish uchun «Definition of Done»

1. **Kod** — backend va frontend birlikda ishlaydi, `tsc` toza, fayl ≤400 qator.
2. **Ruxsat** — yangi route `route-permission-guard.ts` ga yozilgan; kerak bo‘lsa
   yangi kalit `permission-assistant-sections.ts` + RU label.
3. **Audit** — har yangi yozuv amali `auditAi(...)` chaqiradi (`entity_type: ai_assistant`).
4. **Testlar** — sof mantiq uchun `backend/tests/ai-*.pure.test.ts`,
   UI mantiqi uchun `frontend/tests/*.test.ts`.
5. **Hujjat** — `AI_ASSISTANT_ARCHITECTURE.md` + `API_CHANGELOG.md` yangilangan,
   kerak bo‘lsa `AI_ASSISTANT_QOIDALAR_SODDA.md` ga oddiy tilda qo‘shilgan.
6. **Orqaga moslik** — yangi maydonlar ixtiyoriy, eski javoblar buzilmaydi.

---

## 6. Rollout va rollback

| Qadam    | Nima qilinadi                                                                                            |
| -------- | -------------------------------------------------------------------------------------------------------- |
| 1        | `AI_DAILY_*` env’larni **bo‘sh** qoldirib deploy (faqat standart chegaralar)                             |
| 2        | Bir hafta kuzatish: 429 foizi, o‘rtacha sarf (auditdan hisoblash mumkin)                                 |
| 3        | «Sozlamalar → AI yordamchi» da real chegaralarni kiritish                                                |
| 4        | Kerak bo‘lsa env bilan tezkor toraytirish (deploy talab qilmaydi)                                        |
| Rollback | env bilan chegarani kattalashtirish yoki `limits` ni «Standartga qaytarish»; kod rollback talab qilmaydi |

**Kuzatiladigan metrikalar:** kunlik savol soni (xodim bo‘yicha), 429 ulushi
(maqsad < 2%), o‘rtacha javob vaqti, tasdiqlangan amallar soni, eksport hajmi.

---

## 7. Xavflar va choralar

| Xavf                                     | Chorasi                                                                 |
| ---------------------------------------- | ----------------------------------------------------------------------- |
| Redis ishlamay qolsa hisob yo‘qoladi     | fail-open + `Map` fallback; ogohlantirish log                           |
| Chegara juda tor qo‘yilib, ish to‘xtaydi | standart qiymatlar keng; admin UI’da darhol ko‘tarish; env bilan tezkor |
| Ikki kishi bir vaqtda sozlama saqlaydi   | `withLockedTenantSettings` (qator qulfi)                                |
| Tarix hajmi o‘sib ketadi                 | `tenant_audit_events` indekslari; arxivlash siyosati (12 oy)            |
| Maxfiy ma’lumot auditda qoladi           | `appendTenantAuditEvent` redaksiyasi (parol/token/PINFL)                |

---

## 8. Test rejasi

| Tur                   | Nima tekshiriladi                                                                  |
| --------------------- | ---------------------------------------------------------------------------------- |
| Unit (backend)        | `resolveLimits`, `sanitizeLimits`, `quotaState`, `usageDayKey`, `mapAiHistoryRows` |
| Unit (frontend)       | `limitsFromDraft`, `limitError`, `draftFromLimits`, `USAGE_LABELS`, event          |
| Integratsiya (qo‘lda) | agent 151-savol → 429; admin `mine=0`; sozlama o‘zgarishi darhol qo‘llanishi       |
| Regressiya            | mavjud AI testlari (voice/enrich/plan/links) yashil bo‘lishi                       |
| Xavfsizlik            | boshqa akkaunt tokeni → 403; `mine=0` ruxsatsiz → faqat o‘z yozuvlari              |

---

## 9. Sprintlarga bo‘lish (taxminiy)

| Sprint       | Tarkib    | Natija                                         |
| ------------ | --------- | ---------------------------------------------- |
| S1 (3 kun)   | Faza 0.5  | Sozlamalarda sarf tarixi, ogohlantirish, 3 til |
| S2 (1 hafta) | 1.1 + 1.4 | Suhbat tarixi serverda, o‘z tarixini eksport   |
| S3 (1 hafta) | 1.2 + 1.3 | Admin AI jurnali, diff bilan tasdiqlash        |
| S4 (1 hafta) | 1.5 + 2.5 | Anomaliya + metrikalar                         |
| S5 (2 hafta) | 2.1 + 2.2 | Oylik kvota + ko‘tarish so‘rovi                |
| S6 (1 hafta) | 2.3 + 2.4 | Ikki kishilik tasdiqlash, qidiruv              |
| S7+          | Faza 3    | Qulaylik ishlari                               |

---

## 10. Hujjatlar xaritasi

| Hujjat                               | Kim uchun         | Nima bor                           |
| ------------------------------------ | ----------------- | ---------------------------------- |
| `AI_ASSISTANT_QOIDALAR_SODDA.md`     | rahbar, xodim     | qoidalar oddiy tilda, misollar     |
| `AI_ASSISTANT_CAPABILITIES.md`       | jamoa             | nima qila oladi / olmaydi          |
| `AI_ASSISTANT_ARCHITECTURE.md`       | dasturchi         | oqim, API, env, 11-bo‘lim qoidalar |
| `AI_ASSISTANT_ROADMAP.md` (shu fayl) | dasturchi, rahbar | reja, fazalar, qabul mezonlari     |
| `AI_ASSISTANT_PROPOSALS.md`          | rahbar            | takliflar ro‘yxati (P0/P1/P2)      |
| `API_CHANGELOG.md`                   | integrator        | API o‘zgarishlari                  |
