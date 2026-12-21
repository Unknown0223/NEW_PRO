# SALEC AI Assistant — to‘liq arxitektura va ishlash logikasi

> **Hujjat holati:** ✅ LOGIKA TAYYOR + KOD YOZILDI (`backend/src/modules/ai/`)
> **Oxirgi yangilanish:** 2026-12-21 (ovoz + diagramma + dostup/bonus + tasdiqlash)
> **Bog‘liq hujjatlar:** `docs/AI_ASSISTANT_VOICE.md` (ovozli rejim), `docs/AI_ASSISTANT_CAPABILITIES.md` (nima qila oladi), `docs/SALEC_LOCAL_AI_RUNBOOK.md` (reja), `backend/docs/rbac-route-pattern.md`

---

## 1. Maqsad

Bitta AI yordamchi (chat) orqali foydalanuvchi:

| Bosqich               | Nima qiladi                                                                                               | Misol                                                                        |
| --------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **1-etap — ma’lumot** | Savolga javob: yig‘ilgan ma’lumot, jadval, hisobot, **Excel/CSV fayl**                                    | «Shu oy savdo qancha?», «Qarzdorlar ro‘yxati Excelda»                        |
| **2-etap — vazifa**   | Tizim sozlamalarini o‘zgartirish: xodim qo‘shish, narx o‘zgartirish, mijoz yaratish, topshiriq berish     | «Yangi agent qo‘shilsin», «SKU-001 narxini 150 000 qil»                      |
| **3-etap — dostup**   | Har bir foydalanuvchi **faqat o‘z dostupidagi** ma’lumotni oladi; dostupdan tashqari na ma’lumot, na amal | Agent boshqa agentning qarzini ko‘rmaydi; operator narxni o‘zgartira olmaydi |

**Muhim tamoyil:** yordamchi — «ikkinchi eshik» emas. U tizimning **mavjud API’larini foydalanuvchining o‘z tokeni bilan** chaqiradi. Shu sababli RBAC, tenant izolyatsiyasi va data-scope filtrlari **avtomatik** ishlaydi.

---

## 2. Asosiy tamoyillar

1. **Bypass yo‘q.** Yordamchi DB’ga to‘g‘ridan-to‘g‘ri so‘rov yubormaydi (audit va capability tekshiruvidan tashqari). Har bir tool — ichki `app.inject()` HTTP chaqiruvi, foydalanuvchi `Authorization` sarlavhasi bilan.
2. **Allow-list.** Faqat ro‘yxatga olingan endpointlar. Foydalanuvchi matnidan kelgan ixtiyoriy URL/parametr hech qachon bajarilmaydi.
3. **Ikki bosqichli yozish.** Har qanday o‘zgartirish avval **preview** (nima o‘zgaradi) → **tasdiqlash tokeni** → keyin bajariladi. Token `HMAC` bilan imzolangan, `sub`/`tenant`/`payload hash`/`exp` ga bog‘langan va **bir martalik**.
4. **Yopiq default.** Permission topilmasa yoki role mos kelmasa — tool **bajarilmaydi**, foydalanuvchiga aniq sabab qaytariladi.
5. **Hamma narsa auditda.** Har savol, har tool, har yozish — `tenant_audit_events`.
6. **O‘qish va yozish ajratilgan.** Read tool’lar `kind: "read"`, write tool’lar `kind: "write"` + alohida role siyosati.
7. **O‘chirish yo‘q.** `delete` tool’lari ataylab yo‘q — yordamchi hech narsani o‘chirmaydi (faqat holatni `is_active` orqali o‘zgartiradi).

---

## 3. Yuqori darajadagi sxema

```
┌──────────────┐   POST /api/:slug/ai/ask
│ Web / Mobile │   POST /api/:slug/ai/voice   ← mikrofon matni (ASR)
└──────────────┘──────────────────────────────┐
                                              ▼
                              ┌───────────────────────────────┐
                              │  ai.route.ts  (HTTP qatlam)    │
                              │  jwtAccessVerify + tenant      │
                              │  + rate limit + audit          │
                              └───────────────┬───────────────┘
                                              ▼
                    ┌────────────────────────────────────────────┐
                    │  ai.orchestrator.ts  (pipeline)            │
                    │                                            │
                    │  1. NLU      ai.intent.ts  (uz/ru)         │
                    │  2. PLAN     ai.plan.ts → tool + params    │
                    │  3. GUARD    ai.guard.ts (permission/role) │
                    │  4. EXEC     ai.exec.ts  app.inject(...)    │
                    │  5. FORMAT   ai.format.ts → jadval         │
                    │  6. EXPORT   ai.export.ts (xlsx/csv)       │
                    │  7. ENRICH   ai.enrich.ts → charts[]       │
                    │              insights[] followUps[] clarify│
                    │              speech (TTS matni)            │
                    └───────────────┬────────────────────────────┘
                                    │  foydalanuvchi tokeni bilan
                                    ▼
                    ┌────────────────────────────────────────────┐
                    │  Mavjud SALEC API (o‘zgarmagan)             │
                    │  /reports/* /clients /products /agents ...  │
                    │  RBAC guard + data scope + tenant tekshiruv │
                    └────────────────────────────────────────────┘
```

**Nega `app.inject`?** Ichki HTTP chaqiruv barcha global hook’lardan o‘tadi:
`tenantPlugin` → `jwtAccessVerify` → `requireRoles/requireAnyPermission` → `registerRoutePermissionGuard` → handler ichidagi `ensureTenantContext` → service darajasidagi scope (agent/supervisor/ombor).
Ya’ni yordamchi **yangi ruxsat yo‘li yaratmaydi**.

---

## 4. Qatlamlar batafsil

### 4.1 NLU (ai.intent.ts) — intent + slot

Qoidalar (rules) asosida, LLM **ixtiyoriy** (bo‘lmasa ham ishlaydi):

- **Intent katalogi** (35 ta): `sales.summary`, `sales.by_agent`, `sales.by_product`, `sales.by_client`, `sales.trend`, `finance.receivables`, `finance.expenses`, `finance.pnl`, `finance.cashflow`, `finance.cash_desks`, `orders.list`, `payments.list`, `clients.list`, `products.list`, `stock.balances`, `staff.list`, `payroll.list`, `tasks.list`, `dashboard.stats`, `dashboard.finance`, `returns.list`, `export.table`, `help.capabilities`, `write.create_employee`, `write.update_employee`, `write.create_client`, `write.update_client`, `write.create_product`, `write.set_price`, `write.update_settings`, `write.create_task`.
- **Slotlar:** davr (`from`,`to`), summa, ism/login/SKU/telefon, narx turi, holat, rol turi, `wantExport`.
- **Davr parseri** (`ai.dates.ts`): `bugun`, `kecha`, `shu hafta`, `o‘tgan hafta`, `shu oy`, `o‘tgan oy`, `shu chorak`, `shu yil`, `oxirgi N kun`, `YYYY-MM-DD`, `DD.MM.YYYY`, `1–10 noyabr`, ruscha ekvivalentlari. Vaqt mintaqasi — `Asia/Tashkent`.
- **Skorlash:** har intent uchun kalit so‘zlar to‘plami (vaznli). Eng yuqori skor → intent. Teng bo‘lsa — birinchi. Hech narsa topilmasa → `help.capabilities`.

**LLM (ixtiyoriy) rejimi:** agar `ASSISTANT_API_KEY` yoki lokal LM Studio sozlangan bo‘lsa, LLM faqat **JSON plan** taklif qiladi:

```json
{ "intent": "sales.summary", "params": { "from": "2026-11-01", "to": "2026-11-12" } }
```

Bu plan **registrga qarshi validatsiya** qilinadi (noma’lum intent/tool — rad etiladi). LLM xato qilsa — rules natijasi ishlatiladi.

### 4.2 PLAN (ai.plan.ts)

`intent + slots → AiToolCall[]`:

| Intent                | Tool(lar)                                                                       |
| --------------------- | ------------------------------------------------------------------------------- |
| `sales.summary`       | `sales.summary` (+ `sales.trend` davr > 7 kun bo‘lsa)                           |
| `finance.receivables` | `finance.receivables`                                                           |
| `overview`            | `dashboard.stats`, `sales.summary`, `finance.receivables`, `finance.cash_desks` |
| `write.set_price`     | `write.set_price` → **preview** (bajarilmaydi)                                  |

Plan **maksimum 4 tool** va **faqat allow-list**dan iborat.

### 4.3 GUARD (ai.guard.ts) — 3-etapning yadrosi

Uch qatlamli tekshiruv:

**Qatlam A — marshrut RBAC (mavjud, o‘zgarmagan).**
Ichki chaqiruv o‘z tokeni bilan ketadi → 403 bo‘lsa, tool `denied` deb belgilanadi.

**Qatlam B — pre-flight (yordamchi darajasida).**
`resolveUserPermissionKeys(tenantId, userId, role)` orqali foydalanuvchining **effective** ruxsatlari olinadi va `tool.anyOf` bilan solishtiriladi:

- `admin` → hammasi ruxsat;
- birorta kalit mos kelsa → ruxsat;
- mos kelmasa → tool umuman chaqirilmaydi, javobda `denied` sababi.

**Qatlam C — data scope (majburiy).**
Self-service rollar uchun parametrlar **majburan** o‘z shaxsiga qayta yoziladi:

| Rol                                          | Qoida                                                                                                   |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `agent`, `expeditor`, `collector`, `auditor` | `agent_id`, `expeditor_user_id`, `user_id` parametrlari **o‘z id**siga almashtiriladi                   |
| `supervisor`                                 | faqat o‘z jamoasi (`supervisees`) — endpoint o‘zi cheklaydi, yordamchi qo‘shimcha `agent_id` qo‘shmaydi |
| boshqa rollar                                | endpoint scope’i (ombor, kassa, filial) o‘zgarmaydi                                                     |

**Qo‘shimcha himoya:**

- **Redaction:** `password`, `password_hash`, `token`, `pinfl`, `inn`, `passport` maydonlari javobdan olib tashlanadi/maskalanadi (`ai.format.ts`).
- **Row cap:** jadvalda 50 qator, eksportda 5000 qator (`AI_MAX_ROWS`, `AI_MAX_EXPORT_ROWS`).
- **Rate limit:** 30 savol/min, 10 tasdiqlash/min (foydalanuvchi bo‘yicha).
- **Timeout:** har tool 15 s (`AI_TOOL_TIMEOUT_MS`).

### 4.4 EXEC (ai.exec.ts)

```ts
app.inject({
  method,
  url: `/api/${tenantSlug}${path}`,
  headers: { authorization: actor.authorization, "x-tenant-slug": tenantSlug },
  payload
});
```

- `401/403` → `{ status: "denied" }` (foydalanuvchiga «ruxsat yo‘q»).
- `400/404` → `{ status: "error" }` (sabab bilan).
- `2xx` → payload.
- **Hech qachon** xato matni/fayl yo‘li/stack foydalanuvchiga qaytarilmaydi.

### 4.5 FORMAT (ai.format.ts)

Har tool o‘z formatteriga ega. Umumiy javob kontrakti:

```json
{
  "title": "Savdo — 1–12 noyabr",
  "intent": "sales.summary",
  "summary": ["Umumiy savdo: 1 250 000 000 so‘m", "Buyurtma: 143 ta"],
  "groups": [
    {
      "title": "Savdo",
      "summary": "143 ta buyurtma",
      "columns": ["Sana", "Savdo", "To‘lov", "Vozvrat", "Sof"],
      "rows": [["01.11–12.11", "1 250 000 000", "980 000 000", "30 000 000", "1 220 000 000"]],
      "source": "/reports/sales"
    }
  ],
  "actions": [
    { "kind": "confirm", "tool": "write.set_price", "token": "...", "summary": "SKU-001 → 150 000" }
  ],
  "export": { "format": "xlsx", "url": "/api/test1/ai/exports/<token>", "rows": 143 },
  "denied": [{ "tool": "finance.pnl", "reason": "Ruxsat yo‘q: cash.otchety.view" }],
  "meta": {
    "tools": ["sales.summary"],
    "durationMs": 84,
    "period": { "from": "2026-11-01", "to": "2026-11-12" }
  }
}
```

Eski javob (`title`, `lines`, `groups`) **saqlanadi** — mavjud frontend buzilmaydi.

### 4.6 EXPORT (ai.export.ts)

- Foydalanuvchi «Excel/fayl/csv» desa yoki jadval > 50 qator bo‘lsa — eksport taklif qilinadi.
- Fayl **saqlanmaydi**: token ichida `{tool, params, sub, tid, exp}` imzolangan holda keladi.
- `GET /api/:slug/ai/exports/:token` → token tekshiriladi → **qayta** ruxsat tekshiriladi → tool qayta bajariladi → `xlsx`/`csv` stream.
- Afzalligi: xotira o‘smaydi, PM2 cluster’da ham ishlaydi, token o‘g‘irlansa boshqa foydalanuvchi ocholmaydi (`sub` mos kelishi shart), TTL 10 daqiqa.

### 4.7 WRITE oqimi (2-etap)

```
1) POST /ai/ask  «SKU-001 narxini 150000 qil»
   → intent = write.set_price, params validatsiya
   → guard: role ∈ AI_WRITE_ROLES, permission `settings.tsena.update`
   → preview: mahsulot nomi + eski narx + yangi narx
   → javob: actions[{ kind:"confirm", token, summary }]   (bajarilmadi!)

2) POST /ai/confirm { token }
   → HMAC tekshiruv, exp, sub === joriy user, tenant mos
   → Redis SET NX (bir martalik) — takroriy bajarilish yo‘q
   → exec: PUT /products/:id/prices
   → audit: entity_type=product_price, action=ai.update
   → javob: natija + audit id
```

**Nega 2 bosqich?** LLM/NLU xatosi yoki foydalanuvchi adashib yozishi tizimni buzmasligi uchun. Preview’da nima o‘zgarishi **aniq matn va jadval** ko‘rinishida ko‘rsatiladi.

### 4.8 AUDIT (ai.audit.ts)

`appendTenantAuditEvent` orqali:

| entity_type    | action    | payload                         |
| -------------- | --------- | ------------------------------- |
| `ai_assistant` | `ask`     | `{intent, tools, denied, role}` |
| `ai_assistant` | `preview` | `{tool, params_hash}`           |
| `ai_assistant` | `confirm` | `{tool, status, entity_id}`     |
| `ai_assistant` | `export`  | `{tools, rows, format}`         |

`params` auditga **redacted** holda yoziladi (parol/PINFL yo‘q).

### 4.9 ENRICH (ai.enrich.ts) — javobni «boyitish»

Format natijasi (`AiAnswer`) ustiga qo‘shimcha qatlam:

| Modul                               | Natija                               | Qoida                                                                                                                                                                                         |
| ----------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ai.insights.ts`                    | `insights[]` — KPI kartochkalar      | Sum/avg/min/max + «eng katta», ulush, dinamika; pul ustunlari `so‘m/UZS` bilan aniqlanadi; **metrik jadvallarda** (`Ko‘rsatkich\|Показател\|Metric`) yig‘indi o‘rniga «Eng katta ko‘rsatkich» |
| `ai.charts.ts`                      | `charts[]` — `bar\|line\|pie`        | 1-ustun kategoriya, keyingi sonli ustunlar seriya; maksimum 12 nuqta; foiz/ulush ustuni → `pie`; sana ustuni → `line`                                                                         |
| `ai.followups.ts` (+ `.catalog.ts`) | `followUps[]` — keyingi savollar     | Intent bo‘yicha katalog (5 ta, ovozda 3 ta); jadval bo‘lsa «Excelga chiqarish» birinchi bo‘ladi                                                                                               |
| `ai.followups.ts`                   | `clarify` — variantli aniqlashtirish | Majburiy maydon yetishmasa: «Aniqlashtirish kerak: yangi narx» + 3 tagacha tayyor variant                                                                                                     |
| `speech`                            | TTS uchun qisqa matn                 | Sarlavha + birinchi 2 summary; diagramma ovozda **o‘qilmaydi**                                                                                                                                |

**Precedence (muhim):**

1. `actions` yoki `denied` bo‘lsa — `clarify` **berilmaydi** (foydalanuvchi tasdiqlashi yoki ruxsat sababi muhimroq).
2. `clarify` mavjud bo‘lsa — `followUps` bo‘sh (ikki xil «keyingi qadam» ko‘rsatilmaydi).
3. `help.capabilities` intentida `clarify` berilmaydi.

### 4.10 VOICE (ai.voice.ts) — ovozli qatlam

Ovoz **yangi ruxsat yo‘li emas**: ASR matni `normalizeVoiceCommand` → wake/control aniqlanadi, qolgani oddiy `ai/ask` oqimiga uzatiladi (bir xil guard, audit, rate limit).

| Funksiya                                        | Vazifa                                                                        |
| ----------------------------------------------- | ----------------------------------------------------------------------------- |
| `normalizeVoiceTranscript` (`ai.voice.text.ts`) | kirill→lotin, son so‘zlari→raqam, ortiqcha to‘ldiruvchilar, apostroflar       |
| `detectWakeWord`                                | juft ibora («salec ai») birinchi, keyin bitta token; Levenshtein ≤ 1          |
| `detectVoiceControl`                            | «to‘xta», «takrorla», «bekor qil», «yangi suhbat», «yordam» — lokal boshqaruv |
| `voiceLanguage`                                 | `uz-UZ` / `ru-RU` / `en-US` — matndagi belgilarga qarab                       |
| `handleVoice` (route)                           | `{kind:"wake"\|"control"\|"empty"}` yoki to‘liq `AiAnswer` + `voice` meta     |
| `ai.language.ts`                                | til aniqlash (uz/ru/en), boshqaruv va tasdiqlash matnlari uch tilda           |
| `confirm` boshqaruvi                            | «Tasdiqlayman» → `ai/confirm` (token), natija ovoz bilan                      |

### 4.11 WRITE RESOLVE + LINKS

| Modul                 | Vazifa                                                                                                                                                            |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ai.write.resolve.ts` | «kimga aziz» / «Azizga ruxsat ber» → o‘qish tool’i orqali xodim/mahsulot/mijoz ID sini topadi. Bitta mos → parametr qo‘shiladi; bir nechta → variantlar + clarify |
| `ai.links.ts`         | Javob meta’sidagi tool’lardan sahifa havolalari: vazifalar → `/reports/tasks`, dostup → `/access`, bonus → `/settings/bonus-rules`                                |

Yangi yozish tool’lari (2026-12): `write.update_access`, `write.bonus_rule_active`,
`write.delete_bonus_rule` (soft-delete), `write.cancel_task`. O‘qish:
`access.users`, `bonus.rules`. Jami: **33 read + 14 write**, o‘chirish faqat
bitta soft-delete tool orqali.

Frontend (`frontend/components/assistant/voice/`) Web Speech API ustida ishlaydi: `voice-runtime` (ASR/TTS aniqlash, `localStorage` sozlamalar), `voice-speech` (bo‘laklab o‘qish, bekor qilish), `voice-command-pipeline` (wake → buyruq oynasi 10 s, echo himoyasi), `use-voice-assistant` (React state). Batafsil: `docs/AI_ASSISTANT_VOICE.md`.

---

## 5. Tool registry (joriy holat)

### 5.1 Read tool’lar

| id                         | Endpoint                                                                                                         | Permission (anyOf)                             |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `dashboard.stats`          | `GET /dashboard/stats`                                                                                           | `dashboard.prodazhi.view`                      |
| `dashboard.finance`        | `GET /dashboard/finance/summary`                                                                                 | `dashboard.finansy.view`, `finance.obzor.view` |
| `sales.summary`            | `GET /reports/sales?from&to`                                                                                     | `reports.prodazhi.view` + report guruhi        |
| `sales.trend`              | `GET /reports/order-trends?from&to`                                                                              | report guruhi                                  |
| `sales.by_agent`           | `GET /reports/agent-orders?from&to`                                                                              | `reports.zakazy_agentov.view`                  |
| `sales.by_product`         | `GET /reports/product-sales?from&to`                                                                             | `reports.prodazhi_tovarov.view`                |
| `sales.by_client`          | `GET /reports/client-sales-2?from&to`                                                                            | `reports.prodazhi_klientov_2.view`             |
| `returns.list`             | `GET /reports/expeditor-returns/orders?from&to`                                                                  | `reports.vozvrat_ekspeditora.view`             |
| `finance.receivables`      | `GET /reports/client-receivables`                                                                                | `cash.otchety.view` + report guruhi            |
| `finance.cashflow`         | `GET /reports/cash-flow?from&to`                                                                                 | `cash.otchety.view`                            |
| `finance.expenses`         | `GET /expenses?from&to`                                                                                          | `cash.rashody_klienta.view`                    |
| `finance.expenses_summary` | `GET /expenses/summary`                                                                                          | `cash.rashody_klienta.view`                    |
| `finance.pnl`              | `GET /expenses/pnl`                                                                                              | `cash.otchety.view`                            |
| `finance.cash_desks`       | `GET /cash-desks`                                                                                                | `cash.kassa.view`                              |
| `orders.list`              | `GET /orders?page&limit&search`                                                                                  | `orders.zakaz.view`                            |
| `payments.list`            | `GET /payments?page&limit&from&to`                                                                               | `cash.oplaty_klientov.view`                    |
| `clients.list`             | `GET /clients?search&page&limit`                                                                                 | `clients.klient.view`                          |
| `products.list`            | `GET /products?search&page&limit`                                                                                | `settings.tovar.view`                          |
| `stock.balances`           | `GET /stock/balances?page&limit`                                                                                 | `warehouse.ostatki.view`                       |
| `staff.list`               | `GET /agents` \| `/operators` \| `/supervisors` \| `/expeditors` \| `/collectors` \| `/auditors` \| `/skladchik` | `staff.<tur>.view`                             |
| `access.users`             | `GET /access/users?search&limit`                                                                                 | `access.manage` (endpoint darajasida)          |
| `bonus.rules`              | `GET /bonus-rules?search&limit`                                                                                  | — (JWT)                                        |
| `tasks.list`               | `GET /tasks`                                                                                                     | task view kaliti                               |
| `payroll.list`             | `GET /payroll/records`                                                                                           | payroll view kaliti                            |
| `orders.detail`            | `GET /orders/:id`                                                                                                | `orders.zakaz.view`                            |
| `returns.detail`           | `GET /reports/expeditor-returns/orders/:id`                                                                      | report guruhi                                  |
| `consignment.list`         | `GET /consignment/agents`                                                                                        | `staff.konsignatsiya.view`                     |
| `reports.visits`           | `GET /reports/visits-2?from&to`                                                                                  | `reports.vizity.view`                          |
| `stock.transfer`           | `GET /orders/consignment-transfers?from&to`                                                                      | `warehouse.ostatki.view`                       |
| `price.as-of`              | `GET /orders/prices-as-of?search&as_of&limit`                                                                    | `settings.tovar.view`, `settings.tsena.view`   |
| `tabel.marks`              | `GET /tabel/marks?year&month`                                                                                    | `tabel.otmetki.view`, `staff.tabel.view`       |
| `kpi.plan`                 | `GET /reports/agent-kpi?from&to`                                                                                 | reports.view + guruh                           |
| `price.matrix`             | `GET /price-matrix/lookup?search&limit`                                                                          | `settings.tovar.view`, `settings.tsena.view`   |

### 5.2 Write tool’lar (faqat preview → confirm)

| id                        | Endpoint                               | Permission                        | Rol                    |
| ------------------------- | -------------------------------------- | --------------------------------- | ---------------------- |
| `write.create_employee`   | `POST /agents` (yoki rol turiga qarab) | `staff.agent.create`              | admin/operator-like    |
| `write.update_employee`   | `PATCH /agents/:id`                    | `staff.agent.update`              | admin/operator-like    |
| `write.create_client`     | `POST /clients`                        | `clients.klient.create`           | admin/operator-like    |
| `write.update_client`     | `PATCH /clients/:id`                   | `clients.klient.update`           | admin/operator-like    |
| `write.create_product`    | `POST /products`                       | `settings.tovar.create`           | admin/operator-like    |
| `write.set_price`         | `PUT /products/:id/prices`             | `settings.tsena.update`           | admin/operator-like    |
| `write.update_settings`   | `PATCH /settings/profile`              | `settings.profil_kompanii.update` | admin/operator-like    |
| `write.create_task`       | `POST /tasks`                          | task create kaliti                | admin/operator-like    |
| `write.update_product`    | `PATCH /products/:id`                  | `settings.tovar.update`           | admin/operator-like    |
| `write.order_status`      | `PATCH /orders/:id`                    | `orders.zakaz.update`             | admin/operator-like    |
| `write.update_access`     | `PATCH /access/users/:id`              | `access.manage`                   | admin / access manager |
| `write.bonus_rule_active` | `PATCH /bonus-rules/:id/active`        | bonus qoidasi huquqi              | admin/operator-like    |
| `write.delete_bonus_rule` | `DELETE /bonus-rules/:id` (soft)       | bonus qoidasi huquqi              | admin/operator-like    |
| `write.cancel_task`       | `POST /tasks/:id/cancel`               | `staff.zadachi_spisok.delete`     | admin/operator-like    |

> Har bir write tool uchun **majburiy maydonlar** preview bosqichida tekshiriladi; yetishmasa foydalanuvchidan aniqlashtirish so‘raladi (masalan: «qaysi SKU? qaysi narx turi?»).

---

## 6. Intent → javob misollari

**1)** «Shu oy savdo qancha bo‘ldi?»
→ `sales.summary` (01.11–12.11) → jadval: Savdo / To‘lov / Vozvrat / Sof + top agentlar.

**2)** «Qarzdorlar ro‘yxatini Excel qilib ber»
→ `finance.receivables` (limit 100) → jadval + `export.url` (`xlsx`).

**3)** «Yangi agent qo‘sh: Ism Aziz, login aziz1, parol 12345678»
→ `write.create_employee` → preview kartasi + confirm token. Tasdiqlangach `POST /agents`.

**4)** «SKU-001 narxini optom 150000 qil»
→ `write.set_price` → preview: eski narx → yangi narx → confirm.

**5)** «Bugun agentlar nima qildi?» (agent roli bilan)
→ `sales.by_agent`, lekin `agent_id` **o‘z id**siga majburan almashtirilgan → faqat o‘z ma’lumoti.

**6)** «Boshqa agentning qarzini ko‘rsat» (agent roli)
→ guard `denied`: «Sizda faqat o‘z mijozlaringizni ko‘rish ruxsati bor». Ma’lumot **hech qachon** qaytmaydi.

**7)** «Salec, shu oy savdo qancha?» (mikrofon)
→ `POST /ai/voice` → wake = `salec` → matn `ai/ask` ga → `sales.summary` + `charts[{kind:"bar"}]` + `insights[]` + `followUps[]` + `speech` → brauzer TTS o‘qiydi.

**8)** «Narxni 150000 qil» (SKU aytilmagan)
→ `write.set_price`, `missing: ["mahsulot (sku yoki nom)", "yangi narx"]` → `clarify` (3 variant) — yozish **boshlanmaydi**.

**9)** «Vazifa ber: omborni tekshir, kimga aziz»
→ `write.create_task` → resolve xodim (aziz → ID) → preview kartasi → ovoz: «Tasdiqlash uchun “tasdiqlayman” deng» → token → tasdiqlangach `POST /tasks` → javob + `/reports/tasks` havolasi.

**10)** «Azizga ombor ruxsatini ber»
→ `write.update_access` (resolve xodim) → preview: foydalanuvchi + beriladigan ruxsatlar → tasdiqlash → `PATCH /access/users/:id` (audit).

**11)** «Bonus 5 qoidasini o‘chir»
→ `write.delete_bonus_rule` → preview «arxivga o‘tkaziladi, tarix saqlanadi» → tasdiqlash → `DELETE /bonus-rules/5` (soft-delete).

---

## 7. API kontrakti

| Method | Path                           | Tavsif                                                           |
| ------ | ------------------------------ | ---------------------------------------------------------------- |
| `POST` | `/api/:slug/ai/ask`            | savol → javob (+ preview/eksport havolasi)                       |
| `POST` | `/api/:slug/ai/confirm`        | `{ token, lang? }` → yozish amalini bajarish (natija boyitilgan) |
| `GET`  | `/api/:slug/ai/exports/:token` | xlsx/csv yuklab olish (token ichida plan)                        |
| `GET`  | `/api/:slug/ai/capabilities`   | foydalanuvchi uchun ruxsat etilgan tool’lar                      |
| `GET`  | `/api/:slug/ai/examples`       | UI uchun tayyor savol namunalari                                 |
| `POST` | `/api/:slug/ai/voice`          | ovozli buyruq: wake/control yoki savol → javob                   |
| `GET`  | `/api/:slug/ai/voice`          | ovozli rejim konfiguratsiyasi (wake words, tillar, limit)        |
| `GET`  | `/api/:slug/ai/history`        | foydalanish tarixi: o‘z yozuvlari (admin — `mine=0` bilan jamoa) |
| `GET`  | `/api/:slug/ai/settings`       | provayderlar + **kunlik chegaralar** (`limits` bloki)            |
| `PUT`  | `/api/:slug/ai/settings`       | `{ enabled?, providers?, limits? }` — `limits: null` = standart  |

So‘rov:

```json
POST /api/test1/ai/ask
{ "question": "shu oy savdo", "history": [], "export": "xlsx" }
```

Xatoliklar: `400 BadRequest`, `401 Unauthorized`, `403 ForbiddenPermission`, `409 ConfirmAlreadyUsed`, `410 ConfirmExpired`, `429 TooManyRequests`.

---

## 8. 3-etap: dostup tekshiruvi (test rejasi)

| #   | Ssenariy                                  | Kutilgan natija                                          |
| --- | ----------------------------------------- | -------------------------------------------------------- |
| 1   | `agent` o‘z savdosi                       | 2xx, faqat o‘z ma’lumoti                                 |
| 2   | `agent` boshqa agent `agent_id` bilan     | parametr o‘z id ga almashtiriladi → boshqa ma’lumot yo‘q |
| 3   | `agent` `finance.pnl` so‘rasa             | `denied`, endpoint chaqirilmaydi                         |
| 4   | `operator` narx o‘zgartirish              | ruxsat bo‘lsa preview, tasdiqlashsiz bajarilmaydi        |
| 5   | `operator` (`settings.tsena.update` yo‘q) | `denied`, preview ham ko‘rsatilmaydi                     |
| 6   | Token bilan boshqa foydalanuvchi          | `403` (sub mos emas)                                     |
| 7   | Muddati o‘tgan token                      | `410`                                                    |
| 8   | Token ikki marta                          | `409`                                                    |
| 9   | Boshqa tenant slug                        | `403 CrossTenantDenied` (tenant plugin)                  |
| 10  | Eksport tokeni boshqa tenantda            | `403`                                                    |
| 11  | `DELETE` ni so‘rash                       | «O‘chirish yordamchi orqali mumkin emas»                 |
| 12  | 5000+ qator eksport                       | 5000 qator + `truncated: true`                           |

Unit testlar: `backend/tests/ai-*.pure.test.ts` (intent, dates, plan, guard, token, format, export).

---

## 9. Env / sozlamalar

| Kalit                                | Default                           | Ma’nosi                                                       |
| ------------------------------------ | --------------------------------- | ------------------------------------------------------------- |
| `AI_ASSISTANT_ENABLED`               | `1`                               | umumiy kill-switch                                            |
| `AI_MAX_ROWS`                        | `50`                              | jadvaldagi maksimal qator                                     |
| `AI_MAX_EXPORT_ROWS`                 | `5000`                            | fayldagi maksimal qator                                       |
| `AI_TOOL_TIMEOUT_MS`                 | `15000`                           | tool timeout                                                  |
| `AI_ASK_RATE_MAX`                    | `30`                              | savol/min                                                     |
| `AI_WRITE_ENABLED`                   | `1`                               | yozish tool’lari yoqilgan                                     |
| `AI_EXPORT_TTL_SEC`                  | `600`                             | eksport tokeni TTL                                            |
| `AI_CONFIRM_TTL_SEC`                 | `300`                             | tasdiqlash tokeni TTL                                         |
| `AI_VOICE_WAKE_WORDS`                | `salec,sales,salek,selec,seles,…` | uyg‘otish so‘zlari (vergul bilan)                             |
| `AI_VOICE_MAX_TRANSCRIPT`            | `1200`                            | ovozli matn limiti (maks. 4000)                               |
| `ASSISTANT_API_KEY` / `LMSTUDIO_URL` | —                                 | ixtiyoriy LLM plan                                            |
| `AI_DAILY_ASK_LIMIT`                 | `300`                             | savol/kun **bazaviy** chegara (rol koeffitsiyenti qo‘llanadi) |
| `AI_DAILY_WRITE_LIMIT`               | `60`                              | tasdiqlangan amal/kun                                         |
| `AI_DAILY_VOICE_LIMIT`               | `200`                             | ovozli buyruq/kun                                             |
| `AI_DAILY_EXPORT_LIMIT`              | `40`                              | eksport/kun                                                   |

---

## 10. Yo‘l xaritasi

- [x] Logika va arxitektura (ushbu hujjat)
- [x] Intent/slot parseri (uz/ru), davr parseri
- [x] Tool registry (read 31, write 10)
- [x] Guard (pre-flight + scope rewrite + redaction)
- [x] Executor (`app.inject`, timeout, denied/error normalizatsiya)
- [x] Formatter (jadval + summary + metrics)
- [x] Eksport (xlsx/csv, imzolangan token)
- [x] Write preview + confirm (HMAC, bir martalik, TTL)
- [x] Audit
- [x] HTTP qatlam + capabilities/examples
- [x] Unit testlar
- [x] Enrich qatlami (`charts`, `insights`, `followUps`, `clarify`, `speech`)
- [x] Dostup / bonus / vazifa holati tool’lari (preview → confirm)
- [x] Ism → ID aniqlash (write resolve) va sahifa havolalari
- [x] Uch tilda til aniqlash + ovozli tasdiqlash
- [x] Ovoz (wake word + boshqaruv + TTS) — `docs/AI_ASSISTANT_VOICE.md`
- [ ] Mobil ilova (`mobile/`) uchun chat ekrani (keyingi bosqich) — hozircha web
- [ ] Server-side ASR (Whisper) — brauzer Web Speech API ishlamaydigan muhitlar uchun
- [ ] pgvector RAG (FAQ) — FAZA 8

---

## 11. Qoidalar (governance): akkaunt, tarix va kunlik chegaralar

Yordamchi — **shaxsiy akkauntga bog‘langan** vosita. Quyidagi uchta qoida
kodda majburlanadi (`ai.limits.ts`, `ai.quota.ts`, `ai.history.ts`,
`ai.route.ts`).

### 11.1 Har bir amal akkaunt nomidan

| Qoida                            | Qanday bajariladi                                                                                                                   |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Tarix akkauntga bog‘lanadi       | har bir audit yozuvi `actor_user_id` + `actor_login` bilan saqlanadi                                                                |
| Kim so‘radi — o‘sha ko‘rinadi    | `GET /ai/history` oddiy foydalanuvchiga **faqat o‘z** yozuvlarini beradi (`scope: "mine"`)                                          |
| Boshqalarniki faqat ruxsat bilan | admin, `assistant.history.view` yoki `audit.log.view` / `audit.view` ruxsati borlar `mine=0` bilan jamoani ko‘radi (`scope: "all"`) |
| Sessiya almashsa ham             | token ichida `sub` (foydalanuvchi) bor; boshqa foydalanuvchi tokeni `403`                                                           |

### 11.2 To‘liq tarix va tasdiqlangan amallar

Har bir qadam `tenant_audit_events` ga yoziladi (`entity_type = "ai_assistant"`):

| `action`     | Ma’nosi                                          | `payload` (asosiy)                                              |
| ------------ | ------------------------------------------------ | --------------------------------------------------------------- |
| `ai.ask`     | savol berildi                                    | `question`, `intent`, `tools`, `rows`, `status`, `voice`        |
| `ai.preview` | tasdiqlash kartasi ko‘rsatildi                   | `intent`, `tools`                                               |
| `ai.confirm` | amal **bajarildi**                               | `intent`, `tools`, `status`                                     |
| `ai.export`  | fayl yuklab olindi                               | `intent`, `rows`, `format`                                      |
| `ai.denied`  | ruxsat yo‘q / bekor qilindi / **chegara tugadi** | `intent`, `tools`, `denied`, `status: "quota"`, `kind`, `limit` |

- Tarix API’si o‘sha yozuvlarni o‘qiydi (`listAiHistory` → `mapAiHistoryRows`).
- Interfeysda: o‘ng paneldagi **«Kunlik chegaralar» → «Foydalanish tarixi»**
  ro‘yxati (kim, qachon, qaysi savol/tool, nechta qator).
- To‘liq jurnal (barcha tenant hodisalari, Excel eksport) — `GET
/api/:slug/audit-events` («Sozlamalar → Audit»).

### 11.3 Foydalanuvchi bo‘yicha kunlik chegara

Chegara **har bir akkaunt + har bir tur** uchun alohida, Toshkent kuni
(`Asia/Tashkent`, 00:00) bo‘yicha yangilanadi.

| Tur      | Default | Nima hisoblanadi                                       |
| -------- | ------- | ------------------------------------------------------ |
| `ask`    | 300     | matnli savol                                           |
| `write`  | 60      | tasdiqlangan (bajarilgan) amal                         |
| `voice`  | 200     | ovozli buyruq (`/ai/voice` yoki `ask` + `voice: true`) |
| `export` | 40      | xlsx/csv yuklab olish                                  |

Rol koeffitsiyenti (`resolveLimits`): `admin` ×30, `operator` / `supervisor` /
`manager` / `access_manager` ×2, `agent` / `expeditor` / `collector` /
`auditor` / `skladchik` ×0.5, qolganlar ×1; eng kam — 5.

**Chegara qayerdan olinadi (tartib):**

1. **Tenant sozlamasi** — «Sozlamalar → AI yordamchi → Kunlik chegaralar»
   (`tenant.settings.ai_assistant.limits`, `ai.limits.store.ts`, 30 s kesh).
   Admin kiritgan qiymat — bazaviy; bo‘sh maydon = standart.
2. **Env** (`AI_DAILY_*`) — bazani faqat **toraytiradi** (kattalashtirmaydi).
3. **Rol koeffitsiyenti** → yakuniy son (`5..100000` oralig‘ida).

```text
base  = tenant[kind] ?? DEFAULT[kind]
base  = env[kind] ? min(base, env[kind]) : base
limit = clamp(round(base × rolKoeffitsiyenti), 5, 100000)
```

Sozlama API’si: `PUT /ai/settings` → `limits: { ask?, write?, voice?, export? }`
yoki `limits: null` (standartga qaytarish). Javobda `limits.effective` —
admin / manager / operator / agent uchun yakuniy sonlar.

Mexanika:

1. `consumeQuota` Redis’da `INCR salec:ai:q:{tenant}:{user}:{kind}:{kun}`;
   TTL — mahalliy yarim tungacha (kamida 60 s). Redis yo‘q bo‘lsa —
   jarayon ichidagi `Map` (xatti-harakat bir xil).
2. `used > limit` bo‘lsa → **429 `AiQuotaExceeded`** va rol tilida tushunarli
   matn (`quotaMessage(kind, limit, lang)`): «Bugungi chegara tugadi: 300 ta
   savol. Ertaga 00:00 da yangilanadi…».
3. Javob sarlavhalari: `X-AI-Quota-Limit`, `X-AI-Quota-Remaining`.
4. `GET /ai/capabilities` → `limits` va `usage` (har bir tur uchun
   `used`, `remaining`, `resetIn`, `allowed`) — UI’dagi indikator shundan.
5. Redis xatosi — **fail-open**: yordamchi to‘xtab qolmaydi, faqat hisob
   yo‘qoladi (log yoziladi).
6. Chegaraga urilish ham tarixga yoziladi: `ai.denied`, `status: "quota"`,
   `tools: ["quota.ask"]` — admin kim qaysi limitga urilganini ko‘radi.

Misol: `agent` uchun kunlik chegara — 150 savol, 30 amal, 100 ovoz, 20
eksport; admin uchun — 9000 / 1800 / 6000 / 1200.

### 11.4 Nega aynan shunday

- **Akkauntga bog‘lash** — «kim buyurdi, kim tasdiqladi» savoli doim javob
  topadi; kompyuterni boshqasiga qoldirib ketish xavfi kamayadi.
- **To‘liq tarix** — nizoli holatda dalil; o‘chirilmaydi, faqat o‘qiladi.
- **Kunlik chegara** — LLM/token xarajati va DB yuklamasi prognoz qilinadi;
  bitta foydalanuvchi jamoaga ta’sir qila olmaydi.
