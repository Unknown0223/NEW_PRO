# Dostup client AND-filters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dostupda belgilangan ma’lumot o‘lchamlari (hudud, hodim, ombor, filial, yo‘nalish, kassa, to‘lov usuli) mijoz/qarzdor/to‘lov ko‘rinishida jadval filtridek AND bilan ishlasin.

**Architecture:** `ScopedReportActor` ga filial/hudud terminlari va «Сотрудники bog‘langanmi» bayrog‘ini qo‘shamiz. Yangi pure `buildClientAccessScopeWhere` har bir bog‘langan o‘lcham uchun predicate yasab `AND` qiladi (hozirgi agent∪ombor `OR` o‘rniga). Ro‘yxat/balans/assert shu where ni ishlatadi; to‘lovlar uchun kassa/usul alohida grant AND.

**Tech Stack:** TypeScript, Prisma, Vitest

**Spec:** `docs/superpowers/specs/2026-12-09-dostup-and-filters-design.md`

## Global Constraints

- Fayl ≤400 satr (`npm run audit:max-loc`); yangi mantiq alohida `.pure.ts` ga chiqariladi.
- Mijoz tanlov yorlig‘i — faqat nom (picker-labels).
- Admin (`actorHasUnrestrictedDataScope`) — cheklov yo‘q (`null` where).
- Bo‘sh ma’lumot o‘lchami = filtr o‘chiq; hech qanday ma’lumot o‘lchami yo‘q → `{ id: { in: [] } }`.
- Geo→`bound_agent_ids` kengaytmasi hodim katalogi uchun saqlanadi; mijoz AND da agent filtri faqat `staff_dimension_bound`.
- Sifat: `npm run lint:errors --prefix frontend`, `npm run typecheck --prefix frontend`, `cd backend && npx tsc -p tsconfig.json --noEmit`, `npm run audit:max-loc`.

## Review Focus

- Faqat ombor, hodim bo‘sh → agentsiz Andijon mijozlari ochiladi (Abdulaziz regress).
- Ombor + aniq hodim → faqat kesishma (begona agent omborda yo‘qoladi).
- Faqat Operatsiyalar (ma’lumot o‘lchami yo‘q) → mijozlar bo‘sh, admin emas.
- Hudud+filial AND — ikkalasiga ham mos kelmagan mijoz chiqmasin.
- Aniq agent UI filtri berilganda access AND warehouse bilan kengayib ketmasin (route: requested agents → eski intersect, scopeActor yo‘q).

---

### Task 1: Actor maydonlari — filial, hudud termin, staff_dimension_bound

**Files:**
- Modify: `backend/src/modules/access/access-staff-scope.ts` (`AccessAgentScope`, `ScopedReportActor`, `EMPTY_ACCESS_SCOPE`)
- Modify: `backend/src/modules/access/access-agent-scope.ts` (`loadAccessDataScope` return)
- Test: `backend/tests/access-scope-actor-fields.pure.test.ts` (yangi; agar loadAccessDataScope integration og‘ir bo‘lsa — type/default empty assert + pure merge helper)

**Interfaces:**
- Produces: `AccessAgentScope` / `ScopedReportActor` qo‘shimcha:
  - `branch_codes: string[]`
  - `territory_terms: string[]`
  - `staff_dimension_bound: boolean`
  - `payment_methods?: string[]` (Task 5 uchun; load da to‘ldiriladi)
- Consumes: mavjud `mergeBranchCodesForScope`, `mergeTerritoryTermsForScope`, `explicitIds` hisobi

- [ ] **Step 1: Write the failing test**

```ts
import { EMPTY_ACCESS_SCOPE } from "../src/modules/access/access-staff-scope";

it("EMPTY_ACCESS_SCOPE staff_dimension_bound false va branch/territory bo‘sh", () => {
  expect(EMPTY_ACCESS_SCOPE.staff_dimension_bound).toBe(false);
  expect(EMPTY_ACCESS_SCOPE.branch_codes).toEqual([]);
  expect(EMPTY_ACCESS_SCOPE.territory_terms).toEqual([]);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend && npx vitest run tests/access-scope-actor-fields.pure.test.ts`
Expected: FAIL — property does not exist / undefined

- [ ] **Step 3: Extend types + EMPTY + `loadAccessDataScope` return**

`staff_dimension_bound = explicitIds.length > 0` (slot jamoa / staffLinks / supervisees — hozirgi `explicitIds`).
`branch_codes` = `mergeBranchCodesForScope(...)` natijasi.
`territory_terms` = `mergeTerritoryTermsForScope(...)` (+ ixtiyoriy territory name/code from links).
`payment_methods` = `UserPaymentMethodLink` ro‘yxati (bo‘sh massiv default).

- [ ] **Step 4: Run test to verify it passes**

Run: `cd backend && npx vitest run tests/access-scope-actor-fields.pure.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add backend/src/modules/access/access-staff-scope.ts backend/src/modules/access/access-agent-scope.ts backend/tests/access-scope-actor-fields.pure.test.ts
git commit -m "$(cat <<'EOF'
feat(access): expose branch/territory/staff-bound on report actor

EOF
)"
```

---

### Task 2: Pure AND — `buildClientAccessScopeWhere`

**Files:**
- Create: `backend/src/modules/access/access-client-scope.pure.ts`
- Modify: `backend/src/modules/access/access-staff-scope.ts` — `buildClientAgentScopeWhere` shu pure ga delegatsiya (eski nom saqlanadi)
- Modify: `backend/tests/access-client-scope.pure.test.ts` — OR kutishlarini AND ga almashtirish

**Interfaces:**
- Consumes: Task 1 actor maydonlari; `uniquePositiveIds`, `actorHasUnrestrictedDataScope`, `resolveAllowedAgentIdsForActor` (agent roli uchun)
- Produces:

```ts
export type ClientAccessScopeInput = {
  userId: number | null;
  role: string;
  staff_dimension_bound?: boolean;
  bound_agent_ids?: number[];
  warehouse_ids?: number[];
  branch_warehouse_ids?: number[]; // filial→ombor oldindan resolve
  territory_region_keys?: string[]; // region/city synonim kalitlari
  trade_direction_ids?: number[];
  cash_desk_ids?: number[];
};

export function buildClientAccessScopeWhere(
  actor: ClientAccessScopeInput
): import("@prisma/client").Prisma.ClientWhereInput | null;
```

Predicate qoidalari (bog‘langan bo‘lsa AND ga qo‘shiladi):

| Dim | Predicate |
|-----|-----------|
| staff_dimension_bound | `{ OR: [{ agent_id: { in: agents } }, { agent_assignments: { some: { agent_id: { in: agents } } } }] }` (`agents` = bound_agent_ids; agent roli → `[userId]`) |
| warehouse_ids ∪ branch_warehouse_ids | `{ warehouse_id: { in: uniq } }` |
| territory_region_keys | `{ OR: keys.map(k => ({ region: { equals: k, mode: 'insensitive' } }), city equals/contains as needed) }` — synonimlar Task 3 da to‘ldiriladi; pure da kalitlar tayyor deb hisobla |
| trade_direction_ids | `{ agent: { is: { trade_direction_id: { in: ids } } } }` |
| cash_desk_ids | `{ cash_desk_id: { in: ids } }` |

Hech qanday dim bog‘lanmagan → `{ id: { in: [] } }`. Admin → `null`.

- [ ] **Step 1: Write the failing tests** (mavjud faylni yangilang)

```ts
it("faqat ombor — warehouse_id, agent shart yo‘q", () => {
  expect(
    buildClientAccessScopeWhere({
      userId: 149, role: "operator",
      staff_dimension_bound: false, bound_agent_ids: [5, 9],
      warehouse_ids: [2]
    })
  ).toEqual({ AND: [{ warehouse_id: { in: [2] } }] });
});

it("ombor + hodim — AND", () => {
  const w = buildClientAccessScopeWhere({
    userId: 149, role: "operator",
    staff_dimension_bound: true, bound_agent_ids: [5],
    warehouse_ids: [2]
  });
  expect(w).toMatchObject({
    AND: expect.arrayContaining([
      { warehouse_id: { in: [2] } },
      { OR: expect.any(Array) }
    ])
  });
});

it("ikki filtr: hudud + ombor", () => {
  expect(
    buildClientAccessScopeWhere({
      userId: 1, role: "operator",
      warehouse_ids: [2],
      territory_region_keys: ["ANDIJON VILOYATI"]
    })
  ).toEqual({
    AND: [
      { warehouse_id: { in: [2] } },
      {
        OR: [{ region: { equals: "ANDIJON VILOYATI", mode: "insensitive" } }]
      }
    ]
  });
});
```

Eski «OR warehouse» testlarini o‘chiring yoki AND kutishiga o‘tkazing.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend && npx vitest run tests/access-client-scope.pure.test.ts`
Expected: FAIL (hali OR yoki eski shape)

- [ ] **Step 3: Implement `buildClientAccessScopeWhere` + `buildClientAgentScopeWhere` wrapper**

Wrapper: actor dan `ClientAccessScopeInput` map qiladi (`branch_warehouse_ids` / `territory_region_keys` bo‘sh qoldirilishi mumkin — Task 3 to‘ldiradi). `buildClientAgentScopeWhere` ichida pure chaqirilsin.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd backend && npx vitest run tests/access-client-scope.pure.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add backend/src/modules/access/access-client-scope.pure.ts backend/src/modules/access/access-staff-scope.ts backend/tests/access-client-scope.pure.test.ts
git commit -m "$(cat <<'EOF'
feat(access): AND client scope across Dostup dimensions

EOF
)"
```

---

### Task 3: Async enrich — filial→ombor va hudud region kalitlari

**Files:**
- Create: `backend/src/modules/access/access-client-scope.resolve.ts`
- Modify: `backend/src/modules/access/access-agent-scope.ts` — `enrichScopedReportActor` yoki yangi `enrichClientAccessActor(tenantId, actor)`
- Test: `backend/tests/access-client-scope-resolve.pure.test.ts` (warehouseIdsForBranchFilterKeys + region key expand unit)

**Interfaces:**
- Consumes: `warehouseIdsForBranchFilterKeys`, `expandRegionFilterSynonyms` / territory name load, Task 1 `branch_codes` / `territory_terms`
- Produces:

```ts
export async function resolveClientAccessScopeInput(
  tenantId: number,
  actor: ScopedReportActor
): Promise<ClientAccessScopeInput>;
```

- Filial kodlari → `branch_warehouse_ids`
- `territory_terms` + territory jadvali nomlari → `territory_region_keys` (synonimlar bilan)
- Qolgan maydonlar actor dan

`buildClientAgentScopeWhere` chaqiruvchi joylar resolve qilingan input ishlatsin **yoki** async `buildClientAccessScopeWhereForActor(tenantId, actor)`.

- [ ] **Step 1: Write the failing test**

```ts
it("filial Andijon → warehouse id qo‘shiladi", () => {
  const ids = warehouseIdsForBranchFilterKeys(
    ["Andijon"],
    [{ id: 2, name: "Andijon", code: "001" }],
    [{ id: "Andijon", name: "Andijon", code: "Andijon", warehouse_ids: [2] }]
  );
  expect(ids).toContain(2);
});
```

(Resolve wrapper uchun mock/spy ixtiyoriy; asosiy — branch keys omborga map.)

- [ ] **Step 2: Run test — FAIL if helper missing wiring**

Run: `cd backend && npx vitest run tests/access-client-scope-resolve.pure.test.ts`

- [ ] **Step 3: Implement `resolveClientAccessScopeInput` + wire `assertClientAllowedForActor` / balances context**

`client-balances.report.context.ts` va `clients.list.where.ts` da sync `buildClientAgentScopeWhere` o‘rniga resolve+pure (async list where allaqachon async).

- [ ] **Step 4: Run tests PASS**

- [ ] **Step 5: Commit**

```bash
git add backend/src/modules/access/access-client-scope.resolve.ts backend/src/modules/access/access-agent-scope.ts backend/src/modules/client-balances/client-balances.report.context.ts backend/src/modules/clients/clients.list.where.ts backend/tests/access-client-scope-resolve.pure.test.ts
git commit -m "$(cat <<'EOF'
feat(access): resolve branch/territory keys for client AND scope

EOF
)"
```

---

### Task 4: Yo‘nalish + kassa mijoz predicate; consignment/territory options

**Files:**
- Modify: `backend/src/modules/access/access-client-scope.pure.ts`
- Modify: `backend/src/modules/client-balances/consignment-balances.service.ts` (allaqachon actor qabul qiladi)
- Modify: `backend/src/modules/client-balances/client-balances.territory.ts` (agentWhere → access where)
- Test: `backend/tests/access-client-scope.pure.test.ts` — trade_direction / cash_desk cases

**Interfaces:**
- Consumes: Task 2 pure + Task 3 resolve
- Produces: yo‘nalish/kassa AND shartlari

- [ ] **Step 1: Failing tests**

```ts
it("yo‘nalish bog‘langanda agent.trade_direction_id", () => {
  expect(
    buildClientAccessScopeWhere({
      userId: 1, role: "operator",
      trade_direction_ids: [7],
      warehouse_ids: [2]
    })
  ).toEqual({
    AND: [
      { warehouse_id: { in: [2] } },
      { agent: { is: { trade_direction_id: { in: [7] } } } }
    ]
  });
});
```

- [ ] **Step 2: Run — FAIL**

- [ ] **Step 3: Implement predicates + territory options merge**

- [ ] **Step 4: Run — PASS**

- [ ] **Step 5: Commit**

```bash
git commit -m "$(cat <<'EOF'
feat(access): direction and cash-desk AND on client scope

EOF
)"
```

---

### Task 5: To‘lov usuli / kassa — payment grant AND

**Files:**
- Modify: `backend/src/modules/access/access-staff-scope.ts` — `buildActorPaymentGrantOr` yoki yangi `buildActorPaymentGrantAnd`
- Modify: `backend/src/modules/payments/payment.query.mappers.ts` (agar grant shu yerda)
- Test: `backend/tests/access-payment-scope.pure.test.ts`

**Interfaces:**
- Spec: kassa va to‘lov usuli bog‘langanda to‘lovlar **AND** (ikkala shart).
- Hozirgi `buildActorPaymentGrantOr` OR bo‘lsa — bog‘langan o‘lchamlar uchun AND ga o‘tkazish; bog‘lanmagan o‘lcham tashlanadi.

- [ ] **Step 1: Failing test** — kassa+[Naqd] → AND; faqat kassa → faqat desk

- [ ] **Step 2: Run FAIL**

- [ ] **Step 3: Implement**

- [ ] **Step 4: Run PASS**

- [ ] **Step 5: Commit**

```bash
git commit -m "$(cat <<'EOF'
feat(access): AND cash-desk and payment-method on payment scope

EOF
)"
```

---

### Task 6: Regressiya + sifat + qo‘lda tekshiruv checklist

**Files:** tegilgan barcha; yangi kod yo‘q (yoki kichik test)

- [ ] **Step 1: Unit suite**

Run: `cd backend && npx vitest run tests/access-client-scope.pure.test.ts tests/access-scope-actor-fields.pure.test.ts tests/access-client-scope-resolve.pure.test.ts tests/access-order-agent-scope.pure.test.ts tests/access-staff-scope.pure.test.ts tests/access-payment-scope.pure.test.ts`

Expected: all PASS

- [ ] **Step 2: Quality gates**

Run (repo root):

```bash
npm run lint:errors --prefix frontend
npm run typecheck --prefix frontend
cd backend && npx tsc -p tsconfig.json --noEmit
cd .. && npm run audit:max-loc
```

Expected: exit 0

- [ ] **Step 3: Manual / prod-ready check (deploydan keyin)**

Operator Abdulaziz Andijon, agent filtri bo‘sh: `v3_2346`, `u7_28`, `g9_2345`, `f1-h8_1197`, `z1_2246` qarzdorlarda ko‘rinsin. Bitta hodim qo‘shilsa — faqat shu hodim kesishmasi.

- [ ] **Step 4: Commit** (agar faqat test tuzatilsa)

```bash
git commit -m "$(cat <<'EOF'
test(access): cover Dostup AND filter regressiya

EOF
)"
```

---

## Self-review

1. **Spec coverage:** AND filtr, unbound=off, geo to‘g‘ridan mijoz, staff faqat aniq, yo‘nalish/kassa/to‘lov, RBAC non-goal — Task 1–5. Abdulaziz — Task 2+6.
2. **Steps:** har biri bitta amal; pure signature va assertlar berilgan.
3. **Types:** `ClientAccessScopeInput` → resolve → where; `staff_dimension_bound` Task 1→2.
4. **Review Focus:** har biri Task 2/3/6 testlarida.
5. **Proportion:** reja dizayndan uzunroq emas; kod tanasi minimal.
