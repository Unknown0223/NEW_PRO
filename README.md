# SALEC — Savdo / distribyutsiya platformasi

Monorepo: **backend** (Fastify API), **frontend** (Next.js panel), **mobile** (Flutter), **infrastructure** (Docker).

## Tez boshlash

```bash
# 1. PostgreSQL + Redis
docker compose -f infrastructure/docker-compose.yml up -d postgres redis

# 2. Backend
cd backend && cp .env.example .env && npm ci
npm run db:deploy && npm run db:seed && npm run dev

# 3. Frontend
cd frontend && npm ci && npm run dev

# 4. Mobile (Flutter) — monorepo ichida `mobile/`
cd mobile && cp .env.example .env && flutter pub get
# yoki ildizdan: .\run-mobile.cmd
```

**Uyda GitHub dan yangilash** (backend + frontend + **mobile** birga): `.\uyda-yangilash.cmd` — [docs/UYDA-GIT-SINXRON.md](docs/UYDA-GIT-SINXRON.md)

Batafsil: [docs/ONBOARDING.md](docs/ONBOARDING.md) · mobil: [mobile/README.md](mobile/README.md)

## Struktura

| Papka             | Tavsif                                 |
| ----------------- | -------------------------------------- |
| `backend/`        | API, worker, Prisma, testlar           |
| `frontend/`       | Admin panel (Next.js 14)               |
| `mobile/`         | Agent / expeditor / supervisor ilova   |
| `infrastructure/` | Docker Compose, nginx misollari        |
| `docs/`           | ADR, backup, onboarding, API changelog |

## Muhit o'zgaruvchilari

- Backend namuna: `backend/.env.example`
- Production: `CORS_ALLOWED_ORIGINS`, JWT secrets, `DATABASE_URL`, `REDIS_URL`
- Monitoring (ixtiyoriy): `SENTRY_DSN`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `LOG_SAMPLE_RATE`
- Object storage (ixtiyoriy): `STORAGE_*` (R2/S3)

## Asosiy skriptlar

```bash
cd backend
npm run dev              # API
npm run worker:dev       # BullMQ worker
npm run build            # TypeScript compile
npm run test:ci          # Vitest
npm run prod:verify      # Release gate
npm run lint:errors      # ESLint: faqat error'lar (CI gate)
npm run lint:fix         # Auto-fix
npm run backup:pre-release
```

### Kod sifati (lint / format / IDE)

```bash
npm run lint:errors      # frontend ESLint — faqat error'lar
npm run lint:fix         # frontend ESLint — auto-fix
npm run format:write     # Prettier: faqat o'zgargan fayllar
npm run format:check     # Prettier tekshiruvi (CI uchun)
```

- ESLint: `frontend/eslint.config.mjs` (Next.js + React Compiler), `backend/eslint.config.mjs` (typescript-eslint)
- Prettier: `.prettierrc.json` (`printWidth: 100`, `trailingComma: none`, `endOfLine: auto`)
- Cursor / VS Code: `.vscode/settings.json` (format-on-save + `fixAll.eslint`), tavsiya etilgan plaginlar `.vscode/extensions.json`
- Batafsil qo'llanma: [docs/CURSOR-PLAGINLAR-VA-SIFAT.md](docs/CURSOR-PLAGINLAR-VA-SIFAT.md)

```bash
cd frontend
npm run dev
npm run test:ci
npm run lint:errors      # ESLint: faqat error'lar (CI gate)
npm run lint:fix         # Auto-fix (prefer-const, importlar, escape)
npm run typecheck        # tsc --noEmit
npm run analyze          # Bundle analyzer (ANALYZE=true)
```

```bash
cd mobile
flutter test
```

## Hujjatlar

- [Backup & DR](docs/BACKUP_AND_DR.md)
- [Uptime monitoring](docs/UPTIME_MONITORING.md)
- [Cost management](docs/COST_MANAGEMENT.md)
- [AI yordamchi: ovoz, diagramma va faktlar](docs/AI_ASSISTANT_VOICE.md)
- [AI yordamchi: takomillashtirish takliflari](docs/AI_ASSISTANT_PROPOSALS.md)
- [AI yordamchi: qoidalar oddiy tilda (misollar bilan)](docs/AI_ASSISTANT_QOIDALAR_SODDA.md)
- [AI yordamchi: boshqaruv bo‘yicha to‘liq reja](docs/AI_ASSISTANT_ROADMAP.md)
- [API Changelog](docs/API_CHANGELOG.md)
- [ADR](docs/adr/ADR-001-fastify.md)

## CI

GitHub Actions: `.github/workflows/ci.yml` (backend + frontend), `mobile.yml`, `uptime-monitor.yml`, `dr-drill.yml`.

## Cursor

Jamoa qoidalari: `.cursor/rules/project-standards.mdc`, `.cursor/rules/security-checklist.mdc`
