# AI ASSISTANT — HOLAT VA TO'LIQ REJA

> **Sana:** 2026-12-18 · **Fil:** `arena/4fb42104-new-pro` · **Oxirgi commit:** `17d7521`
> **Maqsad:** AI asistentni yaxshilash — nimalar qilingani va qolgan vazifalar batafsil.
> **Bog'liq hujjatlar:** `AI_ASSISTANT_ARCHITECTURE.md`, `AI_ASSISTANT_CAPABILITIES.md`, `AI_ASSISTANT_LLM_PLAN.md`, `VOICE_CONTROL.md`, `.cursor/plans/salec_local_ai_reja.plan.md`

---

## 1. MAQSAD

Foydalanuvchi (admin/operator/agent) chat orqali SalesArena tuzilmasiga savol bersin va javob olsin:

| Bosqich | Nima qiladi | Misol |
|---------|-------------|-------|
| **1 — Ma'lumot** | Hisobot, jadval, Excel/CSV export | «Shu oy savdo qancha?», «Qarzdorlar Excelda» |
| **2 — Vazifa** | Tizimni o'zgartirish (preview → tasdiqlash) | «SKU-001 narxini 150 000 qil» |
| **3 — Dostup** | Faqat o'z ruxsatidagi ma'lumot/amal | Agent boshqasining qarzini ko'rmaydi |

**Asosiy tamoyil:** yordamchi DB'ga to'g'ridan-to'g'ri bormaydi — mavjud API'larni **foydalanuvchining o'z tokeni** bilan chaqiradi → RBAC, tenant izolyatsiyasi va data-scope **avtomatik** ishlaydi.

---

## 2. NIMALAR QILINDI (bajarilgan ishlar)

### 2.1 Umumiy QA/repair pass — 2026-12-18 (TUGALLANDI ✅)

Barcha test suite'lari yashil, topilgan xatolar ildiz sababi bilan tuzatildi, GitHubga push qilindi.

| Gate | Natija |
|------|--------|
| Backend `tsc` (src) | **0 xato** |
| **`typecheck:scripts`** (CI majburiy) | **55 → 0 xato** |
| Backend eslint | **0 xato** |
| **Backend to'liq vitest** | **330/330 fayl — 2057 passed, 0 failed** |
| Frontend tsc / eslint | **0 / 0** |
| Frontend vitest | **99 fayl — 588 passed** |
| API smoke (jonli) | health, admin+agent login, orders, stock, profile-photo PUT, CORS — hammasi 200 |
| Git | commit `17d7521` push qilindi |

**Tuzatilgan real (ishlab chiqarish) xatolar:**

| # | Xato | Ildiz sabab | Tuzatish |
|---|------|-------------|----------|
| 1 | Mijoz profili rasmi 404 | `registerClientProfilePhotoRoutes` **import qilingan, chaqirilmagan** | Rout qo'shildi (PUT/GET 200) |
| 2 | Order meta comment — audit yo'q | Change log umuman yozilmadi; yozilsa ham Prisma `include` logdan **oldin** materiallashardi | Tx ichida log + qayta o'qish |
| 3 | Consignment settlement INSERT xato | `payment_kind_enum` da `discount_settlement **yo'q edi** (hech qayerda ishga tushmagan) | Yangi migratsiya + bazaga qo'llandi |
| 4 | RBAC guard kontrakti | Yagona kalitda `permission` (singular) maydoni yo'q edi | Guard + ensure-any-permission qo'shdi |
| 5 | `USER_NOT_ON_SLOT` epidemiyasi | Work-slot testlari faol slotlarni qoldirardi → barcha agent loginlari/buyurtmalari 403 | Test `afterAll` da tozalaydi + qoldiqlar o'chirildi |
| 6 | `typecheck:scripts` 55 xato / 21 fayl | Eski tsconfig (CommonJS, `.ts` import) + skriptlarda eskirgan API | `module: ES2022` + `allowImportingTsExtensions` + `@types/supertest` + 21 fayl fix |

**Testlar business qoidalariga moslashtirildi (eski testlar noto'g'ri edi):**
- Agent (mobil rol) loginida **`apk_version` majburiy** → 4 testga qo'shildi
- Approver **leader = admin/manager**, **level = operator** (agent emas — `BAD_LEADER_ROLE`)
- Operator ko'rinishi uchun **Dostup scope binding** (`UserStaffLink`)
- `warehouse.view` umbrella **alias expand** → agent `ostatki.view` ko'ra oladi; test `ostatki.copy` bilan 403 ga o'tkazildi
- Session limit (`max_sessions=1`) — test helper eski sessiyalarni yopadi

### 2.2 AI asistent tizimi — nima qurilgan (MVP + dan keyingi ishlar ✅)

**Arxitektura (`backend/src/modules/ai/` — ~30 fayl):**

```
POST /api/:slug/ai/ask
  → ai.route.ts      (jwt + tenant + rate-limit + audit)
  → NLU              ai.intent.ts / ai.nlu.ts (uz/ru rules)
  → Plan             ai.plan.ts + ai.guard.ts (xavfsizlik tekshiruvi)
  → Exec             ai.exec.ts → app.inject() (foydalanuvchi tokeni bilan)
  → Format           ai.answer.ts / ai.format.ts (jadval, grafik, matn)
  → Confirm (yozish) preview → HMAC bir martalik token → bajarish
```

**Xavfsizlik tamoyillari (barchasi amalda):**
1. **Bypass yo'q** — DB'ga to'g'ridan-to'g'ri so'rov yo'q, faqat ichki API chaqiruvi
2. **Allow-list** — faqat ro'yxatdagi endpointlar; matndan URL hech qachon bajarilmaydi
3. **Ikki bosqichli yozish** — preview → tasdiqlash tokeni (HMAC, bir martalik, TTL 300s)
4. **Yopiq default** — ruxsat topilmasa — bajarilmaydi, aniq sabab qaytariladi
5. **Audit** — har savol, har tool, har yozish `tenant_audit_events` da
6. **O'qish/yozish ajratilgan** — read (kind: read) / write (kind: write) + alohida siyosat
7. **O'chirish yo'q** — delete tool'lari ataylab yo'q (faqat `is_active` o'zgaradi)

**Tool'lar — 41 ta (31 o'qish + 10 yozish), barchasi audited va ✅:**
- Dashboards, savdo (umumiy/agent/mahsulot/mijoz), qarz, kassa, P&L, konsignatsiya
- Buyurtma, to'lov, mijoz, mahsulot, ombor, xodim, vazifa, ish haqi, vozvrat, tabel, KPI, narx matritsasi
- Yozish: xodim/narx/mijoz/mahsulot/vazifa qo'shish-tahriri, buyurtma statusi, sozlamalar
- Barcha path'lar real repo kodi bo'yicha tekshirilgan (`AI_ASSISTANT_CAPABILITIES.md` — 41 qatorli audit jadvali)

**HTTP endpointlar:** `/ai/ask`, `/ai/confirm`, `/ai/capabilities`, `/ai/examples`, `/ai/exports/:token`

**Frontend (`frontend/components/assistant/`):** chat workspace, xabarlar, composer, suhbat tarixi, promptlar — `/assistant` sahifasi ishlaydi.

**Ovozli boshqaruv (`frontend/components/voice/` + `hooks/` + `lib/asr/`):** voice FAB, ASR seansi, ovozli buyruq → asistentga yuborish; `public/asr/` WASM; `VOICE_CONTROL.md` hujjati.

**ML / ai-service (`ai-service/`):**
- Dataset: `train.jsonl` (~1.0 MB, 5250+ misol), `val.jsonl`, `test.jsonl`, `intents.json` (35 intent) — **FAZA 1 ✅**
- `generate_dataset.py`, `train_intent.py` (0 dan oqitish, ONNX rejalashtirilgan) — **FAZA 2a ✅** (plan bo'yicha; **repo da model artifacti yo'q — ko'rish kerak**)
- Tashqi API yo'q — 100% lokal rejim (asosiy qaror)

**LLM qatlam (`ai.llm.ts` + `/settings/ai-assistant`):**
- OpenAI-compatible client, **birinchi xatoda keyingi kalitga failover**
- Ko'p provayder, AES kalit saqlash, timeout/max-tokens sozlamalari
- **Hozircha `.env` da kalit yo'q → LLM ulanmagan, asistent rules bo'yicha ishlaydi**

**Testlar:** `backend/tests/ai-*.pure.test.ts` — **18 fayl / 202 test ✅** + `frontend/tests/voice-commands.test.ts` — **23 test ✅**

**Hujjatlar:** ARCHITECTURE, CAPABILITIES (41 tool audit), LLM_PLAN (env misollari, LM Studio), VOICE_CONTROL.

### 2.3 Avvalgi bosqichlar (shu sessiya boshida ✅)

- `backend/scripts/migrate.mjs` — enginesiz migratsiya applier (205/205 testlangan)
- Docker'siz DB — embedded PG `:15432` (`scripts/dev-db.mjs`)
- Preview login fix (`4e84f16`), 5 ta ovoz yaxshilashi (`b84ceaa..2d010e0`)
- `YORIQNOMA.md` — o'rnatish, loginlar, muammo→yechim, restart jadvali
- ZIP + frontend18 fix (o'sha paytda 0/0/588)

---

## 3. VAZIFALAR — TO'LIQ REJA (batafsil)

### 3.0 Reja holati: reja vs haqiqat (avval tuzatish kerak!)

`.cursor/plans/salec_local_ai_reja.plan.md` dagi holatlar **eskirgan** — kod ko'p joyda tayyor, lekin `pending` ko'rsatilgan:

| Faza | Plandagi holat | **Haqiqat (kod bo'yicha)** | Amal |
|------|----------------|----------------------------|------|
| FAZA 0 — Scope, intent katalogi | pending | Intent katalogi `intents.json` da, permission map mavjud | ⚠️ qayta tekshirib, ✅ qilish |
| FAZA 1 — Dataset | completed | `ai-service/data/` to'liq (train/val/test) ✅ | — |
| FAZA 2a — Intent model | completed | `train_intent.py` bor; **ONNX artifact repo da yo'q** | ⚠️ modelni export/tekshirish |
| FAZA 2b — Slot/NER model | pending | Hali yo'q | ❌ bajarmoq |
| FAZA 3 — Backend integratsiya | pending | **To'liq qurilgan** (ai moduli +202 test) | ✅ qilish |
| FAZA 4 — Ovoz (Whisper/Piper lokal) | pending | Web ASR bor; **lokal microservice + TTS yo'q** | ⚠️ qisman |
| FAZA 5 — Frontend chat + mobile | pending | **Web chat tayyor**; mobile AI tugmasi ❓ | ⚠️ qisman |
| FAZA 6 — Qolgan rollar + digest | pending | Asosan2 rol (agent/supervisor) ishlaydi | ❌ bajarmoq |
| FAZA 7 — QA/load/Docker/runbook | pending | QA pass bo'ldi; **RUNBOOK fayli yo'q** (`docs/SALEC_LOCAL_AI_RUNBOOK.md` reference, fayl mavjud emas!), Docker/deploy ❓ | ❌ bajarmoq |
| FAZA 8 — Kichik lokal LLM | pending | Ixtiyoriy | ❌ keyin |

> **Vazifa-0:** reja faylidagi `todos` ni haqiqatga moslashtirish (yuqori jadval asosida).

---

### V1. Model artifactini tiklash / FAZA 2a ni yakunlash ⚡ (tez)

**Nima uchun:** plan "completed" deydi, lekin repo da ONNX/model fayli yo'q — demak qayta oqitish/yuklab olish kerak.

| Element | Detail |
|---------|--------|
| Qadamlar | ① `ai-service/.venv` (PEP 668 — tizim pip'i bloklangan) ② `python3 train_intent.py` (dataset `data/` da tayyor) ③ ONNX export → `ai-service/model/` ga saqlash (repo ga qo'shilsin yoki .gitignore qarori) ④ accuracy ≥95% ni qayd etish |
| Fayllar | `ai-service/train_intent.py`, `ai-service/generate_dataset.py` |
| Kriteriya | Model fayli mavjud; test accuracy ≥95%; hujjatga raqam yozilgan |

### V2. Slot/NER model — FAZA 2b 🟦 (o'rtacha)

| Element | Detail |
|---------|--------|
| Maqsad | «**Shu** oyda», «SKU-001 uchun», «#123 buyurtma» — sana/SKU/ID slotlarini aniqlashni o'qitish |
| Qadamlar | ① Slot dataset yaratish (`generate_dataset.py` ga slot qo'shish — plan: 2000+ misol) ② `train_slot.py` yozish (yoki hozirgi rules-based slot extractor'ni model bilan almashtirish) ③ F1 ≥90% ④ `ai.nlu.ts` ga onnx-runtime yoki Python microservice orqali ulash (JSON fayl integratsiyasi — mavjud tamoyil) |
| Kriteriya | F1 ≥90%; aralash uz/ru misollarda tushunish yaxshilangan; pure testlar yashil |

### V3. LLM ulash — "aqlli javob" rejimi 🟦 (o'rtacha, ixtiyoriy lekin eng katta ta'sir)

**Hozir:** asistent faqat tayyor qoidalar bilan ishlaydi (rules fallback). LLM ulansa — erkin savollar, tabiiy javob, yaxshiroq typo/sinonim tushunish.

| Element | Detail |
|---------|--------|
| Qadamlar | ① Provayder tanlash: (a) **LM Studio** (lokal, bepul — `ASSISTANT_API_BASE=http://127.0.0.1:1234/v1`) yoki (b) OpenAI-compatible kalit ② `.env`: `ASSISTANT_API_KEY`, `ASSISTANT_API_BASE`, `ASSISTANT_MODEL=gpt-4o-mini` (yoki lokal nom), `ASSISTANT_LLM_TIMEOUT_MS=20000` ③ **Yoki** `/settings/ai-assistant` UI dan kalit qo'shish (AES saqlash tayyor) ④ Sinov: erkin savol → JSON plan → rules fallbackni sinash ⑤ Xato holatida fallback ishlashini tekshirish (`ai-llm-error.pure.test.ts` bor) |
| Xavfsizlik | LLM **faqat JSON plan** taklif qiladi — o'zi API chaqirmaydi, DB ga bormaydi, RBAC bypass yo'q. Registrga mos kelmasa — rules ishlaydi |
| Kriteriya | Kalit bilan: «bugun qancha sotildi degan savolni tabiiyroq tushundi»; kalitsiz: hammasi esdek ishlaydi (regress yo'q) |

### V4. Ovozli boshqaruvni yaxshilash — FAZA 4 🟦 (o'rtacha)

**Hozir bor:** web ASR (WASM), voice FAB, ovozli buyruq → asistent (23 test ✅).

| Element | Detail |
|---------|--------|
| Vazifalar | ① **Xato tushunishni kamaytirish** — ovozli variantlar uchun synonym/huz uz/ru (NLU testlari bilan) ② **TTS (ovozda javob)** — lokal Piper yoki browser SpeechSynthesis ③ **Likal ASR** — Whisper microservice (ai-service ga Fastify/py Flask + JSON integratsiya, hozirgi WASM bilan parallel) ④ Mobil voice UI (FAZA 4 qismi) |
| Kriteriya | Ovozli buyruq xato tushunish ≤5%; TTS javob ishlaydi; voice testlar ≥23 yashil |

### V5. Rollar kengaytirish — FAZA 6 🟦 (o'rtacha)

**Hozir:** asosan agent/supervisor rollari sinovdan o'tgan.

| Element | Detail |
|---------|--------|
| Vazifalar | ① Har bir rol uchun **misol savollar katalogi** (expeditor, director, accountant, cashier, operator) ② Rolga mos tool filter (hozir RBAC avtomatik cheklaydi — qo'shimcha "bu rol buni so'ramaydi" UX) ③ `ai-assistant-access` testlarini har rol uchun kengaytirish ④ Kunlik digest worker (plan: «ertalab hisobot» push) |
| Kriteriya | 8+ rol uchun smoke test; har rolda noto'g'ri ma'lumot ko'rinmaydi |

### V6. UX / integratsiya — FAZA 5 qoldiqlari 🟦 (kichik)

| Element | Detail |
|---------|--------|
| Vazifalar | ① Mobile `mobile/` da AI tugmasi (faqat web bormi?) ② Javob ko'rinishlari: grafik/jadval/Excel tugmalari (format testlar bor — UI da tekshirish) ③ Suhbat tarixi saqlash (ai.store) ④ Tezlik: javob kutish indikatori, streaming emas — lekin cached |
| Kriteriya | Mobil va webda bir xil suhbat tajribasi; export 1 marta ishlaydi |

### V7. QA / xavfsizlik / hujjat — FAZA 7 🔴 (majburiy, keyingi)

| Element | Detail |
|---------|--------|
| Vazifalar | ① **`docs/SALEC_LOCAL_AI_RUNBOOK.md` yo'q** — reference bor, fayl yo'q → yo'rish (deploy, restart, env, troubleshooting) ② Reja `todos` ni yangilash (V-3.0) ③ AI endpointlari uchun **integration test** (hozir faqat pure — `/ai/ask` jonli smoke) ④ Rate-limit/audit tekshiruvi (bruteforce) ⑤ Load test (oddiy: 100 ta parallel savol) ⑥ `AI_ASSISTANT_LLM_PLAN.md` ni holatga moslash (jadvalda LLM ❌ deb yozilgan, lekin client tayyor) |
| Kriteriya | RUNBOOK mavjud; reja holati = haqiqat; /ai/ask jonli smoke yashil |

### V8. Kichik lokal LLM — FAZA 8 🟨 (ixtiyoriy, oxirgi)

| Element | Detail |
|---------|--------|
| Maqsad | 500M–1B model, faqat SALEC corpus — tashqi API'siz "aqlli" javob (maxfiylik tamoyili) |
| Shart | V1–V7 tugagach; GPU/CPU tezligi sinovi |
| Kriteriya | Javob vaqti ≤3s; sifat rules dan yaxshi |

---

## 4. TEZKOR NAVBAT (nima qilinishi kerak — ketma-ketlik)

1. **V-3.0** — reja holatini haqiqatga moslash (10 daqiqa)
2. **V7-①** — RUNBOOK yozish (mavjud hujjatlar asosida, 30 daqiqa)
3. **V1** — intent model artifactini tiklash (1-2 soat)
4. **V3** — LLM ulash va sinash (kalit bo'lsa — eng katta ta'sir)
5. **V2** — Slot/NER model (katta ish)
6. **V5 → V4 → V6 → V7-qolgani → V8**

## 5. MAHALLIY FAYLLAR (qo'llanma)

| Fayl | Nima |
|------|------|
| `backend/src/modules/ai/` | Asosiy modul (~30 fayl: route, intent, plan, guard, exec, llm, tools) |
| `backend/tests/ai-*.pure.test.ts` | 18 fayl / 202 test |
| `frontend/components/assistant/` | Chat UI |
| `frontend/components/voice/` + `hooks/` + `lib/asr/` | Ovoz |
| `frontend/tests/voice-commands.test.ts` | 23 ovoz testi |
| `ai-service/` | Dataset + train skriptlari (`.venv` — PEP 668) |
| `docs/AI_ASSISTANT_*.md` (3 ta) | Arxitektura, imkoniyatlar, LLM rejasi |
| `.cursor/plans/salec_local_ai_reja.plan.md` | Asosiy loyiha rejasi (FAZA 0–8) — holati eskirgan |
| `backend/.env` | `ASSISTANT_API_*` hozir yo'q |

## 6. QABUL MEZONLARI (loyiha qachon "yakunlandi" deyiladi)

**MVP (Hafta ~11):**
- [x] Matn chat ishlaydi (uz/ru)
- [x] Agent + supervisor rollari
- [x] 15+ intent,41 tool
- [x] RBAC + audit + preview→confirm
- [ ] **Model artifacti repo da (V1)**

**Production (Hafta ~20):**
- [ ] Ovoz to'liq (ASR + TTS) (V4)
- [ ] 8+ rol (V5)
- [ ] Mobil + web bir xil (V6)
- [ ] RUNBOOK + deploy (V7)
- [ ] LLM yoki lokal LLM (V3 / V8)

## 7. XAVFSIZLIK ESLATMALARI (buzilmasin)

- LLM hech qachon to'g'ridan-to'g'ri DB/URL chaqirmaydi — faqat JSON plan
- Yozish doim preview → HMAC bir martalik token (TTL 300s)
- Delete tool'lar yo'q — qo'shilmasin
- Tashqi API production inferensda ishlatilmaydi (lokal tamoyil)
- Har savol auditda — audit yo'qolmasin
