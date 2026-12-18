# SALEC — o'rnatish va moslash yo'riqnomasi

**Kimga:** ushbu arxivni (yoki GitHub repozitorio'ni) yuklab olib, loyxa ishga tushiruvchi va **Cursor IDE** da davom ettiruvchi uchun.
**Hamma buyruq real muhitda sinovdan o'tgan** (2026-12-18): 205 migratsiya, seed, backend :18080, frontend :3100, login → dashboard.

---

## 0. Arxiv tarkibi

| Bor | Yo'q (hajm uchun chiqarilgan) |
|---|---|
| `backend/`, `frontend/`, `mobile/`, `ai-service/`, `docs/`, `packages/`, `infrastructure/` | `node_modules/` — `npm ci` bilan qayta o'rnatiladi |
| Barcha manba kod, testlar, `prisma/migrations/` (205), seedlar | `.git/` — tarix uchun GitHub'dan clone qiling (§10) |
| `.cursor/` (rules + plans), `.agents/` (skills), `.vscode/`, `.idea/` | `.next/` (kesh), `.pgdata/` (PG bazasi), `.venv/` (Python) |
| `backend/.env` — **dev qiymatlar bilan tayyor** (port 18080, JWT dev-sirrlar, CORS 3100) | `frontend/public/salec-link/` (≈155 MB installerlar: APK/EXE — GitHub'dan olinadi) |
| Ovozli boshqaruv: `frontend/lib/asr/`, `components/voice/`, `hooks/`, `public/asr/` (wasm) | kesh/fayllar: `*.tsbuildinfo`, `lint-report.json`, `coverage/` |

---

## 1. Talablar

- **Node.js 20+** (`node -v`; sinovda 22.22.3) va npm 10+
- **Internet** (birinchi `npm ci` + birinchi ovoz modelini yuklash uchun)
- **Docker SHART EMAS** — PostgreSQL arxiv ichida keladi (embedded, `backend/.pgdata/`)

---

## 2. O'rnatish — 7 qadam

### 1-qadam. Arxivni ochish

```bash
unzip SALEC-kod-paketi.zip
cd SALEC
```

### 2-qadam. Backend bog'liqliklari

```bash
cd backend
npm ci
```

- `npm ci` oxirida `prisma generate` avtomatik ishlaydi (`postinstall`).
- `npm ci` lockfile mos kelmasa xato bersa → `npm install`.
- Prisma native engine'lari (binaries.prisma.sh) **kerak emas** — `schema.prisma` da `queryCompiler` + `driverAdapters` yoqilgan, kompilyator wasm sifatida paket ichida keladi.
- Husky (git hook) `.git` topilmasa skiplanadi — xavfsiz.

`.env` arxivda tayyor. Muhim qiymatlar:

```
PORT=18080
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:15432/savdo_db
JWT_ACCESS_SECRET=dev-…      JWT_REFRESH_SECRET=dev-…      # dev uchun tayyor
CORS_ORIGIN=http://localhost:3100,http://127.0.0.1:3100
```

Prod'ga chiqarishda JWT secretlarni almashtiring (`openssl rand -hex 32`), batafsil: `backend/.env.example`, `docs/PRODUCTION_DEPLOY_CHECKLIST.md`.

### 3-qadam. PostgreSQL — Docker'siz (ALOHIIDA terminalda)

```bash
cd backend
node scripts/dev-db.mjs
```

- Port **15432**, login/parol `postgres/postgres`, baza `savdo_db` avtomatik yaratiladi.
- **Bu terminal yopilmaydi** — server ishlagunicha qoldiring (Ctrl+C — to'xtatish).
- Qayta ishga tushirsa ma'lumotlar saqlanadi (`.pgdata/`).

### 4-qadam. Migratsiyalar (205 ta)

```bash
cd backend   # xuddi shu terminal
node scripts/migrate.mjs
```

- Prisma engine'siz ishlaydi (`prisma migrate deploy` yopiq binariya talab qiladi — bu skript talab qilmaydi).
- DB allaqachon migratsiya qilingan bo'lsa — hech narsa qaytarmaydi (xavfsiz, idempotent).
- Holatni ko'rish: `node scripts/migrate.mjs --status`

### 5-qadam. Seed (test ma'lumotlari)

```bash
npx tsx prisma/seed.ts
```

- test1 + komanda (30 foydalanuvchi) + demo tenant → oxirida `[seed] tayyor`.

### 6-qadam. Backend server (ALOHIIDA terminalda)

```bash
cd backend
npx tsx watch src/index.ts
```

- **`npm run dev` EMAS** — u `predev` da `prisma migrate deploy` chaqiradi (yopiq engine bo'lsa xato beradi). Ishlangan yo'l — yuqoridagi buyruq.
- Tekshiruv: `curl http://localhost:18080/health` → `{"status":"ok", …}`

### 7-qadam. Frontend (ALOHIIDA terminalda)

```bash
cd frontend
npm ci
npm run predev     # vendor/midp sync — birinchi marta
NODE_OPTIONS="--max-old-space-size=6144" node scripts/next-dev-wasm.cjs dev --webpack -H 127.0.0.1 -p 3100
```

- Brauzer: **http://localhost:3100**
- `--webpack` **shart**: Turbopack bu loyixada ishlamaydi.
- `next-dev-wasm.cjs` — SWC (native → WASM fallback) wrapper'i (loyxaning o'z skripti).
- O'rniga oddiy `npm run dev` ham bo'ladi — u holda port **3000** bo'ladi va `backend/.env` dagi `CORS_ORIGIN` ga `http://localhost:3000` ni qo'shing (aks holda CORS bloklaydi).
- `NODE_OPTIONS` OOM oldini oladi (katta bundle).

---

## 3. Kirish qilish (loginlar)

Brauzerda http://localhost:3100 → avtomatik `/login`.

| Tenant (slug) | Rol | Login | Parol |
|---|---|---|---|
| `test1` | Administrator | `admin` | `secret123` |
| `test1` | Operator | `operator` | `secret123` |
| `test1` | Agent | `agent` | `111111` |
| `test1` | Supervisor | `supervisor` | `secret123` |
| `test1` | Agent (komanda) | `test_komanda_ag_01` | `test123456` |

---

## 4. Muammo → yechim (real tajriba, sinovdan o'tgan)

| Muammo | Yechim |
|---|---|
| `next build` 2 ta pre-existing xato beradi | Dev rejimda ishlang (bu branchning maqsadi build emas) |
| Turbopack ishlamaydi | Har doim `--webpack` |
| `binaries.prisma.sh` yopiq → `prisma migrate deploy` xato | `node scripts/migrate.mjs` |
| `prisma generate` ENOENT wasm / LinkError | `@prisma/client` va `prisma` CLI bir xil versiyada bo'lsin (lockfile: 6.12.0); `npm run db:generate` |
| embedded-postgres `libecpg.so` symlink xatosi | `npm rebuild @embedded-postgres/linux-x64` |
| Redis ECONNREFUSED xabarlari | Xavfsiz — in-process fallback ishlaydi |
| Frontend OOM | `NODE_OPTIONS="--max-old-space-size=6144"` |
| Playwright brauzeri yuklab bo'lmaydi (tarmoq yopiq) | e2e emas, vitest: `npx vitest run tests/…` |
| Backend `npm run dev` xato beradi | `npx tsx watch src/index.ts` (§2.6) |
| Preview host'da JS blok (403) | `frontend/next.config.mjs` → `allowedDevOrigins` (hostname formatida, portsiz) |

---

## 5. Ovozli boshqaruv (yangi imkoniyat)

**Nima:** mikrofon → on-device ASR (tinyasr WASM, o'zbekcha) yoki Web Speech fallback → matn → **voice-command** → ilova boshqaruvi (buyruq, navigatsiya, AI so'rovi). UZ/EN, wake word «Salec», interim matn overlay, model progress bar.

**Qayerda (frontend/):**

| Yo'l | Vazifa |
|---|---|
| `lib/asr/asr-engine.ts`, `asr-mic.ts`, `asr-worker-src.ts` | WASM ASR motori, mikrofon, worker |
| `lib/asr/voice-commands.ts` | Ovozli buyruqlar → amallar |
| `lib/asr/web-speech.ts`, `speak.ts` | Web Speech fallback + ovozli javob |
| `hooks/use-asr-session.ts` | ASR sessiyasi holati |
| `hooks/use-voice-command.ts` | Buyruq bajarish (FAB uchun) |
| `components/voice/voice-fab.tsx` | Global FAB — `app/(dashboard)/layout.tsx` ga ulangan |
| `components/assistant/composer.tsx` | AI kompozitordagi mikrofon |
| `public/asr/` | `tinyasr.wasm`, `tinyasr-relaxed.wasm`, `asr-sw.js` |
| `tests/voice-commands.test.ts` | 23/23 test |

**Muhim:**
- `frontend/next.config.mjs` dagi **crossOriginIsolated** (COOP/COEP) headerlarni o'chirmang — MT rejim shart.
- Model birinchi marta `/asr/models/` dan, bo'lmasa GitHub raw'dan yuklanadi (internet kerak).
- Litsenziya: **tinyasr GPL-3.0** — boshqa loyxaga ko'chirishda e'tibor bering (§9).
- To'liq hujjat: **`docs/VOICE_CONTROL.md`**
- Test: `npx vitest run tests/voice-commands.test.ts`

---

## 6. Sifat buyruqlari

```bash
cd frontend
npm run typecheck        # tsc — xato bo'lmasligi kerak
npm run lint:errors      # eslint faqat xatolar
npx vitest run           # barcha testlar
npm run test:quality     # typecheck + lint + test (to'liq)

cd backend
npm run typecheck
npm run lint:errors
```

---

## 7. Cursor IDE bilan ishlash

### 7.1 Loyxani ochish

Cursor → **Open Folder** → repo root (`SALEC/`). Monorepo: `backend/` + `frontend/` + `mobile/` birga ochiladi.

### 7.2 Avtomatik yuklanadigan narsalar

- **`.cursor/rules/*.mdc`** — 5 ta qoida: `project-standards`, `security-checklist`, `sifat-tekshiruvi`, `attendance-terminal`, `picker-labels`. Cursor avtomatik kontekstga oladi.
- **`.cursor/plans/`** — rejalar arxivi; yangi reja shu yerga `.plan.md` bilan yoziladi (loyxaning ish oqimi: reja → bajarish → `YAKUNLANDI_…` bildirishnoma).
- **`.agents/skills/`** — kod-review, brainstorm, diagnostika va boshqa skill'lar.
- Qo'shimcha: `docs/` — arxitektura hujjatlari (AI_ASSISTANT_*, AUTH_TOKEN_STRATEGY, API_CHANGELOG …).

### 7.3 Serverlar Cursor terminalida

4 ta terminal (yoki tmux panellari) — §2 dagi 3-, 6-, 7-qadamlar. Migratsiya/seed faqat birinchi marta.

### 7.4 Cursor'ga berish uchun tayyor prompt (nusxalang)

```
SALEC monoreposidasiz (repo root). Boshlashdan oldin o'qing:
1) YORIQNOMA.md — o'rnatish va ishga tushirish
2) docs/VOICE_CONTROL.md — ovozli boshqaruv arxitekturasi
3) .cursor/rules/*.mdc — kod standartlari va xavfsizlik qoidalari

Stack: backend/ = Node 22 + TypeScript + Fastify + Prisma (engine'siz,
queryCompiler + driverAdapters), PostgreSQL :15432 (embedded);
frontend/ = Next.js 16, dev FAQAT --webpack (Turbopack ishlamaydi);
mobile/, ai-service/ (Python, ixtiyoriy).

Serverlar ishlab turadi: backend :18080 (npx tsx watch src/index.ts),
frontend :3100. Login: test1 / admin / secret123.

Cheklovlar:
- Prisma migrate deploy ISHLAMAYDI — migratsiyalar: backend/scripts/migrate.mjs
- Playwright e2e ishlamaydi (tarmoq) — testlar: vitest (npx vitest run …)
- Ovozli boshqaruv: frontend/lib/asr + hooks/use-asr-session + components/voice

Vazifa: <SHU YERGA VAZIFANI YOZING>
```

---

## 8. Serverlarni qayta ishga tushirish (qisqa)

```bash
# Terminal 1 — PostgreSQL
cd backend && node scripts/dev-db.mjs

# Terminal 2 — Backend
cd backend && npx tsx watch src/index.ts

# Terminal 3 — Frontend
cd frontend && NODE_OPTIONS="--max-old-space-size=6144" \
  node scripts/next-dev-wasm.cjs dev --webpack -H 127.0.0.1 -p 3100
```

Migratsiya/seed qayta kerak emas (`.pgdata/` saqlanadi). To'xtatish: har bir terminalda Ctrl+C.

---

## 9. Ovozli boshqaruvni BOSHQA loyxaga ko'chirish

1. **Fayllarni ko'chiring** (yo'llar `frontend/` root'ga nisbatan):
   - `lib/asr/**` (asr-engine, asr-mic, asr-worker-src, voice-commands, web-speech, speak, asr-config)
   - `hooks/use-asr-session.ts`, `hooks/use-voice-command.ts`
   - `components/voice/voice-fab.tsx` + `components/assistant/composer.tsx` (mikrofon qismi)
   - `public/asr/**` (wasm + service worker)
   - `tests/voice-commands.test.ts`
2. **Ulash:** `app/(dashboard)/layout.tsx` ga `<VoiceFab />` qo'shilgan (global FAB) — xuddi shunday qiling.
3. **`next.config.mjs`:** crossOriginIsolated (COOP/COEP) headerlar — MT/MediaPipe uchun; dev hostlar uchun `allowedDevOrigins`.
4. **Bog'liqlik YO'Q:** tinyasr npm paket emas — wasm `public/asr/` da vendordan turadi. `package.json` ga narsa qo'shish shart emas.
5. **Test:** `npx vitest run tests/voice-commands.test.ts` → 23/23 bo'lishi kerak.
6. **Litsenziya:** tinyasr **GPL-3.0-or-later**, model uz.tzf (kotib.ai). Kommersiya loyixada GPL majburiyatlarini yodda tuting.

---

## 10. Git

- Arxivda `.git` **yo'q**. To'liq tarix kerak bo'lsa:

```bash
git clone https://github.com/Unknown0223/NEW_PRO.git
cd NEW_PRO
git checkout arena/4fb42104-new-pro   # ishlab turgan braunch
```

- Keyingi o'zgarishlar shu braunchga commit/push qilinadi.
