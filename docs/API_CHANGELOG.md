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

## [Unreleased]

### Added

- `POST /api/:slug/ai/voice` — ovozli buyruq: uyg‘otish so‘zi («Salec») va boshqaruv buyruqlarini ajratib, oddiy `ai/ask` oqimiga uzatadi (`kind: wake | control | empty | AiAnswer`)
- `GET /api/:slug/ai/voice` — ovozli rejim konfiguratsiyasi (wake words, tillar, matn limiti)
- `POST /api/:slug/ai/ask` javobiga ixtiyoriy maydonlar: `charts`, `insights`, `followUps`, `clarify`, `speech`, `voice`, `lang`, `links` (orqaga moslik saqlangan)
- `POST /api/:slug/ai/confirm` — ixtiyoriy `lang` (`uz|ru|en`); javob boyitilgan `AiAnswer` (speech, insights, links)
- Yangi tool’lar: `access.users`, `bonus.rules` (o‘qish); `write.update_access`, `write.bonus_rule_active`, `write.delete_bonus_rule`, `write.cancel_task` (yozish, preview → confirm)
- Ovozli boshqaruvga `confirm` qo‘shildi (`GET /ai/voice` → `controls`)
- `GET /api/:slug/ai/capabilities` javobiga `voice` bloki (wake words, tillar)
- `GET /api/:slug/ai/capabilities` javobiga `limits` (rol bo‘yicha kunlik chegaralar) va `usage` (savol/amal/ovoz/eksport sarfi: `used`, `remaining`, `resetIn`, `allowed`)
- `GET /api/:slug/ai/history?limit=&page=&mine=` — akkauntga bog‘langan foydalanish tarixi (`ai.ask|preview|confirm|export|denied`); oddiy foydalanuvchi faqat o‘z yozuvlarini, admin / `audit.log.view` — `mine=0` bilan butun jamoani ko‘radi
- `POST /api/:slug/ai/ask` — ixtiyoriy `voice: true` (brauzerda aytilgan buyruq; ovoz chegarasidan hisoblanadi va tarixda «ovozli» belgilanadi)
- Kunlik chegara: `ai/ask`, `ai/voice`, `ai/confirm`, `ai/exports/:token` → **429 `AiQuotaExceeded`** (rol tilida matn) + `X-AI-Quota-Limit` / `X-AI-Quota-Remaining` sarlavhalari
- Env: `AI_DAILY_ASK_LIMIT`, `AI_DAILY_WRITE_LIMIT`, `AI_DAILY_VOICE_LIMIT`, `AI_DAILY_EXPORT_LIMIT` (bazaviy chegarani faqat toraytiradi)
- `tenant_audit_events` (`entity_type = "ai_assistant"`) `payload` iga `question` maydoni qo‘shildi (tarixda savol matni ko‘rinadi)
- `GET/PUT /api/:slug/ai/settings` — javobga `limits` bloki qo‘shildi: `overrides`, `defaults`, `effective` (admin/manager/operator/agent), `min`, `max`, `resetAt`; `PUT` ixtiyoriy `limits` (yoki `null` = standartga qaytarish). Tenant chegaralari `tenant.settings.ai_assistant.limits` da saqlanadi (provayderlar bloki tegilmaydi)
- Yangi ruxsat kaliti: `assistant.history.view` — butun jamoaning AI tarixini ko‘rish (admin va `audit.log.view` bilan bir qatorda). `GET /ai/history` route guard’ga qo‘shildi (`assistant.chat.view` yoki `assistant.history.view`)
- Kunlik chegara tugaganda `ai.denied` audit yozuvi (`status: "quota"`, `tools: ["quota.<kind>"]`, `kind`, `limit`) — tarixda «Ruxsat yo‘q / limit» ko‘rinadi
- Env: `AI_DAILY_*` qiymatlari **faqat toraytiradi** — tenant sozlamasidan katta bo‘la olmaydi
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
