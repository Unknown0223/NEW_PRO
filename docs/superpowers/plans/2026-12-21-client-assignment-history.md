# История изменений клиентов — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Mijoz bog'lanishlari o'zgarishini before/after bilan yozish, sahifada ko'rsatish va tanlab tiklash.

**Architecture:** Yangi `client_assignment_history` jadvali; yozish `replaceClientAgentAssignments` ichida,
o'sha tranzaksiyada. Sof modul snapshot/diff/tiklash rejasini hisoblaydi; servis o'qish, ko'rib chiqish va
tiklashni bajaradi. Frontend — `/clients/assignment-history` sahifasi.

**Tech Stack:** Fastify, Prisma 6, Postgres, Zod, Vitest; Next.js, React Query.

**Spec:** `docs/superpowers/specs/2026-12-21-client-assignment-history-design.md`

## Global Constraints

- Har bir fayl ≤ 400 satr (`npm run audit:max-loc`).
- Raw SQL faqat `Prisma.sql`, har doim tenant bo'yicha filtr.
- Yozuvchi API larda `writeApiRateLimitRouteOpts`.
- Tanlov yorliqlarida faqat nom (kod / login qo'shilmaydi).
- Ruxsat kalitlari: `clients.istoriya.view`, `clients.istoriya.restore`.

## Review Focus

- Bir mijoz uchun bir paketda bir nechta yozuv (operator 4-5 marta saqlagan) — tiklash eng birinchi `before` ga.
- Tiklashdan keyin mijoz yana o'zgargan — `changed_since`, tegilmaydi.
- `approximate` (eski auditdan) yozuv — tiklanmaydi.
- Boshqa filial mijozi — ko'rinmaydi va tiklanmaydi.
- Holat o'zgarmagan saqlash — tarixga yozilmaydi.

---

### Task 1: Sof modul

**Files:** Create `backend/src/modules/clients/client-assignment-history.pure.ts`,
test `backend/tests/client-assignment-history.pure.test.ts`.

**Produces:**
- `type AssignmentSnapshotSlot = { slot: number; agent_id: number | null; expeditor_user_id: number | null; visit_weekdays: number[]; work_slot_id: number | null }`
- `snapshotAssignments(rows): AssignmentSnapshotSlot[]` — slot bo'yicha tartib, kunlar tartiblangan.
- `assignmentSnapshotsEqual(a, b): boolean` — `work_slot_id` solishtirilmaydi.
- `agentDelta(before, after): { removed: number[]; added: number[] }`
- `planClientRestore(entries, current): { status: "ok" | "changed_since" | "approximate" | "noop"; patches: AgentAssignmentPatch[] }`

### Task 2: Jadval + yozish

**Files:** migration `20261221180000_client_assignment_history`, `prisma/models/group-03.prisma`,
`clients.agent-assignments.ts` (option `history`), `clients.write.update.ts` (5-param `history`),
`clients.list.ts` (bulk → `group_processing`, paket uuid), karta route → `card`, import → `import`.
Migratsiyada eski auditdan `approximate` to'ldirish va ikki ruxsat kaliti.

### Task 3: API

**Files:** `client-assignment-history.service.ts`, `client-assignment-history.route.ts`, guard qoidalari, yorliqlar.
- `GET /api/:slug/clients/assignment-history` → `{ items, total, summary }`
- `POST /api/:slug/clients/assignment-history/restore-preview` `{ history_ids }` → `{ items: [{client_id, status, message}] }`
- `POST /api/:slug/clients/assignment-history/restore` `{ history_ids }` → `{ restored, skipped }`

### Task 4: Sahifa

**Files:** `frontend/app/(dashboard)/clients/assignment-history/page.tsx`,
`frontend/components/clients/assignment-history/*`, `frontend/lib/client-assignment-history-api.ts`, nav.

### Task 5: Tekshiruvlar, commit
