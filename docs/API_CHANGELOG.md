# API Changelog

Format: [Keep a Changelog](https://keepachangelog.com/). API versiyasi backend deploy bilan birga.

## Versioning policy

### Hozirgi model

- Barcha tenant API: `/api/:slug/...` (versiya prefiksi yo‘q).
- **Breaking change** (maydon o‘chirish, semantika o‘zgarishi, 4xx/5xx kod o‘zgarishi):
  1. `API_CHANGELOG.md` ga yoziladi (migration period bilan).
  2. Kamida **2 hafta** eski va yangi xatti-harakat parallel (feature flag yoki ixtiyoriy query).
  3. Mobile va frontend contract testlari yangilanadi (`npm run test:contracts`).

### Kelajak: `/api/v2/:slug/...`

- Faqat **breaking** o‘zgarishda yangi prefiks.
- `v1` (`/api/:slug`) kamida 6 oy qo‘llab-quvvatlanadi.
- OpenAPI: `npm run openapi:generate` — `info.version` semver (major = breaking).

### Non-breaking

- Yangi ixtiyoriy maydonlar, yangi endpoint, kengaytirilgan filter — changelog `Added` bo‘limi, versiya o‘zgarmaydi.

---

## [2026-12-21] — AI yordamchi: boshqaruv (Faza 0.5–3)

### Added
- `GET /api/:slug/ai/conversations` — o‘z suhbatlari (serverda saqlanadi)
- `POST /api/:slug/ai/conversations` — yangi suhbat `{title?}`
- `GET /api/:slug/ai/conversations/:id` — suhbat + xabarlar
- `POST /api/:slug/ai/conversations/:id/messages` — xabar qo‘shish `{role, text, answer?}`
- `DELETE /api/:slug/ai/conversations/:id` — soft o‘chirish
- `GET /api/:slug/ai/history?action&q&from&to&page&limit` — filtrlangan tarix,
  javobda `scope` (`mine|all`) va `anomalies[]`
- `GET /api/:slug/ai/history/export?format=xlsx|csv&scope=mine|all` — tarixni faylga chiqarish (≤5000 qator)
- `POST /api/:slug/ai/quota-requests` — chegara oshirish so‘rovi `{kind, requestedLimit, note?}`
- `GET /api/:slug/ai/quota-requests?status=pending|approved|rejected` — so‘rovlar ro‘yxati
- `POST /api/:slug/ai/quota-requests/:id/decision` — `{decision: "approve"|"reject"}` (admin)
- `GET /api/:slug/ai/team-usage?days=7|30` — jamoa sarfi (admin/rahbar)
- `GET /api/:slug/ai/favorites`, `POST /api/:slug/ai/favorites`, `DELETE /api/:slug/ai/favorites/:id` — sevimli so‘rovlar

### Changed
- `GET /api/:slug/ai/capabilities` — javobga `limits`, `monthly`, `usage`,
  `monthUsage`, `warnings[]` va `features.historyAll` qo‘shildi (breaking emas)
- `POST /api/:slug/ai/ask` — javobda `actions[].changes[]` (eski → yangi) va
  `actions[].requiresSecondApprover`; 80% chegara eslatmasi `lines` da
- `POST /api/:slug/ai/confirm` — yuqori ta’sirli amallar uchun ikki kishilik
  tasdiqlash: birinchi chaqiruv `pending` javob qaytaradi, ikkinchi xodim bajaradi
- Kvota hisobi: kunlik (`salec:ai:q:...`) + oylik (`salec:ai:q:...:{YYYY-MM}`);
  tarif koeffitsiyenti (basic 1, standard 2, premium 4, enterprise 8)
- `X-AI-Quota-Warn` (80%), `X-AI-Quota-Month-Limit` sarlavhalari

### Metrics
- `salec_ai_requests_total{kind,status}`, `salec_ai_request_duration_seconds{kind}`,
  `salec_ai_quota_denied_total{kind,period}`, `salec_ai_quota_used{kind,period}`

## [Unreleased]

### Added
- `GET /api/:slug/metrics/business` — tenant KPI (orders today, active users) — JWT talab qilinadi
- `GET /metrics/business` — aggregate KPI — `x-internal-token` (prod)
- `job_log` jadvali — BullMQ worker audit
- `/metrics` Prometheus endpoint (S4, token bilan prod)

### Changed
- Redis cache kalitlari: `t:{tenantId}:` prefiksi (horizontal scaling)
- `LOG_SAMPLE_RATE` — verbose request log sampling

### Security
- `/ready` — `INTERNAL_HEALTH_TOKEN` (S3-05)
- Production: `RBAC_ENFORCE_PERMISSIONS=1` majburiy

## [2026-07] — Foundation

- Multi-tenant `/api/:slug/*` marshrutlar
- RBAC strukturali ruxsatlar
- Order automation qoidalari
- Mobile sync API
